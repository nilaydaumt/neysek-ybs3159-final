/**
 * Değerlendirme verisi (Aşama 6.1): sunucudan özet ve haftalık seçim; şube listesi, yazma, silme, bildirim.
 * Puanlar YALNIZ gerçek, görünür değerlendirmelerden hesaplanır (sunucu/veritabanı). Burada uydurma puan yoktur.
 */
import { useSyncExternalStore } from 'react';
import type { CoverRef } from '../../data/providers/types';
import { IS_DEMO } from '../../config/mode';
import { apiConfigured } from '../../data/providers/api';
import { AccountError, call, storedAccount } from '../account/session';

export const REVIEWS_ENABLED = !IS_DEMO && apiConfigured();

export interface Avg {
  overall: number | null;
  taste: number | null;
  priceValue: number | null;
  service: number | null;
  studentFriendly: number | null;
}
export interface Summary {
  count: number;
  avg: Avg;
  studentCount: number;
  dist: [number, number, number, number, number];
}
export interface WeeklyResult {
  week: { start: string; end: string };
  rule: { weights: { priceValue: number; studentFriendly: number; taste: number; service: number }; minReviews: number; priorWeight: number };
  winner: {
    branchId: string;
    name: string;
    brandName: string | null;
    branchLabel: string | null;
    score: number;
    count: number;
    avg: { priceValue: number; studentFriendly: number; taste: number; service: number };
    /** İşletme kapağı (menüsü bütçe kataloğunda olmayan şube için görsel yedeği) */
    cover?: CoverRef | null;
  } | null;
  /** M07: gerçek kazanan yokken örnek puanlarla hesaplanan, etiketli örnek kazanan (gerçek hesaba katılmaz) */
  sampleWinner?: (NonNullable<WeeklyResult['winner']> & { sample: true }) | null;
  /** M37: eşiği geçen ilk 5 şube (gerçek değerlendirmelerle; sunum modunda sunum verisiyle). Eski sunucuda alan yoktur. */
  top?: NonNullable<WeeklyResult['winner']>[];
  /** M37: gerçek liste boşken örnek puanlarla hesaplanan ilk 5 (ayrı alan; gerçek listeyle birleştirilmez) */
  sampleTop?: (NonNullable<WeeklyResult['winner']> & { sample: true })[];
  candidates: number;
  eligible: number;
}

/** M37: ana sayfada gösterilecek liste. Gerçek sonuç varsa YALNIZ o; yoksa (varsa) örnek puanlı liste; ikisi karışmaz. */
export function weeklyList(w: WeeklyResult | null): { rows: NonNullable<WeeklyResult['winner']>[]; sample: boolean } {
  if (!w) return { rows: [], sample: false };
  const real = w.top ?? (w.winner ? [w.winner] : []);
  if (real.length) return { rows: real.slice(0, 5), sample: false };
  const sample = w.sampleTop ?? (w.sampleWinner ? [w.sampleWinner] : []);
  return { rows: sample.slice(0, 5), sample: sample.length > 0 };
}
export interface ReviewItem {
  id: string;
  overall: number;
  taste: number | null;
  priceValue: number | null;
  service: number | null;
  studentFriendly: number | null;
  comment: string | null;
  author: string;
  createdAt: string;
  updatedAt: string;
  edited: boolean;
  mine: boolean;
  hidden?: boolean;
}
export interface ReviewPage {
  summary: Summary | null;
  /** M07: gerçek değerlendirme yokken etiketli örnek puan özeti (yorum içermez) */
  sampleSummary?: Summary | null;
  sort: 'new' | 'high' | 'low';
  page: number;
  hasMore: boolean;
  items: ReviewItem[];
  mine: ReviewItem | null;
}
export interface MyReview extends ReviewItem {
  branchId: string;
  branchName: string;
}
export interface ReviewInput {
  overall: number;
  taste: number;
  priceValue: number;
  service: number;
  studentFriendly: number;
  comment: string;
}

/** Öğrenci dostu puanı karta ancak yeterli veri varsa yazılır */
export const STUDENT_MIN = 5;

