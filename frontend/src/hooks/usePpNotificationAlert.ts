import { useCallback, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useAuth } from '@/hooks/useAuth'
import { supabase } from '@/lib/supabase'
import {
  isPpUrgentNotification,
  listUnreadPpUrgentNotifications,
  markNotificationRead,
  notificationsQueryKeys,
  resolvePpNotificationHref,
  type AppNotificationRow,
} from '@/services/notifications'

let sharedAudioContext: AudioContext | null = null

function getOrCreateAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) return null
  if (!sharedAudioContext || sharedAudioContext.state === 'closed') {
    sharedAudioContext = new Ctor()
  }
  return sharedAudioContext
}

function unlockAudioContext() {
  try {
    const ctx = getOrCreateAudioContext()
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume()
    }
  } catch {
    // Ignore autoplay errors before user gesture
  }
}

/**
 * Toca um alerta sonoro suave e claro (duas notas ascendentes) para avisos urgentes do PP
 * como solicitação de remarcação ou envio de horários da 1ª terapia.
 */
export function playPpUrgentNotificationTone() {
  try {
    const ctx = getOrCreateAudioContext()
    if (!ctx) return
    if (ctx.state === 'suspended') {
      void ctx.resume()
    }

    const now = ctx.currentTime
    const notes = [
      { freq: 880, start: 0, duration: 0.16 },
      { freq: 1174.66, start: 0.17, duration: 0.24 },
    ]

    for (const note of notes) {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(note.freq, now + note.start)

      gain.gain.setValueAtTime(0.001, now + note.start)
      gain.gain.linearRampToValueAtTime(0.24, now + note.start + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.001, now + note.start + note.duration)

      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(now + note.start)
      osc.stop(now + note.start + note.duration + 0.02)
    }
  } catch {
    // Autoplay bloqueado até a primeira interação do usuário
  }
}

const POLL_INTERVAL_MS = 30_000

/**
 * Monitora notificações urgentes do Profissional Parceiro via Realtime + polling de fallback,
 * tocando alerta sonoro e exibindo aviso com atalho direto para abrir a ação.
 */
export function usePpNotificationAlert(enabled: boolean) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const seenIdsRef = useRef<Set<string>>(new Set())
  const initializedRef = useRef(false)

  const invalidateNotificationQueries = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: notificationsQueryKeys.unreadCount })
    void queryClient.invalidateQueries({ queryKey: notificationsQueryKeys.ppUrgent })
    void queryClient.invalidateQueries({ queryKey: ['pp', 'notifications'] })
  }, [queryClient])

  const alertNotification = useCallback(
    (notification: AppNotificationRow) => {
      if (seenIdsRef.current.has(notification.id)) return
      seenIdsRef.current.add(notification.id)

      if (!isPpUrgentNotification(notification)) {
        invalidateNotificationQueries()
        return
      }

      playPpUrgentNotificationTone()
      invalidateNotificationQueries()

      const href = resolvePpNotificationHref(notification)
      toast.warning(notification.title || 'Novo aviso importante', {
        description: notification.body || undefined,
        duration: 12_000,
        action: href
          ? {
              label: 'Abrir',
              onClick: () => {
                if (!notification.read_at) {
                  void markNotificationRead(notification.id).then(invalidateNotificationQueries)
                }
                navigate(href)
              },
            }
          : undefined,
      })
    },
    [invalidateNotificationQueries, navigate],
  )

  // Destrava o AudioContext na primeira interação do usuário
  useEffect(() => {
    if (!enabled) return
    const handleUnlock = () => unlockAudioContext()
    window.addEventListener('pointerdown', handleUnlock, { passive: true })
    window.addEventListener('keydown', handleUnlock, { passive: true })
    return () => {
      window.removeEventListener('pointerdown', handleUnlock)
      window.removeEventListener('keydown', handleUnlock)
    }
  }, [enabled])

  // Seed inicial + polling de fallback (30s) + rechecagem ao voltar para a aba
  useEffect(() => {
    if (!enabled || !user?.id) {
      initializedRef.current = false
      seenIdsRef.current.clear()
      return
    }

    let cancelled = false

    const syncUnread = async (isInitialSeed: boolean) => {
      try {
        const unread = await listUnreadPpUrgentNotifications(10)
        if (cancelled) return

        if (isInitialSeed || !initializedRef.current) {
          for (const item of unread) {
            seenIdsRef.current.add(item.id)
          }
          initializedRef.current = true
          return
        }

        const fresh = unread.filter((item) => !seenIdsRef.current.has(item.id))
        if (fresh.length > 0) {
          // Alerta da mais antiga para a mais recente
          for (const item of [...fresh].reverse()) {
            alertNotification(item)
          }
        }
      } catch {
        // Silencioso em falhas transitórias de rede
      }
    }

    void syncUnread(true)

    const timer = window.setInterval(() => {
      void syncUnread(false)
    }, POLL_INTERVAL_MS)

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void syncUnread(false)
      }
    }
    document.addEventListener('visibilitychange', handleVisibility)

    return () => {
      cancelled = true
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', handleVisibility)
    }
  }, [alertNotification, enabled, user?.id])

  // Inscrição Realtime em public.notifications filtrada pelo user_id logado
  useEffect(() => {
    if (!enabled || !user?.id) return

    const channel = supabase
      .channel(`pp-notifications:${user.id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          const row = payload.new as AppNotificationRow | undefined
          if (!row?.id || row.read_at) return
          initializedRef.current = true
          alertNotification(row)
        },
      )
      .subscribe()

    return () => {
      void supabase.removeChannel(channel)
    }
  }, [alertNotification, enabled, user?.id])
}
