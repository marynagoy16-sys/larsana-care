import { useState } from 'react'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useQuery } from '@tanstack/react-query'
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { ArrowLeft, CheckCircle, Circle, CircleDot, Clock, XCircle } from 'lucide-react-native'
import { PageHeader } from '@/components/layout/PageHeader'
import { formatCurrency, formatDate } from '@/lib/formatters'
import { findSessionPriceCents, resolveCyclePercents } from '@/lib/demandSimulation'
import {
  getAssessmentDetail,
  type AssessmentDetail,
} from '@/services/assessments'
import { getActivePricingVersion, getPricingBundle } from '@/services/pricing'
import {
  getCurrentProfessionalId,
  getProfessionalPointsProfile,
  type PpPatente,
} from '@/services/ppPoints'

const patientLevelLabels: Record<string, string> = {
  N1: 'Nível 1',
  N2: 'Nível 2',
  N3: 'Nível 3',
  VALOR_SOCIAL: 'Valor social',
}

const weeklyFrequencyLabels: Record<number, string> = {
  1: '1x por semana',
  2: '2x por semana',
  3: '3x por semana',
}

const proposedSessionCountLabels: Record<number, string> = {
  4: '4 sessões',
  8: '8 sessões',
  12: '12 sessões',
}

const ppClassLabels: Record<string, string> = {
  BRONZE: 'Bronze',
  PRATA: 'Prata',
  OURO: 'Ouro',
}

const TRACKING_STEPS = [
  { key: 'avaliacao_feita', label: 'Avaliação feita' },
  { key: 'proposta_enviada', label: 'Proposta enviada' },
  { key: 'em_analise', label: 'Em análise (5 dias)' },
  { key: 'resposta', label: 'Resposta da família' },
] as const

type TrackingOutcome =
  | 'awaiting_send'
  | 'in_review'
  | 'accepted'
  | 'declined'
  | 'expired'
  | 'cancelled'

type StepState = 'locked' | 'done' | 'current' | 'declined' | 'expired' | 'cancelled'

const CANCELLED_CARE_STATUSES = new Set(['CANCELADO', 'OBITO'])

function startOfDay(date: Date): Date {
  const copy = new Date(date)
  copy.setHours(0, 0, 0, 0)
  return copy
}

function isBusinessDay(date: Date): boolean {
  const day = date.getDay()
  return day !== 0 && day !== 6
}

function addBusinessDays(start: Date, businessDays: number): Date {
  const current = startOfDay(start)
  let added = 0
  while (added < businessDays) {
    current.setDate(current.getDate() + 1)
    if (isBusinessDay(current)) added++
  }
  return current
}

function businessDaysRemainingUntil(deadline: Date): number {
  const end = startOfDay(deadline)
  const cursor = startOfDay(new Date())
  if (cursor.getTime() > end.getTime()) return 0

  let remaining = 0
  while (cursor.getTime() <= end.getTime()) {
    if (isBusinessDay(cursor)) remaining++
    cursor.setDate(cursor.getDate() + 1)
  }
  return remaining
}

function resolveDeadline(data: AssessmentDetail): Date | null {
  if (data.response_deadline_at) return startOfDay(new Date(data.response_deadline_at))
  if (data.proposal_sent_at) return addBusinessDays(new Date(data.proposal_sent_at), 5)
  return null
}

function resolveTrackingOutcome(data: AssessmentDetail): TrackingOutcome {
  if (data.status === 'respondida_nao' || data.family_response === 'NAO') return 'declined'
  if (data.status === 'respondida_sim' || data.family_response === 'SIM') return 'accepted'

  const careStatus = data.patients?.care_status
  if (careStatus && CANCELLED_CARE_STATUSES.has(careStatus)) return 'cancelled'
  if (data.status === 'vencida') return 'expired'

  if (data.status === 'proposta_enviada' || data.status === 'em_analise') {
    const deadline = resolveDeadline(data)
    if (deadline && businessDaysRemainingUntil(deadline) <= 0) return 'expired'
    return 'in_review'
  }

  return 'awaiting_send'
}

