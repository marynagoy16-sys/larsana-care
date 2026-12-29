import { useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { AlertCircle, ExternalLink, FileText, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { openExternalUrl } from '@/lib/native'
import {
  computeVideoProgressPercent,
  resolveResumePositionSeconds,
} from '@/lib/youtube'
import {
  getAcademyMediaSignedUrl,
  getAcademyStorageFileName,
} from '@/services/academyMedia'
import type { VideoProgressUpdate } from '@/components/academy/YouTubeLessonPlayer'
import { cn } from '@/lib/utils'

const PROGRESS_THROTTLE_MS = 15_000

interface SignedVideoPlayerProps {
  storagePath: string
  initialPositionSeconds?: number
  knownDurationSeconds?: number | null
  onProgress?: (update: VideoProgressUpdate) => void
  preview?: boolean
  className?: string
}

export function SignedVideoPlayer({
  storagePath,
  initialPositionSeconds = 0,
  knownDurationSeconds,
  onProgress,
  preview = false,
  className,
}: SignedVideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const resumedRef = useRef(false)
  const lastEmitAtRef = useRef(0)

  const { data: signedUrl, isLoading, error } = useQuery({
    queryKey: ['academy-media-signed-url', storagePath],
    queryFn: () => getAcademyMediaSignedUrl(storagePath),
    staleTime: 45 * 60 * 1000,
    gcTime: 50 * 60 * 1000,
    retry: 1,
  })

  const emitProgress = (ended: boolean) => {
    if (preview || !onProgress || !videoRef.current) return
    const el = videoRef.current
    const duration = el.duration
    const currentTime = el.currentTime
    if (!ended && (!Number.isFinite(duration) || duration <= 0)) return
    const durationSeconds = Number.isFinite(duration) ? Math.max(0, Math.round(duration)) : 0
    const currentSeconds = ended ? durationSeconds : Math.max(0, Math.floor(currentTime))
    const progressPercent = ended ? 100 : computeVideoProgressPercent(currentTime, duration)
    lastEmitAtRef.current = Date.now()
    onProgress({
      currentSeconds,
      durationSeconds,
      progressPercent,
      ended,
    })
  }

  if (isLoading) {
    return (
      <div
        className={cn(
          'flex aspect-video w-full items-center justify-center rounded-xl border border-border bg-muted/40',
          className,
        )}
      >
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (error || !signedUrl) {
    return (
      <div
        className={cn(
          'flex min-h-[200px] flex-col items-center justify-center gap-2 rounded-xl border border-border bg-muted/40 p-6 text-center',
          className,
        )}
      >
        <AlertCircle className="h-7 w-7 text-amber-600" />
        <p className="text-sm font-medium text-foreground">Não foi possível carregar o vídeo.</p>
      </div>
    )
  }

  return (
    <div
      className={cn(
        'aspect-video w-full overflow-hidden rounded-xl border border-border bg-black',
        className,
      )}
    >
      <video
        ref={videoRef}
        controls
        playsInline
        className="h-full w-full"
        src={signedUrl}
        onLoadedMetadata={() => {
          if (preview || resumedRef.current || !videoRef.current) return
          resumedRef.current = true
          const duration = videoRef.current.duration || knownDurationSeconds
          const resumeAt = resolveResumePositionSeconds(initialPositionSeconds, duration)
          if (resumeAt > 0) {
            videoRef.current.currentTime = resumeAt
          }
        }}
        onTimeUpdate={() => {
          if (preview || !onProgress) return
          if (Date.now() - lastEmitAtRef.current >= PROGRESS_THROTTLE_MS) {
            emitProgress(false)
          }
        }}
        onPause={() => emitProgress(false)}
        onEnded={() => emitProgress(true)}
      >
        <track kind="captions" />
      </video>
    </div>
  )
}

interface SignedPdfCardProps {
  storagePath: string
  label?: string
}

export function SignedPdfCard({ storagePath, label = 'Abrir PDF' }: SignedPdfCardProps) {
  const [opening, setOpening] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fileName = getAcademyStorageFileName(storagePath)

  const handleOpen = async () => {
    setOpening(true)
    setError(null)
    try {
      const signedUrl = await getAcademyMediaSignedUrl(storagePath)
      await openExternalUrl(signedUrl)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível abrir o documento.')
    } finally {
      setOpening(false)
    }
  }

  return (
    <Card>
      <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <FileText className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium text-foreground truncate">
              {fileName || 'Material de apoio (PDF)'}
            </p>
            <p className="text-xs text-muted-foreground">Link seguro temporário gerado ao abrir</p>
          </div>
        </div>
        <div className="flex flex-col items-start sm:items-end gap-1 shrink-0">
          <Button
            type="button"
            variant="outline"
            className="rounded-full"
            disabled={opening}
            onClick={() => void handleOpen()}
          >
            {opening ? (
              <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
            ) : (
              <ExternalLink className="mr-1.5 h-4 w-4" />
            )}
            {opening ? 'Abrindo…' : label}
          </Button>
          {error && <p className="text-xs text-destructive">{error}</p>}
        </div>
      </CardContent>
    </Card>
  )
}
