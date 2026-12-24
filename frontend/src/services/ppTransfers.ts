import { supabase } from '@/lib/supabase'
import { sanitizeStorageFileName } from '@/lib/sanitize'
import { getCurrentProfessional } from '@/services/professionals'

export const INVOICES_NF_BUCKET = 'invoices-nf'
const MAX_INVOICE_FILE_SIZE = 10 * 1024 * 1024
const ALLOWED_INVOICE_MIME = ['application/pdf', 'image/jpeg', 'image/png']

export type TransferStatus =
  | 'aguardando_nf'
  | 'aguardando_validacao'
  | 'liberado'
  | 'transferido'
  | 'falhou'
  | 'cancelado'

export const TRANSFER_STATUS_LABELS: Record<TransferStatus, string> = {
  aguardando_nf: 'Aguardando NF',
  aguardando_validacao: 'Aguardando validação',
  liberado: 'Liberado',
  transferido: 'Transferido',
  falhou: 'Falhou',
  cancelado: 'Cancelado',
}

export const TRANSFER_STATUS_ORDER: TransferStatus[] = [
  'aguardando_nf',
  'aguardando_validacao',
  'liberado',
  'transferido',
  'falhou',
  'cancelado',
]

export const TRANSFER_STATUS_HINTS: Partial<Record<TransferStatus, string>> = {
  aguardando_nf: 'Envie a nota fiscal para liberar o repasse.',
  aguardando_validacao: 'Nota fiscal em análise pela Larsana.',
  liberado: 'Repasse liberado, aguardando transferência para sua conta.',
  transferido: 'Valor creditado na sua conta.',
  falhou: 'Houve falha na transferência. Entre em contato com o suporte.',
  cancelado: 'Este repasse foi cancelado.',
}

const PP_CLASS_LABELS: Record<string, string> = {
  BRONZE: 'Bronze',
  PRATA: 'Prata',
  OURO: 'Ouro',
}

export type PPRepasseInvoice = {
  id: string
  file_name: string | null
  storage_path: string
  uploaded_at: string
}

export type PPRepasseDetail = {
  id: string
  cycle_id: string
  pp_transfer_amount_cents: number
  pp_class: string
  commission_percent: number
  first_month_retention_applied: boolean
  status: TransferStatus
  transferred_at: string | null
  created_at: string
  invoice: PPRepasseInvoice | null
  cycle: {
    cycle_number: number
    session_count: number
    is_first_month_capture: boolean
    started_at: string | null
    closed_at: string | null
    patient_name: string | null
    patient_id: string | null
  } | null
  patient_billing: {
    full_name: string
    cpf: string | null
    full_address: string | null
    responsible_name?: string | null
    responsible_cpf?: string | null
  } | null
}

type RpcBillingPayload = {
  patient_id?: string | null
  full_name?: string | null
  cpf?: string | null
  full_address?: string | null
  responsible_name?: string | null
  responsible_cpf?: string | null
} | null

export function formatPpClassLabel(ppClass: string | null | undefined): string {
  if (!ppClass) return '—'
  return PP_CLASS_LABELS[ppClass] ?? ppClass
}

