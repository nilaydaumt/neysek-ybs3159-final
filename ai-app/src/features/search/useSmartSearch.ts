/**
 * Akıllı arama durumu (Aşama 7.1 motoru; Aşama 7.2.2'de ortak kancaya taşındı).
 * Hem ana sayfadaki anlık arama hem de #/search ekranı aynı kancayı ve aynı motoru (lib/search.ts) kullanır;
 * ikinci bir arama motoru yoktur.
 * - Dizin bir kez yüklenir (searchIndex.ts); yazarken istek gitmez, sonuç 200 ms gecikmeyle hesaplanır.
 * - Metin, sekme, filtreler ve yemek türü adres çubuğunda tutulur (geçmişe yeni kayıt eklemeden): ürün/restoran
 *   detayına gidip geri dönülünce aynen geri gelir; kaydırma konumu da oturum boyunca saklanır.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { budgetContext } from '../../lib/recommend';
import { ECONOMIC_MAX_DEFAULT, search, type SearchResult } from '../../lib/search';
import { navigate } from '../../state/router';
import { useApp } from '../../state/store';
import { FOOD_KINDS } from './foodKinds';
import { cachedIndex, indexErrorKind, loadSearchIndex, type IndexError, type LoadedIndex } from './searchIndex';

export type SearchTab = 'all' | 'venues' | 'items';
export const SEARCH_CATS = [
  { id: 'restaurant', label: 'Restoran' },
  { id: 'cafe', label: 'Kafe' },
  { id: 'fast_food', label: 'Fast food' },
] as const;
export const SEARCH_PRICES = [
  { id: '100', label: '100 ₺ altı', max: 10000 },
  { id: '200', label: '200 ₺ altı', max: 20000 },
] as const;
export const SEARCH_PAGE = 30;
const SCROLL_KEY = 'neysek.search.scroll';

/** Kaydırılan öğe: masaüstü önizlemede telefon çerçevesi (#app-scroll), telefonda belgenin kendisi */
export const scroller = (): HTMLElement | null => {
  const a = document.getElementById('app-scroll');
  return a && getComputedStyle(a).overflowY === 'auto' ? a : (document.scrollingElement as HTMLElement | null);
};

export function useSmartSearch(base: '/search' | '/home', query: URLSearchParams) {
  const { plan, dayExpenses } = useApp();
  const ctx = budgetContext(plan, dayExpenses);
  const [text, setText] = useState(query.get('q') ?? '');
  const [q, setQ] = useState(text);
  const [tab, setTab] = useState<SearchTab>((['venues', 'items'] as const).find((t) => t === query.get('t')) ?? 'all');
  const [cat, setCat] = useState<string | null>(SEARCH_CATS.find((c) => c.id === query.get('c'))?.id ?? null);
  const [price, setPrice] = useState<string | null>(query.get('p'));
  const [cheap, setCheap] = useState(query.get('s') === 'price');
  const [kind, setKind] = useState<string | null>(FOOD_KINDS.find((k) => k.id === query.get('k'))?.id ?? null);
  const [limit, setLimit] = useState(SEARCH_PAGE);
  const [data, setData] = useState<LoadedIndex | null>(() => cachedIndex());
  const [err, setErr] = useState<IndexError | null>(null);
  const [loading, setLoading] = useState(!data);
  const input = useRef<HTMLInputElement>(null);
  const restored = useRef(false);
  const selfHash = useRef(window.location.hash);
  const top = useRef(0);

  const load = (force = false) => {
    setLoading(true);
    setErr(null);
    loadSearchIndex(force)
      .then((d) => setData(d))
      .catch((e) => setErr(indexErrorKind(e)))
      .finally(() => setLoading(false));
  };
  useEffect(() => {
    if (!data) load();
    if (query.get('focus') === '1') input.current?.focus();
    // Çevrimiçi olunca hatayı kendiliğinden yeniden dene
    const on = () => setErr((e) => (e ? (load(true), null) : e));
    window.addEventListener('online', on);
    return () => window.removeEventListener('online', on);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Debounce: yazma bitince 200 ms sonra ara (silinince hemen temizle)
  useEffect(() => {
    if (!text.trim()) return setQ(text);
    const t = window.setTimeout(() => setQ(text), 200);
    return () => window.clearTimeout(t);
  }, [text]);

  // Durum adres çubuğunda: geri dönülünce aynı arama ve filtreler (geçmişe yeni kayıt eklemeden)
  useEffect(() => {
    const p = new URLSearchParams();
    if (q.trim()) p.set('q', q.trim());
    if (tab !== 'all') p.set('t', tab);
    if (cat) p.set('c', cat);
    if (price) p.set('p', price);
    if (cheap) p.set('s', 'price');
    if (kind) p.set('k', kind);
    const s = p.toString();
    navigate(base + (s ? '?' + s : ''), { replace: true });
    selfHash.current = window.location.hash;
    setLimit(SEARCH_PAGE);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, tab, cat, price, cheap, kind]);

  const filtersOn = !!(cat || price || cheap);
  const active = !!(q.trim() || price || cat || kind);
  const result: SearchResult | null = useMemo(() => {
    if (!data || !active) return null;
    const chip = SEARCH_PRICES.find((x) => x.id === price);
    const k = FOOD_KINDS.find((x) => x.id === kind);
    return search(data.ix, q, {
      category: cat,
      maxPrice: chip?.max,
      budget: price === 'budget',
      budgetLimit: ctx.limit,
      economicMax: ECONOMIC_MAX_DEFAULT,
      sort: cheap ? 'price' : 'relevance',
      itemFilter: k ? k.test : undefined,
    });
  }, [data, active, q, cat, price, cheap, kind, ctx.limit]);

  // Kaydırma konumu: ayrılırken sakla, aynı aramaya dönünce geri yükle
  useEffect(() => {
    const onScroll = () => (top.current = scroller()?.scrollTop ?? 0);
    window.addEventListener('scroll', onScroll, { passive: true, capture: true });
    return () => {
      window.removeEventListener('scroll', onScroll, { capture: true });
      try {
        sessionStorage.setItem(SCROLL_KEY, JSON.stringify({ hash: selfHash.current, top: top.current }));
      } catch {
        /* depolama kapalı olabilir */
      }
    };
  }, []);
  useEffect(() => {
    if (restored.current || !result) return;
    restored.current = true;
    try {
      const s = JSON.parse(sessionStorage.getItem(SCROLL_KEY) ?? 'null') as { hash: string; top: number } | null;
      if (s && s.hash === window.location.hash && s.top > 0) requestAnimationFrame(() => scroller()?.scrollTo({ top: s.top }));
    } catch {
      /* yok say */
    }
  }, [result]);

  return {
    ctx,
    text,
    setText,
    q,
    submit: () => setQ(text),
    tab,
    setTab,
    cat,
    setCat,
    price,
    setPrice,
    cheap,
    setCheap,
    kind,
    setKind,
    limit,
    more: () => setLimit((n) => n + SEARCH_PAGE),
    data,
    err,
    loading,
    load,
    input,
    result,
    active,
    filtersOn,
    clear: (focus = true) => {
      setText('');
      setQ('');
      if (focus) input.current?.focus();
    },
    pick: (s: string) => {
      setText(s);
      setQ(s);
    },
    resetFilters: () => {
      setCat(null);
      setPrice(null);
      setCheap(false);
    },
    resetAll: () => {
      setText('');
      setQ('');
      setCat(null);
      setPrice(null);
      setCheap(false);
      setKind(null);
      setTab('all');
    },
  };
}
export type SmartSearch = ReturnType<typeof useSmartSearch>;
