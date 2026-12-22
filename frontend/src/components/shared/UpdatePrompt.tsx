import { useCallback, useEffect, useRef, useState } from 'react'
import { Loader2, RefreshCw } from 'lucide-react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { Logo } from '@/components/shared/Logo'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { clearOldCaches, hasRemoteBuildUpdate } from '@/lib/appUpdate'
import { isNativeApp } from '@/lib/native'

const UPDATE_CHECK_INTERVAL_MS = 30_000
const RELOAD_FALLBACK_TIMEOUT_MS = 2_500

function WebUpdatePrompt() {
  const [updating, setUpdating] = useState(false)
  const [hasVersionUpdate, setHasVersionUpdate] = useState(false)
  const registrationRef = useRef<ServiceWorkerRegistration | null>(null)
  const reloadedRef = useRef(false)

  const checkForUpdate = useCallback(() => {
    void registrationRef.current?.update().catch(() => {})
    void hasRemoteBuildUpdate().then((changed) => {
      if (changed) setHasVersionUpdate(true)
    })
  }, [])

  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return
      registrationRef.current = registration
    },
    onRegisterError(error) {
      console.error('[PWA] Erro ao registrar Service Worker:', error)
    },
  })

  useEffect(() => {
    const intervalId = window.setInterval(checkForUpdate, UPDATE_CHECK_INTERVAL_MS)

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        checkForUpdate()
      }
    }

    const handleOnline = () => {
      checkForUpdate()
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    window.addEventListener('online', handleOnline)

    return () => {
      window.clearInterval(intervalId)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      window.removeEventListener('online', handleOnline)
    }
  }, [checkForUpdate])

  const hasUpdate = needRefresh || hasVersionUpdate

  const handleUpdate = async () => {
    if (updating) return
    setUpdating(true)

    const reloadOnce = () => {
      if (reloadedRef.current) return
      reloadedRef.current = true
      window.location.reload()
    }

    try {
      await clearOldCaches()

      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.addEventListener('controllerchange', reloadOnce, { once: true })

        if (needRefresh) {
          await updateServiceWorker(false)
        } else {
          const registration =
            registrationRef.current ?? (await navigator.serviceWorker.getRegistration())

          if (registration?.waiting) {
            registration.waiting.postMessage({ type: 'SKIP_WAITING' })
          } else if (registration) {
            await registration.update().catch(() => {})
            if (registration.waiting) {
              registration.waiting.postMessage({ type: 'SKIP_WAITING' })
            } else {
              await registration.unregister().catch(() => {})
              reloadOnce()
              return
            }
          } else {
            reloadOnce()
            return
          }
        }
      } else {
        reloadOnce()
        return
      }
    } catch (error) {
      console.error('[PWA] Falha ao atualizar aplicação:', error)
    }

    window.setTimeout(reloadOnce, RELOAD_FALLBACK_TIMEOUT_MS)
  }

  if (!hasUpdate) return null

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="larsana-update-title"
      aria-describedby="larsana-update-desc"
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-brand-dark/70 px-4 pt-[max(1rem,env(safe-area-inset-top,0px))] pb-[max(1rem,env(safe-area-inset-bottom,0px))] backdrop-blur-sm"
    >
      <Card className="relative w-full max-w-md overflow-hidden rounded-2xl border border-border bg-card p-0 shadow-2xl">
        {/* Cabeçalho oficial LarsanaCare (Verde Lar Profundo + Ouro) */}
        <div className="relative flex items-center justify-between gap-3 overflow-hidden bg-brand-dark px-6 py-4 text-brand-light">
          <div
            className="pointer-events-none absolute -right-8 -top-10 size-28 rounded-full bg-brand-gold/10"
            aria-hidden
          />
          <Logo
            variant="dark"
            layout="horizontal"
            size="xs"
            subtitle="Fisioterapia Domiciliar"
            className="relative z-10"
          />
          <span className="relative z-10 inline-flex shrink-0 items-center gap-1.5 rounded-full bg-brand-gold/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-brand-gold ring-1 ring-inset ring-brand-gold/30">
            Nova versão
          </span>
        </div>

        {/* Faixa de assinatura LarsanaCare (Verde Lar Profundo → Verde Cuidado → Ouro) */}
        <div
          className="h-[3px] w-full"
          style={{
            background:
              'linear-gradient(90deg, hsl(var(--brand-dark)) 0%, hsl(var(--brand-care)) 48%, hsl(var(--brand-gold)) 100%)',
          }}
          aria-hidden
        />

        <div className="space-y-5 p-6">
          <div className="flex items-start gap-4">
            <span
              className="mt-0.5 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary ring-1 ring-inset ring-primary/20"
              aria-hidden
            >
              <RefreshCw className={`size-5 ${updating ? 'animate-spin' : ''}`} />
            </span>

            <div className="min-w-0 flex-1">
              <h1
                id="larsana-update-title"
                className="font-display text-lg font-bold tracking-tight text-foreground"
              >
                Atualização obrigatória
              </h1>
              <p
                id="larsana-update-desc"
                className="mt-1.5 text-sm leading-relaxed text-muted-foreground"
              >
                Uma nova versão da LarsanaCare está disponível com melhorias e correções. Atualize
                agora para continuar utilizando a plataforma.
              </p>
            </div>
          </div>

          <div className="space-y-2.5 pt-1">
            <Button
              type="button"
              className="h-11 w-full text-sm font-bold uppercase tracking-widest"
              disabled={updating}
              onClick={handleUpdate}
            >
              {updating ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Atualizando...
                </>
              ) : (
                <>
                  <RefreshCw className="size-4" />
                  Atualizar agora
                </>
              )}
            </Button>
            <p className="text-center text-xs text-muted-foreground">
              A página será recarregada automaticamente após a atualização.
            </p>
          </div>
        </div>
      </Card>
    </div>
  )
}

export function UpdatePrompt() {
  if (import.meta.env.DEV || isNativeApp()) {
    return null
  }
  return <WebUpdatePrompt />
}