export async function getPPRepasseDetail(id: string): Promise<PPRepasseDetail | null> {
  const { data, error } = await supabase
    .from('transfers')
    .select(
      `
      id,
      cycle_id,
      pp_transfer_amount_cents,
      pp_class,
      commission_percent,
      first_month_retention_applied,
      status,
      transferred_at,
      created_at,
      professional_invoices (
        id,
        file_name,
        storage_path,
        uploaded_at
      ),
      care_cycles (
        cycle_number,
        session_count,
        is_first_month_capture,
        started_at,
        closed_at,
        patient_id,
        patients ( full_name, cpf )
      )
    `,
    )
    .eq('id', id)
    .maybeSingle()

  if (error) throw error
  if (!data) return null

  const invoiceRaw = data.professional_invoices as PPRepasseInvoice | PPRepasseInvoice[] | null | undefined
  const invoice = Array.isArray(invoiceRaw) ? invoiceRaw[0] ?? null : invoiceRaw ?? null

  const cycleRaw = data.care_cycles as
    | {
        cycle_number: number
        session_count: number
        is_first_month_capture: boolean
        started_at: string | null
        closed_at: string | null
        patient_id: string
        patients: { full_name: string; cpf: string | null } | { full_name: string; cpf: string | null }[] | null
      }
    | null
    | undefined

  const patient = cycleRaw?.patients
  const patientRow = Array.isArray(patient) ? patient[0] : patient
  const patientName = patientRow?.full_name
  const patientId = cycleRaw?.patient_id ?? null

  let rpcBilling: RpcBillingPayload = null
  const { data: billingData, error: billingError } = await supabase.rpc(
    'get_pp_transfer_billing' as never,
    { p_transfer_id: id } as never,
  )
  if (!billingError && billingData) {
    rpcBilling = billingData as RpcBillingPayload
  }

  let fullAddress: string | null = rpcBilling?.full_address ?? null
  if (!fullAddress && patientId) {
    const { data: addressRow } = await supabase
      .from('patient_addresses')
      .select('full_address, street, number, neighborhood, postal_code')
      .eq('patient_id', patientId)
      .order('is_primary', { ascending: false })
      .limit(1)
      .maybeSingle()
    if (addressRow) {
      fullAddress =
        addressRow.full_address ||
        [addressRow.street, addressRow.number, addressRow.neighborhood, addressRow.postal_code]
          .filter(Boolean)
          .join(', ') ||
        null
    }
  }

  const resolvedBillingName = rpcBilling?.full_name ?? patientRow?.full_name ?? null
  const resolvedBillingCpf = rpcBilling?.cpf ?? patientRow?.cpf ?? null

  return {
    id: data.id,
    cycle_id: data.cycle_id,
    pp_transfer_amount_cents: data.pp_transfer_amount_cents,
    pp_class: data.pp_class,
    commission_percent: Number(data.commission_percent),
    first_month_retention_applied: data.first_month_retention_applied,
    status: data.status as TransferStatus,
    transferred_at: data.transferred_at,
    created_at: data.created_at,
    invoice,
    cycle: cycleRaw
      ? {
          cycle_number: cycleRaw.cycle_number,
          session_count: cycleRaw.session_count,
          is_first_month_capture: cycleRaw.is_first_month_capture,
          started_at: cycleRaw.started_at,
          closed_at: cycleRaw.closed_at,
          patient_name: resolvedBillingName ?? patientName ?? null,
          patient_id: rpcBilling?.patient_id ?? patientId,
        }
      : null,
    patient_billing: resolvedBillingName
      ? {
          full_name: resolvedBillingName,
          cpf: resolvedBillingCpf,
          full_address: fullAddress,
          responsible_name: rpcBilling?.responsible_name ?? null,
          responsible_cpf: rpcBilling?.responsible_cpf ?? null,
        }
      : null,
  }
}

async function requireCurrentProfessionalId(): Promise<string> {
  const professional = await getCurrentProfessional()
  if (!professional?.id) throw new Error('Profissional não identificado')
  return professional.id
}

export async function getPPTransferInvoiceSignedUrl(storagePath: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from(INVOICES_NF_BUCKET)
    .createSignedUrl(storagePath, 3600)

  if (error) throw error
  if (!data?.signedUrl) throw new Error('Não foi possível abrir a nota fiscal')
  return data.signedUrl
}

export async function uploadPPTransferInvoice(
  transferId: string,
  file: File,
  previousStoragePath?: string | null,
): Promise<void> {
  if (!ALLOWED_INVOICE_MIME.includes(file.type)) {
    throw new Error('Tipo de arquivo não permitido. Use PDF, JPEG ou PNG.')
  }
  if (file.size > MAX_INVOICE_FILE_SIZE) {
    throw new Error('Arquivo excede o limite de 10 MB.')
  }

  const professionalId = await requireCurrentProfessionalId()
  const safeFileName = sanitizeStorageFileName(file.name)
  const storagePath = `${professionalId}/${transferId}/${Date.now()}-${safeFileName}`

  const { error: uploadError } = await supabase.storage
    .from(INVOICES_NF_BUCKET)
    .upload(storagePath, file, { upsert: false, contentType: file.type })

  if (uploadError) throw uploadError

  const { error: submitError } = await supabase.rpc('submit_pp_transfer_invoice', {
    p_transfer_id: transferId,
    p_storage_path: storagePath,
    p_file_name: file.name,
  })

  if (submitError) {
    await supabase.storage.from(INVOICES_NF_BUCKET).remove([storagePath])
    throw submitError
  }

  if (previousStoragePath && previousStoragePath !== storagePath) {
    await supabase.storage.from(INVOICES_NF_BUCKET).remove([previousStoragePath])
  }
}

export type PPSubRepasseDetail = {
  id: string
  session_id: string
  cycle_id: string
  session_number: number
  session_unit_price_cents: number
  amount_cents: number
  pp_percentage: number
  status: TransferStatus
  transferred_at: string | null
  created_at: string
  patients?: { full_name: string } | null
  care_cycles?: {
    cycle_number: number
    patients?: { full_name: string } | null
  } | null
}

