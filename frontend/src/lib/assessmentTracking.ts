import {
  businessDaysRemainingUntil,
  resolveFamilyResponseDeadline,
} from '@/lib/businessDays'

export type AssessmentTrackingOutcome =
  | 'awaiting_send'
  | 'in_review'
  | 'accepted'
  | 'declined'
  | 'expired'
  | 'cancelled'

export type TrackingStepState =
  | 'locked'
  | 'done'
  | 'current'
  | 'declined'
  | 'expired'
  | 'cancelled'

export type AssessmentTrackingInput = {
  status: string
  familyResponse?: string | null
  respondedAt?: string | null
  proposalSentAt?: string | null
  responseDeadlineAt?: string | null
  patientCareStatus?: string | null
}

const CANCELLED_CARE_STATUSES = new Set(['CANCELADO', 'OBITO'])

export function resolveAssessmentTrackingOutcome(
  input: AssessmentTrackingInput,
  now: Date = new Date(),
): AssessmentTrackingOutcome {
  if (input.status === 'respondida_nao' || input.familyResponse === 'NAO') {
    return 'declined'
  }

  if (input.status === 'respondida_sim' || input.familyResponse === 'SIM') {
    return 'accepted'
  }

  if (input.patientCareStatus && CANCELLED_CARE_STATUSES.has(input.patientCareStatus)) {
    return 'cancelled'
  }

  if (input.status === 'vencida') {
    return 'expired'
  }

  if (input.status === 'proposta_enviada' || input.status === 'em_analise') {
    const deadline = resolveFamilyResponseDeadline({
      responseDeadlineAt: input.responseDeadlineAt,
      proposalSentAt: input.proposalSentAt,
    })
    if (deadline && businessDaysRemainingUntil(deadline, now) <= 0) {
      return 'expired'
    }
    return 'in_review'
  }

  return 'awaiting_send'
}

export function resolveTrackingStepStates(
  input: AssessmentTrackingInput,
  now: Date = new Date(),
): [TrackingStepState, TrackingStepState, TrackingStepState, TrackingStepState] {
  const outcome = resolveAssessmentTrackingOutcome(input, now)

  if (outcome === 'awaiting_send') {
    return ['current', 'locked', 'locked', 'locked']
  }

  if (outcome === 'in_review') {
    return ['done', 'done', 'current', 'locked']
  }

  if (outcome === 'accepted') {
    return ['done', 'done', 'done', 'done']
  }

  if (outcome === 'declined') {
    return ['done', 'done', 'done', 'declined']
  }

  if (outcome === 'expired') {
    return ['done', 'done', 'done', 'expired']
  }

  // cancelled
  const proposalWasSent =
    Boolean(input.proposalSentAt) ||
    input.status === 'proposta_enviada' ||
    input.status === 'em_analise'
  return ['done', proposalWasSent ? 'done' : 'locked', 'locked', 'cancelled']
}

export function getTrackingCardSubtitle(outcome: AssessmentTrackingOutcome): string {
  switch (outcome) {
    case 'accepted':
      return 'Proposta aceita pela família.'
    case 'declined':
      return 'Proposta encerrada — a família optou por não iniciar o tratamento.'
    case 'expired':
      return 'Prazo de resposta encerrado sem retorno da família.'
    case 'cancelled':
      return 'Atendimento encerrado — não há resposta pendente.'
    default:
      return 'Acompanhe até a família responder SIM ou NÃO à proposta de tratamento.'
  }
}
