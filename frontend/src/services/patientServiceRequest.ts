import { supabase } from '@/lib/supabase'
import type { PatientServiceRequestValues } from '@/schemas/patientServiceRequest'
import { ensurePatientPrimaryAddressGeocoded } from '@/services/patientAddressGeocode'
import { simulateChargePayment, syncPatientChargeWithAsaas } from '@/services/patientPayments'
import { isPaymentSimulationEnabled } from '@/lib/paymentSimulation'

export type PatientServiceDemand = {
  id: string
  status: 'aberta' | 'alocada' | 'cancelada'
  demand_type: string
  request_source: string
  created_at: string
  assigned_professional_id: string | null
}

export type PatientServiceAssessmentSummary = {
  id: string
  status: string
  created_at: string
  proposal_sent_at: string | null
  response_deadline_at: string | null
  family_response: string | null
  responded_at: string | null
}

export type PatientServiceStatus = {
  linked: boolean
  patient_id?: string
  patient_name?: string
  region_id?: string | null
  region_code?: string | null
  region_name?: string | null
  service_available?: boolean
  primary_address_id?: string | null
  primary_address?: string | null
  has_active_cycle?: boolean
  can_request_again?: boolean
  latest_assessment?: PatientServiceAssessmentSummary | null
  active_demand?: PatientServiceDemand | null
  waitlist?: { id: string; status: string; created_at: string } | null
}

export type PatientRequestPrefill = {
  patientFullName: string
  patientCpf: string
  birthDate: string
  birthPlace: string
  maritalStatus: '' | PatientServiceRequestValues['maritalStatus']
  gender: '' | PatientServiceRequestValues['gender']
  responsibleFullName: string
  responsibleCpf: string
  attendancePeriod: '' | 'MANHA' | 'TARDE' | 'NOITE' | 'INDIFERENTE'
  diagnosticHypothesis: string
  referralSource: '' | PatientServiceRequestValues['referralSource']
}

export type CreateAdditionalPatientInput = {
  patientFullName: string
  responsiblePhone?: string | null
  useSameAddressFromPatientId?: string | null
  street?: string | null
  number?: string | null
  complement?: string | null
  neighborhood?: string | null
  postalCode?: string | null
  cityId?: string | null
  cityName?: string | null
  state?: string | null
}

export type CreateAdditionalPatientResult = {
  success: boolean
  patient_id: string
  region_id: string | null
  city_name: string | null
  state_code: string | null
  service_available: boolean
}

export type PatientServiceLegalTerm = {
  id: string
  term_type: string
  title: string
}

export type RequestAttendanceResult = {
  success: boolean
  reason?: 'no_coverage' | 'already_available'
  message?: string
  demand_id?: string
  already_exists?: boolean
  status?: string
}

export type JoinWaitlistResult = {
  success: boolean
  reason?: string
  message?: string
  waitlist_id?: string
  already_exists?: boolean
}

export async function getPendingAssessmentRequestCharge(
  patientId: string,
): Promise<{ id: string; amount_cents: number; due_date: string | null; created_at: string } | null> {
  const { data, error } = await supabase
    .from('charges')
    .select('id, amount_cents, due_date, created_at')
    .eq('patient_id', patientId)
    .eq('charge_kind', 'assessment_request')
    .in('payment_status', ['pendente', 'vencido'])
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (error) throw error
  return data
}

export async function getPatientServiceStatus(
  patientId?: string | null,
): Promise<PatientServiceStatus> {
  const { data, error } = await supabase.rpc('patient_get_service_status' as never, {
    p_patient_id: patientId ?? null,
  } as never)
  if (error) throw error
  return (data ?? { linked: false }) as PatientServiceStatus
}

export async function createAdditionalPatient(
  input: CreateAdditionalPatientInput,
): Promise<CreateAdditionalPatientResult> {
  const { data, error } = await supabase.rpc('patient_create_additional_patient' as never, {
    p_patient_full_name: input.patientFullName,
    p_responsible_phone: input.responsiblePhone ?? null,
    p_use_same_address_from_patient_id: input.useSameAddressFromPatientId ?? null,
    p_street: input.street ?? null,
    p_number: input.number ?? null,
    p_complement: input.complement ?? null,
    p_neighborhood: input.neighborhood ?? null,
    p_postal_code: input.postalCode ?? null,
    p_city_id: input.cityId ?? null,
    p_city_name: input.cityName ?? null,
    p_state: input.state ?? null,
  } as never)

  if (error) throw error
  const result = data as CreateAdditionalPatientResult
  if (result?.patient_id && !input.useSameAddressFromPatientId) {
    try {
      await ensurePatientPrimaryAddressGeocoded(result.patient_id)
    } catch {
      // geocodificação será tentada novamente antes da abertura da demanda
    }
  }
  return result
}

