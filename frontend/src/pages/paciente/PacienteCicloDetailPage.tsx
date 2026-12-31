import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { uploadRescheduleCertificate } from '@/services/sessionReschedule'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarClock, CreditCard, UserCog } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { CycleSessionsProgress } from '@/components/cycles/CycleSessionsProgress'
import { EarlyCyclePaymentCard } from '@/components/paciente/EarlyCyclePaymentCard'
import { PatientRescheduleSessionDialog } from '@/components/paciente/PatientRescheduleSessionDialog'
import { PatientChangeProfessionalDialog } from '@/components/paciente/PatientChangeProfessionalDialog'
import { PacienteEmptyState, PacienteSubpageShell } from '@/components/paciente/PacienteSubpageShell'
import { sessionStatusLabels } from '@/constants/labels'
import { cycleTherapyProgress, sessionDisplayLabel } from '@/lib/cycleProgress'
import { formatDate, formatDateTime } from '@/lib/formatters'
import { getOpenProfessionalChange, patientCareHandoverQueryKeys } from '@/services/patientCareHandover'
import { payActiveCycleEarly } from '@/services/patientPayments'
import { loadPatientCycleDetail, patientTreatmentQueryKeys } from '@/services/patientTreatment'
import { CycleLegalAcceptancePanel } from '@/components/legal/CycleLegalAcceptancePanel'
import { cn } from '@/lib/utils'

function sessionStatusBadgeClass(status: string) {
  if (status === 'realizada') {
    return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
  }
  if (status === 'prevista' || status === 'remarcada') {
    return 'bg-sky-100 text-sky-900 dark:bg-sky-950/40 dark:text-sky-300'
  }
  if (status === 'falta' || status === 'cancelada_sem_justificativa') {
    return 'bg-red-100 text-red-800 dark:bg-red-950/40 dark:text-red-300'
  }
  return 'bg-muted text-muted-foreground'
}

