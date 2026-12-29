import { useEffect, useRef, useState } from 'react'
import { AlertCircle, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  computeVideoProgressPercent,
  isValidYouTubeVideoId,
  resolveResumePositionSeconds,
} from '@/lib/youtube'
import {
  getYouTubeErrorMessage,
  loadYouTubeIframeApi,
  type YTPlayerInstance,
} from '@/lib/youtubeIframeApi'
import { cn } from '@/lib/utils'

const PROGRESS_POLL_INTERVAL_MS = 15_000

export interface VideoProgressUpdate {
  currentSeconds: number
  durationSeconds: number
  progressPercent: number
  ended: boolean
}

interface YouTubeLessonPlayerProps {
  videoId: string
  title?: string
  initialPositionSeconds?: number
  knownDurationSeconds?: number | null
  onDurationReady?: (durationSeconds: number) => void
  onProgress?: (update: VideoProgressUpdate) => void
  preview?: boolean
  className?: string
}

export function YouTubeLessonPlayer({
  videoId,
  title,
  initialPositionSeconds = 0,
  knownDurationSeconds,
  onDurationReady,
  onProgress,
  preview = false,
  className,
}: YouTubeLessonPlayerProps) {
  const hostRef = useRef<HTMLDivElement>(null)
  const playerRef = useRef<YTPlayerInstance | null>(null)
  const intervalRef = useRef<number | null>(null)
  const durationReportedRef = useRef(false)
  const onDurationReadyRef = useRef(onDurationReady)
  const onProgressRef = useRef(onProgress)
  const initialPositionRef = useRef(initialPositionSeconds)
  const knownDurationRef = useRef(knownDurationSeconds)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [retryKey, setRetryKey] = useState(0)

  useEffect(() => {
    onDurationReadyRef.current = onDurationReady
    onProgressRef.current = onProgress
    initialPositionRef.current = initialPositionSeconds
    knownDurationRef.current = knownDurationSeconds
  }, [onDurationReady, onProgress, initialPositionSeconds, knownDurationSeconds])

  const validId = isValidYouTubeVideoId(videoId) ? videoId.trim() : null

  useEffect(() => {
    setErrorMessage(null)
    durationReportedRef.current = false

    if (!validId) {
      setErrorMessage('Identificador do vídeo do YouTube inválido.')
      return
    }

    let cancelled = false
    const hostEl = hostRef.current
    const safeStart = preview
      ? 0
      : resolveResumePositionSeconds(initialPositionRef.current, knownDurationRef.current)

    const clearPolling = () => {
      if (intervalRef.current !== null) {
        window.clearInterval(intervalRef.current)
        intervalRef.current = null
      }
    }

    const reportDurationIfAvailable = (player: YTPlayerInstance) => {
      if (durationReportedRef.current) return 0
      try {
        const duration = Math.round(player.getDuration?.() ?? 0)
        if (Number.isFinite(duration) && duration > 0) {
          durationReportedRef.current = true
          onDurationReadyRef.current?.(duration)
          return duration
        }
      } catch {
        // Player may already be destroyed
      }
      return 0
    }

    const emitProgress = (player: YTPlayerInstance, ended: boolean) => {
      if (preview || !onProgressRef.current) return
      try {
        const duration = player.getDuration?.() ?? 0
        const currentTime = player.getCurrentTime?.() ?? 0
        if (!ended && (!Number.isFinite(duration) || duration <= 0)) return
        const durationSeconds = Math.max(0, Math.round(duration))
        const currentSeconds = ended
          ? durationSeconds
          : Math.max(0, Math.floor(currentTime))
        const progressPercent = ended
          ? 100
          : computeVideoProgressPercent(currentTime, duration)
        onProgressRef.current({
          currentSeconds,
          durationSeconds,
          progressPercent,
          ended,
        })
      } catch {
        // Ignore teardown race conditions
      }
    }

    void loadYouTubeIframeApi()
      .then((YT) => {
        if (cancelled || !hostEl) return

        const mountEl = document.createElement('div')
        mountEl.style.width = '100%'
        mountEl.style.height = '100%'
        hostEl.replaceChildren(mountEl)

        const playerVars: Record<string, string | number> = {
          rel: 0,
          playsinline: 1,
          enablejsapi: 1,
        }

        if (typeof window !== 'undefined' && /^https?:\/\//i.test(window.location.origin)) {
          playerVars.origin = window.location.origin
        }

        if (safeStart > 0) {
          playerVars.start = safeStart
        }

        const player = new YT.Player(mountEl, {
          host: 'https://www.youtube-nocookie.com',
          width: '100%',
          height: '100%',
          videoId: validId,
          playerVars,
          events: {
            onReady: (event) => {
              if (cancelled) return
              const duration = reportDurationIfAvailable(event.target)
              if (
                !preview &&
                safeStart > 0 &&
                duration > 10 &&
                safeStart >= duration - 5
              ) {
                try {
                  event.target.seekTo(0, true)
                } catch {
                  // Ignore seek errors
                }
              }
            },
            onStateChange: (event) => {
              if (cancelled) return
              reportDurationIfAvailable(event.target)

              if (event.data === YT.PlayerState.PLAYING) {
                clearPolling()
                intervalRef.current = window.setInterval(() => {
                  emitProgress(event.target, false)
                }, PROGRESS_POLL_INTERVAL_MS)
              } else if (event.data === YT.PlayerState.PAUSED) {
                clearPolling()
                emitProgress(event.target, false)
              } else if (event.data === YT.PlayerState.ENDED) {
                clearPolling()
                emitProgress(event.target, true)
              }
            },
            onError: (event) => {
              if (cancelled) return
              clearPolling()
              setErrorMessage(getYouTubeErrorMessage(event.data))
            },
          },
        })

        playerRef.current = player
      })
      .catch((err: unknown) => {
        if (cancelled) return
        setErrorMessage(
          err instanceof Error
            ? err.message
            : 'Não foi possível carregar o player do YouTube.',
        )
      })

    return () => {
      cancelled = true
      clearPolling()
      const player = playerRef.current
      playerRef.current = null
      if (player) {
        try {
          const currentTime = player.getCurrentTime?.() ?? 0
          if (!preview && currentTime > 0) {
            emitProgress(player, false)
          }
          player.destroy()
        } catch {
          // Ignore destroy errors
        }
      }
      hostEl?.replaceChildren()
    }
  }, [validId, preview, retryKey])

  if (errorMessage) {
    return (
      <div
        className={cn(
          'flex min-h-[220px] flex-col items-center justify-center gap-3 rounded-xl border border-border bg-muted/40 p-6 text-center',
          className,
        )}
      >
        <AlertCircle className="h-8 w-8 text-amber-600" />
        <div className="space-y-1 max-w-md">
          <p className="text-sm font-medium text-foreground">Vídeo indisponível</p>
          <p className="text-xs text-muted-foreground leading-relaxed">{errorMessage}</p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="rounded-full"
          onClick={() => setRetryKey((k) => k + 1)}
        >
          <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
          Tentar novamente
        </Button>
      </div>
    )
  }

  // Strictly no overlays on top of the YouTube player per YouTube API Terms of Service.
  return (
    <div
      className={cn(
        'aspect-video w-full min-h-[200px] overflow-hidden rounded-xl border border-border bg-black',
        className,
      )}
      aria-label={title ? `Vídeo: ${title}` : 'Player de vídeo do YouTube'}
    >
      <div ref={hostRef} className="h-full w-full" />
    </div>
  )
}
