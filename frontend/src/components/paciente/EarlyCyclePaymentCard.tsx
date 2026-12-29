import { useState } from 'react'
import { CreditCard, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { formatDate } from '@/lib/formatters'

type EarlyCyclePaymentCardProps = {
  title: string
  description: React.ReactNode
  discountEligible: boolean
  isPending: boolean
  onConfirm: () => void
}

export function EarlyCyclePaymentCard({
  title,
  description,
  discountEligible,
  isPending,
  onConfirm,
}: EarlyCyclePaymentCardProps) {
  const [confirmOpen, setConfirmOpen] = useState(false)
  const todayLabel = formatDate(new Date().toISOString())

  return (
    <>
      <div className="rounded-xl border border-primary/25 bg-primary/5 p-4">
        <div className="flex items-start gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10">
            {discountEligible ? (
              <Sparkles size={18} className="text-primary" />
            ) : (
              <CreditCard size={18} className="text-primary" />
            )}
          </div>
          <div className="min-w-0 flex-1 space-y-2.5">
            <div>
              <p className="font-semibold text-sm text-foreground">{title}</p>
              <p className="text-xs sm:text-sm text-muted-foreground mt-0.5 leading-relaxed">
                {description}
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              disabled={isPending}
              onClick={() => setConfirmOpen(true)}
            >
              {isPending
                ? 'Gerando cobrança…'
                : discountEligible
                  ? 'Pagar antes da 1ª terapia com 5% OFF'
                  : 'Pagar ciclo agora (valor integral)'}
            </Button>
          </div>
        </div>
      </div>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {discountEligible
                ? 'Confirmar pagamento antecipado?'
                : 'Confirmar pagamento durante o ciclo?'}
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2 text-sm text-muted-foreground">
                {discountEligible ? (
                  <>
                    <p>
                      Ao confirmar, será gerada uma cobrança com <strong>5% de desconto</strong>{' '}
                      (válido até o início da 1ª terapia) e{' '}
                      <strong>vencimento para hoje ({todayLabel})</strong>.
                    </p>
                    <p>
                      Lembrando que, após gerar, o pagamento deverá ser efetuado ainda hoje via PIX
                      ou boleto. Se preferir não pagar agora, basta voltar e pagar durante o ciclo
                      (valor integral) ou ao final com vencimento em <strong>7 dias úteis</strong>.
                    </p>
                  </>
                ) : (
                  <>
                    <p>
                      Como a 1ª terapia do ciclo já foi iniciada, esta cobrança será gerada pelo{' '}
                      <strong>valor integral</strong> (sem o desconto de 5% do início) e com{' '}
                      <strong>vencimento para hoje ({todayLabel})</strong>.
                    </p>
                    <p>
                      Lembrando que, após gerar, o pagamento deverá ser efetuado ainda hoje via PIX
                      ou boleto. Se preferir, basta voltar e aguardar a cobrança automática ao final
                      do ciclo com vencimento em <strong>7 dias úteis</strong>.
                    </p>
                  </>
                )}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isPending}>Voltar</AlertDialogCancel>
            <AlertDialogAction
              disabled={isPending}
              onClick={(e) => {
                e.preventDefault()
                setConfirmOpen(false)
                onConfirm()
              }}
            >
              {isPending ? 'Gerando cobrança…' : 'Confirmar e gerar pagamento'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