export type PPRepasseListItem = {
  id: string
  kind: 'cycle' | 'sub' | 'assessment'
  amount_cents: number
  status: TransferStatus
  created_at: string
  label: string
  outcome?: 'positive' | 'negative' | null
  due_date?: string | null
}

export type PPAssessmentRepasseSummary = {
  id: string
  assessment_id: string | null
  patient_id: string | null
  amount_cents: number
  base_session_price_cents: number | null
  applied_percent: number | null
  outcome: 'positive' | 'negative' | null
  status: TransferStatus
  due_date: string | null
  transferred_at: string | null
  created_at: string
  invoice: PPRepasseInvoice | null
  invoice_rejection_notes: string | null
}

export type PPAssessmentRepasseDetail = PPAssessmentRepasseSummary & {
  patient_name: string | null
  patient_billing: {
    full_name: string
    cpf: string | null
    full_address: string | null
    responsible_name?: string | null
    responsible_cpf?: string | null
  } | null
}

export async function getPPSubRepasseDetail(id: string): Promise<PPSubRepasseDetail | null> {
  const { data, error } = await supabase
    .from('sub_pp_repasses')
    .select(
      `
      id, session_id, cycle_id, session_number, session_unit_price_cents,
      amount_cents, pp_percentage, status, transferred_at, created_at,
      patients ( full_name ),
      care_cycles ( cycle_number, patients ( full_name ) )
    `,
    )
    .eq('id', id)
    .maybeSingle()

  if (error) throw error
  return data as PPSubRepasseDetail | null
}

export async function getPPAssessmentRepasseByAssessmentId(
  assessmentId: string,
): Promise<PPAssessmentRepasseSummary | null> {
  const { data, error } = await supabase
    .from('assessment_pp_repasses')
    .select(
      `
      id, assessment_id, patient_id, amount_cents, base_session_price_cents,
      applied_percent, outcome, status, due_date, transferred_at, created_at,
      invoice_storage_path, invoice_file_name, invoice_uploaded_at, invoice_rejection_notes
    `,
    )
    .eq('assessment_id', assessmentId)
    .maybeSingle()

  if (error) throw error
  if (!data) return null

  return {
    id: data.id,
    assessment_id: data.assessment_id,
    patient_id: data.patient_id,
    amount_cents: data.amount_cents,
    base_session_price_cents: data.base_session_price_cents,
    applied_percent: data.applied_percent != null ? Number(data.applied_percent) : null,
    outcome: (data.outcome as 'positive' | 'negative' | null) ?? null,
    status: data.status as TransferStatus,
    due_date: data.due_date,
    transferred_at: data.transferred_at,
    created_at: data.created_at,
    invoice: data.invoice_storage_path
      ? {
          id: data.id,
          storage_path: data.invoice_storage_path,
          file_name: data.invoice_file_name,
          uploaded_at: data.invoice_uploaded_at ?? data.created_at,
        }
      : null,
    invoice_rejection_notes: data.invoice_rejection_notes,
  }
}

export async function getPPAssessmentRepasseDetail(
  id: string,
): Promise<PPAssessmentRepasseDetail | null> {
  // Consulta plana sem join em `charges` (tabela sem policy SELECT para PP).
  // Os dados de faturamento (Nome, CPF, endereço e responsável) vêm da RPC SECURITY DEFINER.
  const { data, error } = await supabase
    .from('assessment_pp_repasses')
    .select(
      `
      id, assessment_id, patient_id, amount_cents, base_session_price_cents,
      applied_percent, outcome, status, due_date, transferred_at, created_at,
      invoice_storage_path, invoice_file_name, invoice_uploaded_at, invoice_rejection_notes
    `,
    )
    .eq('id', id)
    .maybeSingle()

  if (error) throw error
  if (!data) return null

  let billing: RpcBillingPayload = null
  const { data: billingData, error: billingError } = await supabase.rpc(
    'get_pp_assessment_repasse_billing' as never,
    { p_repasse_id: id } as never,
  )
  if (!billingError && billingData) {
    billing = billingData as RpcBillingPayload
  }

  const patientId = data.patient_id ?? billing?.patient_id ?? null

  return {
    id: data.id,
    assessment_id: data.assessment_id,
    patient_id: patientId,
    amount_cents: data.amount_cents,
    base_session_price_cents: data.base_session_price_cents,
    applied_percent: data.applied_percent != null ? Number(data.applied_percent) : null,
    outcome: (data.outcome as 'positive' | 'negative' | null) ?? null,
    status: data.status as TransferStatus,
    due_date: data.due_date,
    transferred_at: data.transferred_at,
    created_at: data.created_at,
    invoice: data.invoice_storage_path
      ? {
          id: data.id,
          storage_path: data.invoice_storage_path,
          file_name: data.invoice_file_name,
          uploaded_at: data.invoice_uploaded_at ?? data.created_at,
        }
      : null,
    invoice_rejection_notes: data.invoice_rejection_notes,
    patient_name: billing?.full_name ?? null,
    patient_billing: billing?.full_name
      ? {
          full_name: billing.full_name,
          cpf: billing.cpf ?? null,
          full_address: billing.full_address ?? null,
          responsible_name: billing.responsible_name ?? null,
          responsible_cpf: billing.responsible_cpf ?? null,
        }
      : null,
  }
}

