import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ContentLessonExperience } from '@/components/content-experience/ContentLessonExperience'
import { ContentLessonPanel } from '@/components/content-experience/ContentLessonPanel'
import { ContentLessonSkeleton } from '@/components/content-experience/ContentLessonSkeleton'
import { ContentPlayerLayout } from '@/components/content-experience/ContentPlayerLayout'
import { AcademyLessonPlayer } from '@/components/academy/AcademyLessonPlayer'
import type { VideoProgressUpdate } from '@/components/academy/YouTubeLessonPlayer'
import {
  getCoursePlayerContext,
  getLessonById,
  getLessonProgress,
  getProfessionalId,
  getPublishedCourses,
  markLessonComplete,
  saveLessonProgress,
} from '@/services/academy'

export function AcademyLessonPage() {
  const { lessonId } = useParams<{ lessonId: string }>()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [completing, setCompleting] = useState(false)
  const maxPercentRef = useRef(0)

  const { data: courses } = useQuery({ queryKey: ['pp', 'academy', 'courses'], queryFn: getPublishedCourses })
  const course = courses?.[0]

  const { data: professionalId } = useQuery({ queryKey: ['pp', 'professional-id'], queryFn: getProfessionalId })

  const { data: playerContext, isLoading: loadingContext } = useQuery({
    queryKey: ['pp', 'academy', 'player-context', course?.id, professionalId],
    queryFn: () => getCoursePlayerContext(course!.id, professionalId!),
    enabled: Boolean(course?.id && professionalId),
  })

  const { data: lesson, isLoading: loadingLesson } = useQuery({
    queryKey: ['pp', 'academy', 'lesson', lessonId],
    queryFn: () => getLessonById(lessonId!),
    enabled: Boolean(lessonId),
  })

  const enrollmentId = playerContext?.enrollment.id

  const { data: lessonProgress, isLoading: loadingProgress } = useQuery({
    queryKey: ['pp', 'academy', 'lesson-progress', enrollmentId, lessonId],
    queryFn: () => getLessonProgress(enrollmentId!, lessonId!),
    enabled: Boolean(enrollmentId && lessonId),
    refetchOnWindowFocus: false,
  })

  useEffect(() => {
    maxPercentRef.current = lessonProgress?.progress_percent ?? 0
  }, [lessonId, lessonProgress?.progress_percent])

  const handleVideoProgress = useCallback(
    (update: VideoProgressUpdate) => {
      if (!enrollmentId || !lessonId) return
      const nextPercent = Math.max(maxPercentRef.current, update.progressPercent)
      maxPercentRef.current = nextPercent
      void saveLessonProgress(enrollmentId, lessonId, nextPercent, update.currentSeconds).catch(() => {
        // Silent background progress sync failure; retried on next tick/pause.
      })
    },
    [enrollmentId, lessonId],
  )

  const completeMutation = useMutation({
    mutationFn: async (lastPositionSeconds?: number) => {
      if (!enrollmentId || !lessonId) return
      setCompleting(true)
      await markLessonComplete(
        enrollmentId,
        lessonId,
        lastPositionSeconds ?? lessonProgress?.last_position_seconds ?? 0,
      )
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pp', 'academy'] })
    },
    onSettled: () => setCompleting(false),
  })

  const handleSelectItem = useCallback(
    (nextLessonId: string) => {
      navigate(`/profissional/academy/aulas/${nextLessonId}`)
    },
    [navigate],
  )

  const isLoading = loadingContext || loadingLesson || (Boolean(enrollmentId) && loadingProgress)

  if (!isLoading && (!lesson || !playerContext || !lessonId)) {
    return <p className="p-6 text-sm text-muted-foreground">Aula não encontrada.</p>
  }

  const isCompleted = Boolean(lessonId && playerContext?.completedItemIds.has(lessonId))

  return (
    <ContentPlayerLayout
      backHref="/profissional/academy"
      backLabel="Voltar à Academy"
      isLoading={isLoading}
      skeleton={<ContentLessonSkeleton />}
    >
      {lesson && playerContext && (
        <ContentLessonExperience
          title={playerContext.course.title}
          groups={playerContext.groups}
          flatItems={playerContext.flatItems}
          activeItemId={lessonId!}
          onSelectItem={handleSelectItem}
          completedItemIds={playerContext.completedItemIds}
        >
          <ContentLessonPanel title={lesson.title} description={lesson.description}>
            <AcademyLessonPlayer
              lesson={lesson}
              completing={completing || completeMutation.isPending}
              isCompleted={isCompleted}
              initialPositionSeconds={lessonProgress?.last_position_seconds ?? 0}
              initialProgressPercent={lessonProgress?.progress_percent ?? 0}
              onVideoProgress={handleVideoProgress}
              onComplete={(pos) => completeMutation.mutate(pos)}
            />
          </ContentLessonPanel>
        </ContentLessonExperience>
      )}
    </ContentPlayerLayout>
  )
}
