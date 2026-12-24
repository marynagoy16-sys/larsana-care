import { useState } from 'react'
import { Download, Eye, FileHeart, Stethoscope } from 'lucide-react'
import { toast } from 'sonner'
import { CrudModal } from '@/components/crud/CrudModal'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  assessmentStatusLabels,
  patientLevelLabels,
  proposedSessionCountLabels,
} from '@/constants/labels'
import { downloadAssessmentPdf } from '@/lib/assessmentPdf'
import {
  formatPriorConditionsSummary,
  parsePriorConditions,
  parseSurgeries,
} from '@/lib/assessmentPriorConditions'
import { formatCpf, formatDate } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import type { PatientFullAssessment } from '@/services/patientAssessments'

function statusBadgeVariant(status: string): 'default' | 'secondary' | 'outline' | 'muted' {
  if (status === 'respondida_sim') return 'default'
  if (status === 'vencida' || status === 'respondida_nao') return 'secondary'
  if (status === 'cancelada') return 'muted'
  return 'outline'
}

function AssessmentSection({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) {
  return (
    <section className="space-y-2.5 rounded-xl border border-border bg-muted/20 p-4">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-primary">{title}</h3>
      <div className="space-y-2.5">{children}</div>
    </section>
  )
}

function AssessmentField({
  label,
  value,
}: {
  label: string
  value: string | null | undefined
}) {
  const clean = value?.trim()
  if (!clean) return null
  return (
    <div className="space-y-0.5">
      <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="text-sm leading-relaxed text-foreground whitespace-pre-wrap break-words">{clean}</p>
    </div>
  )
}

export function PatientAssessmentFullModal({
  assessment,
  open,
  onOpenChange,
}: {
  assessment: PatientFullAssessment | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  if (!assessment) return null

  const statusLabel = assessmentStatusLabels[assessment.status] ?? assessment.status
  const levelLabel =
    patientLevelLabels[assessment.proposed_patient_level] ?? assessment.proposed_patient_level
  const sessionsLabel =
    proposedSessionCountLabels[assessment.proposed_session_count]
    ?? `${assessment.proposed_session_count} terapias`
  const priorConditions = formatPriorConditionsSummary(
    parsePriorConditions(assessment.prior_conditions),
  )
  const surgeries = parseSurgeries(assessment.surgeries)
  const surgeriesText =
    surgeries.length > 0
      ? surgeries.map((s) => `${s.name} (${s.year})`).join('\n')
      : 'Nenhuma registrada'
  const functionality = assessment.functionality?.trim() || assessment.mobility?.trim() || '—'

  const handleDownload = () => {
    try {
      downloadAssessmentPdf(assessment)
      toast.success('PDF da avaliação baixado')
    } catch {
      toast.error('Não foi possível gerar o PDF da avaliação.')
    }
  }

  return (
    <CrudModal
      open={open}
      onOpenChange={onOpenChange}
      title="Avaliação clínica na íntegra"
      description={`Realizada em ${formatDate(assessment.created_at)} · ${assessment.patient_name}`}
      size="lg"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
              <Stethoscope className="size-4" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-foreground truncate">
                {assessment.evaluator_name ?? 'Fisioterapeuta avaliador'}
              </p>
              <p className="text-xs text-muted-foreground">
                CREFITO {assessment.crefito_number} · {formatDate(assessment.created_at)}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={statusBadgeVariant(assessment.status)}>{statusLabel}</Badge>
            <Button type="button" size="sm" onClick={handleDownload}>
              <Download className="mr-1.5 size-4" />
              Baixar PDF
            </Button>
          </div>
        </div>

        <AssessmentSection title="Identificação do paciente">
          <div className="grid gap-3 sm:grid-cols-2">
            <AssessmentField label="Paciente" value={assessment.patient_name} />
            <AssessmentField
              label="CPF"
              value={assessment.patient_cpf ? formatCpf(assessment.patient_cpf) : 'Não informado'}
            />
            {assessment.patient_birth_date ? (
              <AssessmentField
                label="Data de nascimento"
                value={formatDate(assessment.patient_birth_date)}
              />
            ) : null}
            {assessment.patient_occupation ? (
              <AssessmentField label="Ocupação" value={assessment.patient_occupation} />
            ) : null}
            {assessment.responsible_name ? (
              <AssessmentField label="Responsável" value={assessment.responsible_name} />
            ) : null}
          </div>
          {assessment.patient_address ? (
            <AssessmentField label="Endereço de atendimento" value={assessment.patient_address} />
          ) : null}
        </AssessmentSection>

        <AssessmentSection title="Dados clínicos registrados">
          <AssessmentField label="Diagnóstico principal / Queixa" value={assessment.primary_diagnosis} />
          <AssessmentField label="Funcionalidade e mobilidade" value={functionality} />
          {assessment.comorbidities?.trim() ? (
            <AssessmentField label="Comorbidades" value={assessment.comorbidities} />
          ) : null}
          <div className="grid gap-3 sm:grid-cols-2">
            <AssessmentField
              label="Doenças prévias"
              value={priorConditions === '—' ? 'Nenhuma registrada' : priorConditions}
            />
            <AssessmentField label="Cirurgias prévias" value={surgeriesText} />
          </div>
          {assessment.clinical_content?.trim() ? (
            <AssessmentField
              label="Descrição completa e orientações da avaliação"
              value={assessment.clinical_content.trim()}
            />
          ) : null}
        </AssessmentSection>

        <AssessmentSection title="Plano terapêutico proposto">
          <div className="grid gap-3 sm:grid-cols-2">
            <AssessmentField label="Nível clínico" value={levelLabel} />
            <AssessmentField
              label="Frequência e ciclo recomendados"
              value={`${sessionsLabel} · ${assessment.proposed_weekly_frequency}x por semana`}
            />
            {assessment.proposal_sent_at ? (
              <AssessmentField
                label="Proposta enviada em"
                value={formatDate(assessment.proposal_sent_at)}
              />
            ) : null}
            {assessment.response_deadline_at ? (
              <AssessmentField
                label="Prazo de resposta"
                value={formatDate(assessment.response_deadline_at)}
              />
            ) : null}
          </div>
        </AssessmentSection>

        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Fechar
          </Button>
          <Button type="button" onClick={handleDownload}>
            <Download className="mr-1.5 size-4" />
            Baixar avaliação em PDF
          </Button>
        </div>
      </div>
    </CrudModal>
  )
}

export function PatientAssessmentCard({
  assessment,
  variant = 'compact',
  className,
}: {
  assessment: PatientFullAssessment
  variant?: 'compact' | 'expanded'
  className?: string
}) {
  const [modalOpen, setModalOpen] = useState(false)
  const statusLabel = assessmentStatusLabels[assessment.status] ?? assessment.status
  const levelLabel =
    patientLevelLabels[assessment.proposed_patient_level] ?? assessment.proposed_patient_level
  const sessionsLabel =
    proposedSessionCountLabels[assessment.proposed_session_count]
    ?? `${assessment.proposed_session_count} terapias`
  const functionality = assessment.functionality?.trim() || assessment.mobility?.trim()
  const priorConditions = formatPriorConditionsSummary(
    parsePriorConditions(assessment.prior_conditions),
  )
  const surgeries = parseSurgeries(assessment.surgeries)

  const handleDownload = () => {
    try {
      downloadAssessmentPdf(assessment)
      toast.success('PDF da avaliação baixado')
    } catch {
      toast.error('Não foi possível gerar o PDF da avaliação.')
    }
  }

  return (
    <>
      <div
        className={cn(
          'rounded-xl border border-border bg-card p-4 space-y-3',
          className,
        )}
      >
        <div className="flex items-start gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
            <FileHeart className="size-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-semibold text-sm text-foreground">
                Avaliação clínica · {formatDate(assessment.created_at)}
              </p>
              <Badge variant={statusBadgeVariant(assessment.status)} className="h-5 px-1.5 text-[10px]">
                {statusLabel}
              </Badge>
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {assessment.evaluator_name ?? 'Fisioterapeuta avaliador'}
              {' · '}CREFITO {assessment.crefito_number}
              {' · '}{sessionsLabel} ({assessment.proposed_weekly_frequency}x/sem · {levelLabel})
            </p>
          </div>
        </div>

        {variant === 'expanded' ? (
          <div className="space-y-3 rounded-lg bg-muted/35 p-3.5 text-sm">
            <AssessmentField label="Diagnóstico principal" value={assessment.primary_diagnosis} />
            <AssessmentField label="Funcionalidade" value={functionality} />
            {priorConditions !== '—' ? (
              <AssessmentField label="Doenças prévias" value={priorConditions} />
            ) : null}
            {surgeries.length > 0 ? (
              <AssessmentField
                label="Cirurgias prévias"
                value={surgeries.map((s) => `${s.name} (${s.year})`).join(' · ')}
              />
            ) : null}
            {assessment.clinical_content?.trim() ? (
              <AssessmentField
                label="Descrição e orientações da avaliação"
                value={assessment.clinical_content.trim()}
              />
            ) : null}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground line-clamp-2">
            {assessment.primary_diagnosis}
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="flex-1 sm:flex-none"
            onClick={() => setModalOpen(true)}
          >
            <Eye className="mr-1.5 size-3.5" />
            Ver na íntegra
          </Button>
          <Button
            type="button"
            size="sm"
            className="flex-1 sm:flex-none"
            onClick={handleDownload}
          >
            <Download className="mr-1.5 size-3.5" />
            Baixar PDF
          </Button>
        </div>
      </div>

      <PatientAssessmentFullModal
        assessment={assessment}
        open={modalOpen}
        onOpenChange={setModalOpen}
      />
    </>
  )
}
