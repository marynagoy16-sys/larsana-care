import { supabase } from '@/lib/supabase'

export type PatientChangeReasonCode =
  | 'insatisfacao_atendimento'
  | 'incompatibilidade_horario'
  | 'mudanca_cidade'
  | 'preferencia_outro_profissional'
  | 'outro'

export const PATIENT_CHANGE_REASONS: PatientChangeReasonCode[] = [
  'insatisfacao_atendimento',
  'incompatibilidade_horario',
  'mudanca_cidade',
  'preferencia_outro_profissional',
  'outro',
]

export const patientChangeReasonLabels: Record<PatientChangeReasonCode, string> = {
  insatisfacao_atendimento: 'Não estou satisfeito com o atendimento',
  incompatibilidade_horario: 'Os horários não combinam',
  mudanca_cidade: 'Mudança de endereço ou cidade',
  preferencia_outro_profissional: 'Prefiro outro profissional',
  outro: 'Outro motivo',
}

export const PATIENT_CHANGE_REASON_MIN_LENGTH = 5

export type ProfessionalOption = { id: string; full_name: string }

export type OpenProfessionalChange = {
  id: string
  created_at: string
  initiated_by_role: string
}

export interface PatientProfessionalChangeResult {
  cycle_id: string
  demand_id: string
  handover_id?: string
  already_open: boolean
}

export const patientCareHandoverQueryKeys = {
  openChange: (cycleId: string) => ['paciente', 'professional-change', cycleId] as const,
  options: (cycleId: string) => ['paciente', 'professional-options', cycleId] as const,
}

export function canSubmitPatientChange(reasonText: string): boolean {
  return reasonText.trim().length >= PATIENT_CHANGE_REASON_MIN_LENGTH
}

/** PPs cadastrados e ativos que a família pode indicar (opcional). */
export async function listProfessionalOptionsForCycle(cycleId: string): Promise<ProfessionalOption[]> {
  const { data, error } = await supabase.rpc('patient_list_professional_options', {
    p_cycle_id: cycleId,
  })
  if (error) throw error
  return (data ?? []) as ProfessionalOption[]
}

/** Troca de profissional já solicitada e ainda sem novo PP para este ciclo. */
export async function getOpenProfessionalChange(cycleId: string): Promise<OpenProfessionalChange | null> {
  const { data, error } = await supabase
    .from('care_handovers')
    .select('id, created_at, initiated_by_role')
    .eq('cycle_id', cycleId)
    .eq('status', 'aberta')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error) throw error
  return (data ?? null) as OpenProfessionalChange | null
}

/**
 * Paciente/família solicita a troca do PP. Sem aprovação do admin: o caso volta
 * para o pool como continuidade do mesmo ciclo (não paga de novo).
 */
export async function requestPatientProfessionalChange(input: {
  cycleId: string
  reasonCode: PatientChangeReasonCode
  reasonText: string
  preferredProfessionalId?: string | null
}): Promise<PatientProfessionalChangeResult> {
  const { data, error } = await supabase.rpc('patient_request_professional_change', {
    p_cycle_id: input.cycleId,
    p_reason_code: input.reasonCode,
    p_reason_text: input.reasonText.trim(),
    p_preferred_professional_id: input.preferredProfessionalId ?? undefined,
  })
  if (error) throw error
  return data as unknown as PatientProfessionalChangeResult
}
