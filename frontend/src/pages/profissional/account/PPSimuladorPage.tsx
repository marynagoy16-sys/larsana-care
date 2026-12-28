import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ChevronRight, TrendingUp, Wallet } from 'lucide-react'
import { PPAccountSubpageHeader } from '@/components/profissional/account/PPAccountSubpageHeader'
import { RepasseStatusBadge, RepasseStatusIcon } from '@/components/profissional/repasses/RepasseStatusVisual'
import { CrudEmptyState } from '@/components/crud/CrudEmptyState'
import { CrudScrollPageLayout } from '@/components/crud/list-page/CrudScrollPageLayout'
import { DetailPageSkeleton } from '@/components/crud/list-page/CrudListSkeleton'
import { CascadeItem, CascadeReveal } from '@/components/motion/CascadeReveal'
import { Badge } from '@/components/ui/badge'
import { cycleStatusLabels } from '@/constants/labels'
import { cycleTherapyProgress } from '@/lib/cycleProgress'
import { formatCurrency, formatDateTime } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import { getPPEarningsEstimate } from '@/services/ppEarningsEstimate'
import { TRANSFER_STATUS_LABELS } from '@/services/ppTransfers'

const PATENTE_LABELS: Record<string, string> = {
  ALUMINIO: 'Alumínio',
  BRONZE: 'Bronze',
  PRATA: 'Prata',
  OURO: 'Ouro',
  DIAMANTE: 'Diamante',
}

export function PPSimuladorPage() {
  const navigate = useNavigate()

  const { data, isLoading } = useQuery({
    queryKey: ['pp', 'simulador', 'earnings-estimate'],
    queryFn: getPPEarningsEstimate,
  })

  const hasAnyData =
    Boolean(data && (data.active_cycles.length > 0 || data.repasses.length > 0))

  return (
    <>
      <PPAccountSubpageHeader title="Simulador de ganhos" loading={isLoading && !data} />
      <CrudScrollPageLayout>
        {isLoading && !data ? (
          <DetailPageSkeleton fields={5} />
        ) : !data || !hasAnyData ? (
          <div className="py-4">
            <CrudEmptyState
              message="Sem ciclos ativos ou repasses no histórico para estimativa. Os valores aparecerão aqui conforme você iniciar atendimentos."
              icon={Wallet}
              muted
            />
          </div>
        ) : (
          <CascadeReveal className="space-y-5 pb-10">
            <CascadeItem>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-primary/25 bg-primary/5 p-5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-medium text-muted-foreground">
                      Previsão total a receber
                    </p>
                    <TrendingUp className="size-4 text-primary" />
                  </div>
                  <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-foreground">
                    {formatCurrency(data.total_forecast_cents)}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {formatCurrency(data.forecast_active_cycles_cents)} em ciclos em andamento
                    {data.pending_repasses_cents > 0
                      ? ` + ${formatCurrency(data.pending_repasses_cents)} em repasses pendentes`
                      : ''}
                  </p>
                </div>

                <div className="rounded-xl border border-border bg-card p-5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-medium text-muted-foreground">
                      Já transferido
                    </p>
                    <Wallet className="size-4 text-muted-foreground" />
                  </div>
                  <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-foreground">
                    {formatCurrency(data.transferred_total_cents)}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Patente {PATENTE_LABELS[data.patente] ?? data.patente}
                    {data.person_type ? ` (${data.person_type})` : ''} · 1º ciclo {data.cycle1_percent}% · demais {data.cycle2_percent}%
                  </p>
                </div>
              </div>
            </CascadeItem>

            <CascadeItem>
              <section className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-semibold text-foreground">
                      Ciclos em andamento (estimativa)
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      Previsão de repasse ao concluir cada ciclo ativo
                    </p>
                  </div>
                  <Badge variant="secondary">{data.active_cycles.length}</Badge>
                </div>

                {data.active_cycles.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-border px-4 py-4 text-xs text-muted-foreground">
                    Nenhum ciclo ativo em andamento no momento.
                  </p>
                ) : (
                  <div className="overflow-hidden rounded-xl border border-border bg-card divide-y divide-border">
                    {data.active_cycles.map((cycle) => {
                      const progress = cycleTherapyProgress(
                        cycle.cycle_number,
                        cycle.session_count,
                        cycle.completed_sessions,
                      )
                      return (
                      <button
                        key={cycle.cycle_id}
                        type="button"
                        onClick={() => navigate(`/profissional/pacientes/${cycle.patient_id}`)}
                        className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-muted/30 active:bg-muted/40"
                      >
                        <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                          R$
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-semibold tabular-nums text-foreground">
                              {formatCurrency(cycle.net_estimated_repasse_cents)}
                            </p>
                            <Badge variant="secondary" className="text-[10px]">
                              {cycleStatusLabels[cycle.status] ?? cycle.status}
                            </Badge>
                          </div>
                          <p className="mt-0.5 truncate text-xs font-medium text-foreground">
                            {cycle.patient_name} · Ciclo #{cycle.cycle_number}
                          </p>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            {progress.done}/{progress.total} terapias{cycle.cycle_number === 1 ? ' (+ avaliação)' : ''} · repasse de {cycle.applied_percent}%
                            {cycle.advance_deduction_cents > 0
                              ? ` (já abatido adiantamento de ${formatCurrency(cycle.advance_deduction_cents)})`
                              : ''}
                          </p>
                        </div>
                        <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                      </button>
                      )
                    })}
                  </div>
                )}
              </section>
            </CascadeItem>

            {data.repasses.length > 0 ? (
              <CascadeItem>
                <section className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-sm font-semibold text-foreground">
                        Avaliações e repasses lançados
                      </h2>
                      <p className="text-xs text-muted-foreground">
                        Adiantamentos, avaliações negativas e ciclos encerrados
                      </p>
                    </div>
                    <Badge variant="secondary">{data.repasses.length}</Badge>
                  </div>

                  <div className="overflow-hidden rounded-xl border border-border bg-card divide-y divide-border">
                    {data.repasses.map((row) => (
                      <button
                        key={`${row.kind}-${row.id}`}
                        type="button"
                        onClick={() =>
                          navigate(
                            row.kind === 'sub'
                              ? `/profissional/repasses/sub/${row.id}`
                              : row.kind === 'assessment'
                                ? `/profissional/repasses/avaliacao/${row.id}`
                                : `/profissional/repasses/${row.id}`,
                          )
                        }
                        className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-muted/30 active:bg-muted/40"
                      >
                        <RepasseStatusIcon status={row.status} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-medium tabular-nums">
                              {formatCurrency(row.amount_cents)}
                            </p>
                            {row.kind === 'assessment' ? (
                              <Badge
                                variant="secondary"
                                className={cn(
                                  'text-[10px]',
                                  row.outcome === 'negative' &&
                                    'bg-rose-100 text-rose-900 dark:bg-rose-950/40 dark:text-rose-300',
                                )}
                              >
                                {row.outcome === 'negative' ? 'Av. negativa' : 'Avaliação'}
                              </Badge>
                            ) : row.kind === 'sub' ? (
                              <Badge variant="secondary" className="text-[10px]">
                                SUB
                              </Badge>
                            ) : null}
                          </div>
                          <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                            {row.label} · {formatDateTime(row.created_at)}
                          </p>
                        </div>
                        <RepasseStatusBadge
                          status={row.status}
                          label={TRANSFER_STATUS_LABELS[row.status] ?? row.status}
                        />
                        <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                      </button>
                    ))}
                  </div>
                </section>
              </CascadeItem>
            ) : null}
          </CascadeReveal>
        )}
      </CrudScrollPageLayout>
    </>
  )
}
