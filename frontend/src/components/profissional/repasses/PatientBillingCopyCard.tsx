import { Copy } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { formatCpf } from '@/lib/formatters'

export type PatientBillingInfo = {
  full_name: string
  cpf: string | null
  full_address: string | null
  responsible_name?: string | null
  responsible_cpf?: string | null
}

async function copyText(label: string, value: string) {
  try {
    await navigator.clipboard.writeText(value)
    toast.success(`${label} copiado`)
  } catch {
    toast.error('Não foi possível copiar')
  }
}

export function PatientBillingCopyCard({ patient }: { patient: PatientBillingInfo | null }) {
  if (!patient) return null

  const normalizedPatientName = patient.full_name.trim().toLowerCase()
  const normalizedRespName = patient.responsible_name?.trim().toLowerCase() ?? ''
  const showResponsibleName = Boolean(
    patient.responsible_name?.trim() && normalizedRespName !== normalizedPatientName,
  )
  const normalizedPatientCpf = patient.cpf?.replace(/\D/g, '') ?? ''
  const normalizedRespCpf = patient.responsible_cpf?.replace(/\D/g, '') ?? ''
  const showResponsibleCpf = Boolean(
    normalizedRespCpf && normalizedRespCpf !== normalizedPatientCpf,
  )

  const lines = [
    { label: 'Nome do paciente', value: patient.full_name, copyable: true },
    patient.cpf
      ? { label: 'CPF do paciente', value: formatCpf(patient.cpf), copyable: true }
      : { label: 'CPF do paciente', value: 'Não informado no cadastro', copyable: false },
    patient.full_address ? { label: 'Endereço', value: patient.full_address, copyable: true } : null,
    showResponsibleName && patient.responsible_name
      ? { label: 'Responsável financeiro', value: patient.responsible_name.trim(), copyable: true }
      : null,
    showResponsibleCpf && patient.responsible_cpf
      ? { label: 'CPF do responsável', value: formatCpf(patient.responsible_cpf), copyable: true }
      : null,
  ].filter(Boolean) as Array<{ label: string; value: string; copyable: boolean }>

  if (!lines.length) return null

  return (
    <section className="rounded-xl border border-border bg-card p-5 space-y-3">
      <div>
        <h2 className="font-semibold text-sm">Dados para emissão da NF</h2>
        <p className="text-xs text-muted-foreground">
          Copie os dados abaixo para emitir a nota fiscal sem erros.
        </p>
      </div>
      <div className="space-y-2">
        {lines.map((line) => (
          <div key={line.label} className="flex items-center justify-between gap-3 rounded-lg bg-muted/40 px-3 py-2.5">
            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{line.label}</p>
              <p className="text-sm font-medium break-words select-all">{line.value}</p>
            </div>
            {line.copyable ? (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="shrink-0 h-8 gap-1.5 px-2.5 text-xs"
                onClick={() => void copyText(line.label, line.value)}
              >
                <Copy className="size-3.5" />
                Copiar
              </Button>
            ) : null}
          </div>
        ))}
      </div>
    </section>
  )
}
