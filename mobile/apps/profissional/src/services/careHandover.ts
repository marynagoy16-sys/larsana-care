import { supabase } from '@/lib/supabase'

export type DiscontinueReasonCode =
  | 'mudanca_cidade'
  | 'indisponibilidade'
  | 'questao_clinica'
  | 'outro'

export const discontinueReasonLabels: Record<DiscontinueReasonCode, string> = {
  mudanca_cidade: 'Mudança de cidade',
  indisponibilidade: 'Indisponibilidade de horário',
  questao_clinica: 'Questão clínica',
  outro: 'Outro',
}

export const discontinueReasonOptions: DiscontinueReasonCode[] = [
  'mudanca_cidade',
  'indisponibilidade',
  'questao_clinica',
  'outro',
]

/** Ciclo ativo do paciente que ainda pode ser descontinuado (RLS escopa ao PP). */
export async function getActivePpCycleForPatient(
  patientId: string,
): Promise<{ id: string; cycle_number: number; status: string } | null> {
  const { data, error } = await supabase
    .from('care_cycles')
    .select('id, cycle_number, status')
    .eq('patient_id', patientId)
    .not('status', 'in', '(fechado_financeiramente,cancelado)')
    .order('cycle_number', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (error) throw error
  return (data as { id: string; cycle_number: number; status: string } | null) ?? null
}

export async function discontinuePatientCare(
  cycleId: string,
  reasonCode: DiscontinueReasonCode,
  reasonText?: string,
): Promise<{ demand_id: string; already_open: boolean }> {
  const { data, error } = await supabase.rpc('discontinue_patient_care', {
    p_cycle_id: cycleId,
    p_reason_code: reasonCode,
    p_reason_text: reasonText && reasonText.trim() ? reasonText.trim() : undefined,
  })
  if (error) throw error
  return data as unknown as { demand_id: string; already_open: boolean }
}
