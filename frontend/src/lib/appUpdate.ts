import { lazy, type ComponentType } from 'react'
import { isNativeApp } from '@/lib/native'

const RELOAD_STORAGE_KEY = 'larsana:reload-new-version'
const MIN_RELOAD_INTERVAL_MS = 15_000
const BUILD_META_NAME = 'larsana-build'

let isReloading = false

export function resetReloadStateForTests(): void {
  isReloading = false
}

/** Remove caches do Cache Storage (Workbox / PWA) para impedir que o navegador reabra um `index.html` antigo. */
export async function clearOldCaches(): Promise<void> {
  if (typeof window === 'undefined' || !('caches' in window)) return
  try {
    const names = await window.caches.keys()
    await Promise.all(names.map((name) => window.caches.delete(name)))
  } catch {
    // Ignora caso o navegador bloqueie acesso ao Cache Storage
  }
}

/** Retorna a versão do build em execução (injetada via meta tag no HTML ou constante do Vite). */
export function getCurrentBuildVersion(): string | null {
  if (typeof document !== 'undefined') {
    const meta = document.querySelector(`meta[name="${BUILD_META_NAME}"]`)
    const content = meta?.getAttribute('content')?.trim()
    if (content) return content
  }

  if (typeof __APP_BUILD_VERSION__ === 'string' && __APP_BUILD_VERSION__.trim()) {
    return __APP_BUILD_VERSION__.trim()
  }

  return null
}

/**
 * Consulta `/version.json` sem cache e compara com o build atual.
 * Serve como detecção complementar ao Service Worker (ex.: navegação anônima ou SW bloqueado).
 */
export async function hasRemoteBuildUpdate(
  fetchImpl: typeof fetch = fetch,
  currentVersion: string | null = getCurrentBuildVersion(),
): Promise<boolean> {
  if (!currentVersion) return false

  try {
    const response = await fetchImpl(`/version.json?t=${Date.now()}`, {
      cache: 'no-store',
      headers: { 'Cache-Control': 'no-cache' },
    })
    if (!response.ok) return false

    const contentType = response.headers.get('content-type') ?? ''
    if (contentType && !contentType.includes('application/json')) return false

    const payload = (await response.json()) as { version?: unknown }
    const remoteVersion = typeof payload?.version === 'string' ? payload.version.trim() : ''
    if (!remoteVersion) return false

    return remoteVersion !== currentVersion
  } catch {
    return false
  }
}

/** Limpa caches antigos, promove o novo Service Worker (ou remove o antigo) e recarrega a aplicação. */
export function reloadForNewVersion(): boolean {
  if (typeof window === 'undefined' || isNativeApp()) return false
  if (isReloading) return true

  try {
    const lastReload = Number(window.sessionStorage.getItem(RELOAD_STORAGE_KEY) || 0)
    if (Date.now() - lastReload < MIN_RELOAD_INTERVAL_MS) return false
    window.sessionStorage.setItem(RELOAD_STORAGE_KEY, String(Date.now()))
  } catch {
    // Sem acesso a sessionStorage: segue com o reload
  }

  isReloading = true
  let hasReloaded = false
  const reloadOnce = () => {
    if (hasReloaded) return
    hasReloaded = true
    window.location.reload()
  }

  void (async () => {
    await clearOldCaches()

    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
      reloadOnce()
      return
    }

    try {
      const reg = await navigator.serviceWorker.getRegistration()
      if (reg?.waiting) {
        navigator.serviceWorker.addEventListener('controllerchange', reloadOnce, { once: true })
        reg.waiting.postMessage({ type: 'SKIP_WAITING' })
        window.setTimeout(reloadOnce, 2_000)
        return
      }
      if (reg) {
        // Sem SW aguardando após erro de chunk: desregistra o SW atual para baixar HTML novo da rede.
        await reg.unregister().catch(() => {})
      }
    } catch {
      // Segue para reload direto
    }

    reloadOnce()
  })()

  return true
}

/** React.lazy que limpa caches e recarrega a página quando um chunk antigo deixa de existir após deploy. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function lazyWithReload<T extends ComponentType<any>>(
  importer: () => Promise<{ default: T }>,
) {
  return lazy(() =>
    importer().catch((error: unknown) => {
      if (reloadForNewVersion()) {
        return new Promise<{ default: T }>(() => {})
      }
      throw error
    }),
  )
}
