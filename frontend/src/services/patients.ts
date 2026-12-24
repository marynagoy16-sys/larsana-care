import { supabase } from '@/lib/supabase'
import { sanitizeEmail, sanitizeStorageFileName } from '@/lib/sanitize'
import {
  assertAuthEmailAvailable,
  EMAIL_IN_USE_BY_ANOTHER_ACCOUNT_MESSAGE,
} from '@/services/authEmailCheck'
import type { Tables, TablesInsert, TablesUpdate } from '@/types/database'
import { reaisToCents, type AddressStepValues, type PatientWizardValues, type ResponsibleStepValues } from '@/schemas/patient'

const PATIENT_DOCS_BUCKET = 'patient-documents'
const MAX_FILE_SIZE = 10 * 1024 * 1024
const ALLOWED_MIME = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
const PAGE_SIZE = 10

export type Patient = Tables<'patients'>
export type PatientListItem = Patient & {
  regions?: { name: string; code: string } | null
  cities?: { name: string } | null
  professionals?: { id: string; full_name: string } | null
}

export interface PatientFilters {
  search?: string
  care_status?: string
  patient_level?: string
  region_id?: string
  is_data_complete?: boolean
  sem_pp?: boolean
  is_valor_social?: boolean
  page?: number
  pageSize?: number
  sortBy?: 'full_name' | 'created_at'
  sortDir?: 'asc' | 'desc'
}

export interface PatientStats {
  total: number
  ativos: number
  pausa: number
  incompletos: number
  sem_pp: number
  valor_social: number
}

import { PAUSE_CARE_STATUSES } from '@/lib/patientCareStatus'

export async function getPatientStats(): Promise<PatientStats> {
  const [totalRes, ativosRes, pausaRes, incompletosRes, semPpRes, valorSocialRes] = await Promise.all([
    supabase.from('patients').select('*', { count: 'exact', head: true }),
    supabase.from('patients').select('*', { count: 'exact', head: true }).eq('care_status', 'ATIVO').eq('is_active', true),
    supabase.from('patients').select('*', { count: 'exact', head: true }).in('care_status', PAUSE_CARE_STATUSES),
    supabase.from('patients').select('*', { count: 'exact', head: true }).eq('is_data_complete', false),
    supabase.from('patients').select('*', { count: 'exact', head: true }).is('allocated_professional_id', null),
    supabase.from('patients').select('*', { count: 'exact', head: true }).eq('is_valor_social', true),
  ])

  for (const res of [totalRes, ativosRes, pausaRes, incompletosRes, semPpRes, valorSocialRes]) {
    if (res.error) throw res.error
  }

  return {
    total: totalRes.count ?? 0,
    ativos: ativosRes.count ?? 0,
    pausa: pausaRes.count ?? 0,
    incompletos: incompletosRes.count ?? 0,
    sem_pp: semPpRes.count ?? 0,
    valor_social: valorSocialRes.count ?? 0,
  }
}

export async function listPatients(filters: PatientFilters = {}) {
  const page = filters.page ?? 0
  const pageSize = filters.pageSize ?? PAGE_SIZE
  const sortBy = filters.sortBy ?? 'created_at'
  const ascending = filters.sortDir === 'asc'

  let query = supabase
    .from('patients')
    .select('*, regions(name, code), cities(name), professionals!patients_allocated_professional_id_fkey(id, full_name)', { count: 'exact' })
    .order(sortBy, { ascending })
    .range(page * pageSize, (page + 1) * pageSize - 1)

  if (filters.search) {
    query = query.or(`full_name.ilike.%${filters.search}%,cpf.ilike.%${filters.search}%`)
  }
  if (filters.care_status) {
    query = query.eq('care_status', filters.care_status as Patient['care_status'])
    // O badge e o card "Ativos" exigem cadastro ligado. care_status ATIVO sozinho
    // ainda inclui pacientes que o admin inativou.
    if (filters.care_status === 'ATIVO') {
      query = query.eq('is_active', true)
    }
  }
  if (filters.patient_level) {
    query = query.eq('patient_level', filters.patient_level as Patient['patient_level'])
  }
  if (filters.region_id) {
    query = query.eq('region_id', filters.region_id)
  }
  if (filters.is_data_complete === false) {
    query = query.eq('is_data_complete', false)
  }
  if (filters.sem_pp) {
    query = query.is('allocated_professional_id', null)
  }
  if (filters.is_valor_social) {
    query = query.eq('is_valor_social', true)
  }

  const { data, error, count } = await query
  if (error) throw error
  return { data: data as PatientListItem[], count: count ?? 0 }
}