function resolveStepStates(
  data: AssessmentDetail,
  outcome: TrackingOutcome,
): [StepState, StepState, StepState, StepState] {
  if (outcome === 'awaiting_send') return ['current', 'locked', 'locked', 'locked']
  if (outcome === 'in_review') return ['done', 'done', 'current', 'locked']
  if (outcome === 'accepted') return ['done', 'done', 'done', 'done']
  if (outcome === 'declined') return ['done', 'done', 'done', 'declined']
  if (outcome === 'expired') return ['done', 'done', 'done', 'expired']

  const proposalWasSent =
    Boolean(data.proposal_sent_at) ||
    data.status === 'proposta_enviada' ||
    data.status === 'em_analise'
  return ['done', proposalWasSent ? 'done' : 'locked', 'locked', 'cancelled']
}

function getTrackingSubtitle(outcome: TrackingOutcome): string {
  if (outcome === 'accepted') return 'Proposta aceita pela família.'
  if (outcome === 'declined') return 'Proposta encerrada — a família optou por não iniciar o tratamento.'
  if (outcome === 'expired') return 'Prazo de resposta encerrado sem retorno da família.'
  if (outcome === 'cancelled') return 'Atendimento encerrado — não há resposta pendente.'
  return 'Acompanhe até a família responder SIM ou NÃO à proposta de tratamento.'
}

function OutcomeFeedbackBanner({
  outcome,
  respondedAt,
}: {
  outcome: TrackingOutcome
  respondedAt?: string | null
}) {
  if (outcome === 'declined') {
    return (
      <View className="mb-5 flex-row items-start gap-3 rounded-xl border border-red-200 bg-red-50/80 px-4 py-3.5">
        <XCircle size={18} color="#dc2626" />
        <View className="flex-1 gap-1">
          <Text className="text-sm font-semibold text-red-700">
            Avaliação negativa — proposta recusada{respondedAt ? ` · ${formatDate(respondedAt)}` : ''}
          </Text>
          <Text className="text-xs leading-relaxed text-red-900/80">
            A família optou por não dar continuidade ao tratamento. Você receberá em até 30 dias somente o valor referente a este atendimento de avaliação, após o envio da nota fiscal na aba Repasses.
          </Text>
        </View>
      </View>
    )
  }

  if (outcome === 'expired') {
    return (
      <View className="mb-5 flex-row items-start gap-3 rounded-xl border border-red-200 bg-red-50/80 px-4 py-3.5">
        <Clock size={18} color="#dc2626" />
        <View className="flex-1 gap-1">
          <Text className="text-sm font-semibold text-red-900">Avaliação negativa — prazo encerrado</Text>
          <Text className="text-xs leading-relaxed text-red-900/80">
            A família não respondeu dentro dos 5 dias úteis e o ciclo não foi iniciado. Você receberá em até 30 dias somente o valor referente a este atendimento de avaliação, após o envio da nota fiscal na aba Repasses.
          </Text>
        </View>
      </View>
    )
  }

  if (outcome === 'cancelled') {
    return (
      <View className="mb-5 flex-row items-start gap-3 rounded-xl border border-border bg-muted/50 px-4 py-3.5">
        <XCircle size={18} color="#49796B" />
        <View className="flex-1 gap-1">
          <Text className="text-sm font-semibold text-foreground">Atendimento encerrado</Text>
          <Text className="text-xs leading-relaxed text-muted-foreground">
            O acompanhamento deste paciente foi encerrado pela gestão, não sendo necessário aguardar resposta da proposta.
          </Text>
        </View>
      </View>
    )
  }

  if (outcome === 'accepted') {
    return (
      <View className="mb-5 flex-row items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50/80 px-4 py-3.5">
        <CheckCircle size={18} color="#059669" />
        <View className="flex-1 gap-1">
          <Text className="text-sm font-semibold text-emerald-900">
            Proposta aceita pela família{respondedAt ? ` · ${formatDate(respondedAt)}` : ''}
          </Text>
          <Text className="text-xs leading-relaxed text-emerald-800/90">
            A família confirmou o tratamento. Acompanhe o ciclo e os agendamentos pelo menu Pacientes e Agenda.
          </Text>
        </View>
      </View>
    )
  }

  return null
}

function StepIcon({ state }: { state: StepState }) {
  if (state === 'done') return <CheckCircle size={20} color="#059669" />
  if (state === 'current') return <CircleDot size={20} color="#095742" />
  if (state === 'declined') return <XCircle size={20} color="#dc2626" />
  if (state === 'expired') return <Clock size={20} color="#d97706" />
  if (state === 'cancelled') return <XCircle size={20} color="#49796B" />
  return <Circle size={20} color="#D1D5DB" />
}

