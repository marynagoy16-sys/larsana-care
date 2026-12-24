import { supabase } from '@/lib/supabase'

export type PatientFullAssessment = {
  id: string
  patient_id: string
  patient_name: string
  patient_cpf: string | null
  patient_birth_date: string | null
  patient_occupation: string | null
  patient_address: string | null
  region_code: string | null
  region_name: string | null
  city_name: string | null
  responsible_name: string | null
  evaluator_professional_id: string
  evaluator_name: string | null
  crefito_number: string
  status: string
  created_at: string
  proposal_sent_at: string | null
  response_deadline_at: string | null
  family_response: string | null
  responded_at: string | null
  primary_diagnosis: string
  comorbidities: string | null
  mobility: string | null
  functionality: string | null
  prior_conditions: unknown
  surgeries: unknown
  clinical_content: string | null
  proposed_patient_level: string
  proposed_weekly_frequency: number
  proposed_session_count: number
  accepted_weekly_frequency: number | null
}

export async function listPatientAssessments(
  patientId?: string | null,
): Promise<PatientFullAssessment[]> {
  const { data, error } = await supabase.rpc('patient_list_assessments' as never, {
    p_patient_id: patientId ?? null,
  } as never)

  if (error) throw error
  return Array.isArray(data) ? (data as PatientFullAssessment[]) : []
}

export const patientAssessmentsQueryKeys = {
  all: ['paciente', 'full-assessments'] as const,
  byPatient: (patientId: string | null) => ['paciente', 'full-assessments', patientId ?? 'default'] as const,
}
