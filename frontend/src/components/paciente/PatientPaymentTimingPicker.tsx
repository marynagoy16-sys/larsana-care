import { Badge } from '@/components/ui/badge'
import { formatCurrency } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import type { ProposalOption } from '@/services/assessmentFamilyResponse'

export type PaymentTimingChoice = 'antecipado' | 'pos_ciclo'

type PatientPaymentTimingPickerProps = {
  value: PaymentTimingChoice
  option: ProposalOption
  discountPct: number
  isValorSocial?: boolean
  onChange: (timing: PaymentTimingChoice) => void
}

export function resolveEarlyPricing(
  option: ProposalOption,
  discountPct: number,
  isValorSocial?: boolean,
): { discountCents: number; earlyTotalCents: number } {
  if (isValorSocial || discountPct <= 0) {
    return { discountCents: 0, earlyTotalCents: option.total_amount_cents }
  }
  if (
    typeof option.early_discount_cents === 'number' &&
    typeof option.early_total_amount_cents === 'number'
  ) {
    return {
      discountCents: option.early_discount_cents,
      earlyTotalCents: option.early_total_amount_cents,
    }
  }
  const discountCents = Math.round((option.total_amount_cents * discountPct) / 100)
  return {
    discountCents,
    earlyTotalCents: Math.max(0, option.total_amount_cents - discountCents),
  }
}

export function PatientPaymentTimingPicker({
  value,
  option,
  discountPct,
  isValorSocial = false,
  onChange,
}: PatientPaymentTimingPickerProps) {
  const { discountCents, earlyTotalCents } = resolveEarlyPricing(option, discountPct, isValorSocial)
  const hasDiscount = discountCents > 0 && discountPct > 0
  const formattedPct = Number.isInteger(discountPct) ? String(discountPct) : discountPct.toFixed(1).replace('.', ',')

  return (
    <section className="rounded-xl border border-border bg-card shadow-sm overflow-hidden">
      <div className="px-5 py-4 border-b border-border">
        <h2 className="font-semibold text-sm">Quando prefere pagar?</h2>
        <p className="text-xs text-muted-foreground mt-0.5">
          Escolha se deseja pagar no início ou ao final do ciclo
        </p>
      </div>
      <div className="p-4 grid gap-3 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => onChange('antecipado')}
          className={cn(
            'flex flex-col items-start gap-1.5 rounded-xl border p-4 text-left transition-all',
            value === 'antecipado'
              ? 'border-primary bg-primary/5 ring-1 ring-primary'
              : 'border-border bg-card hover:bg-muted/40',
          )}
        >
          <div className="flex w-full items-center justify-between gap-2">
            <span className="font-semibold text-sm text-foreground">No início do ciclo</span>
            {hasDiscount ? (
              <Badge className="bg-emerald-600 text-white hover:bg-emerald-600 text-[10px] px-2 py-0.5">
                {formattedPct}% OFF
              </Badge>
            ) : null}
          </div>
          <div className="flex items-baseline gap-2 mt-0.5">
            <span className="font-display text-lg font-bold text-foreground tabular-nums">
              {formatCurrency(earlyTotalCents)}
            </span>
            {hasDiscount ? (
              <span className="text-xs text-muted-foreground line-through tabular-nums">
                {formatCurrency(option.total_amount_cents)}
              </span>
            ) : null}
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {hasDiscount
              ? `Pague antes da 1ª terapia via PIX ou boleto e economize ${formatCurrency(discountCents)}.`
              : 'Pague agora via PIX ou boleto para iniciar o tratamento.'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onChange('pos_ciclo')}
          className={cn(
            'flex flex-col items-start gap-1.5 rounded-xl border p-4 text-left transition-all',
            value === 'pos_ciclo'
              ? 'border-primary bg-primary/5 ring-1 ring-primary'
              : 'border-border bg-card hover:bg-muted/40',
          )}
        >
          <span className="font-semibold text-sm text-foreground">No final do ciclo</span>
          <span className="font-display text-lg font-bold text-foreground tabular-nums mt-0.5">
            {formatCurrency(option.total_amount_cents)}
          </span>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Inicie o tratamento agora e pague em até 7 dias úteis após concluir as sessões (ou
            durante o ciclo pelo valor integral).
          </p>
        </button>
      </div>
    </section>
  )
}
