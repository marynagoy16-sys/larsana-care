import { CheckCircle2, Circle, CircleDot, Clock, XCircle } from 'lucide-react'
import { cn } from '@/lib/utils'
import { patientLevelLabels, proposedSessionCountLabels } from '@/constants/labels'
import { formatCurrency, formatDate } from '@/lib/formatters'
import { businessDaysRemainingUntil, resolveFamilyResponseDeadline } from '@/lib/businessDays'
import {
  resolveAssessmentTrackingOutcome,
  resolveTrackingStepStates,
  type AssessmentTrackingOutcome,
  type TrackingStepState,
} from '@/lib/assessmentTracking'

const TRACKING_STEPS = [
  { key: 'avaliacao_feita', label: 'Avaliação feita' },
  { key: 'proposta_enviada', label: 'Proposta enviada' },
  { key: 'em_analise', label: 'Em análise (5 dias)' },
  { key: 'resposta', label: 'Resposta da família' },
] as const

export type AssessmentTrackingData = {
  status: string
  createdAt: string
  proposalSentAt?: string | null
  responseDeadlineAt?: string | null
  familyResponse?: string | null
  respondedAt?: string | null
  patientCareStatus?: string | null
  proposedSessionCount?: number
  proposedPatientLevel?: string
  totalAmountCents?: number | null
  /** Quando definido, exibe repasse em vez do valor total ao paciente (visão PP). */
  repasseTotalCents?: number | null
}

function OutcomeFeedbackBanner({
  outcome,
  respondedAt,
}: {
  outcome: AssessmentTrackingOutcome
  respondedAt?: string | null
}) {
  if (outcome === 'declined') {
    return (
      <div className="mb-5 flex items-start gap-3 rounded-xl border border-destructive/25 bg-destructive/5 px-4 py-3.5">
        <XCircle size={18} className="mt-0.5 shrink-0 text-destructive" />
        <div className="min-w-0 space-y-1">
          <p className="text-sm font-semibold text-destructive">
            Avaliação negativa — proposta recusada
            {respondedAt ? ` · ${formatDate(respondedAt)}` : ''}
          </p>
          <p className="text-xs leading-relaxed text-muted-foreground">
            A família optou por não dar continuidade ao tratamento. Você receberá em até 30 dias
            somente o valor referente a este atendimento de avaliação, após o envio da nota fiscal
            na aba Repasses.
          </p>
        </div>
      </div>
    )
  }

  if (outcome === 'expired') {
    return (
      <div className="mb-5 flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50/80 px-4 py-3.5 dark:border-rose-900/50 dark:bg-rose-950/20">
        <Clock size={18} className="mt-0.5 shrink-0 text-rose-600 dark:text-rose-400" />
        <div className="min-w-0 space-y-1">
          <p className="text-sm font-semibold text-rose-900 dark:text-rose-200">
            Avaliação negativa — prazo de resposta encerrado
          </p>
          <p className="text-xs leading-relaxed text-rose-800/90 dark:text-rose-300/90">
            A família não respondeu dentro dos 5 dias úteis e o ciclo não foi iniciado. Você
            receberá em até 30 dias somente o valor referente a este atendimento de avaliação, após o
            envio da nota fiscal na aba Repasses.
          </p>
        </div>
      </div>
    )
  }

  if (outcome === 'cancelled') {
    return (
      <div className="mb-5 flex items-start gap-3 rounded-xl border border-border bg-muted/50 px-4 py-3.5">
        <XCircle size={18} className="mt-0.5 shrink-0 text-muted-foreground" />
        <div className="min-w-0 space-y-1">
          <p className="text-sm font-semibold text-foreground">Atendimento encerrado</p>
          <p className="text-xs leading-relaxed text-muted-foreground">
            O acompanhamento deste paciente foi encerrado pela gestão, não sendo necessário aguardar
            resposta da proposta.
          </p>
        </div>
      </div>
    )
  }

  if (outcome === 'accepted') {
    return (
      <div className="mb-5 flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50/80 px-4 py-3.5 dark:border-emerald-900/50 dark:bg-emerald-950/20">
        <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
        <div className="min-w-0 space-y-1">
          <p className="text-sm font-semibold text-emerald-900 dark:text-emerald-200">
            Proposta aceita pela família
            {respondedAt ? ` · ${formatDate(respondedAt)}` : ''}
          </p>
          <p className="text-xs leading-relaxed text-emerald-800/90 dark:text-emerald-300/90">
            A família confirmou o tratamento. Acompanhe o ciclo e os agendamentos pelo menu
            Pacientes e Agenda.
          </p>
        </div>
      </div>
    )
  }

  return null
}

function StepIcon({ state }: { state: TrackingStepState }) {
  if (state === 'done') return <CheckCircle2 size={20} className="text-emerald-600 shrink-0" />
  if (state === 'current') return <CircleDot size={20} className="text-primary shrink-0" />
  if (state === 'declined') return <XCircle size={20} className="text-destructive shrink-0" />
  if (state === 'expired') {
    return <Clock size={20} className="text-amber-600 dark:text-amber-400 shrink-0" />
  }
  if (state === 'cancelled') return <XCircle size={20} className="text-muted-foreground shrink-0" />
  return <Circle size={20} className="text-muted-foreground/40 shrink-0" />
}

