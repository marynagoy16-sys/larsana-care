import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  RefreshCw,
  Sparkles,
  UserPlus,
} from 'lucide-react'
import { toast } from 'sonner'
import { CrudScrollPageLayout } from '@/components/crud/list-page/CrudScrollPageLayout'
import { PageHeader } from '@/components/layout/PageHeader'
import { Logo } from '@/components/shared/Logo'
import { AddAdditionalPatientModal } from '@/components/paciente/AddAdditionalPatientModal'
import { CoverageMapIllustration } from '@/components/paciente/CoverageMapIllustration'
import { PatientAssessmentCard } from '@/components/paciente/PatientAssessmentCard'
import { ServiceRequestForm } from '@/components/paciente/ServiceRequestForm'
import { ServiceRequestTimeline } from '@/components/paciente/ServiceRequestTimeline'
import { Button } from '@/components/ui/button'
import { useActivePatient } from '@/contexts/ActivePatientContext'
import { formatDate } from '@/lib/formatters'
import {
  getActiveDemandStatusMessage,
  isProfessionalAssignedToDemand,
} from '@/lib/serviceRequestStatusCopy'
import { mapSupabaseError } from '@/lib/supabase-errors'
import {
  listPatientAssessments,
  patientAssessmentsQueryKeys,
} from '@/services/patientAssessments'
import { patientPortalQueryKeys } from '@/services/patientPortal'
import {
  completeAssessmentCheckout,
  getPatientServiceStatus,
  getPendingAssessmentRequestCharge,
  joinWaitlist,
  patientServiceQueryKeys,
  prepareServiceRequest,
  simulateAssessmentCheckout,
} from '@/services/patientServiceRequest'
import { getAssignedProfessionalSummary } from '@/services/professionalRating'
import { listPendingSchedulingProposalsForPatient } from '@/services/scheduling'
import type { PatientServiceRequestValues } from '@/schemas/patientServiceRequest'

function PacienteSolicitarHeaderLogo() {
  return <Logo layout="horizontal" adaptToTheme style="v1" size="xs" />
}