export async function getPatient(id: string) {
  const { data, error } = await supabase
    .from('patients')
    .select('*, regions(name, code), cities(name), professionals!patients_allocated_professional_id_fkey(id, full_name), patient_responsibles(*), patient_addresses(*), patient_documents(*)')
    .eq('id', id)
    .single()
  if (error) throw error
  return data
}

export function defaultVisibleToPpForDocumentType(
  documentType: Tables<'patient_documents'>['document_type'],
): boolean {
  return documentType === 'EXAME' || documentType === 'LAUDO'
}

export async function getPatientDocumentSignedUrl(storagePath: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from(PATIENT_DOCS_BUCKET)
    .createSignedUrl(storagePath, 3600)

  if (error) throw error
  if (!data?.signedUrl) throw new Error('Não foi possível abrir o documento.')
  return data.signedUrl
}

export async function uploadPatientDocument(
  patientId: string,
  file: File,
  documentType: Tables<'patient_documents'>['document_type'],
  visibleToPp?: boolean,
) {
  if (!ALLOWED_MIME.includes(file.type)) {
    throw new Error('Tipo de arquivo não permitido. Use PDF, JPEG, PNG ou WebP.')
  }
  if (file.size > MAX_FILE_SIZE) {
    throw new Error('Arquivo excede o limite de 10 MB.')
  }

  const { data: { user } } = await supabase.auth.getUser()
  const safeFileName = sanitizeStorageFileName(file.name)
  const storagePath = `${patientId}/${Date.now()}-${safeFileName}`
  const resolvedVisibleToPp =
    documentType === 'RG'
      ? false
      : (visibleToPp ?? defaultVisibleToPpForDocumentType(documentType))

  const { error: uploadError } = await supabase.storage
    .from(PATIENT_DOCS_BUCKET)
    .upload(storagePath, file, { upsert: false })

  if (uploadError) throw uploadError

  const { data, error } = await supabase
    .from('patient_documents')
    .insert({
      patient_id: patientId,
      document_type: documentType,
      storage_path: storagePath,
      file_name: file.name,
      uploaded_by: user?.id ?? null,
      visible_to_pp: resolvedVisibleToPp,
    })
    .select()
    .single()

  if (error) throw error
  return data
}

export async function updatePatientDocumentVisibility(
  documentId: string,
  visibleToPp: boolean,
) {
  const { data, error } = await supabase
    .from('patient_documents')
    .update({ visible_to_pp: visibleToPp })
    .eq('id', documentId)
    .select()
    .single()

  if (error) throw error
  return data
}

export async function deletePatientDocument(documentId: string) {
  const { data: doc, error: fetchError } = await supabase
    .from('patient_documents')
    .select('storage_path')
    .eq('id', documentId)
    .single()

  if (fetchError) throw fetchError

  if (doc?.storage_path) {
    await supabase.storage.from(PATIENT_DOCS_BUCKET).remove([doc.storage_path])
  }

  const { error } = await supabase.from('patient_documents').delete().eq('id', documentId)
  if (error) throw error
}

