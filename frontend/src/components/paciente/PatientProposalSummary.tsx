import { patientLevelLabels, proposedSessionCountLabels, weeklyFrequencyLabels } from '@/constants/labels'
import { formatAssessmentProposalSummary, formatFamilyDeadline } from '@/lib/assessmentListDisplay'
import { formatCurrency } from '@/lib/formatters'
import {
  resolveEarlyPricing,
  type PaymentTimingChoice,
} from '@/components/paciente/PatientPaymentTimingPicker'
import type { PatientProposalPreview } from '@/services/assessmentFamilyResponse'

type PatientProposalSummaryProps = {
  preview: PatientProposalPreview
  selectedOption?: import('@/services/assessmentFamilyResponse').ProposalOption | null
  selectedPaymentTiming?: PaymentTimingChoice
}

export function PatientProposalSummary({
  preview,
  selectedOption,
  selectedPaymentTiming,
}: PatientProposalSummaryProps) {
  const effectiveTiming: PaymentTimingChoice =
    selectedPaymentTiming ?? preview.payment_timing ?? 'antecipado'
  const discountPct = Number(preview.early_cycle_discount_pct ?? 0)
  const earlyPricing = selectedOption
    ? resolveEarlyPricing(selectedOption, discountPct, preview.is_valor_social)
    : null
  const showEarlyDiscount =
    effectiveTiming === 'antecipado' && Boolean(earlyPricing && earlyPricing.discountCents > 0)
  const displayAmountCents = selectedOption
    ? showEarlyDiscount && earlyPricing
      ? earlyPricing.earlyTotalCents
      : selectedOption.total_amount_cents
    : 0
  const formattedPct = Number.isInteger(discountPct)
    ? String(discountPct)
    : discountPct.toFixed(1).replace('.', ',')
  const deadline = formatFamilyDeadline({
    status: preview.status,
    proposal_sent_at: preview.proposal_sent_at,
    response_deadline_at: preview.response_deadline_at,
  })

  const compactSummary = formatAssessmentProposalSummary({
    status: preview.status,
    proposed_session_count: preview.proposed_session_count,
    proposed_patient_level: preview.proposed_patient_level,
    proposed_weekly_frequency: preview.proposed_weekly_frequency,
  })

  return (
    <section className="rounded-xl border border-border bg-card shadow-sm overflow-hidden">
      <div className="px-5 py-4 border-b border-border">
        <h2 className="font-semibold text-sm">Resumo da proposta</h2>
        {deadline !== '—' && deadline !== 'Após envio' && (
          <p className="text-xs text-amber-700 dark:text-amber-400 mt-1 font-medium">
            Prazo para responder: {deadline}
          </p>
        )}
      </div>
      <div className="p-5 space-y-4 text-sm">
        {preview.professional_name && (
          <div>
            <p className="text-xs text-muted-foreground">Profissional</p>
            <p className="font-medium">{preview.professional_name}</p>
          </div>
        )}
        <div>
          <p className="text-xs text-muted-foreground">Recomendação do fisioterapeuta</p>
          <p className="font-medium">
            {weeklyFrequencyLabels[preview.proposed_weekly_frequency]
              ?? `${preview.proposed_weekly_frequency}x por semana`}
          </p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Ciclo proposto</p>
          <p className="font-medium">{compactSummary}</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            {proposedSessionCountLabels[preview.proposed_session_count as 4 | 8 | 12]
              ?? `${preview.proposed_session_count} sessões`}
            {' · '}
            {patientLevelLabels[preview.proposed_patient_level] ?? preview.proposed_patient_level}
          </p>
        </div>
        {selectedOption ? (
          <div className="rounded-lg bg-muted/40 px-4 py-3">
            <p className="text-xs text-muted-foreground">Valor do ciclo escolhido</p>
            <div className="flex items-baseline gap-2">
              <p className="font-display text-xl font-bold tabular-nums">
                {formatCurrency(displayAmountCents)}
              </p>
              {showEarlyDiscount ? (
                <span className="text-xs text-muted-foreground line-through tabular-nums">
                  {formatCurrency(selectedOption.total_amount_cents)}
                </span>
              ) : null}
            </div>
            {selectedOption.assessment_credit_cents > 0 ? (
              <p className="text-xs text-primary mt-0.5">
                Inclui desconto de {formatCurrency(selectedOption.assessment_credit_cents)} da avaliação paga
              </p>
            ) : null}
            {showEarlyDiscount && earlyPricing ? (
              <p className="text-xs text-emerald-700 dark:text-emerald-400 font-medium mt-0.5">
                Inclui {formattedPct}% de desconto ({formatCurrency(earlyPricing.discountCents)}) por pagar no início do ciclo
              </p>
            ) : null}
            <p className="text-xs text-muted-foreground mt-0.5">
              {effectiveTiming === 'pos_ciclo'
                ? 'Pagamento ao final do ciclo via PIX ou boleto (vencimento em 7 dias úteis após concluir as sessões)'
                : 'Pagamento no início do ciclo via PIX ou boleto (desconto válido antes da 1ª terapia)'}
            </p>
          </div>
        ) : null}
      </div>
    </section>
  )
}
