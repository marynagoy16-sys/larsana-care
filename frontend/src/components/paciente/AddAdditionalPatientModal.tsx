import { useEffect, useState } from 'react'
import { MapPin, UserPlus } from 'lucide-react'
import { toast } from 'sonner'
import { CrudModal } from '@/components/crud/CrudModal'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { softFieldInputClass, softFieldLabelClass } from '@/lib/formFieldStyles'
import { formatCep } from '@/lib/formatters'
import { sanitizeCep } from '@/lib/sanitize'
import { mapSupabaseError } from '@/lib/supabase-errors'
import { fetchViaCep } from '@/lib/viacep'
import { findCityByNameAndState } from '@/services/regions'
import {
  createAdditionalPatient,
  type CreateAdditionalPatientResult,
} from '@/services/patientServiceRequest'

interface AddAdditionalPatientModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  referencePatientId?: string | null
  referencePatientName?: string | null
  referenceAddress?: string | null
  onCreated: (result: CreateAdditionalPatientResult) => Promise<void> | void
}

export function AddAdditionalPatientModal({
  open,
  onOpenChange,
  referencePatientId,
  referencePatientName,
  referenceAddress,
  onCreated,
}: AddAdditionalPatientModalProps) {
  const canReuseAddress = Boolean(referencePatientId && referenceAddress)
  const [patientFullName, setPatientFullName] = useState('')
  const [useSameAddress, setUseSameAddress] = useState(canReuseAddress)
  const [postalCode, setPostalCode] = useState('')
  const [street, setStreet] = useState('')
  const [number, setNumber] = useState('')
  const [complement, setComplement] = useState('')
  const [neighborhood, setNeighborhood] = useState('')
  const [cityId, setCityId] = useState('')
  const [cityName, setCityName] = useState('')
  const [stateUf, setStateUf] = useState('')
  const [cepLoading, setCepLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!open) return
    setPatientFullName('')
    setUseSameAddress(Boolean(referencePatientId && referenceAddress))
    setPostalCode('')
    setStreet('')
    setNumber('')
    setComplement('')
    setNeighborhood('')
    setCityId('')
    setCityName('')
    setStateUf('')
  }, [open, referencePatientId, referenceAddress])

  const handleCepBlur = async () => {
    const digits = sanitizeCep(postalCode)
    if (digits.length !== 8) return
    setCepLoading(true)
    try {
      const address = await fetchViaCep(digits)
      if (!address) return
      if (address.logradouro) setStreet(address.logradouro)
      if (address.bairro) setNeighborhood(address.bairro)
      setCityName(address.localidade)
      setStateUf(address.uf.toUpperCase())

      const city = await findCityByNameAndState(address.localidade, address.uf)
      setCityId(city?.id ?? '')
    } catch {
      // preenchimento manual segue liberado
    } finally {
      setCepLoading(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (patientFullName.trim().length < 3) {
      toast.error('Informe o nome completo do novo paciente.')
      return
    }

    if (!useSameAddress) {
      if (!postalCode.trim() || !street.trim() || !number.trim() || !neighborhood.trim() || !cityName.trim() || stateUf.trim().length !== 2) {
        toast.error('Preencha o endereço completo do novo paciente.')
        return
      }
    }

    setSubmitting(true)
    try {
      const result = await createAdditionalPatient({
        patientFullName: patientFullName.trim(),
        useSameAddressFromPatientId: useSameAddress ? referencePatientId ?? null : null,
        street: useSameAddress ? null : street.trim(),
        number: useSameAddress ? null : number.trim(),
        complement: useSameAddress ? null : complement.trim() || null,
        neighborhood: useSameAddress ? null : neighborhood.trim(),
        postalCode: useSameAddress ? null : postalCode.trim(),
        cityId: useSameAddress ? null : cityId || null,
        cityName: useSameAddress ? null : cityName.trim(),
        state: useSameAddress ? null : stateUf.trim().toUpperCase(),
      })

      toast.success('Novo paciente cadastrado!', {
        description: 'Agora complete os dados para solicitar a avaliação.',
      })
      onOpenChange(false)
      await onCreated(result)
    } catch (error) {
      toast.error(mapSupabaseError(error instanceof Error ? error : null))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <CrudModal
      open={open}
      onOpenChange={onOpenChange}
      title="Solicitar para outra pessoa"
      description="Cadastre outro familiar ou paciente vinculado à sua conta. Cada paciente terá sua própria avaliação, documentos e acompanhamento."
      size="md"
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="additionalPatientName" className={softFieldLabelClass}>
            Nome completo do novo paciente
          </Label>
          <Input
            id="additionalPatientName"
            value={patientFullName}
            onChange={(e) => setPatientFullName(e.target.value)}
            placeholder="Ex.: José da Silva"
            disabled={submitting}
            required
            className={softFieldInputClass}
          />
        </div>

        {canReuseAddress ? (
          <div className="flex items-start justify-between gap-3 rounded-xl border border-border bg-muted/30 p-3.5">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-1.5 text-sm font-medium text-foreground">
                <MapPin className="size-4 text-primary shrink-0" />
                <span>Usar o mesmo endereço{referencePatientName ? ` de ${referencePatientName}` : ''}</span>
              </div>
              <p className="text-xs text-muted-foreground break-words">{referenceAddress}</p>
            </div>
            <Switch
              checked={useSameAddress}
              onCheckedChange={setUseSameAddress}
              disabled={submitting}
              aria-label="Usar o mesmo endereço"
            />
          </div>
        ) : null}

        {!useSameAddress ? (
          <div className="space-y-3 rounded-xl border border-border bg-card p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Endereço do atendimento
            </p>

            <div className="space-y-1.5">
              <Label htmlFor="addPostalCode" className={softFieldLabelClass}>CEP</Label>
              <Input
                id="addPostalCode"
                value={postalCode}
                onChange={(e) => setPostalCode(formatCep(sanitizeCep(e.target.value)))}
                onBlur={() => void handleCepBlur()}
                placeholder="00000-000"
                inputMode="numeric"
                disabled={submitting || cepLoading}
                required
                className={softFieldInputClass}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="addStreet" className={softFieldLabelClass}>Rua</Label>
              <Input
                id="addStreet"
                value={street}
                onChange={(e) => setStreet(e.target.value)}
                disabled={submitting}
                required
                className={softFieldInputClass}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="addNumber" className={softFieldLabelClass}>Número</Label>
                <Input
                  id="addNumber"
                  value={number}
                  onChange={(e) => setNumber(e.target.value)}
                  disabled={submitting}
                  required
                  className={softFieldInputClass}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="addComplement" className={softFieldLabelClass}>Complemento</Label>
                <Input
                  id="addComplement"
                  value={complement}
                  onChange={(e) => setComplement(e.target.value)}
                  disabled={submitting}
                  className={softFieldInputClass}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="addNeighborhood" className={softFieldLabelClass}>Bairro</Label>
              <Input
                id="addNeighborhood"
                value={neighborhood}
                onChange={(e) => setNeighborhood(e.target.value)}
                disabled={submitting}
                required
                className={softFieldInputClass}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-[1fr_5.5rem]">
              <div className="space-y-1.5">
                <Label htmlFor="addCityName" className={softFieldLabelClass}>Cidade</Label>
                <Input
                  id="addCityName"
                  value={cityName}
                  onChange={(e) => {
                    setCityName(e.target.value)
                    setCityId('')
                  }}
                  disabled={submitting || cepLoading}
                  required
                  className={softFieldInputClass}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="addStateUf" className={softFieldLabelClass}>UF</Label>
                <Input
                  id="addStateUf"
                  value={stateUf}
                  onChange={(e) => setStateUf(e.target.value.toUpperCase().slice(0, 2))}
                  disabled={submitting || cepLoading}
                  required
                  maxLength={2}
                  className={softFieldInputClass}
                />
              </div>
            </div>
          </div>
        ) : null}

        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={submitting}
          >
            Cancelar
          </Button>
          <Button type="submit" disabled={submitting || cepLoading}>
            <UserPlus className="mr-1.5 size-4" />
            {submitting ? 'Cadastrando…' : 'Continuar solicitação'}
          </Button>
        </div>
      </form>
    </CrudModal>
  )
}