export async function upsertResponsible(
  patientId: string,
  values: ResponsibleStepValues & { id?: string },
) {
  let excludeUserId: string | null = null
  let currentNormalizedEmail: string | null = null
  if (values.id) {
    const { data: existing, error: fetchErr } = await supabase
      .from('patient_responsibles')
      .select('user_id, email')
      .eq('id', values.id)
      .maybeSingle()
    if (fetchErr) throw fetchErr
    excludeUserId = existing?.user_id ?? null
    currentNormalizedEmail = existing?.email ? sanitizeEmail(existing.email) : null
  }

  const normalizedEmail = values.email ? sanitizeEmail(values.email) : ''
  if (normalizedEmail && (!values.id || normalizedEmail !== currentNormalizedEmail)) {
    await assertAuthEmailAvailable(normalizedEmail, {
      excludeUserId,
      message: EMAIL_IN_USE_BY_ANOTHER_ACCOUNT_MESSAGE,
    })
  }

  const payload = {
    patient_id: patientId,
    full_name: values.full_name,
    cpf: values.cpf,
    email: normalizedEmail || values.email,
    phone: values.phone,
    backup_phone: values.backup_phone ?? null,
    is_primary: values.is_primary,
  }

  if (values.id) {
    const { data, error } = await supabase
      .from('patient_responsibles')
      .update(payload)
      .eq('id', values.id)
      .select()
      .single()
    if (error) throw error
    return data
  }

  const { data, error } = await supabase
    .from('patient_responsibles')
    .insert(payload)
    .select()
    .single()
  if (error) throw error
  return data
}

async function resolveCityRegion(cityId: string) {
  const { data: city, error } = await supabase
    .from('cities')
    .select('id, region_id')
    .eq('id', cityId)
    .single()
  if (error) throw error
  return { cityId: city.id, regionId: city.region_id }
}

async function syncPatientGeography(patientId: string, cityId: string) {
  const geography = await resolveCityRegion(cityId)
  const { error } = await supabase
    .from('patients')
    .update({ city_id: geography.cityId, region_id: geography.regionId })
    .eq('id', patientId)
  if (error) throw error
  return geography
}

export async function upsertAddress(
  patientId: string,
  values: AddressStepValues & { id?: string },
) {
  const payload = {
    patient_id: patientId,
    street: values.street,
    number: values.number,
    complement: values.complement ?? null,
    neighborhood: values.neighborhood,
    postal_code: values.postal_code,
    city_id: values.city_id,
    full_address: values.full_address,
    is_primary: true,
  }

  if (values.id) {
    const { data, error } = await supabase
      .from('patient_addresses')
      .update(payload)
      .eq('id', values.id)
      .select()
      .single()
    if (error) throw error
    await syncPatientGeography(patientId, values.city_id)
    return data
  }

  const { data, error } = await supabase
    .from('patient_addresses')
    .insert(payload)
    .select()
    .single()
  if (error) throw error
  await syncPatientGeography(patientId, values.city_id)
  return data
}

export async function createPatientWizard(
  values: PatientWizardValues,
  pendingFiles: {
    file: File
    document_type: Tables<'patient_documents'>['document_type']
    visible_to_pp?: boolean
  }[] = [],
) {
  const { patient, responsible, address } = values

  await assertAuthEmailAvailable(responsible.email, {
    message: EMAIL_IN_USE_BY_ANOTHER_ACCOUNT_MESSAGE,
  })

  const geography = await resolveCityRegion(address.city_id)

  const { data: createdPatient, error: patientError } = await supabase
    .from('patients')
    .insert({
      full_name: patient.full_name,
      cpf: patient.cpf,
      birth_date: patient.birth_date,
      patient_level: patient.patient_level,
      care_status: patient.care_status,
      region_id: geography.regionId,
      city_id: geography.cityId,
      allocated_professional_id: patient.allocated_professional_id ?? null,
      suggested_weekly_frequency: patient.suggested_weekly_frequency ?? null,
      attendance_period: patient.attendance_period ?? null,
      technical_category: patient.technical_category ?? null,
      clinical_summary: patient.clinical_summary ?? null,
      is_valor_social: patient.is_valor_social,
      valor_social_amount_cents: patient.is_valor_social ? reaisToCents(patient.valor_social_reais) : null,
      payment_timing: patient.payment_timing,
      is_data_complete: true,
    } satisfies TablesInsert<'patients'>)
    .select()
    .single()

  if (patientError) throw patientError

  const { error: responsibleError } = await supabase.from('patient_responsibles').insert({
    patient_id: createdPatient.id,
    full_name: responsible.full_name,
    cpf: responsible.cpf,
    email: responsible.email ? sanitizeEmail(responsible.email) : responsible.email,
    phone: responsible.phone,
    backup_phone: responsible.backup_phone ?? null,
    is_primary: responsible.is_primary,
  })

  if (responsibleError) throw responsibleError

  const { error: addressError } = await supabase.from('patient_addresses').insert({
    patient_id: createdPatient.id,
    street: address.street,
    number: address.number,
    complement: address.complement ?? null,
    neighborhood: address.neighborhood,
    postal_code: address.postal_code,
    city_id: address.city_id,
    full_address: address.full_address,
    is_primary: true,
  })

  if (addressError) throw addressError

  for (const doc of pendingFiles) {
    await uploadPatientDocument(createdPatient.id, doc.file, doc.document_type, doc.visible_to_pp)
  }

  return createdPatient
}

