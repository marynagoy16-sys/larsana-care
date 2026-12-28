import { supabase } from '@/lib/supabase'
import { resolveCyclePercents } from '@/lib/demandSimulation'
import { getCurrentProfessional } from '@/services/professionals'
import { getActivePricingVersion, getPricingBundle } from '@/services/pricing'
import { getProfessionalPointsProfile, type PpPatente } from '@/services/ppPoints'
import {
  listPPRepassesCombined,
  type PPRepasseListItem,
  type TransferStatus,
} from '@/services/ppTransfers'

export type PPActiveCycleEstimate = {
  cycle_id: string
  patient_id: string
  patient_name: string
  cycle_number: number
  status: string
  session_count: number
  completed_sessions: number
  is_first_cycle: boolean
  applied_percent: number
  estimated_repasse_cents: number
  advance_deduction_cents: number
  net_estimated_repasse_cents: number
  started_at: string | null
  created_at: string
}

export type PPEarningsEstimateData = {
  patente: PpPatente
  person_type: 'PF' | 'PJ' | null
  cycle1_percent: number
  cycle2_percent: number
  active_cycles: PPActiveCycleEstimate[]
  repasses: PPRepasseListItem[]
  forecast_active_cycles_cents: number
  pending_repasses_cents: number
  total_forecast_cents: number
  transferred_total_cents: number
}

const ACTIVE_CYCLE_STATUSES = ['ativo', 'aguardando_pagamento', 'em_pausa'] as const
const PENDING_REPASSE_STATUSES = new Set<TransferStatus>([
  'aguardando_nf',
  'aguardando_validacao',
  'liberado',
])

export async function getPPEarningsEstimate(): Promise<PPEarningsEstimateData | null> {
  const professional = await getCurrentProfessional()
  if (!professional?.id) return null

  const [pointsProfile, pricingVersion, profMetaRes, cyclesRes, repasses, advancesRes] =
    await Promise.all([
      getProfessionalPointsProfile(professional.id).catch(() => null),
      getActivePricingVersion().catch(() => null),
      supabase
        .from('professionals')
        .select('person_type')
        .eq('id', professional.id)
        .maybeSingle(),
      supabase
        .from('care_cycles')
        .select(
          `
        id, patient_id, cycle_number, status, session_count,
        session_unit_price_cents, total_amount_cents, is_first_month_capture,
        started_at, created_at,
        patients ( full_name ),
        care_sessions ( id, status, is_assessment_session )
      `,
        )
        .eq('assigned_professional_id', professional.id)
        .in('status', [...ACTIVE_CYCLE_STATUSES])
        .order('created_at', { ascending: false }),
      listPPRepassesCombined(),
      supabase
        .from('assessment_pp_repasses')
        .select('cycle_id, amount_cents, outcome, status')
        .eq('professional_id', professional.id)
        .eq('outcome', 'positive')
        .neq('status', 'cancelado'),
    ])

  if (profMetaRes.error) throw profMetaRes.error
  if (cyclesRes.error) throw cyclesRes.error
  if (advancesRes.error) throw advancesRes.error

  const bundle = pricingVersion ? await getPricingBundle(pricingVersion.id).catch(() => null) : null
  const patente = (pointsProfile?.patente ?? 'ALUMINIO') as PpPatente
  const rawPersonType = profMetaRes.data?.person_type
  const personType = rawPersonType === 'PJ' || rawPersonType === 'PF' ? rawPersonType : null

  const { cycle1Percent, cycle2Percent } = resolveCyclePercents({
    commissions: bundle?.commissions ?? [],
    retention: bundle?.retention ?? null,
    ppClass: professional.pp_class,
    patente,
    personType,
  })

  const positiveAdvanceByCycle = new Map<string, number>()
  for (const adv of advancesRes.data ?? []) {
    if (!adv.cycle_id) continue
    positiveAdvanceByCycle.set(
      adv.cycle_id,
      (positiveAdvanceByCycle.get(adv.cycle_id) ?? 0) + Number(adv.amount_cents ?? 0),
    )
  }

  const activeCycles: PPActiveCycleEstimate[] = (cyclesRes.data ?? []).map((row) => {
    const patientRaw = row.patients as { full_name: string } | { full_name: string }[] | null
    const patientName =
      (Array.isArray(patientRaw) ? patientRaw[0] : patientRaw)?.full_name ?? 'Paciente'
    const sessions =
      (row.care_sessions as Array<{ id: string; status: string; is_assessment_session?: boolean }> | null) ?? []
    const completedSessions = sessions.filter(
      (s) => s.status === 'realizada' && !(row.cycle_number === 1 && s.is_assessment_session),
    ).length
    const isFirstCycle = Boolean(row.is_first_month_capture || row.cycle_number === 1)
    const appliedPercent = isFirstCycle ? cycle1Percent : cycle2Percent
    const grossCents =
      Number(row.total_amount_cents ?? 0) > 0
        ? Number(row.total_amount_cents)
        : Number(row.session_unit_price_cents ?? 0) * Number(row.session_count ?? 0)
    const estimatedRepasseCents = Math.round((grossCents * appliedPercent) / 100)
    const advanceDeductionCents = positiveAdvanceByCycle.get(row.id) ?? 0
    const netEstimatedRepasseCents = Math.max(0, estimatedRepasseCents - advanceDeductionCents)

    return {
      cycle_id: row.id,
      patient_id: row.patient_id,
      patient_name: patientName,
      cycle_number: row.cycle_number,
      status: row.status,
      session_count: row.session_count,
      completed_sessions: completedSessions,
      is_first_cycle: isFirstCycle,
      applied_percent: appliedPercent,
      estimated_repasse_cents: estimatedRepasseCents,
      advance_deduction_cents: advanceDeductionCents,
      net_estimated_repasse_cents: netEstimatedRepasseCents,
      started_at: row.started_at,
      created_at: row.created_at,
    }
  })

  const forecastActiveCyclesCents = activeCycles.reduce(
    (sum, item) => sum + item.net_estimated_repasse_cents,
    0,
  )
  const pendingRepassesCents = repasses
    .filter((item) => PENDING_REPASSE_STATUSES.has(item.status))
    .reduce((sum, item) => sum + item.amount_cents, 0)
  const transferredTotalCents = repasses
    .filter((item) => item.status === 'transferido')
    .reduce((sum, item) => sum + item.amount_cents, 0)

  return {
    patente,
    person_type: personType,
    cycle1_percent: cycle1Percent,
    cycle2_percent: cycle2Percent,
    active_cycles: activeCycles,
    repasses,
    forecast_active_cycles_cents: forecastActiveCyclesCents,
    pending_repasses_cents: pendingRepassesCents,
    total_forecast_cents: forecastActiveCyclesCents + pendingRepassesCents,
    transferred_total_cents: transferredTotalCents,
  }
}
