import { useEffect, useState } from 'react'
import { CheckCircle2 } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { ExerciseStepPlayer } from '@/components/academy/ExerciseStepPlayer'
import { SignedPdfCard, SignedVideoPlayer } from '@/components/academy/SignedStorageMedia'
import {
  YouTubeLessonPlayer,
  type VideoProgressUpdate,
} from '@/components/academy/YouTubeLessonPlayer'
import { parseExerciseSteps } from '@/services/larsanapill'
import type { AcademyLesson } from '@/types/academy'

interface AcademyLessonPlayerProps {
  lesson: AcademyLesson
  onComplete: (lastPositionSeconds?: number) => void
  completing?: boolean
  isCompleted?: boolean
  initialPositionSeconds?: number
  initialProgressPercent?: number
  onVideoProgress?: (update: VideoProgressUpdate) => void
}

interface QuizQuestion {
  question: string
  options: string[]
  correctIndex: number
}

function parseQuizQuestions(metadata: Record<string, unknown>): QuizQuestion[] {
  const questions = metadata.questions
  if (!Array.isArray(questions)) return []
  return questions
    .filter((q): q is Record<string, unknown> => typeof q === 'object' && q !== null)
    .map((q) => ({
      question: String(q.question ?? ''),
      options: Array.isArray(q.options) ? q.options.map(String) : [],
      correctIndex: Number(q.correctIndex ?? 0),
    }))
}

function AcademyQuizPlayer({
  questions,
  onComplete,
  completing,
}: {
  questions: QuizQuestion[]
  onComplete: (score: number) => void
  completing?: boolean
}) {
  const [answers, setAnswers] = useState<Record<number, number>>({})
  const [submitted, setSubmitted] = useState(false)

  const score =
    questions.length > 0
      ? Math.round(
          (questions.filter((q, i) => answers[i] === q.correctIndex).length / questions.length) * 100,
        )
      : 0

  const passed = score >= 70

  return (
    <div className="space-y-4">
      {questions.map((q, qi) => (
        <Card key={qi}>
          <CardHeader>
            <CardTitle className="text-base">{q.question}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {q.options.map((opt, oi) => (
              <button
                key={oi}
                type="button"
                disabled={submitted}
                className={`w-full rounded-lg border p-3 text-left text-sm transition ${
                  answers[qi] === oi ? 'border-primary bg-primary/5' : 'border-border hover:bg-muted'
                }`}
                onClick={() => setAnswers((a) => ({ ...a, [qi]: oi }))}
              >
                {opt}
              </button>
            ))}
          </CardContent>
        </Card>
      ))}

      {!submitted ? (
        <Button
          className="rounded-full"
          disabled={Object.keys(answers).length < questions.length}
          onClick={() => setSubmitted(true)}
        >
          Enviar respostas
        </Button>
      ) : (
        <div className="space-y-3">
          <p className="text-sm font-medium">
            Resultado: {score}% {passed ? '— Aprovado' : '— Refaça o quiz'}
          </p>
          {passed && (
            <Button className="rounded-full" onClick={() => onComplete(score)} disabled={completing}>
              {completing ? 'Salvando…' : 'Concluir aula'}
            </Button>
          )}
        </div>
      )}
    </div>
  )
}

export function AcademyLessonPlayer({
  lesson,
  onComplete,
  completing,
  isCompleted = false,
  initialPositionSeconds = 0,
  initialProgressPercent = 0,
  onVideoProgress,
}: AcademyLessonPlayerProps) {
  const [watchedPercent, setWatchedPercent] = useState(initialProgressPercent)
  const [lastPositionSeconds, setLastPositionSeconds] = useState(initialPositionSeconds)

  useEffect(() => {
    setWatchedPercent(initialProgressPercent)
    setLastPositionSeconds(initialPositionSeconds)
  }, [lesson.id, initialProgressPercent, initialPositionSeconds])

  const exerciseSteps = lesson.content_type === 'exercise_steps' ? parseExerciseSteps(lesson.metadata) : []
  const quizQuestions = lesson.content_type === 'quiz' ? parseQuizQuestions(lesson.metadata) : []

  if (lesson.content_type === 'exercise_steps') {
    return <ExerciseStepPlayer steps={exerciseSteps} onComplete={() => onComplete()} />
  }

  if (lesson.content_type === 'quiz') {
    return (
      <AcademyQuizPlayer
        questions={quizQuestions}
        completing={completing}
        onComplete={() => onComplete()}
      />
    )
  }

  const handleVideoProgress = (update: VideoProgressUpdate) => {
    setLastPositionSeconds(update.currentSeconds)
    setWatchedPercent((prev) => Math.max(prev, update.progressPercent))
    onVideoProgress?.(update)
  }

  const isYouTubeVideo =
    lesson.content_type === 'video' &&
    lesson.video_provider === 'youtube' &&
    Boolean(lesson.video_external_id)

  const isStorageVideo =
    lesson.content_type === 'video' &&
    !isYouTubeVideo &&
    Boolean(lesson.storage_path)

  const isPdfOrEbook =
    (lesson.content_type === 'pdf' || lesson.content_type === 'ebook') &&
    Boolean(lesson.storage_path)

  return (
    <div className="space-y-4">
      {isYouTubeVideo ? (
        <YouTubeLessonPlayer
          videoId={lesson.video_external_id!}
          title={lesson.title}
          initialPositionSeconds={initialPositionSeconds}
          knownDurationSeconds={lesson.duration_seconds}
          onProgress={handleVideoProgress}
        />
      ) : isStorageVideo ? (
        <SignedVideoPlayer
          storagePath={lesson.storage_path!}
          initialPositionSeconds={initialPositionSeconds}
          knownDurationSeconds={lesson.duration_seconds}
          onProgress={handleVideoProgress}
        />
      ) : isPdfOrEbook ? (
        <SignedPdfCard
          storagePath={lesson.storage_path!}
          label={lesson.content_type === 'ebook' ? 'Abrir e-book (PDF)' : 'Abrir PDF'}
        />
      ) : lesson.content_type === 'video' ? (
        <Card>
          <CardContent className="p-6 text-center text-sm text-muted-foreground">
            Vídeo em preparação.
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{lesson.title}</CardTitle>
          </CardHeader>
          <CardContent>
            {lesson.content ? (
              <div className="prose prose-sm max-w-none text-foreground" dangerouslySetInnerHTML={{ __html: lesson.content }} />
            ) : (
              <p className="text-sm text-muted-foreground">Conteúdo em preparação.</p>
            )}
          </CardContent>
        </Card>
      )}

      {lesson.content_type === 'video' && (watchedPercent > 0 || isCompleted) && (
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

      <div className="flex items-center justify-between gap-3">
        {isCompleted ? (
          <span className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700">
            <CheckCircle2 className="h-4 w-4" />
            Aula concluída
          </span>
        ) : (
          <span />
        )}
        <Button
          className="rounded-full"
          onClick={() => onComplete(lastPositionSeconds)}
          disabled={completing}
        >
          {completing ? 'Salvando…' : isCompleted ? 'Concluída' : 'Marcar como concluída'}
        </Button>
      </div>
    </div>
  )
}
