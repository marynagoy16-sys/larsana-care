import { supabase } from '@/lib/supabase'
import { hasCycleStartedFirstTherapy } from '@/lib/cycleProgress'

export type PatientCycleSummary = {
  id: string
  cycle_number: number
  status: string
  payment_status: string
  payment_timing: 'antecipado' | 'pos_ciclo'
  session_count: number
  completedSessions: number
  hasStartedFirstTherapy: boolean
  professionalName: string | null
  nextSessionAt: string | null
  pendingChargeId: string | null
}

export type PatientTreatmentPageData = {
  activeCycle: PatientCycleSummary | null
  cycles: PatientCycleSummary[]
}

export type PatientCycleSession = {
  id: string
  session_number: number
  scheduled_at: string | null
  status: string
  isAssessment: boolean
  professionalName: string | null
}

export type PatientCycleDetail = {
  id: string
  patient_id: string
  cycle_number: number
  status: string
  payment_status: string
  payment_timing: 'antecipado' | 'pos_ciclo'
  session_count: number
  session_unit_price_cents: number
  total_amount_cents: number
  completedSessions: number
  hasStartedFirstTherapy: boolean
  professionalName: string | null
  pendingChargeId: string | null
  sessions: PatientCycleSession[]
}

type CycleListRow = {
  id: string
  cycle_number: number
  status: string
  payment_status: string
  payment_timing: 'antecipado' | 'pos_ciclo' | null
  session_count: number
  professionals: { full_name: string } | null
  care_sessions: Array<{
    status: string
    scheduled_at: string | null
    is_assessment_session: boolean
    check_in_at: string | null
  }> | null
}

type CycleDetailRow = {
  id: string
  patient_id: string
  cycle_number: number
  status: string
  payment_status: string
  payment_timing: 'antecipado' | 'pos_ciclo' | null
  session_count: number
  session_unit_price_cents: number
  total_amount_cents: number
  professionals: { full_name: string } | null
  care_sessions: Array<{
    id: string
    session_number: number
    scheduled_at: string | null
    status: string
    is_assessment_session: boolean
    check_in_at: string | null
    professionals: { full_name: string } | null
  }> | null
}

function summarizeCycle(row: CycleListRow, pendingChargeId: string | null): PatientCycleSummary {
  const sessions = row.care_sessions ?? []
  const completedSessions = sessions.filter(
    (s) => s.status === 'realizada' && !(row.cycle_number === 1 && s.is_assessment_session),
  ).length
  const nowIso = new Date().toISOString()
  const nextSessionAt =
    sessions
      .filter(
        (s) =>
          (s.status === 'prevista' || s.status === 'remarcada') &&
          s.scheduled_at &&
          s.scheduled_at >= nowIso,
      )
      .map((s) => s.scheduled_at!)
      .sort()[0] ?? null

  return {
    id: row.id,
    cycle_number: row.cycle_number,
    status: row.status,
    payment_status: row.payment_status,
    payment_timing: row.payment_timing ?? 'pos_ciclo',
    session_count: row.session_count,
    completedSessions,
    hasStartedFirstTherapy: hasCycleStartedFirstTherapy(sessions),
    professionalName: row.professionals?.full_name ?? null,
    nextSessionAt,
    pendingChargeId,
  }
}

function isVisibleTreatmentCycle(status: string): boolean {
  return status !== 'rascunho'
}

async function loadPendingChargesByCycleId(patientId?: string | null): Promise<Map<string, string>> {
  let query = supabase
    .from('charges_patient')
    .select('id, cycle_id')
    .in('payment_status', ['pendente', 'vencido'])

  if (patientId) {
    query = query.eq('patient_id', patientId)
  }

  const { data, error } = await query

  if (error) throw error

  const map = new Map<string, string>()
  for (const row of data ?? []) {
    const cycleId = (row as { id: string; cycle_id: string | null }).cycle_id
    const chargeId = (row as { id: string; cycle_id: string | null }).id
    if (cycleId && !map.has(cycleId)) {
      map.set(cycleId, chargeId)
    }
  }
  return map
}

