import { Users } from 'lucide-react'
import { useActivePatient } from '@/contexts/ActivePatientContext'
import { cn } from '@/lib/utils'

/**
 * Barra compacta para contas que gerenciam mais de um paciente (ex.: mãe e pai).
 * Não é renderizada para contas com apenas 1 paciente.
 */
export function PatientSwitcherBar() {
  const { patients, activePatientId, hasMultiplePatients, setActivePatientId } = useActivePatient()

  if (!hasMultiplePatients) return null

  return (
    <div className="mb-4 rounded-xl border border-border/80 bg-card/80 px-3 py-2.5 shadow-xs">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground shrink-0">
          <Users className="size-3.5 text-primary" />
          <span>Paciente:</span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          {patients.map((patient) => {
            const active = patient.patientId === activePatientId
            return (
              <button
                key={patient.patientId}
                type="button"
                onClick={() => setActivePatientId(patient.patientId)}
                className={cn(
                  'rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer max-w-[14rem] truncate',
                  active
                    ? 'bg-primary text-primary-foreground shadow-xs'
                    : 'bg-muted/70 text-foreground hover:bg-muted',
                )}
                title={patient.patientName}
              >
                {patient.patientName}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
