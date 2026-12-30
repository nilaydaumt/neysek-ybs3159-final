/**
 * Sağlayıcı kaydı (İSTEMCİ). Uygulama bugün yalnız demo veriyle çalışır (çevrimdışı prototip).
 * Gerçek veri yalnız NEYSEK backend'i (api) üzerinden gelir; OSM / Supabase / Gustu sağlayıcıları
 * sunucudadır (server/src/providers). Demo ve gerçek sonuçlar aynı listede birleştirilmez (isDemo).
 */
import { apiProvider } from './api';
import { demoProvider } from './demo';
import type { DataProvider } from './types';

export const PROVIDERS = {
  demo: demoProvider,
  api: apiProvider,
} satisfies Record<string, DataProvider>;

type ClientProviderId = keyof typeof PROVIDERS;

/** Rol bazlı seçim. Şimdilik demo; gerçek veriye geçiş onayla ('api'). */
export const ACTIVE: Record<'discovery' | 'menus', ClientProviderId> = {
  discovery: 'demo',
  menus: 'demo',
};

export const providerFor = (role: keyof typeof ACTIVE): DataProvider => PROVIDERS[ACTIVE[role]];
export type { DataProvider } from './types';