export async function getPatientRequestPrefill(
  requestedPatientId?: string | null,
): Promise<PatientRequestPrefill | null> {
  let patientId = requestedPatientId ?? null
  if (!patientId) {
    const status = await getPatientServiceStatus()
    if (!status.linked || !status.patient_id) return null
    patientId = status.patient_id
  }

  const { data: patient, error: patientError } = await supabase
    .from('patients')
    .select(
      'full_name, cpf, birth_date, birth_place, marital_status, gender, attendance_period, diagnostic_hypothesis, referral_source',
    )
    .eq('id', patientId)
    .maybeSingle()

  if (patientError) throw patientError
  if (!patient) return null

  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { data: responsible, error: responsibleError } = user?.id
    ? await supabase
        .from('patient_responsibles')
        .select('full_name, cpf')
        .eq('patient_id', patientId)
        .eq('user_id', user.id)
        .maybeSingle()
    : await supabase
        .from('patient_responsibles')
        .select('full_name, cpf')
        .eq('patient_id', patientId)
        .order('is_primary', { ascending: false })
        .limit(1)
        .maybeSingle()

  if (responsibleError) throw responsibleError

  return {
    patientFullName: patient.full_name ?? '',
    patientCpf: patient.cpf ?? '',
    birthDate: patient.birth_date ?? '',
    birthPlace: patient.birth_place ?? '',
    maritalStatus: (patient.marital_status as PatientRequestPrefill['maritalStatus']) ?? '',
    gender: (patient.gender as PatientRequestPrefill['gender']) ?? '',
    responsibleFullName: responsible?.full_name ?? '',
    responsibleCpf: responsible?.cpf ?? '',
    attendancePeriod: (patient.attendance_period as PatientRequestPrefill['attendancePeriod']) ?? '',
    diagnosticHypothesis: patient.diagnostic_hypothesis ?? '',
    referralSource: (patient.referral_source as PatientRequestPrefill['referralSource']) ?? '',
  }
}

export async function getPatientServiceLegalTerms(): Promise<PatientServiceLegalTerm[]> {
  const { data, error } = await supabase
    .from('legal_terms')
    .select('id, term_type, title')
    .eq('is_current', true)
    .in('term_type', ['TCLE_FISIO', 'LGPD'])

  if (error) throw error
  return (data ?? []) as PatientServiceLegalTerm[]
}

export type PrepareServiceRequestResult = {
  success: boolean
  reason?: 'no_coverage'
  message?: string
  patient_id?: string
  can_checkout?: boolean
  assessment_fee_cents?: number
  assessment_fee_message?: string
  already_paid_assessment?: boolean
}

export type CreateAssessmentChargeResult = {
  charge_id?: string
  amount_cents?: number
  already_exists?: boolean
  already_paid?: boolean
  message?: string
}

export type SyncAssessmentChargeResult = {
  synced: boolean
  asaasEnabled: boolean
  chargeId: string
  pixQrCode: string | null
  pixCopyPaste: string | null
  pixReceiverReady?: boolean
  pixReceiverMessage?: string | null
  error?: string
}

export type CompleteAssessmentCheckoutResult = {
  chargeId: string
  alreadyPaid: boolean
  asaasSyncFailed: boolean
  syncError?: string
}

export async function prepareServiceRequest(
  values: PatientServiceRequestValues,
  patientId?: string | null,
): Promise<PrepareServiceRequestResult> {
  const targetPatientId = patientId ?? (await getPatientServiceStatus()).patient_id ?? null
  if (targetPatientId) {
    try {
      await ensurePatientPrimaryAddressGeocoded(targetPatientId)
    } catch {
      // mantém fluxo caso serviço de geocodificação esteja indisponível
    }
  }

  const { data, error } = await supabase.rpc('patient_prepare_service_request' as never, {
    p_patient_full_name: values.patientFullName,
    p_patient_cpf: values.patientCpf,
    p_birth_date: values.birthDate,
    p_attendance_period: values.attendancePeriod,
    p_diagnostic_hypothesis: values.diagnosticHypothesis,
    p_referral_source: values.referralSource,
    p_responsible_full_name: values.responsibleFullName || null,
    p_responsible_cpf: values.responsibleCpf || null,
    p_birth_place: values.birthPlace,
    p_marital_status: values.maritalStatus,
    p_gender: values.gender,
    p_terms_accepted: values.termsAccepted,
    p_patient_id: targetPatientId,
  } as never)

  if (error) throw error
  return data as PrepareServiceRequestResult
}

export async function createAssessmentRequestCharge(
  paymentMethod: 'PIX' | 'BOLETO' = 'PIX',
  patientId?: string | null,
): Promise<CreateAssessmentChargeResult> {
  const { data, error } = await supabase.rpc('patient_create_assessment_request_charge' as never, {
    p_payment_method: paymentMethod,
    p_patient_id: patientId ?? null,
  } as never)
  if (error) throw error
  return data as CreateAssessmentChargeResult
}

