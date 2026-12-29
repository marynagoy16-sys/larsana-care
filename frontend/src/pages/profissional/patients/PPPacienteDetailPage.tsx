import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { MapPin, ArrowLeft, ChevronRight, FileText, UserMinus, Clock, Receipt, ExternalLink, FileSpreadsheet, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { CrudScrollPageLayout } from '@/components/crud/list-page/CrudScrollPageLayout'
import { PageHeader } from '@/components/layout/PageHeader'
import { CascadeItem, CascadeReveal } from '@/components/motion/CascadeReveal'
import { DetailPageSkeleton } from '@/components/crud/list-page/CrudListSkeleton'
import {
  assessmentStatusLabels,
  patientDocumentTypeLabels,
  patientLevelLabels,
} from '@/constants/labels'
import {
  formatAttendancePeriod,
  formatPatientAge,
  formatPatientSex,
  resolveDiagnosticHypothesis,
} from '@/lib/patientDisplay'
import { formatCurrency, formatDate } from '@/lib/formatters'
import { mapSupabaseError } from '@/lib/supabase-errors'
import { isPPPatientNegativeAssessment } from '@/lib/ppPatientSituation'
import {
  getPPPatientDetail,
  getPPPatientProntuario,
  listPPPatientClinicalDocuments,
  type PPPatientClinicalDocument,
} from '@/services/ppPatients'
import { getPatientDocumentSignedUrl } from '@/services/patients'
import { getPendingScheduleDemandForPatient } from '@/services/scheduling'
import {
  getPPAssessmentRepasseByAssessmentId,
  TRANSFER_STATUS_LABELS,
} from '@/services/ppTransfers'
import { PPPatientProntuarioSection } from '@/components/profissional/patients/PPPatientProntuarioSection'
import { PPPatientSituationBadge } from '@/components/profissional/patients/PPPatientSituationBadge'
import { DiscontinueCareModal } from '@/components/cycles/DiscontinueCareModal'
import { DocumentUploadModal } from '@/components/patients/DocumentUploadModal'
import { getActiveCycleForDiscontinuation } from '@/services/careHandover'

const FAMILY_RESPONSE_RESOLVED_STATUSES = new Set(['respondida_sim', 'respondida_nao', 'vencida'])

function isAwaitingFamilyAssessmentResponse(status: string) {
  return !FAMILY_RESPONSE_RESOLVED_STATUSES.has(status)
}

export function PPPacienteDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const goBack = () => navigate('/profissional/pacientes')
  const [showClinicalSummary, setShowClinicalSummary] = useState(false)
  const [discontinueOpen, setDiscontinueOpen] = useState(false)
  const [uploadDocOpen, setUploadDocOpen] = useState(false)
  const [openingDocId, setOpeningDocId] = useState<string | null>(null)

  const handleOpenClinicalDoc = async (doc: PPPatientClinicalDocument) => {
    if (!doc.storage_path) return
    setOpeningDocId(doc.id)
    try {
      const url = await getPatientDocumentSignedUrl(doc.storage_path)
      window.open(url, '_blank', 'noopener,noreferrer')
    } catch (error) {
      toast.error(mapSupabaseError(error instanceof Error ? error : null))
    } finally {
      setOpeningDocId(null)
    }
  }

  const { data: patient, isLoading } = useQuery({
    queryKey: ['pp', 'patient_detail', id],
    queryFn: () => getPPPatientDetail(id!),
    enabled: !!id,
  })

  const { data: prontuario, isLoading: prontuarioLoading } = useQuery({
    queryKey: ['pp', 'patient', id, 'prontuario'],
    queryFn: () => getPPPatientProntuario(id!),
    enabled: !!id,
  })

  const { data: pendingScheduleDemand } = useQuery({
    queryKey: ['pp', 'patient_pending_schedule', id],
    queryFn: () => getPendingScheduleDemandForPatient(id!),
    enabled: !!id,
  })

  const { data: activeCycle } = useQuery({
    queryKey: ['pp', 'patient_active_cycle', id],
    queryFn: () => getActiveCycleForDiscontinuation(id!),
    enabled: !!id,
  })

  const { data: clinicalDocuments = [] } = useQuery({
    queryKey: ['pp', 'patient_clinical_documents', id],
    queryFn: () => listPPPatientClinicalDocuments(id!),
    enabled: !!id,
  })

  const latestAssessmentForRepasse = patient?.initial_assessments?.length
    ? [...patient.initial_assessments].sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      )[0]
    : null
  const isNegativeAssessment = patient != null && isPPPatientNegativeAssessment(patient.situation)

  const { data: negativeAssessmentRepasse } = useQuery({
    queryKey: ['pp', 'patient_assessment_repasse', latestAssessmentForRepasse?.id],
    queryFn: () => getPPAssessmentRepasseByAssessmentId(latestAssessmentForRepasse!.id),
    enabled: Boolean(isNegativeAssessment && latestAssessmentForRepasse?.id),
  })

  const openAssessment = () => {
    if (!id) return
    navigate(`/profissional/pacientes/${id}/avaliacao`)
  }

  if (isLoading) {
    return (
      <>
        <PageHeader loading>
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={goBack} className="shrink-0 rounded-xl" aria-label="Voltar">
              <ArrowLeft size={20} />
            </Button>
            <span className="font-display font-bold text-xl">Paciente</span>
          </div>
        </PageHeader>
        <CrudScrollPageLayout>
          <DetailPageSkeleton fields={6} />
        </CrudScrollPageLayout>
      </>
    )
  }

  if (!patient) {
    return (
      <>
        <PageHeader>
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={goBack} className="shrink-0 rounded-xl" aria-label="Voltar">
              <ArrowLeft size={20} />
            </Button>
            <span className="font-display font-bold text-xl">Paciente</span>
          </div>
        </PageHeader>
        <CrudScrollPageLayout>
          <p className="text-muted-foreground p-6">Paciente não encontrado ou não alocado a você.</p>
        </CrudScrollPageLayout>
      </>
    )
  }

  const primaryAddress =
    patient.patient_addresses?.find((a) => a.is_primary) ?? patient.patient_addresses?.[0] ?? null
  const latestAssessment =
    patient.initial_assessments?.length
      ? [...patient.initial_assessments].sort(
          (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
        )[0]
      : null
  const hypothesis = resolveDiagnosticHypothesis(patient.diagnostic_hypothesis, patient.clinical_summary)
  const showAssessmentAtTop =
    latestAssessment != null
    && !isNegativeAssessment
    && isAwaitingFamilyAssessmentResponse(latestAssessment.status)

  const assessmentStatusDisplay = isNegativeAssessment
    ? 'Av. negativa'
    : (assessmentStatusLabels[latestAssessment?.status ?? ''] ?? latestAssessment?.status ?? '—')

  const assessmentRegisteredCard = latestAssessment ? (
    <CascadeItem>
      <div className="rounded-xl border border-border bg-card px-5 py-4 flex items-center justify-between gap-4 flex-wrap">
        <div>
          <p className="font-medium text-sm">Avaliação registrada</p>
          <p className="text-sm text-muted-foreground mt-0.5">
            Status: {assessmentStatusDisplay}
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            navigate(`/profissional/avaliacoes/${latestAssessment.id}`, {
              state: { from: 'patient', patientId: id },
            })
          }
        >
          Ver rastreio
        </Button>
      </div>
    </CascadeItem>
  ) : null

  if (showClinicalSummary) {
    return (
      <>
        <PageHeader>
          <div className="flex items-center gap-3 min-w-0">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setShowClinicalSummary(false)}
              className="shrink-0 rounded-xl"
              aria-label="Voltar"
            >
              <ArrowLeft size={20} />
            </Button>
            <h1 className="font-display font-bold text-xl truncate">Resumo clínico</h1>
          </div>
        </PageHeader>

        <CrudScrollPageLayout>
          <CascadeReveal className="space-y-5 pb-8">
            <CascadeItem>
              <div className="rounded-xl border border-border bg-card overflow-hidden">
                <div className="p-5 grid gap-4 sm:grid-cols-2 text-sm">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Idade</p>
                    <p className="font-medium">{formatPatientAge(patient.birth_date)}</p>
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Sexo</p>
                    <p className="font-medium">{formatPatientSex(patient.sex)}</p>
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Nível</p>
                    <p className="font-medium">
                      {patientLevelLabels[patient.patient_level ?? ''] ?? patient.patient_level ?? '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Período</p>
                    <p className="font-medium">{formatAttendancePeriod(patient.attendance_period)}</p>
                  </div>
                  <div className="sm:col-span-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                      Hipótese diagnóstica
                    </p>
                    <p className="font-medium">{hypothesis}</p>
                  </div>
                  {patient.clinical_summary ? (
                    <div className="sm:col-span-2">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                        Resumo clínico
                      </p>
                      <p className="text-muted-foreground whitespace-pre-wrap">{patient.clinical_summary}</p>
                    </div>
                  ) : null}
                </div>
              </div>
            </CascadeItem>

            {primaryAddress ? (
              <CascadeItem>
                <div className="rounded-xl border border-border bg-card overflow-hidden">
                  <div className="px-5 py-4 border-b border-border flex items-center gap-2">
                    <MapPin size={16} className="text-muted-foreground" />
                    <h3 className="font-semibold text-sm">Endereço de atendimento</h3>
                  </div>
                  <div className="p-5 text-sm">
                    <p className="font-medium">{primaryAddress.full_address}</p>
                    {primaryAddress.neighborhood ? (
                      <p className="text-muted-foreground mt-1">{primaryAddress.neighborhood}</p>
                    ) : null}
                  </div>
                </div>
              </CascadeItem>
            ) : (
              <CascadeItem>
                <div className="rounded-xl border border-dashed border-border bg-muted/20 px-5 py-6 text-center text-sm text-muted-foreground">
                  Endereço de atendimento não cadastrado.
                </div>
              </CascadeItem>
            )}
          </CascadeReveal>
        </CrudScrollPageLayout>
      </>
    )
  }

  return (
    <>
      <PageHeader>
        <div className="flex items-center gap-3 min-w-0">
          <Button variant="ghost" size="icon" onClick={goBack} className="shrink-0 rounded-xl" aria-label="Voltar">
            <ArrowLeft size={20} />
          </Button>
          <div className="min-w-0">
            <h1 className="font-display text-base lg:text-lg truncate">
              <span className="font-bold">Paciente:</span>{' '}
              <span className="font-normal">{patient.full_name}</span>
            </h1>
            {patient.situation !== 'none' ? (
              <PPPatientSituationBadge
                className="mt-1"
                evaluation_pending={patient.evaluation_pending}
                latest_assessment_status={patient.latest_assessment_status}
                latest_assessment_proposal_sent_at={patient.latest_assessment_proposal_sent_at}
                latest_assessment_response_deadline_at={patient.latest_assessment_response_deadline_at}
                latest_assessment_family_response={patient.latest_assessment_family_response}
                latest_cycle_status={patient.latest_cycle_status}
                latest_cycle_payment_status={patient.latest_cycle_payment_status}
                pending_evolution_count={patient.pending_evolution_count}
                care_status={patient.care_status}
              />
            ) : null}
          </div>
        </div>
      </PageHeader>

      <CrudScrollPageLayout>
        <CascadeReveal className="space-y-5 pb-8">
          {pendingScheduleDemand && patient.situation !== 'cancelled' && (
            <CascadeItem>
              <div className="rounded-xl border border-primary/25 bg-primary/5 px-5 py-4">
                <p className="font-medium text-foreground">
                  {pendingScheduleDemand.demand_type === 'continuidade'
                    ? 'Horários da primeira terapia pendentes'
                    : 'Horários pendentes de envio'}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {pendingScheduleDemand.demand_type === 'continuidade'
                    ? patient.latest_cycle_payment_status === 'pago'
                      ? 'O paciente confirmou o pagamento. Envie opções de horário para a primeira terapia do ciclo.'
                      : 'O paciente aceitou a proposta e o ciclo está liberado (pagamento ao final do ciclo). Envie opções de horário para a primeira terapia.'
                    : 'Você assumiu este paciente, mas ainda não enviou opções de horário para a família confirmar.'}
                </p>
                <Button
                  size="sm"
                  className="mt-3"
                  onClick={() =>
                    navigate(`/profissional/demandas/${pendingScheduleDemand.id}/agendar`)
                  }
                >
                  Enviar horários ao paciente
                </Button>
              </div>
            </CascadeItem>
          )}

          {patient.situation === 'evaluation_pending' && (
            <CascadeItem>
              <div className="rounded-xl border border-amber-200 bg-amber-50/80 dark:border-amber-900/50 dark:bg-amber-950/20 px-5 py-4">
                <p className="font-medium text-amber-900 dark:text-amber-200">Avaliação inicial pendente</p>
                <p className="text-sm text-amber-800/90 dark:text-amber-300/90 mt-1">
                  Realize a visita domiciliar e registre a avaliação clínica para que a gestão envie a proposta à
                  família.
                </p>
                <Button size="sm" className="mt-3" onClick={openAssessment}>
                  Registrar avaliação
                </Button>
              </div>
            </CascadeItem>
          )}

          {isNegativeAssessment && (
            <CascadeItem>
              <div className="rounded-xl border border-rose-200 bg-rose-50/80 px-5 py-4 dark:border-rose-900/50 dark:bg-rose-950/20">
                <div className="flex items-start gap-3">
                  <Clock className="mt-0.5 size-5 shrink-0 text-rose-600 dark:text-rose-400" />
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <p className="font-semibold text-sm text-rose-900 dark:text-rose-200">
                      Avaliação negativa
                    </p>
                    <p className="text-sm text-rose-800/90 dark:text-rose-300/90 leading-relaxed">
                      {patient.situation === 'proposal_declined'
                        ? 'A família optou por não dar continuidade ao tratamento após a avaliação.'
                        : 'A família não respondeu à proposta dentro do prazo de 5 dias úteis e não deu continuidade ao tratamento.'}{' '}
                      Você receberá em até <strong>30 dias</strong> somente o valor referente a este
                      atendimento de avaliação, <strong>após o envio da nota fiscal</strong>.
                    </p>
                    {negativeAssessmentRepasse ? (
                      <div className="pt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-rose-900/90 dark:text-rose-200/90">
                        <span>
                          Valor da avaliação:{' '}
                          <strong className="tabular-nums">
                            {formatCurrency(negativeAssessmentRepasse.amount_cents)}
                          </strong>
                        </span>
                        {negativeAssessmentRepasse.due_date ? (
                          <span>
                            Previsão (30 dias):{' '}
                            <strong>{formatDate(negativeAssessmentRepasse.due_date)}</strong>
                          </span>
                        ) : null}
                        <span>
                          Status:{' '}
                          <strong>
                            {TRANSFER_STATUS_LABELS[negativeAssessmentRepasse.status] ??
                              negativeAssessmentRepasse.status}
                          </strong>
                        </span>
                      </div>
                    ) : null}
                    <div className="pt-2">
                      <Button
                        size="sm"
                        variant={
                          negativeAssessmentRepasse?.status === 'aguardando_nf'
                            ? 'default'
                            : 'outline'
                        }
                        onClick={() =>
                          navigate(
                            negativeAssessmentRepasse
                              ? `/profissional/repasses/avaliacao/${negativeAssessmentRepasse.id}`
                              : '/profissional/repasses',
                          )
                        }
                      >
                        <Receipt size={14} className="mr-1.5" />
                        {negativeAssessmentRepasse?.status === 'aguardando_nf'
                          ? 'Enviar nota fiscal'
                          : 'Ver repasse da avaliação'}
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            </CascadeItem>
          )}

          {showAssessmentAtTop ? assessmentRegisteredCard : null}

          <CascadeItem>
            <PPPatientProntuarioSection
              prontuario={prontuario}
              isLoading={prontuarioLoading}
            />
          </CascadeItem>

          <CascadeItem>
            <button
              type="button"
              onClick={() => setShowClinicalSummary(true)}
              className="flex w-full items-center gap-3 rounded-xl border border-border bg-card px-4 py-3.5 text-left transition-colors hover:bg-muted/30 active:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10">
                <FileText className="size-4 text-primary" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-foreground">Ver resumo clínico</p>
                <p className="text-xs text-muted-foreground mt-0.5">Dados clínicos e endereço de atendimento</p>
              </div>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
            </button>
          </CascadeItem>

          <CascadeItem>
            <div className="rounded-xl border border-border bg-card overflow-hidden">
              <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10">
                    <FileSpreadsheet className="size-4 text-primary" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground">Exames e laudos</p>
                    <p className="text-xs text-muted-foreground">
                      Documentos clínicos liberados para o atendimento
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {clinicalDocuments.length > 0 ? (
                    <Badge variant="secondary">
                      {clinicalDocuments.length}
                    </Badge>
                  ) : null}
                  {patient.situation !== 'cancelled' ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setUploadDocOpen(true)}
                    >
                      <Upload className="mr-1.5 size-3.5" />
                      Enviar
                    </Button>
                  ) : null}
                </div>
              </div>

              {clinicalDocuments.length === 0 ? (
                <p className="px-4 py-4 text-xs text-muted-foreground">
                  Nenhum exame ou laudo anexado para este paciente.
                </p>
              ) : (
                <ul className="divide-y divide-border">
                  {clinicalDocuments.map((doc) => (
                    <li
                      key={doc.id}
                      className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium text-foreground">
                          {doc.file_name ?? 'Documento clínico'}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {patientDocumentTypeLabels[doc.document_type] ?? doc.document_type}
                          {' · '}
                          {formatDate(doc.created_at)}
                        </p>
                      </div>
                      {doc.storage_path ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="shrink-0"
                          disabled={openingDocId === doc.id}
                          onClick={() => void handleOpenClinicalDoc(doc)}
                        >
                          <ExternalLink className="mr-1.5 size-3.5" />
                          {openingDocId === doc.id ? 'Abrindo…' : 'Abrir'}
                        </Button>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </CascadeItem>

          {!showAssessmentAtTop ? assessmentRegisteredCard : null}

          {activeCycle && patient.situation !== 'cancelled' ? (
            <CascadeItem>
              <div className="rounded-xl border border-border bg-card px-5 py-4">
                <p className="text-sm font-medium text-foreground">Precisa deixar de atender?</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Se você não puder dar continuidade, registre a troca. O paciente volta para a fila de demandas para
                  outro profissional assumir o mesmo ciclo, e você recebe pelas sessões já realizadas.
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-3 text-destructive border-destructive/30 hover:bg-destructive/10"
                  onClick={() => setDiscontinueOpen(true)}
                >
                  <UserMinus size={14} className="mr-1.5" />
                  Solicitar troca de profissional
                </Button>
              </div>
            </CascadeItem>
          ) : null}
        </CascadeReveal>
      </CrudScrollPageLayout>

      {patient ? (
        <DocumentUploadModal
          patientId={patient.id}
          open={uploadDocOpen}
          onOpenChange={setUploadDocOpen}
          mode="pp"
        />
      ) : null}

      {activeCycle ? (
        <DiscontinueCareModal
          open={discontinueOpen}
          onOpenChange={setDiscontinueOpen}
          cycleId={activeCycle.id}
          patientName={patient.full_name}
          reasons={['mudanca_cidade', 'indisponibilidade', 'questao_clinica', 'outro']}
          onSuccess={() => {
            queryClient.invalidateQueries({ queryKey: ['pp', 'patient_detail', id] })
            queryClient.invalidateQueries({ queryKey: ['pp', 'patient_active_cycle', id] })
            navigate('/profissional/pacientes')
          }}
        />
      ) : null}
    </>
  )
}
