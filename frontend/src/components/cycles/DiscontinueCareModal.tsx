import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { AlertTriangle, UserMinus } from 'lucide-react'
import { CrudModal } from '@/components/crud/CrudModal'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  discontinuePatientCare,
  discontinueReasonLabels,
  type DiscontinueReasonCode,
} from '@/services/careHandover'

interface DiscontinueCareModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  cycleId: string
  patientName?: string | null
  professionalName?: string | null
  /** Motivos oferecidos. Default: todos. O PP (self-service) não usa "solicitação do paciente". */
  reasons?: DiscontinueReasonCode[]
  onSuccess?: () => void
}

const ALL_REASONS: DiscontinueReasonCode[] = [
  'mudanca_cidade',
  'indisponibilidade',
  'questao_clinica',
  'solicitacao_paciente',
  'outro',
]

export function DiscontinueCareModal({
  open,
  onOpenChange,
  cycleId,
  patientName,
  professionalName,
  reasons = ALL_REASONS,
  onSuccess,
}: DiscontinueCareModalProps) {
  const [reasonCode, setReasonCode] = useState<DiscontinueReasonCode>(reasons[0] ?? 'indisponibilidade')
  const [reasonText, setReasonText] = useState('')

  const needsText = reasonCode === 'outro'
  const canSubmit = !needsText || reasonText.trim().length > 0

  const mutation = useMutation({
    mutationFn: () => discontinuePatientCare(cycleId, reasonCode, reasonText),
    onSuccess: () => {
      setReasonText('')
      onOpenChange(false)
      onSuccess?.()
    },
  })

  return (
    <CrudModal open={open} onOpenChange={onOpenChange} title="Descontinuar / trocar profissional">
      <div className="space-y-4">
        <div className="flex gap-3 rounded-xl border border-amber-200 bg-amber-50/80 p-4 dark:border-amber-900/50 dark:bg-amber-950/20">
          <AlertTriangle size={18} className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" />
          <div className="space-y-1 text-sm text-amber-900 dark:text-amber-200">
            <p className="font-semibold">Esta ação encerra o atendimento atual.</p>
            <p className="text-amber-800/90 dark:text-amber-300/90">
              {patientName ? <><strong>{patientName}</strong> volta</> : 'O paciente volta'} para a fila de demandas
              como uma continuidade aberta, para outro profissional assumir o mesmo ciclo. A família não paga de novo.
              {professionalName ? ` As sessões já realizadas por ${professionalName} serão repassadas normalmente.` : ''}
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <Label>Motivo da troca</Label>
          <Select value={reasonCode} onValueChange={(v) => setReasonCode(v as DiscontinueReasonCode)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {reasons.map((value) => (
                <SelectItem key={value} value={value}>
                  {discontinueReasonLabels[value]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label>
            Observação {needsText ? <span className="text-destructive">*</span> : <span className="text-muted-foreground">(opcional)</span>}
          </Label>
          <Textarea
            value={reasonText}
            onChange={(e) => setReasonText(e.target.value)}
            placeholder={needsText ? 'Descreva o motivo da troca...' : 'Detalhes adicionais (opcional)...'}
            rows={3}
          />
        </div>

        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={mutation.isPending}>
            Cancelar
          </Button>
          <Button
            variant="destructive"
            onClick={() => mutation.mutate()}
            disabled={mutation.isPending || !canSubmit}
          >
            <UserMinus size={14} className="mr-1.5" />
            Confirmar descontinuidade
          </Button>
        </div>

        {mutation.isError && (
          <p className="text-sm text-destructive">{(mutation.error as Error).message}</p>
        )}
      </div>
    </CrudModal>
  )
}