/* ───────── Özet + haftalık seçim (uygulama genelinde tek kopya) ───────── */
interface State {
  status: 'idle' | 'loading' | 'ready' | 'error';
  branches: Record<string, Summary>;
  brands: Record<string, Summary & { branches: number }>;
  /** M07: örnek (sentetik) puan özetleri — gerçek özetlerden ayrı tutulur, yalnız gerçek değerlendirme yokken gösterilir */
  samples: Record<string, Summary>;
  weekly: WeeklyResult | null;
  weeklyStatus: 'idle' | 'ready' | 'error';
}
let state: State = { status: 'idle', branches: {}, brands: {}, samples: {}, weekly: null, weeklyStatus: 'idle' };
const subs = new Set<() => void>();
const set = (p: Partial<State>) => {
  state = { ...state, ...p };
  subs.forEach((f) => f());
};

export function loadReviewData(): void {
  if (!REVIEWS_ENABLED || state.status === 'loading') return;
  set({ status: 'loading' });
  call<{ branches: State['branches']; brands: State['brands']; samples?: State['samples'] }>('/api/reviews/summary', { auth: false })
    .then((r) => set({ status: 'ready', branches: r.branches, brands: r.brands, samples: r.samples ?? {} }))
    .catch(() => set({ status: 'error' }));
  call<WeeklyResult>('/api/reviews/weekly', { auth: false })
    .then((w) => set({ weekly: w, weeklyStatus: 'ready' }))
    .catch(() => set({ weeklyStatus: 'error' }));
}

export function useReviewData(): State {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => state,
  );
}

/* ───────── Şube değerlendirmeleri ───────── */
const hasAccount = () => !!storedAccount();

export const reviewsApi = {
  list: (branchId: string, sort: ReviewPage['sort'], page: number) =>
    call<ReviewPage>(`/api/venues/${encodeURIComponent(branchId)}/reviews?sort=${sort}&page=${page}`, { auth: hasAccount() }),
  mine: () => call<{ items: MyReview[] }>('/api/reviews/mine'),
  save: async (branchId: string, r: ReviewInput) => {
    await call('/api/reviews', { body: { branchId, ...r, comment: r.comment.trim() || null } });
    loadAfterWrite();
  },
  remove: async (branchId: string) => {
    await call('/api/reviews/delete', { body: { branchId } });
    loadAfterWrite();
  },
  report: (reviewId: string, reason: string, note: string) => call('/api/reviews/report', { body: { reviewId, reason, note: note.trim() || null } }),
};

function loadAfterWrite() {
  set({ status: 'idle' });
  loadReviewData();
}

export function reviewErrorText(e: unknown): string {
  const code = e instanceof AccountError ? e.code : null;
  switch (code) {
    case 'comment_markup':
      return 'Yorumda HTML ya da kod benzeri ifade kullanılamaz (ör. "<b>").';
    case 'comment_length':
      return 'Yorum 3–500 karakter arasında olmalı.';
    case 'review_limit':
      return 'Kısa sürede çok fazla değerlendirme ya da aynı yorumu gönderdin. Daha sonra yeniden dene.';
    case 'rate_limited':
      return 'Çok hızlı işlem yapıldı. Biraz bekleyip yeniden dene.';
    case 'already_reported':
      return 'Bu değerlendirmeyi daha önce bildirdin.';
    case 'forbidden':
      return 'Bu işlem yapılamıyor (kendi değerlendirmeni bildiremezsin).';
    case 'not_found':
      return 'İşletme bulunamadı.';
    case 'session_expired':
    case 'unauthorized':
      return 'Oturumun sona erdi. Yeniden giriş yap.';
    case 'offline':
      return 'Sunucuya ulaşılamadı. Bağlantını kontrol edip yeniden dene.';
  }
  if (e instanceof AccountError && (e.status === 502 || e.status === 503)) return 'Değerlendirme servisine şu an ulaşılamıyor. Biraz sonra yeniden dene.';
  return 'Beklenmeyen bir hata oluştu. Biraz sonra yeniden dene.';
}

export const CRITERIA: { key: keyof Omit<ReviewInput, 'comment'>; label: string }[] = [
  { key: 'overall', label: 'Genel memnuniyet' },
  { key: 'taste', label: 'Lezzet' },
  { key: 'priceValue', label: 'Fiyat-performans' },
  { key: 'service', label: 'Hizmet kalitesi' },
  { key: 'studentFriendly', label: 'Öğrenci dostu' },
];

export const REPORT_REASONS: { id: string; label: string }[] = [
  { id: 'spam', label: 'Spam ya da reklam' },
  { id: 'hakaret', label: 'Hakaret ya da nefret söylemi' },
  { id: 'alakasiz', label: 'İşletmeyle ilgisiz' },
  { id: 'kisisel_bilgi', label: 'Kişisel bilgi içeriyor' },
  { id: 'diger', label: 'Diğer' },
];