export function PacienteCicloDetailPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [rescheduleSessionId, setRescheduleSessionId] = useState<string | null>(null)
  const [rescheduleScheduledAt, setRescheduleScheduledAt] = useState<string | null>(null)
  const [cancelOpen, setCancelOpen] = useState(false)
  const [cancelReason, setCancelReason] = useState('financeiro')
  const [cancelNote, setCancelNote] = useState('')
  const [cancelFile, setCancelFile] = useState<File | null>(null)
  const [cancelError, setCancelError] = useState<string | null>(null)
  const [cancelBusy, setCancelBusy] = useState(false)
  const [changeProfessionalOpen, setChangeProfessionalOpen] = useState(false)

  const { data: cycle, isLoading, refetch } = useQuery({
    queryKey: patientTreatmentQueryKeys.detail(id),
    queryFn: () => loadPatientCycleDetail(id),
    enabled: !!id,
  })

  const { data: openProfessionalChange, refetch: refetchOpenChange } = useQuery({
    queryKey: patientCareHandoverQueryKeys.openChange(id),
    queryFn: () => getOpenProfessionalChange(id),
    enabled: !!id,
  })

  const payEarlyMutation = useMutation({
    mutationFn: (cycleId: string) => payActiveCycleEarly(cycleId),
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: ['paciente', 'charges-list'] })
      void queryClient.invalidateQueries({ queryKey: patientTreatmentQueryKeys.detail(id) })
      navigate(`/paciente/pagamentos/${res.charge_id}`)
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Não foi possível gerar o pagamento antecipado.')
    },
  })

  const needsImmediatePayment = cycle
    ? cycle.status === 'aguardando_pagamento' || Boolean(cycle.pendingChargeId)
    : false
  const canPayEarly = cycle
    ? cycle.payment_timing === 'pos_ciclo'
      && cycle.payment_status !== 'pago'
      && !cycle.pendingChargeId
      && (cycle.status === 'ativo' || cycle.status === 'em_pausa')
    : false
  const payHref = cycle?.pendingChargeId
    ? `/paciente/pagamentos/${cycle.pendingChargeId}`
    : '/paciente/pagamentos'

  const canReschedule =
    (cycle?.status === 'ativo' || cycle?.status === 'em_pausa') &&
    (cycle.payment_status === 'pago' || cycle.payment_timing === 'pos_ciclo')
  const progress = cycle
    ? cycleTherapyProgress(cycle.cycle_number, cycle.session_count, cycle.completedSessions)
    : { done: 0, total: 0 }
  const canRequestProfessionalChange =
    Boolean(cycle?.professionalName) &&
    (cycle?.status === 'ativo' || cycle?.status === 'em_pausa') &&
    !openProfessionalChange

  return (
    <PacienteSubpageShell
      title={cycle ? `Ciclo #${cycle.cycle_number}` : 'Ciclo'}
      backTo="/paciente/tratamento"
      loading={isLoading}
    >
      <div className="space-y-6 pb-8">
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Carregando ciclo…</p>
        ) : !cycle ? (
          <PacienteEmptyState message="Ciclo não encontrado." />
        ) : (
          <>
            {needsImmediatePayment && (
              <CycleLegalAcceptancePanel
                cycleId={cycle.id}
                onAccepted={() => void refetch()}
              />
            )}

            {needsImmediatePayment && (
              <div className="rounded-xl border border-amber-200/80 bg-amber-50/80 dark:border-amber-900/40 dark:bg-amber-950/25 p-4">
                <div className="flex items-start gap-3">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-amber-100 dark:bg-amber-900/40">
                    <CreditCard size={18} className="text-amber-800 dark:text-amber-300" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-3">
                    <div>
                      <p className="font-semibold text-foreground">Pagamento pendente</p>
                      <p className="text-sm text-muted-foreground mt-1">
                        {cycle.status === 'aguardando_pagamento'
                          ? 'Pague este ciclo para liberar as terapias domiciliares.'
                          : 'Há uma cobrança em aberto para este ciclo.'}
                      </p>
                    </div>
                    <Button asChild size="sm">
                      <Link to={payHref}>Pagar agora</Link>
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {canPayEarly && (
              <EarlyCyclePaymentCard
                title="Pagamento ao final do ciclo"
                discountEligible={!cycle.hasStartedFirstTherapy}
                description={
                  cycle.hasStartedFirstTherapy ? (
                    <>
                      A 1ª terapia já foi iniciada — o desconto de 5% vale apenas antes do início da
                      1ª terapia. Você pode pagar agora pelo <strong>valor integral</strong> ou
                      aguardar a cobrança automática ao final do ciclo (vencimento em{' '}
                      <strong>7 dias úteis</strong>).
                    </>
                  ) : (
                    <>
                      A cobrança será gerada automaticamente após a última terapia (vencimento em{' '}
                      <strong>7 dias úteis</strong>). Se preferir, pague antes do início da 1ª
                      terapia com <strong>5% de desconto</strong>.
                    </>
                  )
                }
                isPending={payEarlyMutation.isPending}
                onConfirm={() => payEarlyMutation.mutate(cycle.id)}
              />
            )}

            <section className="rounded-xl border border-border bg-card overflow-hidden">
              <div className="space-y-3 px-5 py-4">
                <div className="min-w-0">
                  <p className="text-sm font-semibold">Progresso do ciclo</p>
                  {cycle.professionalName && (
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Profissional: {cycle.professionalName}
                    </p>
                  )}
                </div>
                <CycleSessionsProgress
                  done={progress.done}
                  total={progress.total}
                  fullWidth
                />
              </div>
            </section>

            {openProfessionalChange && (
              <section className="rounded-xl border border-sky-200 bg-sky-50/80 p-4 dark:border-sky-900/40 dark:bg-sky-950/25">
                <div className="flex items-start gap-3">
                  <UserCog size={18} className="mt-0.5 shrink-0 text-sky-700 dark:text-sky-300" />
                  <div className="space-y-1 text-sm">
                    <p className="font-semibold text-foreground">Troca de profissional em andamento</p>
                    <p className="text-muted-foreground">
                      Solicitada em {formatDate(openProfessionalChange.created_at)}. Estamos designando um novo
                      profissional; as terapias que faltam serão reagendadas por ele. Não é preciso pagar novamente.
                    </p>
                  </div>
                </div>
              </section>
            )}

            <section className="space-y-3">
              <h3 className="text-sm font-semibold text-foreground">Terapias</h3>

              {cycle.sessions.length === 0 ? (
                <PacienteEmptyState message="Nenhuma terapia registrada neste ciclo." />
              ) : (
                <div className="rounded-xl border border-border bg-card overflow-hidden divide-y divide-border">
                  {cycle.sessions.map((session) => {
                    const sessionLabel = sessionStatusLabels[session.status] ?? session.status
                    const showReschedule =
                      canReschedule
                      && !session.isAssessment
                      && Boolean(session.scheduled_at)
                      && (session.status === 'prevista' || session.status === 'remarcada')

                    return (
                      <div key={session.id} className="flex items-start gap-3 px-4 py-4">
                        <div className="min-w-0 flex-1">
                          <p className="font-medium text-foreground">
                            {sessionDisplayLabel(cycle.cycle_number, session.session_number, session.isAssessment)}
                          </p>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {session.scheduled_at
                              ? formatDateTime(session.scheduled_at)
                              : 'Data a definir'}
                            {session.professionalName ? ` · ${session.professionalName}` : ''}
                          </p>
                          {showReschedule && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="mt-2.5 h-8 gap-1.5 text-xs"
                              onClick={() => {
                                setRescheduleSessionId(session.id)
                                setRescheduleScheduledAt(session.scheduled_at)
                              }}
                            >
                              <CalendarClock className="size-3.5" />
                              Solicitar remarcação
                            </Button>
                          )}
                        </div>
                        <span
                          className={cn(
                            'shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium',
                            sessionStatusBadgeClass(session.status),
                          )}
                        >
                          {sessionLabel}
                        </span>
                      </div>
                    )
                  })}
                </div>
              )}
            </section>

            {canRequestProfessionalChange && (
              <section className="rounded-xl border border-border bg-card px-5 py-4">
                <p className="text-sm font-medium text-foreground">Quer trocar de profissional?</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Se não estiver satisfeito, solicite a troca. O caso volta para a fila de demandas e outro
                  profissional assume as terapias que faltam deste ciclo — você não paga novamente.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mt-3 border-destructive/30 text-destructive hover:bg-destructive/10"
                  onClick={() => setChangeProfessionalOpen(true)}
                >
                  <UserCog className="mr-1.5 size-3.5" />
                  Solicitar troca de profissional
                </Button>
              </section>
            )}

            {cycle.status === 'ativo' && (
              <section className="pt-6">
                <Button
                  type="button"
                  variant="destructive"
                  className="w-full"
                  onClick={() => setCancelOpen(true)}
                >
                  Cancelar ciclo
                </Button>
                {cancelOpen && (
                  <div className="mt-4 space-y-3 rounded-xl border border-destructive/30 p-4">
                    <p className="text-sm font-medium">Confirmar encerramento do tratamento</p>
                    <p className="text-xs text-muted-foreground">
                      Financeiro aplica 20% sobre o saldo não realizado. Óbito e outras justificativas excepcionais
                      devolvem o remanescente.
                    </p>
                    <select
                      className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                      value={cancelReason}
                      onChange={(e) => setCancelReason(e.target.value)}
                    >
                      <option value="financeiro">Financeiro</option>
                      <option value="obito">Óbito</option>
                      <option value="outras">Outras justificativas excepcionais</option>
                    </select>
                    <textarea
                      className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                      placeholder="Observação (opcional)"
                      value={cancelNote}
                      onChange={(e) => setCancelNote(e.target.value)}
                    />
                    <input
                      type="file"
                      accept=".pdf,image/jpeg,image/png,image/webp"
                      onChange={(e) => setCancelFile(e.target.files?.[0] ?? null)}
                    />
                    {cancelError && <p className="text-sm text-destructive">{cancelError}</p>}
                    <div className="flex gap-2">
                      <Button type="button" variant="outline" onClick={() => setCancelOpen(false)} disabled={cancelBusy}>
                        Voltar
                      </Button>
                      <Button
                        type="button"
                        variant="destructive"
                        disabled={cancelBusy}
                        onClick={async () => {
                          setCancelBusy(true)
                          setCancelError(null)
                          try {
                            let path: string | null = null
                            if (cancelFile) {
                              path = await uploadRescheduleCertificate(cycle.patient_id, cancelFile)
                            }
                            const { error } = await supabase.rpc('patient_cancel_treatment_cycle' as never, {
                              p_cycle_id: cycle.id,
                              p_reason: cancelReason,
                              p_note: cancelNote || null,
                              p_attachment: path,
                            } as never)
                            if (error) throw error
                            setCancelOpen(false)
                            await refetch()
                          } catch (err) {
                            setCancelError(err instanceof Error ? err.message : 'Não foi possível cancelar o ciclo.')
                          } finally {
                            setCancelBusy(false)
                          }
                        }}
                      >
                        {cancelBusy ? 'Encerrando…' : 'Confirmar cancelamento'}
                      </Button>
                    </div>
                  </div>
                )}
              </section>
            )}

            {rescheduleSessionId && rescheduleScheduledAt && (
              <PatientRescheduleSessionDialog
                open
                onOpenChange={(open) => {
                  if (!open) {
                    setRescheduleSessionId(null)
                    setRescheduleScheduledAt(null)
                  }
                }}
                sessionId={rescheduleSessionId}
                patientId={cycle.patient_id}
                scheduledAt={rescheduleScheduledAt}
                onSuccess={() => {
                  toast.success('Pedido de remarcação enviado ao profissional! As novas opções aparecerão no Chat.')
                  void refetch()
                }}
              />
            )}

            <PatientChangeProfessionalDialog
              open={changeProfessionalOpen}
              onOpenChange={setChangeProfessionalOpen}
              cycleId={cycle.id}
              currentProfessionalName={cycle.professionalName}
              onSuccess={() => {
                toast.success('Troca solicitada! Estamos designando um novo profissional para continuar seu ciclo.')
                void refetch()
                void refetchOpenChange()
                void queryClient.invalidateQueries({ queryKey: ['paciente', 'cycles-list'] })
              }}
            />
          </>
        )}
      </div>
    </PacienteSubpageShell>
  )
}