export async function setPatientsActive(ids: string[], isActive: boolean) {
  if (ids.length === 0) return
  const { error } = await supabase.from('patients').update({ is_active: isActive }).in('id', ids)
  if (error) throw error
}

const PENDING_ASSESSMENT_STATUSES = ['avaliacao_feita', 'proposta_enviada', 'em_analise'] as const

export async function updatePatient(id: string, values: TablesUpdate<'patients'>) {
  const { data, error } = await supabase.from('patients').update(values).eq('id', id).select().single()
  if (error) throw error
  return data
}

export async function savePrimaryResponsibleContact(
  patientId: string,
  patientName: string,
  contact: { email: string | null; phone: string | null },
) {
  const { data: rows, error } = await supabase
    .from('patient_responsibles')
    .select('id, is_primary, user_id, email')
    .eq('patient_id', patientId)

  if (error) throw error

  const primary = rows?.find((row) => row.is_primary) ?? rows?.[0]
  const normalizedEmail = contact.email ? sanitizeEmail(contact.email) : null
  const currentNormalizedEmail = primary?.email ? sanitizeEmail(primary.email) : null

  if (normalizedEmail && normalizedEmail !== currentNormalizedEmail) {
    await assertAuthEmailAvailable(normalizedEmail, {
      excludeUserId: primary?.user_id ?? null,
      message: EMAIL_IN_USE_BY_ANOTHER_ACCOUNT_MESSAGE,
    })
  }

  if (primary) {
    const { error: updateError } = await supabase
      .from('patient_responsibles')
      .update({
        email: normalizedEmail,
        phone: contact.phone,
      })
      .eq('id', primary.id)
    if (updateError) throw updateError
    return
  }

  if (!normalizedEmail && !contact.phone) return

  const { error: insertError } = await supabase.from('patient_responsibles').insert({
    patient_id: patientId,
    full_name: patientName,
    email: normalizedEmail,
    phone: contact.phone,
    is_primary: true,
  })
  if (insertError) throw insertError
}

/** Encerra demanda e avaliação que ainda não foram concluídas quando o paciente vai a óbito. */
export async function cancelOpenWorkForDeath(patientId: string) {
  const { error: demandError } = await supabase
    .from('demands')
    .update({ status: 'cancelada' })
    .eq('patient_id', patientId)
    .in('status', ['aberta', 'alocada'])
  if (demandError) throw demandError

  const { error: assessmentError } = await supabase
    .from('initial_assessments')
    .update({ status: 'cancelada' })
    .eq('patient_id', patientId)
    .in('status', [...PENDING_ASSESSMENT_STATUSES])
  if (assessmentError) throw assessmentError
}

export async function deletePatient(id: string) {
  const { error } = await supabase.from('patients').delete().eq('id', id)
  if (error) throw error
}