function StepDescription({
  stepKey,
  data,
  outcome,
  repasseTotalCents,
}: {
  stepKey: string
  data: AssessmentDetail
  outcome: TrackingOutcome
  repasseTotalCents: number | null
}) {
  if (stepKey === 'avaliacao_feita') {
    return <Text className="text-xs text-muted-foreground">{formatDate(data.created_at)} · 1º atendimento registrado</Text>
  }
  if (stepKey === 'proposta_enviada') {
    const count = data.proposed_session_count
    const level = data.proposed_patient_level
    const cycle = proposedSessionCountLabels[count] ?? `${count} sessões`
    const levelLabel = patientLevelLabels[level] ?? level
    const repasseLabel = repasseTotalCents != null ? `${formatCurrency(repasseTotalCents)} repasse/ciclo` : '—'
    return <Text className="text-xs text-muted-foreground">{cycle} · {levelLabel} · {repasseLabel}</Text>
  }
  if (stepKey === 'em_analise') {
    if (outcome === 'accepted' || outcome === 'declined') {
      return (
        <Text className="text-xs text-muted-foreground">
          {data.responded_at ? `Análise concluída em ${formatDate(data.responded_at)}` : 'Análise concluída'}
        </Text>
      )
    }
    if (outcome === 'expired') {
      return <Text className="text-xs text-amber-700">Prazo de 5 dias úteis encerrado sem resposta</Text>
    }
    const deadline = resolveDeadline(data)
    if (!deadline) {
      return <Text className="text-xs text-muted-foreground">Família tem até 5 dias úteis para responder após o envio da proposta</Text>
    }
    const remaining = businessDaysRemainingUntil(deadline)
    if (remaining <= 0) {
      return <Text className="text-xs text-amber-700">Prazo de 5 dias úteis encerrado sem resposta</Text>
    }
    const dayWord = remaining === 1 ? 'dia útil' : 'dias úteis'
    return <Text className="text-xs text-muted-foreground">Família tem até 5 dias úteis — restam {remaining} {dayWord}</Text>
  }
  if (stepKey === 'resposta') {
    if (outcome === 'accepted') {
      return (
        <Text className="text-xs text-emerald-700">
          Família aceitou (SIM){data.responded_at ? ` · ${formatDate(data.responded_at)}` : ''}
        </Text>
      )
    }
    if (outcome === 'declined') {
      return (
        <Text className="text-xs text-red-600">
          Família recusou (NÃO){data.responded_at ? ` · ${formatDate(data.responded_at)}` : ''}
        </Text>
      )
    }
    if (outcome === 'expired') {
      return <Text className="text-xs text-amber-700">Sem retorno da família dentro do prazo</Text>
    }
    if (outcome === 'cancelled') {
      return <Text className="text-xs text-muted-foreground">Atendimento encerrado pela gestão</Text>
    }
  }
  return null
}

function TrackingTimeline({
  data,
  outcome,
  repasseTotalCents,
}: {
  data: AssessmentDetail
  outcome: TrackingOutcome
  repasseTotalCents: number | null
}) {
  const states = resolveStepStates(data, outcome)

  return (
    <View>
      <OutcomeFeedbackBanner outcome={outcome} respondedAt={data.responded_at} />

      <View className="gap-0">
        {TRACKING_STEPS.map((step, index) => {
          const state = states[index]
          const isLast = index === TRACKING_STEPS.length - 1
          const showDescription = state !== 'locked'

          return (
            <View key={step.key} className="flex-row gap-3">
              <View className="items-center">
                <StepIcon state={state} />
                {!isLast && (
                  <View
                    className={`w-0.5 flex-1 min-h-[2rem] my-1 ${
                      state === 'done' ? 'bg-emerald-600/40' : state === 'current' ? 'bg-primary/25' : 'bg-border'
                    }`}
                  />
                )}
              </View>
              <View className={`pb-6 min-w-0 flex-1 ${isLast ? 'pb-0' : ''}`}>
                <Text
                  className={`text-sm ${
                    state === 'declined'
                      ? 'font-semibold text-red-600'
                      : state === 'expired'
                        ? 'font-semibold text-amber-700'
                        : state === 'cancelled'
                          ? 'font-semibold text-foreground'
                          : state === 'current'
                            ? 'font-medium text-primary'
                            : state === 'done'
                              ? 'font-medium text-foreground'
                              : 'font-medium text-muted-foreground'
                  }`}
                >
                  {step.label}
                </Text>
                {showDescription && (
                  <StepDescription
                    stepKey={step.key}
                    data={data}
                    outcome={outcome}
                    repasseTotalCents={repasseTotalCents}
                  />
                )}
              </View>
            </View>
          )
        })}
      </View>
    </View>
  )
}

