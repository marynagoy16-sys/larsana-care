import { useEffect, useState } from 'react'
import { CheckCircle2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ExerciseStepPlayer } from '@/components/academy/ExerciseStepPlayer'
import { SignedPdfCard, SignedVideoPlayer } from '@/components/academy/SignedStorageMedia'
import {
  YouTubeLessonPlayer,
  type VideoProgressUpdate,
} from '@/components/academy/YouTubeLessonPlayer'
import { parseExerciseSteps } from '@/services/larsanapill'
import type { LarsanaPillContent } from '@/types/academy'

interface LarsanaPillContentPlayerProps {
  content: LarsanaPillContent
  completing?: boolean
  onComplete: (lastPositionSeconds?: number) => void
  preview?: boolean
  isCompleted?: boolean
  initialPositionSeconds?: number
  initialProgressPercent?: number
  onVideoProgress?: (update: VideoProgressUpdate) => void
}

export function LarsanaPillContentPlayer({
  content,
  completing,
  onComplete,
  preview = false,
  isCompleted = false,
  initialPositionSeconds = 0,
  initialProgressPercent = 0,
  onVideoProgress,
}: LarsanaPillContentPlayerProps) {
  const [watchedPercent, setWatchedPercent] = useState(initialProgressPercent)
  const [lastPositionSeconds, setLastPositionSeconds] = useState(initialPositionSeconds)

  useEffect(() => {
    setWatchedPercent(initialProgressPercent)
    setLastPositionSeconds(initialPositionSeconds)
  }, [content.id, initialProgressPercent, initialPositionSeconds])

  const exerciseSteps = content.content_type === 'exercise_steps' ? parseExerciseSteps(content.metadata) : []

  const handleVideoProgress = (update: VideoProgressUpdate) => {
    setLastPositionSeconds(update.currentSeconds)
    setWatchedPercent((prev) => Math.max(prev, update.progressPercent))
    onVideoProgress?.(update)
  }

  const isYouTubeVideo =
    content.content_type === 'video' &&
    content.video_provider === 'youtube' &&
    Boolean(content.video_external_id)

  const isStorageVideo =
    content.content_type === 'video' &&
    !isYouTubeVideo &&
    Boolean(content.storage_path)

  return (
    <div className="space-y-4">
      {isYouTubeVideo && (
        <YouTubeLessonPlayer
          videoId={content.video_external_id!}
          title={content.title}
          initialPositionSeconds={initialPositionSeconds}
          knownDurationSeconds={content.duration_seconds}
          onProgress={preview ? undefined : handleVideoProgress}
          preview={preview}
          className="rounded-2xl shadow-lg"
        />
      )}

      {isStorageVideo && (
        <SignedVideoPlayer
          storagePath={content.storage_path!}
          initialPositionSeconds={initialPositionSeconds}
          knownDurationSeconds={content.duration_seconds}
          onProgress={preview ? undefined : handleVideoProgress}
          preview={preview}
          className="rounded-2xl shadow-lg"
        />
      )}

      {content.content_type === 'video' && !isYouTubeVideo && !isStorageVideo && (
        <Card>
          <CardContent className="p-6 text-center text-sm text-muted-foreground">
            Vídeo em preparação.
          </CardContent>
        </Card>
      )}

      {(content.content_type === 'pdf' || content.content_type === 'ebook') && content.storage_path && (
        <SignedPdfCard
          storagePath={content.storage_path}
          label={content.content_type === 'ebook' ? 'Abrir e-book (PDF)' : 'Abrir documento PDF'}
        />
      )}

      {content.content_type === 'richtext' && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">{content.title}</CardTitle>
          </CardHeader>
          <CardContent>
            {content.content ? (
              <div
                className="prose prose-base max-w-none text-foreground"
                dangerouslySetInnerHTML={{ __html: content.content }}
              />
            ) : (
              <p className="text-muted-foreground">Conteúdo em preparação.</p>
            )}
          </CardContent>
        </Card>
      )}

      {content.content_type === 'exercise_steps' && (
        <ExerciseStepPlayer steps={exerciseSteps} onComplete={preview ? () => undefined : () => onComplete()} />
      )}

      {!preview && content.content_type === 'video' && (watchedPercent > 0 || isCompleted) && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Progresso do vídeo</span>
            <span className="font-medium text-foreground">
              {isCompleted ? 100 : watchedPercent}%
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary transition-all duration-300"
              style={{ width: `${isCompleted ? 100 : watchedPercent}%` }}
            />
          </div>
        </div>
      )}

      {!preview && content.content_type !== 'exercise_steps' && (
        <div className="flex items-center justify-between gap-3">
          {isCompleted ? (
            <span className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700">
              <CheckCircle2 className="h-4 w-4" />
              Conteúdo concluído
            </span>
          ) : (
            <span />
          )}
          <Button
            size="lg"
            className="min-h-12 rounded-full px-8"
            onClick={() => onComplete(lastPositionSeconds)}
            disabled={completing}
          >
            {completing ? 'Salvando…' : isCompleted ? 'Concluído' : 'Marcar como concluído'}
          </Button>
        </div>
      )}
    </div>
  )
}