export async function syncAssessmentChargeWithAsaas(
  patientId: string,
  chargeId: string,
  amountCents: number,
  paymentMethod: 'PIX' | 'BOLETO' = 'PIX',
  options?: { forceNewAsaasPayment?: boolean; description?: string; dueDate?: string },
): Promise<SyncAssessmentChargeResult> {
  const result = await syncPatientChargeWithAsaas({
    patientId,
    chargeId,
    amountCents,
    paymentMethod,
    description: options?.description ?? 'Taxa de avaliação domiciliar Larsana Care',
    dueDate: options?.dueDate,
    forceNewAsaasPayment: options?.forceNewAsaasPayment,
  })

  return {
    synced: result.synced,
    asaasEnabled: result.asaasEnabled ?? false,
    chargeId: result.chargeId,
    pixQrCode: result.pixQrCode ?? null,
    pixCopyPaste: result.pixCopyPaste ?? null,
    pixReceiverReady: result.pixReceiverReady,
    pixReceiverMessage: result.pixReceiverMessage,
    error: result.error,
  }
}

export async function simulateAssessmentCheckout(
  patientId?: string | null,
): Promise<{
  chargeId: string
  alreadyPaid: boolean
}> {
  if (!isPaymentSimulationEnabled()) {
    throw new Error('Simulação de pagamento indisponível neste ambiente.')
  }

  const targetPatientId = patientId ?? (await getPatientServiceStatus()).patient_id ?? null
  if (targetPatientId) {
    try {
      await ensurePatientPrimaryAddressGeocoded(targetPatientId)
    } catch {
      // mantém fluxo
    }
  }

  const charge = await createAssessmentRequestCharge('PIX', targetPatientId)
  if (charge.already_paid) {
    return { chargeId: charge.charge_id ?? '', alreadyPaid: true }
  }

  const chargeId = charge.charge_id
  if (!chargeId) throw new Error('Não foi possível gerar a cobrança')

  await simulateChargePayment(chargeId)
  return { chargeId, alreadyPaid: false }
}

export async function completeAssessmentCheckout(
  patientId: string,
  assessmentFeeCents: number,
  paymentMethod: 'PIX' | 'BOLETO' = 'PIX',
): Promise<CompleteAssessmentCheckoutResult> {
  const charge = await createAssessmentRequestCharge(paymentMethod, patientId)
  if (charge.already_paid) {
    return { chargeId: charge.charge_id ?? '', alreadyPaid: true, asaasSyncFailed: false }
  }

  const chargeId = charge.charge_id
  if (!chargeId) throw new Error('Não foi possível gerar a cobrança')

  const sync = await syncAssessmentChargeWithAsaas(
    patientId,
    chargeId,
    charge.amount_cents ?? assessmentFeeCents,
    paymentMethod,
  )

  return {
    chargeId,
    alreadyPaid: false,
    asaasSyncFailed: !sync.synced,
    syncError: sync.error,
  }
}

export async function submitServiceRequest(
  values: PatientServiceRequestValues,
  patientId?: string | null,
): Promise<RequestAttendanceResult> {
  const prep = await prepareServiceRequest(values, patientId)
  if (!prep.success) {
    return {
      success: false,
      reason: prep.reason === 'no_coverage' ? 'no_coverage' : undefined,
      message: prep.message,
    }
  }

  if (prep.already_paid_assessment) {
    const { data, error } = await supabase.rpc('patient_submit_service_request' as never, {
      p_patient_full_name: values.patientFullName,
      p_patient_cpf: values.patientCpf,
      p_birth_date: values.birthDate,
      p_attendance_period: values.attendancePeriod,
      p_diagnostic_hypothesis: values.diagnosticHypothesis,
      p_referral_source: values.referralSource,
      p_responsible_full_name: values.responsibleFullName || null,
      p_responsible_cpf: values.responsibleCpf || null,
      p_terms_accepted: values.termsAccepted,
      p_patient_id: prep.patient_id ?? patientId ?? null,
    } as never)
    if (error) throw error
    return data as RequestAttendanceResult
  }

  return {
    success: false,
    reason: undefined,
    message: 'payment_required',
  }
}

/** @deprecated Use submitServiceRequest */
export async function requestAttendance(notes?: string): Promise<RequestAttendanceResult> {
  const { data, error } = await supabase.rpc('patient_request_attendance' as never, {
    p_notes: notes ?? null,
  } as never)
  if (error) throw error
  return data as RequestAttendanceResult
}

export async function joinWaitlist(
  notes?: string,
  patientId?: string | null,
): Promise<JoinWaitlistResult> {
  const { data, error } = await supabase.rpc('patient_join_waitlist' as never, {
    p_notes: notes ?? null,
    p_patient_id: patientId ?? null,
  } as never)
  if (error) throw error
  return data as JoinWaitlistResult
}

export const patientServiceQueryKeys = {
  status: ['paciente', 'service-status'] as const,
  statusForPatient: (patientId?: string | null) =>
    ['paciente', 'service-status', patientId ?? 'default'] as const,
  pendingAssessmentCharge: (patientId: string) =>
    ['paciente', 'pending-assessment-charge', patientId] as const,
  prefill: ['paciente', 'service-request-prefill'] as const,
  prefillForPatient: (patientId?: string | null) =>
    ['paciente', 'service-request-prefill', patientId ?? 'default'] as const,
  legalTerms: ['paciente', 'service-request-legal-terms'] as const,
}
