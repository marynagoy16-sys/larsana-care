import { useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { SubpageHeaderBar } from '@/components/paciente/PacienteSubpageShell'
import { RepasseInvoiceSection } from '@/components/profissional/repasses/RepasseInvoiceSection'
import { PatientBillingCopyCard } from '@/components/profissional/repasses/PatientBillingCopyCard'
import { RepasseStatusBadge, RepasseStatusIcon } from '@/components/profissional/repasses/RepasseStatusVisual'
import { DetailPageSkeleton } from '@/components/crud/list-page/CrudListSkeleton'
import { CrudScrollPageLayout } from '@/components/crud/list-page/CrudScrollPageLayout'
import { PageHeader } from '@/components/layout/PageHeader'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { CascadeItem, CascadeReveal } from '@/components/motion/CascadeReveal'
import { formatCurrency, formatDate, formatDateTime } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import {
  getPPAssessmentRepasseDetail,
  TRANSFER_STATUS_HINTS,
  TRANSFER_STATUS_LABELS,
  uploadPPAssessmentRepasseInvoice,
} from '@/services/ppTransfers'

export function PPAssessmentRepasseDetailPage() {
  const { id } = useParams<{ id: string }>()
  const queryClient = useQueryClient()

  const { data, isLoading, isFetching, isError, refetch } = useQuery({
    queryKey: ['pp', 'assessment-repasses', id, 'detail'],
    queryFn: () => getPPAssessmentRepasseDetail(id!),
    enabled: !!id,
    placeholderData: (previous) => previous,
  })

  const handleInvoiceUploaded = () => {
    void queryClient.invalidateQueries({ queryKey: ['pp', 'assessment-repasses'] })
    void queryClient.invalidateQueries({ queryKey: ['pp', 'repasses', 'combined'] })
    void queryClient.invalidateQueries({ queryKey: ['pp', 'patient_assessment_repasse'] })
  }

  const header = (
    <PageHeader loading={isLoading && !data}>
      <SubpageHeaderBar title="Repasse de avaliação" backTo="/profissional/repasses" />
    </PageHeader>
  )

  if (isLoading && !data) {
    return (
      <>
        {header}
        <CrudScrollPageLayout>
          <DetailPageSkeleton fields={6} />
        </CrudScrollPageLayout>
      </>
    )
  }

  if (isError) {
    return (
      <>
        {header}
        <CrudScrollPageLayout>
          <div className="rounded-xl border border-border bg-card p-6 text-center space-y-3">
            <p className="text-sm text-muted-foreground">
              Não foi possível carregar os detalhes deste repasse.
            </p>
            <Button type="button" variant="outline" size="sm" onClick={() => void refetch()}>
              Tentar novamente
            </Button>
          </div>
        </CrudScrollPageLayout>
      </>
    )
  }

  if (!data) {
    return (
      <>
        {header}
        <CrudScrollPageLayout>
          <p className="text-muted-foreground">Registro não encontrado.</p>
        </CrudScrollPageLayout>
      </>
    )
  }

  const isNegative = data.outcome === 'negative'
  const statusHint =
    isNegative && data.status === 'aguardando_nf'
      ? 'Avaliação sem continuidade. Envie a nota fiscal para receber em até 30 dias somente o valor referente a este atendimento.'
      : TRANSFER_STATUS_HINTS[data.status]

  return (
    <>
      {header}
      <CrudScrollPageLayout>
        <CascadeReveal className="space-y-4 pb-8">
          <CascadeItem>
            <div
              className={cn(
                'rounded-xl border border-border bg-card p-5 transition-opacity duration-300',
                isFetching && !isLoading && 'opacity-50',
              )}
            >
              <div className="flex items-start gap-3">
                <RepasseStatusIcon status={data.status} className="size-12" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm text-muted-foreground">
                      {isNegative ? 'Repasse de avaliação negativa' : 'Adiantamento de avaliação'}
                    </p>
                    <Badge
                      variant="secondary"
                      className={cn(
                        isNegative &&
                          'bg-rose-100 text-rose-900 dark:bg-rose-950/40 dark:text-rose-300',
                      )}
                    >
                      {isNegative ? 'Av. negativa' : 'Avaliação'}
                    </Badge>
                    <RepasseStatusBadge
                      status={data.status}
                      label={TRANSFER_STATUS_LABELS[data.status]}
                    />
                  </div>
                  <p className="mt-1 font-display text-2xl font-bold tabular-nums">
                    {formatCurrency(data.amount_cents)}
                  </p>
                </div>
              </div>
              {statusHint ? (
                <p className="mt-3 text-sm text-muted-foreground">{statusHint}</p>
              ) : null}
            </div>
          </CascadeItem>

          {(data.status === 'aguardando_nf' || data.invoice) && (
            <CascadeItem>
              <RepasseInvoiceSection
                status={data.status}
                amountCents={data.amount_cents}
                invoice={data.invoice}
                rejectionNotes={data.invoice_rejection_notes}
                onUploadFile={(file) =>
                  uploadPPAssessmentRepasseInvoice(data.id, file, data.invoice?.storage_path)
                }
                onUploaded={handleInvoiceUploaded}
              />
            </CascadeItem>
          )}

          {data.patient_billing && (data.status === 'aguardando_nf' || data.status === 'aguardando_validacao' || isNegative) ? (
            <CascadeItem>
              <PatientBillingCopyCard patient={data.patient_billing} />
            </CascadeItem>
          ) : null}

          <CascadeItem>
            <div
              className={cn(
                'space-y-3 rounded-xl border border-border bg-card p-5 text-sm transition-opacity duration-300',
                isFetching && !isLoading && 'opacity-50',
              )}
            >
              <DetailRow label="Paciente" value={data.patient_name ?? '—'} />
              <DetailRow
                label="Tipo"
                value={
                  isNegative
                    ? 'Avaliação negativa (sem continuidade)'
                    : 'Adiantamento de avaliação'
                }
              />
              {data.base_session_price_cents != null ? (
                <DetailRow
                  label="Valor base da sessão"
                  value={formatCurrency(data.base_session_price_cents)}
                />
              ) : null}
              {data.applied_percent != null ? (
                <DetailRow label="Percentual aplicado" value={`${data.applied_percent}%`} />
              ) : null}
              {data.due_date ? (
                <DetailRow
                  label={isNegative ? 'Prazo de pagamento (30 dias)' : 'Prazo previsto'}
                  value={formatDate(data.due_date)}
                />
              ) : null}
              <DetailRow label="Gerado em" value={formatDateTime(data.created_at)} />
              {data.transferred_at ? (
                <DetailRow label="Transferido em" value={formatDateTime(data.transferred_at)} />
              ) : null}
            </div>
          </CascadeItem>
        </CascadeReveal>
      </CrudScrollPageLayout>
    </>
  )
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col border-b border-border/50 py-1 last:border-0 sm:flex-row sm:gap-4">
      <span className="shrink-0 text-muted-foreground sm:w-44">{label}</span>
      <span className="font-medium">{value}</span>
    </div>
  )
}
