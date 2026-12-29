import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ContentLessonExperience } from '@/components/content-experience/ContentLessonExperience'
import { ContentLessonPanel } from '@/components/content-experience/ContentLessonPanel'
import { ContentLessonSkeleton } from '@/components/content-experience/ContentLessonSkeleton'
import { ContentPlayerLayout } from '@/components/content-experience/ContentPlayerLayout'
import { LarsanaPillContentPlayer } from '@/components/larsanapill/LarsanaPillContentPlayer'
import type { VideoProgressUpdate } from '@/components/academy/YouTubeLessonPlayer'
import {
  getCategoryPlayerContext,
  getContentById,
  getContentProgress,
  getPrimaryPatientId,
  markContentComplete,
  saveContentProgress,
} from '@/services/larsanapill'

export function LarsanaPillContentPage() {
  const { slug, id } = useParams<{ slug: string; id: string }>()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [completing, setCompleting] = useState(false)
  const maxPercentRef = useRef(0)

  const { data: patientId } = useQuery({
    queryKey: ['paciente', 'patient-id'],
    queryFn: getPrimaryPatientId,
  })

  const { data: content, isLoading: loadingContent } = useQuery({
    queryKey: ['paciente', 'larsanapill', 'content', id],
    queryFn: () => getContentById(id!),
    enabled: Boolean(id),
  })

  const { data: playerContext, isLoading: loadingContext } = useQuery({
    queryKey: ['paciente', 'larsanapill', 'player-context', slug, patientId],
    queryFn: () => getCategoryPlayerContext(slug!, patientId!),
    enabled: Boolean(slug && patientId),
  })

  const { data: contentProgress, isLoading: loadingProgress } = useQuery({
    queryKey: ['paciente', 'larsanapill', 'content-progress', patientId, id],
    queryFn: () => getContentProgress(patientId!, id!),
    enabled: Boolean(patientId && id),
    refetchOnWindowFocus: false,
  })

  useEffect(() => {
    maxPercentRef.current = contentProgress?.progress_percent ?? 0
  }, [id, contentProgress?.progress_percent])

  const handleVideoProgress = useCallback(
    (update: VideoProgressUpdate) => {
      if (!patientId || !id) return
      const nextPercent = Math.max(maxPercentRef.current, update.progressPercent)
      maxPercentRef.current = nextPercent
      void saveContentProgress(patientId, id, nextPercent, update.currentSeconds).catch(() => {
        // Silent background progress sync failure.
      })
    },
    [patientId, id],
  )

  const completeMutation = useMutation({
    mutationFn: async (lastPositionSeconds?: number) => {
      if (!patientId || !id) return
      setCompleting(true)
      await markContentComplete(
        patientId,
        id,
        lastPositionSeconds ?? contentProgress?.last_position_seconds ?? 0,
      )
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['paciente', 'larsanapill'] })
    },
    onSettled: () => setCompleting(false),
  })

  const handleSelectItem = useCallback(
    (contentId: string) => {
      navigate(`/paciente/larsanapill/categoria/${slug}/conteudo/${contentId}`)
    },
    [navigate, slug],
  )

  const isLoading = loadingContent || loadingContext || (Boolean(patientId) && loadingProgress)

  if (!isLoading && (!content || !playerContext || !slug || !id)) {
    return <p className="p-6 text-sm text-muted-foreground">Conteúdo não encontrado.</p>
  }

  const isCompleted = Boolean(id && playerContext?.completedItemIds.has(id))

  return (
    <ContentPlayerLayout
      backHref="/paciente/larsanapill"
      backLabel="Voltar ao LarsanaPill"
      isLoading={isLoading}
      skeleton={<ContentLessonSkeleton />}
    >
      {content && playerContext && id && (
        <ContentLessonExperience
          title={playerContext.category.title}
          groups={playerContext.groups}
          flatItems={playerContext.flatItems}
          activeItemId={id}
          onSelectItem={handleSelectItem}
          completedItemIds={playerContext.completedItemIds}
        >
          <ContentLessonPanel title={content.title} description={content.description}>
            <LarsanaPillContentPlayer
              content={content}
              completing={completing || completeMutation.isPending}
              isCompleted={isCompleted}
              initialPositionSeconds={contentProgress?.last_position_seconds ?? 0}
              initialProgressPercent={contentProgress?.progress_percent ?? 0}
              onVideoProgress={handleVideoProgress}
              onComplete={(pos) => completeMutation.mutate(pos)}
            />
          </ContentLessonPanel>
        </ContentLessonExperience>
      )}
    </ContentPlayerLayout>
  )
}