export async function uploadPPAssessmentRepasseInvoice(
  repasseId: string,
  file: File,
  previousStoragePath?: string | null,
): Promise<void> {
  if (!ALLOWED_INVOICE_MIME.includes(file.type)) {
    throw new Error('Tipo de arquivo não permitido. Use PDF, JPEG ou PNG.')
  }
  if (file.size > MAX_INVOICE_FILE_SIZE) {
    throw new Error('Arquivo excede o limite de 10 MB.')
  }

  const professionalId = await requireCurrentProfessionalId()
  const safeFileName = sanitizeStorageFileName(file.name)
  const storagePath = `${professionalId}/assessment-${repasseId}/${Date.now()}-${safeFileName}`

  const { error: uploadError } = await supabase.storage
    .from(INVOICES_NF_BUCKET)
    .upload(storagePath, file, { upsert: false, contentType: file.type })

  if (uploadError) throw uploadError

  const { error: submitError } = await supabase.rpc('submit_pp_assessment_repasse_invoice', {
    p_repasse_id: repasseId,
    p_storage_path: storagePath,
    p_file_name: file.name,
  })

  if (submitError) {
    await supabase.storage.from(INVOICES_NF_BUCKET).remove([storagePath])
    throw submitError
  }

  if (previousStoragePath && previousStoragePath !== storagePath) {
    await supabase.storage.from(INVOICES_NF_BUCKET).remove([previousStoragePath])
  }
}

export async function listPPRepassesCombined(): Promise<PPRepasseListItem[]> {
  const professional = await getCurrentProfessional()
  if (!professional?.id) return []

  const [transfersRes, subRes, assessmentRes] = await Promise.all([
    supabase
      .from('transfers')
      .select('id, pp_transfer_amount_cents, status, created_at, care_cycles ( cycle_number )')
      .eq('professional_id', professional.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('sub_pp_repasses')
      .select('id, amount_cents, status, created_at, session_number, care_cycles ( cycle_number )')
      .eq('substitute_professional_id', professional.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('assessment_pp_repasses')
      .select('id, amount_cents, status, outcome, due_date, created_at, patients ( full_name )')
      .eq('professional_id', professional.id)
      .order('created_at', { ascending: false }),
  ])

  if (transfersRes.error) throw transfersRes.error
  if (subRes.error) throw subRes.error
  if (assessmentRes.error) throw assessmentRes.error

  const cycleItems: PPRepasseListItem[] = (transfersRes.data ?? []).map((row) => {
    const cycle = row.care_cycles as { cycle_number: number } | null
    return {
      id: row.id,
      kind: 'cycle' as const,
      amount_cents: row.pp_transfer_amount_cents,
      status: row.status as TransferStatus,
      created_at: row.created_at,
      label: cycle ? `Ciclo ${cycle.cycle_number}` : 'Ciclo',
    }
  })

  const subItems: PPRepasseListItem[] = (subRes.data ?? []).map((row) => {
    const cycle = row.care_cycles as { cycle_number: number } | null
    return {
      id: row.id,
      kind: 'sub' as const,
      amount_cents: row.amount_cents,
      status: row.status as TransferStatus,
      created_at: row.created_at,
      label: `SUB · Terapia ${row.session_number}${cycle ? ` · Ciclo ${cycle.cycle_number}` : ''}`,
    }
  })

  const assessmentItems: PPRepasseListItem[] = (assessmentRes.data ?? []).map((row) => {
    const patientRaw = row.patients as { full_name: string } | { full_name: string }[] | null
    const patientName = (Array.isArray(patientRaw) ? patientRaw[0] : patientRaw)?.full_name
    const outcome = (row.outcome as 'positive' | 'negative' | null) ?? null
    const prefix = outcome === 'negative' ? 'Av. negativa' : 'Avaliação'
    return {
      id: row.id,
      kind: 'assessment' as const,
      amount_cents: row.amount_cents,
      status: row.status as TransferStatus,
      created_at: row.created_at,
      outcome,
      due_date: row.due_date,
      label: patientName ? `${prefix} · ${patientName}` : prefix,
    }
  })

  return [...cycleItems, ...subItems, ...assessmentItems].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
  )
}
