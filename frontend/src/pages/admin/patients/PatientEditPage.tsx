import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import { sanitizeEmail } from '@/lib/sanitize'
import { mapSupabaseError } from '@/lib/supabase-errors'
import { useNavigate, useParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { CrudDrawer } from '@/components/crud/CrudDrawer'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { FormActions } from '@/components/crud/FormActions'
import { MaskedInput } from '@/components/forms/MaskedInput'
import { CityRegionFields } from '@/components/forms/CityRegionFields'
import { patientEditSchema, reaisToCents, type PatientEditValues } from '@/schemas/patient'
import { centsToReaisInput } from '@/services/pricing'
import { usePatient } from '@/hooks/queries/usePatients'
import { useUpdatePatient } from '@/hooks/mutations/usePatientMutations'
import { cancelOpenWorkForDeath, savePrimaryResponsibleContact } from '@/services/patients'
import {
  assertAuthEmailAvailable,
  checkAuthEmailExists,
  EMAIL_IN_USE_BY_ANOTHER_ACCOUNT_MESSAGE,
  isValidEmailSyntax,
} from '@/services/authEmailCheck'
import { patientLevelLabels, attendancePeriodLabels } from '@/constants/labels'
import { Checkbox } from '@/components/ui/checkbox'
import { PatientCareStatusSelect } from '@/components/forms/PatientCareStatusSelect'
import { PatientTechnicalCategorySelect } from '@/components/forms/PatientTechnicalCategorySelect'
import { DetailPageSkeleton } from '@/components/crud/list-page/CrudListSkeleton'
import { applyMask } from '@/lib/masks'

export function PatientEditPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { data: patient, isLoading } = usePatient(id)
  const updatePatient = useUpdatePatient()
  const [isSaving, setIsSaving] = useState(false)
  const { data: professionals = [] } = useQuery({
    queryKey: ['admin', 'professionals', 'options'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('professionals')
        .select('id, full_name, is_active')
        .order('full_name')
      if (error) throw error
      return data ?? []
    },
  })

  const form = useForm<PatientEditValues>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(patientEditSchema) as any,
    defaultValues: {
      full_name: '',
      cpf: '',
      birth_date: '',
      patient_level: 'N1',
      care_status: 'ATIVO',
      region_id: '',
      city_id: '',
      attendance_period: null,
      technical_category: null,
      clinical_summary: '',
      is_valor_social: false,
      valor_social_reais: '',
      payment_timing: 'pos_ciclo',
      death_date: '',
      responsible_email: '',
      responsible_phone: '',
    },
  })

  const regionId = form.watch('region_id')
  const cityId = form.watch('city_id')
  const careStatus = form.watch('care_status')
  const isValorSocial = form.watch('is_valor_social')
  const isDirty = form.formState.isDirty
  const loadedStamp = patient ? `${patient.id}:${patient.updated_at}` : null

  useEffect(() => {
    if (!patient || !loadedStamp || isDirty) return
    const responsibles = patient.patient_responsibles ?? []
    const primaryResponsible = responsibles.find((item) => item.is_primary) ?? responsibles[0]
    form.reset({
      full_name: patient.full_name,
      cpf: patient.cpf ?? '',
      birth_date: patient.birth_date ?? '',
      patient_level: patient.patient_level,
      care_status: patient.care_status,
      region_id: patient.region_id ?? '',
      city_id: patient.city_id ?? '',
      allocated_professional_id: patient.allocated_professional_id,
      suggested_weekly_frequency: patient.suggested_weekly_frequency == null
        ? null
        : Number(patient.suggested_weekly_frequency),
      attendance_period: patient.attendance_period ?? null,
      technical_category: patient.technical_category ?? null,
      clinical_summary: patient.clinical_summary ?? '',
      is_valor_social: patient.is_valor_social,
      valor_social_reais: centsToReaisInput(patient.valor_social_amount_cents),
      payment_timing: patient.payment_timing ?? 'pos_ciclo',
      death_date: patient.death_date ?? '',
      responsible_email: primaryResponsible?.email ?? '',
      responsible_phone: primaryResponsible?.phone ? applyMask('phone', primaryResponsible.phone) : '',
    })
    // `form` muda de identidade a cada render; depender dele apagava a edição.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadedStamp, isDirty])

  if (isLoading) {
    return (
      <CrudDrawer
        open
        onOpenChange={(open) => !open && id && navigate(`/admin/pacientes/${id}`)}
        title="Editar paciente"
        size="lg"
      >
        <DetailPageSkeleton fields={8} />
      </CrudDrawer>
    )
  }

  if (!patient || !id) {
    return <div className="p-6 text-muted-foreground">Paciente não encontrado.</div>
  }

  const responsibles = patient.patient_responsibles ?? []
  const primaryResponsible = responsibles.find((item) => item.is_primary) ?? responsibles[0]
  const currentResponsibleEmail = primaryResponsible?.email ? sanitizeEmail(primaryResponsible.email) : ''

  const verifyResponsibleEmailAvailability = async (emailValue: string): Promise<boolean> => {
    const clean = sanitizeEmail(emailValue)
    if (!clean || !isValidEmailSyntax(clean) || clean === currentResponsibleEmail) {
      if (form.formState.errors.responsible_email?.type === 'manual') {
        form.clearErrors('responsible_email')
      }
      return true
    }
    try {
      const exists = await checkAuthEmailExists(clean, {
        excludeUserId: primaryResponsible?.user_id ?? null,
      })
      if (exists) {
        form.setError('responsible_email', {
          type: 'manual',
          message: EMAIL_IN_USE_BY_ANOTHER_ACCOUNT_MESSAGE,
        })
        return false
      }
      if (form.formState.errors.responsible_email?.type === 'manual') {
        form.clearErrors('responsible_email')
      }
      return true
    } catch {
      return true
    }
  }

  return (
    <CrudDrawer
      open
      onOpenChange={(open) => !open && navigate(`/admin/pacientes/${id}`)}
      title="Editar paciente"
      description={patient.full_name}
      size="lg"
    >
      <Form {...form}>
        <form
          onSubmit={form.handleSubmit(async (values) => {
            setIsSaving(true)
            try {
              const normalizedEmail = values.responsible_email ? sanitizeEmail(values.responsible_email) : ''
              if (normalizedEmail && normalizedEmail !== currentResponsibleEmail) {
                try {
                  await assertAuthEmailAvailable(normalizedEmail, {
                    excludeUserId: primaryResponsible?.user_id ?? null,
                    message: EMAIL_IN_USE_BY_ANOTHER_ACCOUNT_MESSAGE,
                  })
                } catch (err) {
                  const message = err instanceof Error ? err.message : EMAIL_IN_USE_BY_ANOTHER_ACCOUNT_MESSAGE
                  form.setError('responsible_email', { type: 'manual', message })
                  toast.error(message)
                  return
                }
              }

              await updatePatient.mutateAsync({
                id,
                values: {
                  full_name: values.full_name,
                  cpf: values.cpf,
                  birth_date: values.birth_date,
                  patient_level: values.patient_level,
                  care_status: values.care_status,
                  region_id: values.region_id,
                  city_id: values.city_id,
                  allocated_professional_id: values.allocated_professional_id,
                  suggested_weekly_frequency: values.suggested_weekly_frequency,
                  attendance_period: values.attendance_period,
                  technical_category: values.technical_category,
                  clinical_summary: values.clinical_summary,
                  is_valor_social: values.is_valor_social,
                  valor_social_amount_cents: values.is_valor_social ? reaisToCents(values.valor_social_reais) : null,
                  payment_timing: values.payment_timing,
                  death_date: values.care_status === 'OBITO' ? values.death_date : null,
                },
              })
              await savePrimaryResponsibleContact(id, values.full_name, {
                email: values.responsible_email,
                phone: values.responsible_phone,
              })
              if (values.care_status === 'OBITO') {
                await cancelOpenWorkForDeath(id)
              }
              navigate(`/admin/pacientes/${id}`)
            } catch (err) {
              toast.error(mapSupabaseError(err instanceof Error ? err : new Error('Não foi possível salvar as alterações.')))
            } finally {
              setIsSaving(false)
            }
          }, () => {
            toast.error('Não foi possível salvar. Revise os campos destacados.')
          })}
          className="space-y-4"
        >
          <FormField control={form.control} name="full_name" render={({ field }) => (
            <FormItem><FormLabel>Nome completo</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
          )} />
          <FormField control={form.control} name="cpf" render={({ field }) => (
            <FormItem><FormLabel>CPF</FormLabel><FormControl><MaskedInput mask="cpf" value={field.value ?? ''} onChange={field.onChange} /></FormControl><FormMessage /></FormItem>
          )} />
          <FormField control={form.control} name="birth_date" render={({ field }) => (
            <FormItem><FormLabel>Data de nascimento</FormLabel><FormControl><Input type="date" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>
          )} />
          <FormField control={form.control} name="responsible_email" render={({ field }) => (
            <FormItem>
              <FormLabel>E-mail do responsável</FormLabel>
              <FormControl>
                <Input
                  type="email"
                  autoComplete="off"
                  {...field}
                  value={field.value ?? ''}
                  onChange={(e) => {
                    field.onChange(e)
                    if (form.formState.errors.responsible_email?.type === 'manual') {
                      form.clearErrors('responsible_email')
                    }
                  }}
                  onBlur={(e) => {
                    field.onBlur()
                    void verifyResponsibleEmailAvailability(e.target.value)
                  }}
                />
              </FormControl>
              <p className="text-xs text-muted-foreground">
                O aplicativo não tem login do paciente. Quem entra é o responsável principal, com o e-mail da conta vinculada a ele.
              </p>
              <FormMessage />
            </FormItem>
          )} />
          <FormField control={form.control} name="responsible_phone" render={({ field }) => (
            <FormItem>
              <FormLabel>Telefone do responsável</FormLabel>
              <FormControl>
                <MaskedInput mask="phone" value={field.value ?? ''} onChange={field.onChange} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )} />
          <FormField control={form.control} name="allocated_professional_id" render={({ field }) => (
            <FormItem>
              <FormLabel>Profissional responsável</FormLabel>
              <Select
                value={field.value ?? 'none'}
                onValueChange={(value) => field.onChange(value === 'none' ? null : value)}
              >
                <FormControl><SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger></FormControl>
                <SelectContent>
                  <SelectItem value="none">Nenhum</SelectItem>
                  {professionals.map((professional) => (
                    <SelectItem key={professional.id} value={professional.id}>
                      {professional.is_active ? professional.full_name : `${professional.full_name} (inativo)`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )} />
          <div className="grid grid-cols-2 gap-4">
            <FormField control={form.control} name="patient_level" render={({ field }) => (
              <FormItem>
                <FormLabel>Nível</FormLabel>
                <Select onValueChange={field.onChange} value={field.value}>
                  <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                  <SelectContent>
                    {Object.entries(patientLevelLabels).map(([k, v]) => (
                      <SelectItem key={k} value={k}>{v}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )} />
            <FormField control={form.control} name="care_status" render={({ field }) => (
              <FormItem>
                <FormLabel>Status</FormLabel>
                <FormControl>
                  <PatientCareStatusSelect value={field.value} onValueChange={field.onChange} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )} />
            {careStatus === 'OBITO' && (
              <FormField control={form.control} name="death_date" render={({ field }) => (
                <FormItem>
                  <FormLabel>Data do óbito</FormLabel>
                  <FormControl><Input type="date" {...field} value={field.value ?? ''} /></FormControl>
                  <p className="text-xs text-muted-foreground">
                    Avaliação ou demanda ainda em aberto deste paciente passa para cancelada.
                  </p>
                  <FormMessage />
                </FormItem>
              )} />
            )}
            <FormField control={form.control} name="technical_category" render={({ field }) => (
              <FormItem>
                <FormLabel>Categoria técnica de atendimento</FormLabel>
                <FormControl>
                  <PatientTechnicalCategorySelect
                    value={field.value}
                    onValueChange={field.onChange}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )} />
          </div>
          <FormField control={form.control} name="city_id" render={() => (
            <FormItem>
              <CityRegionFields
                cityId={cityId ?? ''}
                regionId={regionId ?? ''}
                onCityChange={(nextCityId, nextRegionId) => {
                  form.setValue('city_id', nextCityId, { shouldValidate: true, shouldDirty: true })
                  form.setValue('region_id', nextRegionId, { shouldValidate: true, shouldDirty: true })
                }}
              />
              <FormMessage />
            </FormItem>
          )} />
          <FormField control={form.control} name="region_id" render={() => (
            <FormItem className="hidden">
              <FormMessage />
            </FormItem>
          )} />
          <div className="grid grid-cols-2 gap-4">
            <FormField control={form.control} name="suggested_weekly_frequency" render={({ field }) => (
              <FormItem>
                <FormLabel>Frequência semanal</FormLabel>
                <Select
                  value={field.value == null || Number.isNaN(Number(field.value)) ? '__none__' : String(field.value)}
                  onValueChange={(value) => field.onChange(value === '__none__' ? null : Number(value))}
                >
                  <FormControl><SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger></FormControl>
                  <SelectContent>
                    <SelectItem value="__none__">Não informada</SelectItem>
                    {[1, 2, 3, 4, 5, 6, 7].map((count) => (
                      <SelectItem key={count} value={String(count)}>{count}x por semana</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )} />
            <FormField control={form.control} name="is_valor_social" render={({ field }) => (
              <FormItem className="flex items-end gap-3 space-y-0 pb-2">
                <FormControl>
                  <Checkbox
                    checked={field.value}
                    onCheckedChange={(checked) => field.onChange(checked === true)}
                  />
                </FormControl>
                <FormLabel>Valor social</FormLabel>
                <FormMessage />
              </FormItem>
            )} />
          </div>
          <FormField control={form.control} name="payment_timing" render={({ field }) => (
            <FormItem>
              <FormLabel>Momento do pagamento</FormLabel>
              <Select value={field.value} onValueChange={field.onChange}>
                <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                <SelectContent>
                  <SelectItem value="pos_ciclo">Paga no final do ciclo</SelectItem>
                  <SelectItem value="antecipado">Paga no começo do ciclo</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Vale para todos os ciclos deste paciente. Quem paga no começo pode ter desconto. Quem paga no final é cobrado 7 dias depois da última terapia.
              </p>
              <FormMessage />
            </FormItem>
          )} />
          {isValorSocial ? (
            <FormField control={form.control} name="valor_social_reais" render={({ field }) => (
              <FormItem>
                <FormLabel>Valor social do ciclo (R$)</FormLabel>
                <FormControl>
                  <Input
                    inputMode="decimal"
                    placeholder="1500,00"
                    value={field.value ?? ''}
                    onChange={field.onChange}
                  />
                </FormControl>
                <p className="text-xs text-muted-foreground">Total fixo de cada ciclo, no lugar da tabela de preços.</p>
                <FormMessage />
              </FormItem>
            )} />
          ) : null}
          <FormField control={form.control} name="attendance_period" render={({ field }) => (
            <FormItem>
              <FormLabel>Período de atendimento</FormLabel>
              <Select
                onValueChange={(v) => field.onChange(v === '__none__' ? null : v)}
                value={field.value ?? '__none__'}
              >
                <FormControl><SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger></FormControl>
                <SelectContent>
                  <SelectItem value="__none__">Não informado</SelectItem>
                  {Object.entries(attendancePeriodLabels).map(([k, v]) => (
                    <SelectItem key={k} value={k}>{v}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )} />
          <FormField control={form.control} name="clinical_summary" render={({ field }) => (
            <FormItem><FormLabel>Resumo clínico</FormLabel><FormControl><Textarea {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>
          )} />
          <FormActions
            onCancel={() => navigate(`/admin/pacientes/${id}`)}
            isSubmitting={isSaving || updatePatient.isPending}
            submitLabel="Salvar"
          />
        </form>
      </Form>
    </CrudDrawer>
  )
}
