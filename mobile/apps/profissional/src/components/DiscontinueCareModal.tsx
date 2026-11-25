import { useState } from 'react'
import { Modal, Pressable, Text, TextInput, View } from 'react-native'
import { useMutation } from '@tanstack/react-query'
import { AlertTriangle, Check, UserMinus, X } from 'lucide-react-native'
import {
  discontinuePatientCare,
  discontinueReasonLabels,
  discontinueReasonOptions,
  type DiscontinueReasonCode,
} from '@/services/careHandover'

interface DiscontinueCareModalProps {
  visible: boolean
  onClose: () => void
  cycleId: string
  patientName?: string | null
  onSuccess?: () => void
}

export function DiscontinueCareModal({
  visible,
  onClose,
  cycleId,
  patientName,
  onSuccess,
}: DiscontinueCareModalProps) {
  const [reasonCode, setReasonCode] = useState<DiscontinueReasonCode>('indisponibilidade')
  const [reasonText, setReasonText] = useState('')

  const needsText = reasonCode === 'outro'
  const canSubmit = !needsText || reasonText.trim().length > 0

  const mutation = useMutation({
    mutationFn: () => discontinuePatientCare(cycleId, reasonCode, reasonText),
    onSuccess: () => {
      setReasonText('')
      onClose()
      onSuccess?.()
    },
  })

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View className="flex-1 justify-end bg-black/40">
        <View className="rounded-t-3xl bg-background px-5 pb-8 pt-4">
          <View className="flex-row items-center justify-between">
            <Text className="text-lg font-semibold text-foreground">Trocar profissional</Text>
            <Pressable onPress={onClose} className="p-1">
              <X size={22} color="#64748b" />
            </Pressable>
          </View>

          <View className="mt-4 flex-row gap-3 rounded-xl border border-amber-200 bg-amber-50/80 p-4">
            <AlertTriangle size={18} color="#d97706" />
            <View className="flex-1">
              <Text className="text-sm font-semibold text-amber-900">Esta ação encerra o seu atendimento.</Text>
              <Text className="mt-1 text-xs text-amber-800/90 leading-relaxed">
                {patientName ? `${patientName} volta` : 'O paciente volta'} para a fila de demandas para outro
                profissional assumir o mesmo ciclo. A família não paga de novo e você recebe pelas sessões já
                realizadas.
              </Text>
            </View>
          </View>

          <Text className="mt-5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Motivo da troca
          </Text>
          <View className="mt-2 gap-2">
            {discontinueReasonOptions.map((code) => {
              const selected = code === reasonCode
              return (
                <Pressable
                  key={code}
                  onPress={() => setReasonCode(code)}
                  className={`flex-row items-center justify-between rounded-xl border px-4 py-3 ${
                    selected ? 'border-primary bg-primary/5' : 'border-border bg-card'
                  }`}
                >
                  <Text className={`text-sm ${selected ? 'font-semibold text-foreground' : 'text-foreground'}`}>
                    {discontinueReasonLabels[code]}
                  </Text>
                  {selected ? <Check size={18} color="#095742" /> : null}
                </Pressable>
              )
            })}
          </View>

          <Text className="mt-4 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Observação {needsText ? '*' : '(opcional)'}
          </Text>
          <TextInput
            value={reasonText}
            onChangeText={setReasonText}
            placeholder={needsText ? 'Descreva o motivo da troca...' : 'Detalhes adicionais (opcional)...'}
            placeholderTextColor="#94a3b8"
            multiline
            numberOfLines={3}
            className="mt-2 min-h-[72px] rounded-xl border border-border bg-card px-4 py-3 text-sm text-foreground"
            textAlignVertical="top"
          />

          {mutation.isError ? (
            <Text className="mt-3 text-sm text-destructive">{(mutation.error as Error).message}</Text>
          ) : null}

          <Pressable
            disabled={mutation.isPending || !canSubmit}
            onPress={() => mutation.mutate()}
            className={`mt-5 flex-row items-center justify-center gap-2 rounded-xl px-4 py-3.5 ${
              mutation.isPending || !canSubmit ? 'bg-destructive/50' : 'bg-destructive'
            }`}
          >
            <UserMinus size={16} color="#ffffff" />
            <Text className="text-sm font-semibold text-white">Confirmar descontinuidade</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  )
}
