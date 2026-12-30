/**
 * Yerel API yönlendirmesi — YALNIZ sunum derlemesinde etkin (IS_PRESENTATION derleme sabiti).
 * Normal derlemede IS_PRESENTATION = false olduğundan, globalde bir işleyici tanımlanmış olsa bile kullanılmaz;
 * tüm istekler NEYSEK sunucusuna gider.
 */
import { IS_PRESENTATION } from './mode';

export type LocalApi = (path: string, init: RequestInit) => Promise<Response>;
declare global {
  // eslint-disable-next-line no-var
  var __NEYSEK_LOCAL_API__: LocalApi | undefined;
}
/** Sunum modunda adres yerine kullanılan iç işaret (ağ isteği yapılmaz) */
export const LOCAL_BASE = 'sunum-modu:';
export const localApi = (): LocalApi | null =>
  IS_PRESENTATION && typeof globalThis.__NEYSEK_LOCAL_API__ === 'function' ? globalThis.__NEYSEK_LOCAL_API__ : null;
