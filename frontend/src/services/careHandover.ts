import { supabase } from '@/lib/supabase'

export type DiscontinueReasonCode =
  | 'mudanca_cidade'
  | 'indisponibilidade'
  | 'questao_clinica'
  | 'solicitacao_paciente'
  | 'outro'

export const discontinueReasonLabels: Record<DiscontinueReasonCode, string> = {
  mudanca_cidade: 'Mudança de cidade',
  indisponibilidade: 'Indisponibilidade de horário',
  questao_clinica: 'Questão clínica',
  solicitacao_paciente: 'Solicitação do paciente',
  outro: 'Outro',
}

export interface DiscontinueCareResult {
  cycle_id: string
  demand_id: string
  handover_id?: string
  from_professional_id?: string
  initiated_by_role?: string
  already_open: boolean
}

/**
 * Descontinua/troca o profissional de um ciclo. Reabre a demanda de continuidade
 * no pool (mesmo ciclo pago) e congela o repasse proporcional do PP que sai.
 */
export async function discontinuePatientCare(
  cycleId: string,
  reasonCode: DiscontinueReasonCode,
  reasonText?: string,
): Promise<DiscontinueCareResult> {
  const { data, error } = await supabase.rpc('discontinue_patient_care' as never, {
    p_cycle_id: cycleId,
    p_reason_code: reasonCode,
    p_reason_text: reasonText && reasonText.trim() ? reasonText.trim() : null,
  } as never)
  if (error) throw error
  return data as unknown as DiscontinueCareResult
}

/**
 * Ciclo ativo do paciente que ainda pode ser descontinuado.
 * Sob RLS, o PP só enxerga ciclos aos quais está vinculado.
 */
export async function getActiveCycleForDiscontinuation(
  patientId: string,
): Promise<{ id: string; cycle_number: number; status: string } | null> {
  const { data, error } = await supabase
    .from('care_cycles')
    .select('id, cycle_number, status, assigned_professional_id, created_at')
    .eq('patient_id', patientId)
    .not('status', 'in', '(fechado_financeiramente,cancelado)')
    .order('cycle_number', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (error) throw error
  if (!data) return null
  return { id: data.id as string, cycle_number: data.cycle_number as number, status: data.status as string }
}