function ClinicalTile({ label, value }: { label: string; value: string }) {
  return (
    <View className="rounded-xl border border-border bg-muted/40 p-4 flex-1 min-h-[88px]">
      <Text className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</Text>
      <Text className="text-sm font-medium mt-1.5 leading-snug">{value}</Text>
    </View>
  )
}

function PlanRow({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row items-start justify-between gap-4 py-3 border-b border-border/60 last:border-0">
      <Text className="text-sm text-muted-foreground shrink-0">{label}</Text>
      <Text className="text-sm font-medium text-right flex-1">{value}</Text>
    </View>
  )
}

function CardSection({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <View className="rounded-xl border border-border bg-card overflow-hidden">
      <View className="px-5 py-4 border-b border-border bg-muted/20">
        <Text className="text-sm font-semibold text-foreground">{title}</Text>
        {subtitle ? <Text className="text-xs text-muted-foreground mt-0.5">{subtitle}</Text> : null}
      </View>
      <View className="p-5">{children}</View>
    </View>
  )
}

export default function AvaliacaoDetailScreen() {
  const router = useRouter()
  const { id } = useLocalSearchParams<{ id: string }>()

  const { data: assessment, isLoading } = useQuery({
    queryKey: ['pp', 'assessment', id],
    queryFn: () => getAssessmentDetail(id!),
    enabled: !!id,
  })

  const { data: professionalId } = useQuery({
    queryKey: ['pp', 'professionalId'],
    queryFn: getCurrentProfessionalId,
  })

  const { data: pointsProfile } = useQuery({
    queryKey: ['pp', 'points_profile', professionalId],
    queryFn: () => getProfessionalPointsProfile(professionalId!),
    enabled: !!professionalId,
  })

  const { data: repasseEstimate } = useQuery({
    queryKey: [
      'pp',
      'assessment',
      id,
      'repasse',
      assessment?.patients?.region_id,
      assessment?.proposed_patient_level,
      assessment?.proposed_session_count,
      pointsProfile?.patente,
    ],
    queryFn: async () => {
      const version = await getActivePricingVersion()
      if (!version) return null
      const bundle = await getPricingBundle(version.id)
      const sessionPriceCents = findSessionPriceCents(
        bundle.entries,
        assessment!.patients?.region_id ?? null,
        assessment!.proposed_patient_level,
      )
      if (sessionPriceCents == null) return null
      const { cycle2Percent } = resolveCyclePercents({
        commissions: bundle.commissions,
        retention: bundle.retention,
        patente: (pointsProfile?.patente ?? 'ALUMINIO') as PpPatente,
      })
      const repassePerSessionCents = Math.round((sessionPriceCents * cycle2Percent) / 100)
      return {
        repassePerSessionCents,
        repasseTotalCents: repassePerSessionCents * assessment!.proposed_session_count,
      }
    },
    enabled:
      !!assessment?.proposed_patient_level
      && !!assessment?.proposed_session_count
      && !!assessment?.patients?.region_id,
  })

  if (isLoading) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-background" edges={['bottom']}>
        <ActivityIndicator size="large" color="#095742" />
      </SafeAreaView>
    )
  }

  if (!assessment) {
    return (
      <SafeAreaView className="flex-1 bg-background" edges={['bottom']}>
        <PageHeader>
          <View className="flex-row items-center gap-2">
            <Pressable onPress={() => router.back()} className="p-2">
              <ArrowLeft size={22} color="#095742" />
            </Pressable>
            <Text className="text-lg font-semibold text-foreground">Avaliação</Text>
          </View>
        </PageHeader>
        <View className="flex-1 items-center justify-center px-6">
          <Text className="text-center text-sm text-muted-foreground">Avaliação não encontrada.</Text>
        </View>
      </SafeAreaView>
    )
  }

  const levelChanged = assessment.proposed_patient_level !== assessment.suggested_patient_level
  const repassePerSessionCents = repasseEstimate?.repassePerSessionCents ?? null
  const repasseTotalCents = repasseEstimate?.repasseTotalCents ?? null

  const levelLabel = patientLevelLabels[assessment.proposed_patient_level] ?? assessment.proposed_patient_level
  const cycleLabel = proposedSessionCountLabels[assessment.proposed_session_count] ?? `${assessment.proposed_session_count} sessões`
  const freqLabel = weeklyFrequencyLabels[assessment.proposed_weekly_frequency] ?? `${assessment.proposed_weekly_frequency}x/semana`
  const suggestedFreq = assessment.suggested_weekly_frequency
  const freqDetail =
    suggestedFreq != null && suggestedFreq !== assessment.proposed_weekly_frequency
      ? `${freqLabel} (cadastro sugeria ${Math.round(suggestedFreq)}x)`
      : `${freqLabel} (sugerida)`

  const region = assessment.patients?.regions
  const city = assessment.patients?.cities?.name
  const regionLabel =
    region?.code && city ? `Região ${region.code} · ${city}`
    : region?.code ? `Região ${region.code}${region.name ? ` · ${region.name}` : ''}`
    : city ? city
    : '—'

  const evaluator = assessment.evaluator
  const evaluatorLabel = evaluator?.full_name
    ? ppClassLabels[evaluator.pp_class ?? ''] ? `${evaluator.full_name} · ${ppClassLabels[evaluator.pp_class!]}` : evaluator.full_name
    : '—'

  const responsibles = assessment.patients?.patient_responsibles
  const primaryResponsible = responsibles?.length
    ? (responsibles.find((r) => r.is_primary) ?? responsibles[0]).full_name
    : '—'

  const trackingOutcome = resolveTrackingOutcome(assessment)

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['bottom']}>
      <PageHeader>
        <View className="flex-row items-center gap-2">
          <Pressable onPress={() => router.back()} className="p-2">
            <ArrowLeft size={22} color="#095742" />
          </Pressable>
          <Text className="flex-1 text-lg font-semibold text-foreground" numberOfLines={1}>
            {assessment.patients?.full_name ?? 'Paciente'}
          </Text>
        </View>
      </PageHeader>

      <ScrollView className="flex-1" contentContainerClassName="gap-4 px-4 pb-8">
        <CardSection title="Rastreio da proposta" subtitle={getTrackingSubtitle(trackingOutcome)}>
          <TrackingTimeline
            data={assessment}
            outcome={trackingOutcome}
            repasseTotalCents={repasseTotalCents}
          />
        </CardSection>

        <CardSection title="Dados clínicos" subtitle="Diagnóstico, comorbidades e mobilidade registrados na avaliação.">
          <View className="flex-row flex-wrap gap-3">
            <ClinicalTile label="Diagnóstico principal" value={assessment.primary_diagnosis} />
            <ClinicalTile label="Comorbidades" value={assessment.comorbidities?.trim() || '—'} />
            <ClinicalTile label="Mobilidade" value={assessment.mobility} />
            <ClinicalTile label="Responsável legal" value={primaryResponsible} />
          </View>
        </CardSection>

        <CardSection title="Plano terapêutico" subtitle={`CREFITO ${assessment.crefito_number}`}>
          <View className="gap-0">
            <PlanRow label="Região" value={regionLabel} />
            <PlanRow
              label="Nível"
              value={
                repassePerSessionCents != null
                  ? `${levelLabel} · ${formatCurrency(repassePerSessionCents)}/terapia (repasse)`
                  : levelLabel
              }
            />
            <PlanRow
              label="Ciclo proposto"
              value={
                repasseTotalCents != null
                  ? `${cycleLabel} · ${formatCurrency(repasseTotalCents)} repasse estimado`
                  : cycleLabel
              }
            />
            <PlanRow label="Frequência" value={freqDetail} />
            <PlanRow label="Profissional" value={evaluatorLabel} />
            {levelChanged && assessment.patient_level_change_reason && (
              <PlanRow
                label="Alteração de nível"
                value={`${patientLevelLabels[assessment.suggested_patient_level] ?? assessment.suggested_patient_level} → ${levelLabel} — ${assessment.patient_level_change_reason}`}
              />
            )}
            {assessment.clinical_content?.trim() && (
              <PlanRow label="Laudo complementar" value={assessment.clinical_content.trim()} />
            )}
          </View>
        </CardSection>
      </ScrollView>
    </SafeAreaView>
  )
}
