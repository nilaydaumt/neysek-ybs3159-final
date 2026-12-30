/**
 * M50 · Ana sayfa afişleri — MERKEZİ VERİ. Yeni afiş eklemek için bu listeye bir kayıt eklemek yeterlidir.
 *
 * Başlıklar, tutarlar ve düğmeler gerçek arayüz metnidir (görsele gömülü değildir). Görsel alanı `art` anahtarıyla
 * BannerArt.tsx içindeki katmanlı kompozisyona bağlanır (şeffaf katmanlar: src/assets/banner/m50; docs/M50_AFISLER.md).
 */
import type { Kurus } from '../../../lib/money';

export type BannerTheme = 'green' | 'orange' | 'cream';
export type BannerArtId = 'budget' | 'assistant' | 'plan' | 'wallet' | 'basket';
export type BannerAction = { kind: 'route'; to: string } | { kind: 'cart' };

export interface BannerContext {
  /** Günlük bütçe (0 → tanımlı değil) */
  budget: Kurus;
  /** Gün içinde kalan gerçek bakiye (günlük bütçe − gerçekleşen harcama). Afişte TUTAR olarak gösterilmez; yalnız "bütçe doldu" durumunu belirler.
   *  M57.1: afişteki iki tutar da GÜNLÜK bütçedir (`budget`); öğün bütçesi afişte hiç kullanılmaz. */
  remaining: Kurus;
  /** Sepetteki (bugün planlanmış) ürün sayısı */
  cartCount: number;
}

export interface BannerCopy {
  /** Üst satır (düz) */
  lead: string;
  /** Alt satır (vurgulu) */
  accent: string;
  cta: string;
  action: BannerAction;
  /** Ekran okuyucu etiketi */
  label: string;
  /** Üst satırda sayarak gösterilecek tutar (kuruş); yalnız bütçe afişinde */
  amount?: Kurus;
}

export interface BannerDef {
  id: string;
  theme: BannerTheme;
  /** Vurgu satırının biçimi: 'ink' = renkli italik yazı + fırça alt çizgi · 'brush' = fırça darbesi üzerinde yazı */
  accent: 'ink' | 'brush';
  art: BannerArtId;
  copy: (ctx: BannerContext) => BannerCopy;
}

export const BANNERS: BannerDef[] = [
  {
    id: 'butce',
    theme: 'green',
    accent: 'ink',
    art: 'budget',
    copy: ({ budget, remaining }) => {
      // Bütçe tanımlı değilse genel başlık; tükenmişse yemek önerisi yapılmaz (yanıltıcı olmasın)
      if (!(budget > 0)) return { lead: 'Bugün', accent: 'ne yesek?', cta: 'Yemekleri gör', action: { kind: 'route', to: '/discover?tab=dishes' }, label: 'Bugün ne yesek? Yemekleri gör' };
      if (!(remaining > 0)) return { lead: 'Bugünkü bütçen', accent: 'doldu', cta: 'Bütçemi gör', action: { kind: 'route', to: '/plan' }, label: 'Bugünkü bütçen doldu. Bütçemi gör' };
      return { lead: 'ile', accent: 'ne yesek?', amount: budget, cta: 'Yemekleri gör', action: { kind: 'route', to: '/discover?tab=dishes&f=daily' }, label: 'Günlük bütçenle ne yesek? Günlük bütçene uygun yemekleri gör' };
    },
  },
  {
    id: 'asistan',
    theme: 'orange',
    accent: 'brush',
    art: 'assistant',
    copy: () => ({ lead: 'Sen söyle,', accent: 'ben bulayım!', cta: 'Asistana sor', action: { kind: 'route', to: '/assistant' }, label: 'Sen söyle, ben bulayım! Yemek Asistanı’nı aç' }),
  },
  {
    id: 'plan',
    theme: 'cream',
    accent: 'ink',
    art: 'plan',
    copy: () => ({ lead: 'Öğünlerini', accent: 'planla', cta: 'Planımı aç', action: { kind: 'route', to: '/plan' }, label: 'Öğünlerini planla. Planım’ı aç' }),
  },
  {
    id: 'harcama',
    theme: 'green',
    accent: 'ink',
    art: 'wallet',
    copy: () => ({ lead: 'Harcamalarını', accent: 'takip et', cta: 'Bütçemi gör', action: { kind: 'route', to: '/plan' }, label: 'Harcamalarını takip et. Bütçemi gör' }),
  },
  {
    id: 'sepet',
    theme: 'orange',
    accent: 'brush',
    art: 'basket',
    copy: () => ({ lead: 'Yemeğini seç,', accent: 'siparişe geç', cta: 'Sepetime git', action: { kind: 'cart' }, label: 'Yemeğini seç, siparişe geç. Sepetimi aç' }),
  },
];

/** Afişte gösterilecek tutar metni: tam lira, binlik ayraçlı (kuruş gösterilmez) */
export function bannerAmount(k: Kurus): string {
  return Math.max(0, Math.floor(k / 100)).toLocaleString('tr-TR');
}