export function PacienteSolicitarPage() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const { activePatientId, refreshPatients } = useActivePatient()
  const [requestAgainSamePatient, setRequestAgainSamePatient] = useState(false)
  const [addPatientOpen, setAddPatientOpen] = useState(false)

  useEffect(() => {
    setRequestAgainSamePatient(false)
  }, [activePatientId])

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: patientServiceQueryKeys.statusForPatient(activePatientId),
    queryFn: () => getPatientServiceStatus(activePatientId),
  })

  const effectivePatientId = data?.patient_id ?? activePatientId ?? null

  const { data: fullAssessments = [] } = useQuery({
    queryKey: patientAssessmentsQueryKeys.byPatient(effectivePatientId),
    queryFn: () => listPatientAssessments(effectivePatientId),
    enabled: Boolean(data?.linked && effectivePatientId),
  })

  const { data: pendingAssessmentCharge } = useQuery({
    queryKey: patientServiceQueryKeys.pendingAssessmentCharge(effectivePatientId ?? ''),
    queryFn: () => getPendingAssessmentRequestCharge(effectivePatientId!),
    enabled: Boolean(data?.linked && effectivePatientId && !data?.active_demand),
  })

  const { data: pendingProposals = [] } = useQuery({
    queryKey: ['paciente', 'scheduling_proposals', effectivePatientId],
    queryFn: () => listPendingSchedulingProposalsForPatient({ patientId: effectivePatientId }),
    enabled: Boolean(data?.linked),
  })

  const pendingScheduling = pendingProposals.some((p) => p.proposal_type !== 'remarcacao')
  const assignedPpId = data?.active_demand?.assigned_professional_id

  const { data: assignedProfessional } = useQuery({
    queryKey: ['paciente', 'assigned-pp', assignedPpId],
    queryFn: () => getAssignedProfessionalSummary(assignedPpId!),
    enabled: Boolean(assignedPpId),
  })

  const prepareMutation = useMutation({
    mutationFn: (values: PatientServiceRequestValues) =>
      prepareServiceRequest(values, effectivePatientId),
    onSuccess: (result) => {
      if (!result.success && result.reason === 'no_coverage') {
        toast.info(result.message ?? 'Sua região ainda não possui cobertura.')
      }
    },
    onError: (err: Error) => toast.error(mapSupabaseError(err)),
  })

  const checkoutMutation = useMutation({
    mutationFn: async (input: { patientId: string; assessmentFeeCents: number }) =>
      completeAssessmentCheckout(input.patientId, input.assessmentFeeCents, 'PIX'),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: patientServiceQueryKeys.status })
      queryClient.invalidateQueries({ queryKey: patientPortalQueryKeys.home })
      if (effectivePatientId) {
        queryClient.invalidateQueries({
          queryKey: patientServiceQueryKeys.pendingAssessmentCharge(effectivePatientId),
        })
      }
      setRequestAgainSamePatient(false)
      if (result.alreadyPaid) {
        toast.success('Solicitação enviada', {
          description: 'Estamos procurando um profissional parceiro para você.',
        })
        return
      }
      if (result.asaasSyncFailed) {
        toast.warning('Cobrança criada, mas o PIX ainda não foi gerado', {
          description: 'Abra a tela de pagamento e toque em "Gerar PIX" para tentar novamente.',
        })
      }
      navigate(`/paciente/pagamentos/${result.chargeId}`)
    },
    onError: (err: Error) => toast.error(mapSupabaseError(err)),
  })

  const simulateMutation = useMutation({
    mutationFn: (targetPatientId?: string | null) =>
      simulateAssessmentCheckout(targetPatientId ?? effectivePatientId),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: patientServiceQueryKeys.status })
      queryClient.invalidateQueries({ queryKey: patientPortalQueryKeys.home })
      if (effectivePatientId) {
        queryClient.invalidateQueries({
          queryKey: patientServiceQueryKeys.pendingAssessmentCharge(effectivePatientId),
        })
      }
      setRequestAgainSamePatient(false)
      if (result.alreadyPaid) {
        toast.info('Solicitação já estava paga.')
        return
      }
      toast.success('Solicitação enviada', {
        description: 'Estamos procurando um profissional parceiro para você.',
      })
    },
    onError: (err: Error) => toast.error(mapSupabaseError(err)),
  })

  const waitlistMutation = useMutation({
    mutationFn: () => joinWaitlist(undefined, effectivePatientId),
    onSuccess: (result) => {
      if (!result.success) {
        toast.info(result.message ?? 'Não foi possível registrar.')
        return
      }
      queryClient.invalidateQueries({ queryKey: patientServiceQueryKeys.status })
      queryClient.invalidateQueries({ queryKey: patientPortalQueryKeys.home })
      toast.success('Interesse registrado', {
        description: 'Em breve nossa equipe entrará em contato.',
      })
    },
    onError: (err: Error) => toast.error(mapSupabaseError(err)),
  })

  const busy =
    prepareMutation.isPending
    || checkoutMutation.isPending
    || simulateMutation.isPending
    || waitlistMutation.isPending

  if (isLoading) {
    return (
      <>
        <PageHeader>
          <PacienteSolicitarHeaderLogo />
        </PageHeader>
        <CrudScrollPageLayout>
          <p className="text-sm text-muted-foreground">Carregando…</p>
        </CrudScrollPageLayout>
      </>
    )
  }

  if (isError || !data?.linked) {
    return (
      <>
        <PageHeader>
          <PacienteSolicitarHeaderLogo />
        </PageHeader>
        <CrudScrollPageLayout>
          <div className="space-y-3 py-8 text-center">
            <p className="text-sm text-muted-foreground">
              {!data?.linked
                ? 'Nenhum paciente vinculado à sua conta. Fale com a Larsana para continuar.'
                : 'Não foi possível carregar esta página.'}
            </p>
            {data?.linked ? (
              <Button variant="outline" onClick={() => void refetch()}>
                Tentar novamente
              </Button>
            ) : null}
          </div>
        </CrudScrollPageLayout>
      </>
    )
  }

  const hasActiveDemand = Boolean(data.active_demand)
  const hasWaitlist = Boolean(data.waitlist)
  const awaitingAssessmentPayment = Boolean(pendingAssessmentCharge) && !hasActiveDemand
  const serviceAvailable = data.service_available === true
  const showComingSoon = !serviceAvailable

  const latestAssessmentMeta = data.latest_assessment ?? null
  const latestFullAssessment =
    fullAssessments.find((item) => item.id === latestAssessmentMeta?.id)
    ?? fullAssessments[0]
    ?? null

  const isAssessmentClosedForRetry = Boolean(
    !hasActiveDemand
    && !awaitingAssessmentPayment
    && !data.has_active_cycle
    && (data.can_request_again
      || (latestAssessmentMeta
        && ['vencida', 'respondida_nao', 'cancelada'].includes(latestAssessmentMeta.status))),
  )
  const isProposalPending = Boolean(
    !hasActiveDemand
    && !awaitingAssessmentPayment
    && latestAssessmentMeta
    && ['proposta_enviada', 'em_analise'].includes(latestAssessmentMeta.status)
    && !latestAssessmentMeta.family_response,
  )
  const isAssessmentAwaitingProposal = Boolean(
    !hasActiveDemand
    && !awaitingAssessmentPayment
    && latestAssessmentMeta
    && latestAssessmentMeta.status === 'avaliacao_feita',
  )
  const isAlreadyInTreatment = Boolean(
    !hasActiveDemand
    && !awaitingAssessmentPayment
    && (data.has_active_cycle || latestAssessmentMeta?.status === 'respondida_sim'),
  )

  const showingRequestForm =
    serviceAvailable
    && !awaitingAssessmentPayment
    && !hasActiveDemand
    && !hasWaitlist
    && (
      (!latestAssessmentMeta && !data.has_active_cycle)
      || (isAssessmentClosedForRetry && requestAgainSamePatient)
    )

  const isProfessionalAssigned = isProfessionalAssignedToDemand(data.active_demand)
  const mapVariant = showComingSoon
    ? 'coming_soon'
    : hasActiveDemand && isProfessionalAssigned
      ? 'assigned'
      : 'searching'

  const showIllustration =
    showComingSoon || hasActiveDemand || hasWaitlist || awaitingAssessmentPayment || showingRequestForm

  const anotherPersonCard = (
    <section className="rounded-xl border border-border bg-card p-4 space-y-2.5">
      <div className="flex items-start gap-3">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
          <UserPlus className="size-4" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-foreground">
            Precisa solicitar para outra pessoa?
          </p>
          <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
            Você pode cadastrar outro familiar (ex.: pai, mãe ou cônjuge) nesta mesma conta e acompanhar
            cada avaliação separadamente.
          </p>
        </div>
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="w-full"
        disabled={busy}
        onClick={() => setAddPatientOpen(true)}
      >
        <UserPlus className="mr-1.5 size-4" />
        Solicitar para outra pessoa
      </Button>
    </section>
  )

  return (
    <>
      <PageHeader>
        <PacienteSolicitarHeaderLogo />
      </PageHeader>
      <CrudScrollPageLayout>
        <div className="mx-auto w-full max-w-lg space-y-5 shell-scroll-with-bottom-nav pb-6">
          {showIllustration ? (
            <CoverageMapIllustration
              variant={mapVariant}
              className={showingRequestForm ? 'max-lg:hidden' : undefined}
            />
          ) : null}

          {showComingSoon ? (
            <div className="space-y-4">
              <div className="space-y-3 rounded-xl border border-dashed border-primary/30 bg-primary/5 p-5">
                <div className="flex items-center gap-2">
                  <Sparkles className="size-4 text-primary" />
                  <p className="font-semibold text-foreground">Estamos chegando!</p>
                </div>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Ainda não temos profissionais parceiros atuando na região de{' '}
                  <span className="font-medium text-foreground">{data.patient_name}</span>.
                </p>
                {!hasWaitlist ? (
                  <Button onClick={() => waitlistMutation.mutate()} disabled={busy}>
                    Desejo iniciar tratamento
                  </Button>
                ) : (
                  <p className="text-sm font-medium text-primary">
                    Você já está na nossa lista de espera.
                  </p>
                )}
              </div>
              {anotherPersonCard}
            </div>
          ) : awaitingAssessmentPayment && pendingAssessmentCharge ? (
            <div className="space-y-4">
              <div className="space-y-3 rounded-xl border border-amber-200/80 bg-amber-50/60 p-5 dark:border-amber-900/40 dark:bg-amber-950/20">
                <p className="font-semibold text-foreground">Aguardando pagamento</p>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Sua solicitação para{' '}
                  <span className="font-medium text-foreground">{data.patient_name}</span> está quase
                  pronta. Conclua o pagamento da avaliação para enviarmos o pedido aos profissionais
                  parceiros.
                </p>
                <Button asChild className="w-full">
                  <Link to={`/paciente/pagamentos/${pendingAssessmentCharge.id}`}>
                    Continuar pagamento
                  </Link>
                </Button>
              </div>
              {anotherPersonCard}
            </div>
          ) : hasActiveDemand ? (
            <div className="space-y-4">
              <p className="text-sm font-medium text-primary">
                {getActiveDemandStatusMessage({
                  isProfessionalAssigned,
                  pendingScheduling,
                  professionalName: assignedProfessional?.name,
                })}
              </p>
              <ServiceRequestTimeline
                demand={data.active_demand}
                hasWaitlist={hasWaitlist}
                pendingScheduling={pendingScheduling}
                awaitingAssessmentPayment={awaitingAssessmentPayment}
                createdAt={data.active_demand?.created_at ?? data.waitlist?.created_at}
                assignedProfessional={assignedProfessional ?? null}
              />
              {anotherPersonCard}
            </div>
          ) : isAssessmentClosedForRetry && !requestAgainSamePatient ? (
            <div className="space-y-5">
              <section className="rounded-xl border border-amber-200/80 bg-amber-50/70 p-5 space-y-2 dark:border-amber-900/50 dark:bg-amber-950/25">
                <div className="flex items-start gap-3">
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                    <CalendarClock className="size-5" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="font-semibold text-foreground">
                      {latestAssessmentMeta?.status === 'respondida_nao'
                        ? 'Proposta anterior não aceita'
                        : 'Prazo da proposta anterior encerrado'}
                    </p>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      {latestAssessmentMeta?.status === 'respondida_nao'
                        ? `A avaliação clínica de ${data.patient_name ?? 'seu paciente'} continua disponível na íntegra abaixo para consulta e download.`
                        : `O prazo de resposta da avaliação de ${data.patient_name ?? 'seu paciente'}${
                            latestAssessmentMeta?.response_deadline_at
                              ? ` (até ${formatDate(latestAssessmentMeta.response_deadline_at)})`
                              : ''
                          } foi encerrado. Você pode consultar ou baixar a avaliação na íntegra abaixo e solicitar novamente quando quiser.`}
                    </p>
                  </div>
                </div>
              </section>

              {latestFullAssessment ? (
                <div className="space-y-2">
                  <h2 className="text-sm font-semibold text-foreground">
                    Avaliação clínica realizada
                  </h2>
                  <PatientAssessmentCard assessment={latestFullAssessment} variant="expanded" />
                </div>
              ) : null}

              <section className="rounded-xl border border-border bg-card p-5 space-y-3">
                <div>
                  <h2 className="text-sm font-semibold text-foreground">
                    Solicitar nova avaliação
                  </h2>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Escolha se o novo pedido é para o mesmo paciente ou para outra pessoa da família.
                  </p>
                </div>

                <div className="grid gap-3">
                  <button
                    type="button"
                    onClick={() => setRequestAgainSamePatient(true)}
                    className="flex items-start gap-3 rounded-xl border border-primary/35 bg-primary/5 p-4 text-left transition-colors hover:bg-primary/10 cursor-pointer"
                  >
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                      <RefreshCw className="size-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-foreground">
                        Para o mesmo paciente ({data.patient_name})
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Aproveita o cadastro e endereço já salvos para solicitar uma nova avaliação domiciliar.
                      </p>
                    </div>
                    <ArrowRight className="size-4 shrink-0 text-primary mt-1" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setAddPatientOpen(true)}
                    className="flex items-start gap-3 rounded-xl border border-border bg-background p-4 text-left transition-colors hover:bg-muted/50 cursor-pointer"
                  >
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-foreground">
                      <UserPlus className="size-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-foreground">
                        Para outra pessoa (novo paciente)
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Cadastre outro familiar (ex.: pai ou mãe) na sua conta para uma avaliação independente.
                      </p>
                    </div>
                    <ArrowRight className="size-4 shrink-0 text-muted-foreground mt-1" />
                  </button>
                </div>
              </section>
            </div>
          ) : isProposalPending ? (
            <div className="space-y-4">
              <section className="rounded-xl border border-primary/30 bg-primary/5 p-5 space-y-3">
                <div className="flex items-start gap-3">
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                    <CheckCircle2 className="size-5" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="font-semibold text-foreground">
                      Avaliação concluída · Proposta disponível
                    </p>
                    <p className="text-sm text-muted-foreground">
                      O fisioterapeuta já finalizou a avaliação de{' '}
                      <span className="font-medium text-foreground">{data.patient_name}</span> e
                      enviou a proposta de tratamento.
                    </p>
                  </div>
                </div>
                <Button asChild className="w-full">
                  <Link to="/paciente/proposta">Ver proposta e responder</Link>
                </Button>
              </section>

              {latestFullAssessment ? (
                <PatientAssessmentCard assessment={latestFullAssessment} variant="compact" />
              ) : null}

              {anotherPersonCard}
            </div>
          ) : isAssessmentAwaitingProposal ? (
            <div className="space-y-4">
              <section className="rounded-xl border border-border bg-card p-5 space-y-2">
                <p className="font-semibold text-foreground">Avaliação clínica registrada</p>
                <p className="text-sm text-muted-foreground">
                  A avaliação de <span className="font-medium text-foreground">{data.patient_name}</span>{' '}
                  já foi realizada. Em breve a proposta de tratamento estará disponível para aceite.
                </p>
              </section>

              {latestFullAssessment ? (
                <PatientAssessmentCard assessment={latestFullAssessment} variant="compact" />
              ) : null}

              {anotherPersonCard}
            </div>
          ) : isAlreadyInTreatment ? (
            <div className="space-y-4">
              <section className="rounded-xl border border-emerald-200/80 bg-emerald-50/60 p-5 space-y-3 dark:border-emerald-900/50 dark:bg-emerald-950/20">
                <div className="flex items-start gap-3">
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
                    <CheckCircle2 className="size-5" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="font-semibold text-foreground">
                      Tratamento já iniciado para {data.patient_name}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      Você pode acompanhar os ciclos e sessões na aba Tratamento ou solicitar uma
                      avaliação para outro familiar.
                    </p>
                  </div>
                </div>
                <Button asChild variant="outline" className="w-full">
                  <Link to="/paciente/tratamento">Ir para Meu Tratamento</Link>
                </Button>
              </section>

              {latestFullAssessment ? (
                <PatientAssessmentCard assessment={latestFullAssessment} variant="compact" />
              ) : null}

              {anotherPersonCard}
            </div>
          ) : (
            <div className="space-y-4">
              {isAssessmentClosedForRetry && requestAgainSamePatient ? (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-muted/40 px-4 py-3">
                  <p className="text-xs text-muted-foreground">
                    Nova solicitação para{' '}
                    <span className="font-semibold text-foreground">{data.patient_name}</span>
                  </p>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-xs"
                    onClick={() => setRequestAgainSamePatient(false)}
                  >
                    Voltar
                  </Button>
                </div>
              ) : null}

              <p className="text-sm text-muted-foreground">
                Preencha os dados abaixo para enviar sua solicitação. Você não escolhe o profissional —
                quem aceitar primeiro iniciará o contato com a Larsana.
              </p>

              <ServiceRequestForm
                key={effectivePatientId ?? 'default'}
                patientId={effectivePatientId}
                submitting={busy}
                onPrepare={async (values) => {
                  const result = await prepareMutation.mutateAsync(values)
                  return {
                    canCheckout: Boolean(result.success && result.can_checkout),
                    noCoverage: result.reason === 'no_coverage',
                    assessmentFeeCents: result.assessment_fee_cents,
                    assessmentFeeMessage: result.assessment_fee_message,
                    patientId: result.patient_id,
                  }
                }}
                onCheckout={async ({ patientId, assessmentFeeCents }) => {
                  await checkoutMutation.mutateAsync({ patientId, assessmentFeeCents })
                }}
                onSimulate={async (targetId) => {
                  await simulateMutation.mutateAsync(targetId)
                }}
              />
            </div>
          )}

          {hasWaitlist && !hasActiveDemand && !awaitingAssessmentPayment ? (
            <ServiceRequestTimeline
              demand={data.active_demand}
              hasWaitlist={hasWaitlist}
              pendingScheduling={pendingScheduling}
              awaitingAssessmentPayment={awaitingAssessmentPayment}
              createdAt={data.waitlist?.created_at}
              assignedProfessional={assignedProfessional ?? null}
            />
          ) : null}
        </div>
      </CrudScrollPageLayout>

      <AddAdditionalPatientModal
        open={addPatientOpen}
        onOpenChange={setAddPatientOpen}
        referencePatientId={effectivePatientId}
        referencePatientName={data.patient_name ?? null}
        referenceAddress={data.primary_address ?? null}
        onCreated={async (result) => {
          setRequestAgainSamePatient(false)
          await refreshPatients(result.patient_id)
          await queryClient.invalidateQueries({ queryKey: patientServiceQueryKeys.status })
          await queryClient.invalidateQueries({ queryKey: patientPortalQueryKeys.home })
        }}
      />
    </>
  )
}
