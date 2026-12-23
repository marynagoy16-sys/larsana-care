import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, ExternalLink, FileText } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import {
  RepasseStatusBadge,
  RepasseStatusIcon,
} from '@/components/profissional/repasses/RepasseStatusVisual'
import { formatCurrency, formatDate, formatDateTime } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import {
  getPPTransferInvoiceSignedUrl,
  TRANSFER_STATUS_LABELS,
} from '@/services/ppTransfers'
import {
  getStaffAssessmentRepasseDetail,
  rejectAssessmentRepasseInvoice,
  releaseAssessmentRepasseToWallet,
  simulateAssessmentRepasseWallet,
  validateAssessmentRepasseInvoice,
} from '@/services/transfers'

export function AssessmentRepasseDetailPage() {
  const { id } = useParams<{ id: string }>()
  const queryClient = useQueryClient()
  const [rejectNotes, setRejectNotes] = useState('')
  const [openingInvoice, setOpeningInvoice] = useState(false)

  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin', 'assessment-repasse', id],
    queryFn: () => getStaffAssessmentRepasseDetail(id!),
    enabled: !!id,
  })

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin', 'assessment-repasse', id] })
    void queryClient.invalidateQueries({ queryKey: ['assessment-repasses'] })
  }

  const validateMutation = useMutation({
    mutationFn: () => validateAssessmentRepasseInvoice(id!),
    onSuccess: () => {
      invalidate()
      toast.success('Nota fiscal validada. Repasse liberado para transferência.')
    },
    onError: (err: Error) => toast.error(err.message),
  })

  const rejectMutation = useMutation({
    mutationFn: () => rejectAssessmentRepasseInvoice(id!, rejectNotes.trim() || undefined),
    onSuccess: () => {
      setRejectNotes('')
      invalidate()
      toast.success('Nota fiscal rejeitada. O profissional poderá reenviar.')
    },
    onError: (err: Error) => toast.error(err.message),
  })

  const walletMutation = useMutation({
    mutationFn: () => releaseAssessmentRepasseToWallet(id!),
    onSuccess: () => {
      invalidate()
      toast.success('Repasse de avaliação enviado para wallet Asaas.')
    },
    onError: (err: Error) => toast.error(err.message),
  })

  const simulateMutation = useMutation({
    mutationFn: () => simulateAssessmentRepasseWallet(id!),
    onSuccess: () => {
      invalidate()
      toast.success('Repasse de avaliação marcado como transferido (simulação).')
    },
    onError: (err: Error) => toast.error(err.message),
  })

  const handleOpenInvoice = async () => {
    if (!data?.invoice_storage_path) return
    setOpeningInvoice(true)
    try {
      const url = await getPPTransferInvoiceSignedUrl(data.invoice_storage_path)
      window.open(url, '_blank', 'noopener,noreferrer')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não foi possível abrir a NF.')
    } finally {
      setOpeningInvoice(false)
    }
  }

  if (isLoading) {
    return <p className="p-6 text-sm text-muted-foreground">Carregando repasse de avaliação…</p>
  }

  if (isError || !data) {
    return <p className="p-6 text-sm text-muted-foreground">Repasse de avaliação não encontrado.</p>
  }

  const isNegative = data.outcome === 'negative'
  const busy =
    validateMutation.isPending ||
    rejectMutation.isPending ||
    walletMutation.isPending ||
    simulateMutation.isPending

  return (
    <div className="mx-auto max-w-2xl space-y-6 p-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" asChild>
          <Link to="/admin/repasses" aria-label="Voltar">
            <ArrowLeft className="size-4" />
          </Link>
        </Button>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-xl font-semibold">
              {isNegative ? 'Repasse de avaliação negativa' : 'Repasse de avaliação'}
            </h1>
            <Badge
              variant="secondary"
              className={cn(
                isNegative && 'bg-rose-100 text-rose-900 dark:bg-rose-950/40 dark:text-rose-300',
              )}
            >
              {isNegative ? 'Av. negativa' : 'Avaliação'}
            </Badge>
            <RepasseStatusBadge
              status={data.status}
              label={TRANSFER_STATUS_LABELS[data.status]}
            />
          </div>
          <p className="text-sm text-muted-foreground">
            {data.professionals?.full_name ?? 'Profissional'} · {data.patients?.full_name ?? 'Paciente'}
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card p-5 space-y-3 text-sm">
        <div className="flex items-center gap-3 pb-2 border-b border-border">
          <RepasseStatusIcon status={data.status} className="size-10" />
          <div>
            <p className="text-xs text-muted-foreground">Valor do repasse</p>
            <p className="font-display text-2xl font-bold tabular-nums">
              {formatCurrency(data.amount_cents)}
            </p>
          </div>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-muted-foreground">Profissional</span>
          <span className="font-medium">{data.professionals?.full_name ?? '—'}</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-muted-foreground">Paciente</span>
          <span className="font-medium">{data.patients?.full_name ?? '—'}</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-muted-foreground">Desfecho</span>
          <span className="font-medium">
            {isNegative
              ? 'Negativo (sem continuidade · prazo 30 dias + NF)'
              : data.outcome === 'positive'
                ? 'Positivo (adiantamento · prazo 7 dias)'
                : 'Avaliação'}
          </span>
        </div>
        {data.base_session_price_cents != null ? (
          <div className="flex justify-between gap-4">
            <span className="text-muted-foreground">Valor base da sessão</span>
            <span>{formatCurrency(data.base_session_price_cents)}</span>
          </div>
        ) : null}
        {data.applied_percent != null ? (
          <div className="flex justify-between gap-4">
            <span className="text-muted-foreground">Percentual aplicado</span>
            <span>{data.applied_percent}%</span>
          </div>
        ) : null}
        {data.due_date ? (
          <div className="flex justify-between gap-4">
            <span className="text-muted-foreground">Prazo de pagamento</span>
            <span className="font-medium">{formatDate(data.due_date)}</span>
          </div>
        ) : null}
        <div className="flex justify-between gap-4">
          <span className="text-muted-foreground">Gerado em</span>
          <span>{formatDateTime(data.created_at)}</span>
        </div>
        {data.invoice_validated_at ? (
          <div className="flex justify-between gap-4">
            <span className="text-muted-foreground">NF validada em</span>
            <span>{formatDateTime(data.invoice_validated_at)}</span>
          </div>
        ) : null}
        {data.transferred_at ? (
          <div className="flex justify-between gap-4">
            <span className="text-muted-foreground">Transferido em</span>
            <span>{formatDateTime(data.transferred_at)}</span>
          </div>
        ) : null}
      </div>

      {data.invoice_storage_path ? (
        <div className="rounded-xl border border-border bg-card p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <FileText className="mt-0.5 size-5 shrink-0 text-primary" />
              <div className="min-w-0">
                <p className="text-sm font-medium">Nota fiscal enviada</p>
                <p className="truncate text-xs text-muted-foreground">
                  {data.invoice_file_name ?? 'Arquivo anexado'}
                  {data.invoice_uploaded_at
                    ? ` · ${formatDateTime(data.invoice_uploaded_at)}`
                    : ''}
                </p>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={openingInvoice}
              onClick={() => void handleOpenInvoice()}
            >
              <ExternalLink className="mr-1.5 size-4" />
              {openingInvoice ? 'Abrindo…' : 'Ver NF'}
            </Button>
          </div>

          {data.status === 'aguardando_validacao' ? (
            <div className="space-y-3 border-t border-border pt-4">
              <Input
                placeholder="Motivo da rejeição (opcional)"
                value={rejectNotes}
                onChange={(e) => setRejectNotes(e.target.value)}
                disabled={busy}
              />
              <div className="flex flex-wrap gap-2">
                <Button disabled={busy} onClick={() => validateMutation.mutate()}>
                  Validar NF e liberar
                </Button>
                <Button
                  variant="destructive"
                  disabled={busy}
                  onClick={() => rejectMutation.mutate()}
                >
                  Rejeitar NF
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      ) : data.status === 'aguardando_nf' ? (
        <div className="rounded-xl border border-amber-200/80 bg-amber-50/50 p-4 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/20 dark:text-amber-200">
          Aguardando o profissional enviar a nota fiscal pelo portal na aba Repasses.
        </div>
      ) : null}

      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        {data.status === 'liberado' ? (
          <>
            <Button disabled={busy} onClick={() => walletMutation.mutate()}>
              Transferir via Wallet Asaas
            </Button>
            {import.meta.env.DEV ? (
              <Button variant="secondary" disabled={busy} onClick={() => simulateMutation.mutate()}>
                Simular transferência (dev)
              </Button>
            ) : null}
          </>
        ) : null}

        {data.status === 'transferido' ? (
          <p className="text-sm text-emerald-700 dark:text-emerald-400">
            Repasse de avaliação já transferido.
          </p>
        ) : null}
      </div>
    </div>
  )
}
