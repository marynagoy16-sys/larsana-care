import { useCallback, useEffect, useRef } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { LarsanaPillContentPlayer } from '@/components/larsanapill/LarsanaPillContentPlayer'
import type { VideoProgressUpdate } from '@/components/academy/YouTubeLessonPlayer'
import {
  getContentById,
  getContentProgress,
  getPrimaryPatientId,
  saveContentProgress,
} from '@/services/larsanapill'
import type { LarsanaPillWeeklyPlanDay } from '@/types/academy'

interface WeeklyPlanDayPanelProps {
  day: LarsanaPillWeeklyPlanDay
  completing?: boolean
  onComplete: () => void
}

export function WeeklyPlanDayPanel({ day, completing, onComplete }: WeeklyPlanDayPanelProps) {
  const maxPercentRef = useRef(0)

  const { data: patientId } = useQuery({
    queryKey: ['paciente', 'patient-id'],
    queryFn: getPrimaryPatientId,
  })

  const { data: linkedContent, isLoading } = useQuery({
    queryKey: ['paciente', 'larsanapill', 'plan-day-content', day.content_id],
    queryFn: () => getContentById(day.content_id!),
    enabled: Boolean(day.content_id),
  })

  const { data: contentProgress } = useQuery({
    queryKey: ['paciente', 'larsanapill', 'content-progress', patientId, day.content_id],
    queryFn: () => getContentProgress(patientId!, day.content_id!),
    enabled: Boolean(patientId && day.content_id),
  })

  useEffect(() => {
    maxPercentRef.current = contentProgress?.progress_percent ?? 0
  }, [day.content_id, contentProgress?.progress_percent])

  const handleVideoProgress = useCallback(
    (update: VideoProgressUpdate) => {
      if (!patientId || !day.content_id) return
      const nextPercent = Math.max(maxPercentRef.current, update.progressPercent)
      maxPercentRef.current = nextPercent
      void saveContentProgress(patientId, day.content_id, nextPercent, update.currentSeconds).catch(() => {
        // Silent background progress sync failure.
      })
    },
    [patientId, day.content_id],
  )

  if (day.content_id) {
    if (isLoading) return <p className="text-sm text-muted-foreground">Carregando exercício…</p>
    if (linkedContent) {
      return (
        <LarsanaPillContentPlayer
          content={linkedContent}
          completing={completing}
          isCompleted={Boolean(contentProgress?.completed_at)}
          initialPositionSeconds={contentProgress?.last_position_seconds ?? 0}
          initialProgressPercent={contentProgress?.progress_percent ?? 0}
          onVideoProgress={handleVideoProgress}
          onComplete={onComplete}
        />
      )
    }
  }

  return (
    <div className="space-y-4">
      {day.instructions ? (
        <Card>
          <CardContent className="p-4">
            <p className="whitespace-pre-wrap text-sm leading-relaxed">{day.instructions}</p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-4 text-sm text-muted-foreground">
            Conteúdo deste dia em preparação. Consulte seu fisioterapeuta.
          </CardContent>
        </Card>
      )}
      <div className="flex justify-end">
        <Button size="lg" className="min-h-12 rounded-full px-8" onClick={onComplete} disabled={completing}>
          {completing ? 'Salvando…' : 'Marcar dia como concluído'}
        </Button>
      </div>
    </div>
  )
}
