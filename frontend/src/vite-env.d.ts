/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />
/// <reference types="vite-plugin-pwa/react" />

declare const __APP_BUILD_VERSION__: string

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string
  readonly VITE_SUPABASE_ANON_KEY: string
  readonly VITE_ENABLE_DEV_LOGIN?: string
  readonly VITE_PLATFORM_WEB_URL?: string
  readonly VITE_ENABLE_PAYMENT_SIMULATION?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