function StepDescription({
  stepKey,
  data,
  outcome,
}: {
  stepKey: string
  data: AssessmentTrackingData
  outcome: AssessmentTrackingOutcome
}) {
  if (stepKey === 'avaliacao_feita') {
    return (
      <p className="text-xs text-muted-foreground mt-0.5">
        {formatDate(data.createdAt)} · 1º atendimento registrado
      </p>
    )
  }

  if (stepKey === 'proposta_enviada') {
    const sessionCount = data.proposedSessionCount
    const level = data.proposedPatientLevel
    if (!sessionCount || !level) return null

    const cycleLabel =
      proposedSessionCountLabels[sessionCount as 4 | 8 | 12] ?? `${sessionCount} sessões`
    const levelLabel = patientLevelLabels[level] ?? level
    const amountLabel =
      data.repasseTotalCents != null
        ? `${formatCurrency(data.repasseTotalCents)} repasse/ciclo`
        : data.totalAmountCents != null
          ? formatCurrency(data.totalAmountCents)
          : '—'

    return (
      <p className="text-xs text-muted-foreground mt-0.5">
        {cycleLabel} · {levelLabel} · {amountLabel}
      </p>
    )
  }

  if (stepKey === 'em_analise') {
    if (outcome === 'accepted' || outcome === 'declined') {
      return (
        <p className="text-xs text-muted-foreground mt-0.5">
          {data.respondedAt
            ? `Análise concluída em ${formatDate(data.respondedAt)}`
            : 'Análise concluída'}
        </p>
      )
    }

    if (outcome === 'expired') {
      return (
        <p className="text-xs text-amber-700 dark:text-amber-300 mt-0.5">
          Prazo de 5 dias úteis encerrado sem resposta
        </p>
      )
    }

    const deadline = resolveFamilyResponseDeadline({
      responseDeadlineAt: data.responseDeadlineAt,
      proposalSentAt: data.proposalSentAt,
    })

    if (!deadline) {
      return (
        <p className="text-xs text-muted-foreground mt-0.5">
          Família tem até 5 dias úteis para responder após o envio da proposta
        </p>
      )
    }

    const remaining = businessDaysRemainingUntil(deadline)
    if (remaining <= 0) {
      return (
        <p className="text-xs text-amber-700 dark:text-amber-300 mt-0.5">
          Prazo de 5 dias úteis encerrado sem resposta
        </p>
      )
    }

    const dayWord = remaining === 1 ? 'dia útil' : 'dias úteis'
    return (
      <p className="text-xs text-muted-foreground mt-0.5">
        Família tem até 5 dias úteis — restam {remaining} {dayWord}
      </p>
    )
  }

  if (stepKey === 'resposta') {
    if (outcome === 'accepted') {
      return (
        <p className="text-xs text-emerald-700 dark:text-emerald-300 mt-0.5">
          Família aceitou (SIM){data.respondedAt ? ` · ${formatDate(data.respondedAt)}` : ''}
        </p>
      )
    }
    if (outcome === 'declined') {
      return (
        <p className="text-xs text-destructive mt-0.5">
          Família recusou (NÃO){data.respondedAt ? ` · ${formatDate(data.respondedAt)}` : ''}
        </p>
      )
    }
    if (outcome === 'expired') {
      return (
        <p className="text-xs text-amber-700 dark:text-amber-300 mt-0.5">
          Sem retorno da família dentro do prazo
        </p>
      )
    }
    if (outcome === 'cancelled') {
      return (
        <p className="text-xs text-muted-foreground mt-0.5">
          Atendimento encerrado pela gestão
        </p>
      )
    }
  }

  return null
}

export function AssessmentTrackingTimeline({ data }: { data: AssessmentTrackingData }) {
  const outcome = resolveAssessmentTrackingOutcome(data)
  const states = resolveTrackingStepStates(data)

  return (
    <div>
      <OutcomeFeedbackBanner outcome={outcome} respondedAt={data.respondedAt} />

      <div className="space-y-0">
        {TRACKING_STEPS.map((step, index) => {
          const state = states[index]
          const isLast = index === TRACKING_STEPS.length - 1
          const showDescription = state !== 'locked'

          return (
            <div key={step.key} className="flex gap-3">
              <div className="flex flex-col items-center">
                <StepIcon state={state} />
                {!isLast && (
                  <div
                    className={cn(
                      'w-0.5 flex-1 min-h-[2rem] my-1',
                      state === 'done'
                        ? 'bg-emerald-600/40'
                        : state === 'current'
                          ? 'bg-primary/25'
                          : 'bg-border',
                    )}
                  />
                )}
              </div>
              <div className={cn('pb-6 min-w-0', isLast && 'pb-0')}>
                <p
                  className={cn(
                    'text-sm font-medium',
                    state === 'current' && 'text-primary',
                    state === 'done' && 'text-foreground',
                    state === 'declined' && 'font-semibold text-destructive',
                    state === 'expired' && 'font-semibold text-amber-700 dark:text-amber-300',
                    state === 'cancelled' && 'font-semibold text-foreground',
                    state === 'locked' && 'text-muted-foreground',
                  )}
                >
                  {step.label}
                </p>
                {showDescription && (
                  <StepDescription stepKey={step.key} data={data} outcome={outcome} />
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
