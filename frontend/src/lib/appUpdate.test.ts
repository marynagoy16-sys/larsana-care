/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Capacitor } from '@capacitor/core'
import {
  clearOldCaches,
  getCurrentBuildVersion,
  hasRemoteBuildUpdate,
  reloadForNewVersion,
  resetReloadStateForTests,
} from '@/lib/appUpdate'

describe('appUpdate', () => {
  beforeEach(() => {
    resetReloadStateForTests()
    window.sessionStorage.clear()
    document.head.innerHTML = ''
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(false)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('getCurrentBuildVersion', () => {
    it('lê a versão injetada pela meta tag larsana-build', () => {
      const meta = document.createElement('meta')
      meta.setAttribute('name', 'larsana-build')
      meta.setAttribute('content', '2026-12-22T15:00:00.000Z')
      document.head.appendChild(meta)

      expect(getCurrentBuildVersion()).toBe('2026-12-22T15:00:00.000Z')
    })
  })

  describe('hasRemoteBuildUpdate', () => {
    it('retorna true quando version.json tem versão diferente da atual', async () => {
      const fakeFetch = vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ version: '2026-12-22T16:00:00.000Z' }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
      )

      await expect(
        hasRemoteBuildUpdate(fakeFetch as unknown as typeof fetch, '2026-12-22T15:00:00.000Z'),
      ).resolves.toBe(true)
    })

    it('retorna false quando version.json tem a mesma versão atual', async () => {
      const fakeFetch = vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ version: '2026-12-22T15:00:00.000Z' }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
      )

      await expect(
        hasRemoteBuildUpdate(fakeFetch as unknown as typeof fetch, '2026-12-22T15:00:00.000Z'),
      ).resolves.toBe(false)
    })

    it('retorna false quando resposta não é JSON ou retorna erro HTTP', async () => {
      const htmlFetch = vi.fn().mockResolvedValue(
        new Response('<html></html>', {
          status: 200,
          headers: { 'content-type': 'text/html' },
        }),
      )
      await expect(
        hasRemoteBuildUpdate(htmlFetch as unknown as typeof fetch, '2026-12-22T15:00:00.000Z'),
      ).resolves.toBe(false)

      const errFetch = vi.fn().mockResolvedValue(new Response(null, { status: 500 }))
      await expect(
        hasRemoteBuildUpdate(errFetch as unknown as typeof fetch, '2026-12-22T15:00:00.000Z'),
      ).resolves.toBe(false)
    })

    it('retorna false quando fetch falha ou não há versão atual', async () => {
      const failFetch = vi.fn().mockRejectedValue(new Error('offline'))
      await expect(
        hasRemoteBuildUpdate(failFetch as unknown as typeof fetch, '2026-12-22T15:00:00.000Z'),
      ).resolves.toBe(false)

      await expect(hasRemoteBuildUpdate(failFetch as unknown as typeof fetch, null)).resolves.toBe(
        false,
      )
    })
  })

  describe('clearOldCaches', () => {
    it('remove todos os caches do Cache Storage', async () => {
      const deleteMock = vi.fn().mockResolvedValue(true)
      Object.defineProperty(window, 'caches', {
        configurable: true,
        value: {
          keys: vi.fn().mockResolvedValue(['workbox-precache-v2', 'old-cache']),
          delete: deleteMock,
        },
      })

      await clearOldCaches()

      expect(deleteMock).toHaveBeenCalledTimes(2)
      expect(deleteMock).toHaveBeenCalledWith('workbox-precache-v2')
      expect(deleteMock).toHaveBeenCalledWith('old-cache')
    })
  })

  describe('reloadForNewVersion', () => {
    it('não executa no app nativo (Capacitor)', () => {
      vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true)
      expect(reloadForNewVersion()).toBe(false)
    })

    it('bloqueia reloads repetidos dentro do intervalo mínimo de 15s', () => {
      window.sessionStorage.setItem('larsana:reload-new-version', String(Date.now()))
      expect(reloadForNewVersion()).toBe(false)
    })

    it('envia SKIP_WAITING para Service Worker aguardando', async () => {
      const postMessage = vi.fn()
      const addEventListener = vi.fn()
      Object.defineProperty(navigator, 'serviceWorker', {
        configurable: true,
        value: {
          getRegistration: vi.fn().mockResolvedValue({
            waiting: { postMessage },
          }),
          addEventListener,
        },
      })
      Object.defineProperty(window, 'caches', {
        configurable: true,
        value: {
          keys: vi.fn().mockResolvedValue([]),
          delete: vi.fn(),
        },
      })

      expect(reloadForNewVersion()).toBe(true)

      await vi.waitFor(() => {
        expect(postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' })
      })
      expect(addEventListener).toHaveBeenCalledWith(
        'controllerchange',
        expect.any(Function),
        { once: true },
      )
    })
  })
})
