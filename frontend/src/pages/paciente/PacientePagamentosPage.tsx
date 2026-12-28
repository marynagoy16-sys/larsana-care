import { Link, useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronRight, Sparkles } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { PacienteEmptyState, PacienteSubpageShell } from '@/components/paciente/PacienteSubpageShell'
import { formatCurrency, formatDate } from '@/lib/formatters'
import { paymentStatusLabels } from '@/constants/labels'
import { useActivePatient } from '@/contexts/ActivePatientContext'
import { payActiveCycleEarly } from '@/services/patientPayments'
import { loadPatientTreatmentPage, patientTreatmentQueryKeys } from '@/services/patientTreatment'
import { supabase } from '@/lib/supabase'
import { cn } from '@/lib/utils'

type ChargeRow = {
  id: string
  amount_cents: number
  payment_status: string
  due_date: string | null
  description: string | null
}

export function PacientePagamentosPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { activePatientId } = useActivePatient()

  const { data, isLoading } = useQuery({
    queryKey: ['paciente', 'charges-list', activePatientId ?? 'all'],
    queryFn: async () => {
      let query = supabase
        .from('charges_patient')
        .select('id, amount_cents, payment_status, due_date, description')

      if (activePatientId) {
        query = query.eq('patient_id', activePatientId)
      }

      const { data, error } = await query.order('due_date', { ascending: false })
      if (error) throw error
      return (data ?? []) as ChargeRow[]
    },
  })

  const treatmentQuery = useQuery({
    queryKey: patientTreatmentQueryKeys.listForPatient(activePatientId),
    queryFn: () => loadPatientTreatmentPage(activePatientId),
  })

  const payEarlyMutation = useMutation({
    mutationFn: (cycleId: string) => payActiveCycleEarly(cycleId),
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: ['paciente', 'charges-list'] })
      void queryClient.invalidateQueries({ queryKey: patientTreatmentQueryKeys.listForPatient(activePatientId) })
      navigate(`/paciente/pagamentos/${res.charge_id}`)
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Não foi possível gerar o pagamento antecipado.')
    },
  })

  const charges = Array.isArray(data) ? data : []
  const posCicloOpenCycles = (treatmentQuery.data?.cycles ?? []).filter(
    (cycle) =>
      cycle.payment_timing === 'pos_ciclo' &&
      cycle.payment_status !== 'pago' &&
      !cycle.pendingChargeId &&
      (cycle.status === 'ativo' || cycle.status === 'em_pausa'),
  )

  return (
    <PacienteSubpageShell title="Pagamentos" loading={isLoading}>
      <div className="space-y-4 pb-8">
        <p className="text-sm text-muted-foreground">PIX, boletos e comprovantes dos ciclos</p>

        {posCicloOpenCycles.map((cycle) => (
          <div
            key={cycle.id}
            className="rounded-xl border border-primary/25 bg-primary/5 p-4"
          >
            <div className="flex items-start gap-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10">
                <Sparkles size={18} className="text-primary" />
              </div>
              <div className="min-w-0 flex-1 space-y-2.5">
                <div>
                  <p className="font-semibold text-sm text-foreground">
                    Ciclo #{cycle.cycle_number} — pagamento ao final do ciclo
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                    A cobrança será gerada automaticamente após a última terapia ({cycle.completedSessions}/{cycle.session_count} concluídas).
                    Se preferir, pague agora com <strong>5% de desconto</strong>.
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  disabled={payEarlyMutation.isPending}
                  onClick={() => payEarlyMutation.mutate(cycle.id)}
                >
                  {payEarlyMutation.isPending ? 'Gerando cobrança…' : 'Pagar agora com 5% de desconto'}
                </Button>
              </div>
            </div>
          </div>
        ))}

        {isLoading ? (
          <p className="text-sm text-muted-foreground">Carregando pagamentos…</p>
        ) : charges.length === 0 && posCicloOpenCycles.length === 0 ? (
          <PacienteEmptyState message="Nenhuma cobrança encontrada no momento." />
        ) : charges.length > 0 ? (
          <div className="rounded-xl border border-border bg-card overflow-hidden divide-y divide-border">
            {charges.map((charge) => {
              const statusLabel = paymentStatusLabels[charge.payment_status] ?? charge.payment_status
              const isPaid = charge.payment_status === 'pago'

              return (
                <Link
                  key={charge.id}
                  to={`/paciente/pagamentos/${charge.id}`}
                  className="flex items-center gap-3 px-4 py-4 transition-colors hover:bg-muted/40"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-foreground">{formatCurrency(charge.amount_cents)}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {charge.description ?? 'Cobrança do ciclo'}
                      {charge.due_date ? ` · Venc. ${formatDate(charge.due_date)}` : ''}
                    </p>
                  </div>
                  <span
                    className={cn(
                      'shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium',
                      isPaid ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300' : 'bg-muted text-muted-foreground',
                    )}
                  >
                    {statusLabel}
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                </Link>
              )
            })}
          </div>
        ) : null}
      </div>
    </PacienteSubpageShell>
  )
}
