declare module '*.jpg' {
  const src: string;
  export default src;
}
declare module '*.webp' {
  const src: string;
  export default src;
}
declare module '*.woff' {
  const src: string;
  export default src;
}
declare module '*.css';
declare module '*.woff2' {
  const src: string;
  export default src;
}
declare module '*.png' {
  const src: string;
  export default src;
}
interface ImportMetaEnv {
  /** Yalnız kendi backend adresimiz (gizli değil). Supabase/Gemini bilgileri istemciye ASLA girmez. */
  readonly VITE_NEYSEK_API_URL?: string;
  /** "1" = geliştirici test modu (örnek veri). Dağıtılan sürümde boş. */
  readonly VITE_DEMO_MODE?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