export async function loadPatientTreatmentPage(
  patientId?: string | null,
): Promise<PatientTreatmentPageData> {
  let cyclesQuery = supabase
    .from('care_cycles')
    .select(
      `id, cycle_number, status, payment_status, payment_timing, session_count,
    professionals:professionals!care_cycles_assigned_professional_id_fkey ( full_name ),
    care_sessions ( status, scheduled_at, is_assessment_session, check_in_at )`,
    )
    .neq('status', 'rascunho')

  if (patientId) {
    cyclesQuery = cyclesQuery.eq('patient_id', patientId)
  }

  const [{ data, error }, pendingChargesByCycleId] = await Promise.all([
    cyclesQuery.order('created_at', { ascending: false }),
    loadPendingChargesByCycleId(patientId),
  ])

  if (error) throw error

  const cycles = ((data ?? []) as CycleListRow[])
    .filter((row) => isVisibleTreatmentCycle(row.status))
    .map((row) => summarizeCycle(row, pendingChargesByCycleId.get(row.id) ?? null))
  const activeCycle =
    cycles.find(
      (cycle) =>
        cycle.status === 'ativo' &&
        (cycle.payment_status === 'pago' || cycle.payment_timing === 'pos_ciclo'),
    ) ?? null

  return { activeCycle, cycles }
}

export async function loadPatientCycleDetail(cycleId: string): Promise<PatientCycleDetail | null> {
  const [{ data, error }, pendingChargesByCycleId] = await Promise.all([
    supabase
      .from('care_cycles')
      .select(
        `id, patient_id, cycle_number, status, payment_status, payment_timing, session_count,
        session_unit_price_cents, total_amount_cents,
      professionals:professionals!care_cycles_assigned_professional_id_fkey ( full_name ),
      care_sessions (
        id, session_number, scheduled_at, status, is_assessment_session, check_in_at,
        professionals:professionals!care_sessions_professional_id_fkey ( full_name )
      )`,
      )
      .eq('id', cycleId)
      .order('session_number', { referencedTable: 'care_sessions', ascending: true })
      .maybeSingle(),
    loadPendingChargesByCycleId(),
  ])

  if (error) throw error
  if (!data) return null

  const row = data as CycleDetailRow
  if (!isVisibleTreatmentCycle(row.status)) return null

  const sessions = row.care_sessions ?? []

  return {
    id: row.id,
    patient_id: row.patient_id,
    cycle_number: row.cycle_number,
    status: row.status,
    payment_status: row.payment_status,
    payment_timing: row.payment_timing ?? 'pos_ciclo',
    session_count: row.session_count,
    session_unit_price_cents: row.session_unit_price_cents,
    total_amount_cents: row.total_amount_cents,
    completedSessions: sessions.filter(
      (s) => s.status === 'realizada' && !(row.cycle_number === 1 && s.is_assessment_session),
    ).length,
    hasStartedFirstTherapy: hasCycleStartedFirstTherapy(sessions),
    professionalName: row.professionals?.full_name ?? null,
    pendingChargeId: pendingChargesByCycleId.get(row.id) ?? null,
    sessions: sessions.map((session) => ({
      id: session.id,
      session_number: session.session_number,
      scheduled_at: session.scheduled_at,
      status: session.status,
      isAssessment: session.is_assessment_session,
      professionalName: session.professionals?.full_name ?? null,
    })),
  }
}

export const patientTreatmentQueryKeys = {
  list: ['paciente', 'cycles-list'] as const,
  listForPatient: (patientId?: string | null) => ['paciente', 'cycles-list', patientId ?? 'default'] as const,
  detail: (cycleId: string) => ['paciente', 'cycle-detail', cycleId] as const,
}
