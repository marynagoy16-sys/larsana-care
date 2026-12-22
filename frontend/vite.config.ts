import path from 'path'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

const isVercel = Boolean(process.env.VERCEL)
const BUILD_VERSION = new Date().toISOString()

export default defineConfig({
  // Capacitor precisa de caminhos relativos; na Vercel o SPA usa rotas profundas
  // (/login, /paciente/...), então o base absoluto evita 404 nos assets no refresh.
  base: isVercel ? '/' : './',
  define: {
    __APP_BUILD_VERSION__: JSON.stringify(BUILD_VERSION),
  },
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'larsana-build-version',
      transformIndexHtml(html) {
        return html.replace(
          '</head>',
          `    <meta name="larsana-build" content="${BUILD_VERSION}" />\n  </head>`,
        )
      },
      generateBundle() {
        this.emitFile({
          type: 'asset',
          fileName: 'version.json',
          source: JSON.stringify({ version: BUILD_VERSION }),
        })
      },
    },
    VitePWA({
      // Prompt explícito. NÃO usar 'autoUpdate' (atualização silenciosa).
      registerType: 'prompt',
      // Sem script automático de registro no HTML para não ativar SW no app nativo (Capacitor).
      injectRegister: null,
      manifest: {
        name: 'LarsanaCare — Fisioterapia Domiciliar',
        short_name: 'LarsanaCare',
        description: 'Plataforma de fisioterapia domiciliar LarsanaCare.',
        theme_color: '#095742',
        background_color: '#FCFBF7',
        display: 'standalone',
        start_url: '/',
        lang: 'pt-BR',
        icons: [
          {
            src: '/favicon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
          },
          {
            src: '/brand/symbol-v1-dark.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        // NÃO definir skipWaiting: true. O modal envia SKIP_WAITING apenas no clique do usuário.
        clientsClaim: true,
        // Remove automaticamente caches de versões antigas ao ativar o novo Service Worker.
        cleanupOutdatedCaches: true,
        // NÃO pré-cachear index.html nem chunks .js/.css com hash para evitar servir HTML antigo
        // apontando para chunks inexistentes após novo deploy na Vercel (erro 404).
        globPatterns: ['**/*.{ico,svg,webmanifest,woff2}'],
        // Garante que cada build gere um sw.js distinto (disparando o modal de atualização) sem cachear HTML.
        additionalManifestEntries: [
          { url: isVercel ? '/version.json' : 'version.json', revision: BUILD_VERSION },
        ],
        // Desativa fallback Cache-First para index.html; navegação sempre busca HTML atualizado na rede.
        navigateFallback: null,
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
      },
      devOptions: { enabled: false },
    }),
  ],
  envDir: isVercel ? __dirname : path.resolve(__dirname, '..'),
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
