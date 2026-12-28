import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { CycleLegalAcceptanceFields } from '@/components/legal/CycleLegalAcceptanceFields'
import {
  getCycleLegalAcceptanceStatus,
  recordCycleLegalAcceptances,
} from '@/services/legalDocuments'

type Props = {
  cycleId: string
  onAccepted?: () => void
}

export function CycleLegalAcceptancePanel({
  cycleId,
  onAccepted,
}: Props) {
  const queryClient = useQueryClient()
  const [acceptI, setAcceptI] = useState(false)
  const [acceptII, setAcceptII] = useState(false)

  const statusQuery = useQuery({
    queryKey: ['legal', 'cycle-acceptances', cycleId],
    queryFn: () => getCycleLegalAcceptanceStatus(cycleId),
    enabled: Boolean(cycleId),
  })

  const mutation = useMutation({
    mutationFn: () => recordCycleLegalAcceptances(cycleId, acceptI, acceptII),
    onSuccess: () => {
      toast.success('Aceites comerciais do ciclo registrados.')
      void queryClient.invalidateQueries({ queryKey: ['legal', 'cycle-acceptances', cycleId] })
      onAccepted?.()
    },
  })

  if (statusQuery.isLoading || statusQuery.data?.allAccepted) {
    return null
  }

  return (
    <div className="space-y-4">
      <CycleLegalAcceptanceFields
        acceptI={acceptI}
        acceptII={acceptII}
        onAcceptIChange={setAcceptI}
        onAcceptIIChange={setAcceptII}
      />

      <Button
        size="sm"
        disabled={!acceptI || !acceptII || mutation.isPending}
        onClick={() => mutation.mutate()}
      >
        {mutation.isPending ? 'Registrando…' : 'Confirmar aceites do ciclo'}
      </Button>

      {mutation.isError ? (
        <p className="text-sm text-destructive">{(mutation.error as Error).message}</p>
      ) : null}
    </div>
  )
}
