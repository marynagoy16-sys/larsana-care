export function cycleTherapyTotal(cycleNumber: number, sessionCount: number): number {
  if (cycleNumber === 1) {
    return Math.max(sessionCount - 1, 1)
  }
  return sessionCount
}

export function cycleTherapyProgress(
  cycleNumber: number,
  sessionCount: number,
  completedTherapies: number,
) {
  const total = cycleTherapyTotal(cycleNumber, sessionCount)
  return { done: Math.min(Math.max(completedTherapies, 0), total), total }
}

export function cycleCompositionLabel(cycleNumber: number, sessionCount: number): string {
  if (cycleNumber === 1) {
    const therapies = cycleTherapyTotal(cycleNumber, sessionCount)
    return `1 avaliação + ${therapies} terapia${therapies === 1 ? '' : 's'}`
  }
  return `${sessionCount} terapia${sessionCount === 1 ? '' : 's'}`
}

export function sessionDisplayLabel(
  cycleNumber: number,
  sessionNumber: number,
  isAssessment = false,
) {
  if (isAssessment || (cycleNumber === 1 && sessionNumber === 1)) return 'Avaliação inicial'
  if (cycleNumber === 1) return `Terapia ${Math.max(sessionNumber - 1, 1)}`
  return `Terapia ${sessionNumber}`
}

export type CycleSessionStartInfo = {
  is_assessment_session?: boolean | null
  isAssessment?: boolean | null
  status: string
  check_in_at?: string | null
}

const STARTED_THERAPY_STATUSES = new Set([
  'realizada',
  'falta',
  'cancelada_sem_justificativa',
])

/**
 * Indica se alguma terapia (excluindo a avaliação inicial) já foi iniciada no ciclo.
 * Espelha `public.cycle_has_first_therapy_started(uuid)` no banco.
 */
export function hasCycleStartedFirstTherapy(
  sessions: ReadonlyArray<CycleSessionStartInfo> | null | undefined,
): boolean {
  if (!sessions?.length) return false
  return sessions.some((session) => {
    const isAssessment = Boolean(session.is_assessment_session ?? session.isAssessment)
    if (isAssessment) return false
    return Boolean(session.check_in_at) || STARTED_THERAPY_STATUSES.has(session.status)
  })
}
