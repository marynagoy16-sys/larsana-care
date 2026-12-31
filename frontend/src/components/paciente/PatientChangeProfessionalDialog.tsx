import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { AlertTriangle, ArrowLeft, Check, Search, UserCheck } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { mapSupabaseError } from '@/lib/supabase-errors'
import { cn } from '@/lib/utils'
import {
  PATIENT_CHANGE_REASONS,
  PATIENT_CHANGE_REASON_MIN_LENGTH,
  canSubmitPatientChange,
  listProfessionalOptionsForCycle,
  patientCareHandoverQueryKeys,
  patientChangeReasonLabels,
  requestPatientProfessionalChange,
  type PatientChangeReasonCode,
} from '@/services/patientCareHandover'

interface PatientChangeProfessionalDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  cycleId: string
  currentProfessionalName?: string | null
  onSuccess: () => void
}

type Step = 'form' | 'confirm'

export function PatientChangeProfessionalDialog({
  open,
  onOpenChange,
  cycleId,
  currentProfessionalName,
  onSuccess,
}: PatientChangeProfessionalDialogProps) {
  const [step, setStep] = useState<Step>('form')
  const [reasonCode, setReasonCode] = useState<PatientChangeReasonCode>('insatisfacao_atendimento')
  const [reasonText, setReasonText] = useState('')
  const [wantsPreferred, setWantsPreferred] = useState(false)
  const [preferredId, setPreferredId] = useState<string | null>(null)
  const [search, setSearch] = useState('')

  useEffect(() => {
    if (!open) return
    setStep('form')
    setReasonCode('insatisfacao_atendimento')
    setReasonText('')
    setWantsPreferred(false)
    setPreferredId(null)
    setSearch('')
  }, [open])

  const { data: options = [], isLoading: loadingOptions } = useQuery({
    queryKey: patientCareHandoverQueryKeys.options(cycleId),
    queryFn: () => listProfessionalOptionsForCycle(cycleId),
    enabled: open && wantsPreferred,
    staleTime: 5 * 60 * 1000,
  })

  const filteredOptions = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return options.slice(0, 30)
    return options.filter((o) => o.full_name.toLowerCase().includes(q)).slice(0, 30)
  }, [options, search])

  const preferredName = options.find((o) => o.id === preferredId)?.full_name ?? null

  const mutation = useMutation({
    mutationFn: () =>
      requestPatientProfessionalChange({
        cycleId,
        reasonCode,
        reasonText,
        preferredProfessionalId: wantsPreferred ? preferredId : null,
      }),
    onSuccess: () => {
      onOpenChange(false)
      onSuccess()
    },
  })

  const canContinue =
    canSubmitPatientChange(reasonText) && (!wantsPreferred || Boolean(preferredId))

  return (
    <Dialog open={open} onOpenChange={(next) => !mutation.isPending && onOpenChange(next)}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        {step === 'form' ? (
          <>
            <DialogHeader>
              <DialogTitle>Solicitar troca de profissional</DialogTitle>
              <DialogDescription>
                Conte o motivo para que a equipe Larsana dê atenção ao seu caso. Um novo profissional assume as
                terapias que faltam deste ciclo — você não paga novamente.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-2">
              <div className="space-y-2">
                <Label>Motivo da troca</Label>
                <Select value={reasonCode} onValueChange={(v) => setReasonCode(v as PatientChangeReasonCode)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PATIENT_CHANGE_REASONS.map((code) => (
                      <SelectItem key={code} value={code}>
                        {patientChangeReasonLabels[code]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="change-reason-text">
                  Conte o que aconteceu <span className="text-destructive">*</span>
                </Label>
                <Textarea
                  id="change-reason-text"
                  rows={4}
                  value={reasonText}
                  onChange={(e) => setReasonText(e.target.value)}
                  placeholder="Descreva o motivo da solicitação…"
                />
                <p className="text-xs text-muted-foreground">
                  Só a equipe Larsana vê este texto. Mínimo de {PATIENT_CHANGE_REASON_MIN_LENGTH} caracteres.
                </p>
              </div>

              <div className="space-y-3 rounded-xl border border-border p-3">
                <p className="text-sm font-medium">Já tem um profissional cadastrado de preferência?</p>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant={!wantsPreferred ? 'default' : 'outline'}
                    onClick={() => {
                      setWantsPreferred(false)
                      setPreferredId(null)
                    }}
                  >
                    Não, qualquer um
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={wantsPreferred ? 'default' : 'outline'}
                    onClick={() => setWantsPreferred(true)}
                  >
                    Sim, quero indicar
                  </Button>
                </div>

                {wantsPreferred && (
                  <div className="space-y-2">
                    <div className="relative">
                      <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Buscar pelo nome do profissional"
                        className="pl-8"
                      />
                    </div>
                    <div className="max-h-48 overflow-y-auto rounded-lg border border-border divide-y divide-border">
                      {loadingOptions ? (
                        <p className="p-3 text-xs text-muted-foreground">Carregando profissionais…</p>
                      ) : filteredOptions.length === 0 ? (
                        <p className="p-3 text-xs text-muted-foreground">Nenhum profissional encontrado.</p>
                      ) : (
                        filteredOptions.map((option) => (
                          <button
                            key={option.id}
                            type="button"
                            onClick={() => setPreferredId(option.id)}
                            className={cn(
                              'flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm transition',
                              preferredId === option.id ? 'bg-primary/10 font-medium' : 'hover:bg-muted',
                            )}
                          >
                            <span className="truncate">{option.full_name}</span>
                            {preferredId === option.id && <Check className="size-4 shrink-0 text-primary" />}
                          </button>
                        ))
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Avisamos o profissional indicado. Se ele não puder assumir, outro profissional da rede assume.
                    </p>
                  </div>
                )}
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Cancelar
              </Button>
              <Button onClick={() => setStep('confirm')} disabled={!canContinue}>
                Continuar
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Tem certeza da troca?</DialogTitle>
              <DialogDescription>Confira antes de confirmar.</DialogDescription>
            </DialogHeader>

            <div className="space-y-3 py-2">
              <div className="flex gap-3 rounded-xl border border-amber-200 bg-amber-50/80 p-4 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/20 dark:text-amber-200">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                <div className="space-y-1">
                  <p className="font-semibold">
                    {currentProfessionalName
                      ? `${currentProfessionalName} deixará de atender você.`
                      : 'O profissional atual deixará de atender você.'}
                  </p>
                  <p>
                    As terapias que ainda não aconteceram saem da agenda e serão reagendadas pelo novo profissional.
                    Esta ação não pode ser desfeita por aqui.
                  </p>
                </div>
              </div>

              <dl className="space-y-1.5 rounded-xl border border-border p-3 text-sm">
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">Motivo</dt>
                  <dd className="text-right font-medium">{patientChangeReasonLabels[reasonCode]}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">Novo profissional</dt>
                  <dd className="flex items-center gap-1 text-right font-medium">
                    {wantsPreferred && preferredName ? (
                      <>
                        <UserCheck className="size-3.5 text-primary" />
                        {preferredName} (indicado)
                      </>
                    ) : (
                      'Definido pela Larsana'
                    )}
                  </dd>
                </div>
              </dl>

              {mutation.isError && (
                <p className="text-sm text-destructive">
                  {mapSupabaseError(mutation.error as Error | null) || 'Não foi possível solicitar a troca.'}
                </p>
              )}
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setStep('form')} disabled={mutation.isPending}>
                <ArrowLeft className="mr-1 size-4" />
                Voltar
              </Button>
              <Button variant="destructive" onClick={() => mutation.mutate()} disabled={mutation.isPending}>
                {mutation.isPending ? 'Enviando…' : 'Confirmar troca'}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
