/**
 * Başlangıç akışı taslakları (geri dönüşte form bilgisi korunur).
 * sessionStorage: sekme kapanınca silinir. ŞİFRE ASLA SAKLANMAZ. Başlangıç bitince temizlenir.
 */
type DraftKey = 'name' | 'email' | 'mode';
const K = (k: DraftKey) => 'neysek.ob.' + k;

export function readDraft(k: DraftKey): string {
  try {
    return sessionStorage.getItem(K(k)) ?? '';
  } catch {
    return '';
  }
}
export function writeDraft(k: DraftKey, v: string | null): void {
  try {
    if (v === null) sessionStorage.removeItem(K(k));
    else sessionStorage.setItem(K(k), v);
  } catch {
    /* depolama yoksa taslak tutulmaz */
  }
}
export function clearDrafts(): void {
  (['name', 'email', 'mode'] as DraftKey[]).forEach((k) => writeDraft(k, null));
}
