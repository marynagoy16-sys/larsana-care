import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/hooks/useAuth'
import { supabase } from '@/lib/supabase'

export type LinkedPatientOption = {
  patientId: string
  patientName: string
  careStatus: string
  responsibleName: string
  professionalName: string | null
  isPrimary: boolean
}

type ResponsibleJoinRow = {
  patient_id: string
  full_name: string
  is_primary: boolean
  created_at: string
  patients:
    | {
        id: string
        full_name: string
        care_status: string
        professionals:
          | { full_name: string }
          | { full_name: string }[]
          | null
      }
    | {
        id: string
        full_name: string
        care_status: string
        professionals:
          | { full_name: string }
          | { full_name: string }[]
          | null
      }[]
    | null
}

type ActivePatientContextValue = {
  patients: LinkedPatientOption[]
  activePatient: LinkedPatientOption | null
  activePatientId: string | null
  hasMultiplePatients: boolean
  isLoading: boolean
  setActivePatientId: (patientId: string) => void
  refreshPatients: (selectPatientId?: string) => Promise<void>
}

const ActivePatientContext = createContext<ActivePatientContextValue>({
  patients: [],
  activePatient: null,
  activePatientId: null,
  hasMultiplePatients: false,
  isLoading: false,
  setActivePatientId: () => {},
  refreshPatients: async () => {},
})

export const linkedPatientsQueryKeys = {
  list: (userId: string | null | undefined) => ['paciente', 'linked-patients', userId ?? 'anon'] as const,
}

function storageKeyForUser(userId: string | null | undefined): string {
  return `larsana:active-patient-id:${userId ?? 'anon'}`
}

async function fetchLinkedPatients(userId: string): Promise<LinkedPatientOption[]> {
  const { data, error } = await supabase
    .from('patient_responsibles')
    .select(
      `
      patient_id,
      full_name,
      is_primary,
      created_at,
      patients (
        id,
        full_name,
        care_status,
        professionals:professionals!patients_allocated_professional_id_fkey ( full_name )
      )
    `,
    )
    .eq('user_id', userId)
    .order('is_primary', { ascending: false })
    .order('created_at', { ascending: true })

  if (error) throw error

  const seen = new Set<string>()
  const options: LinkedPatientOption[] = []

  for (const rawRow of (data ?? []) as unknown as ResponsibleJoinRow[]) {
    const patientObj = Array.isArray(rawRow.patients) ? rawRow.patients[0] : rawRow.patients
    if (!patientObj?.id || seen.has(patientObj.id)) continue
    seen.add(patientObj.id)

    const profObj = Array.isArray(patientObj.professionals)
      ? patientObj.professionals[0]
      : patientObj.professionals

    options.push({
      patientId: patientObj.id,
      patientName: patientObj.full_name,
      careStatus: patientObj.care_status,
      responsibleName: rawRow.full_name,
      professionalName: profObj?.full_name ?? null,
      isPrimary: rawRow.is_primary,
    })
  }

  return options
}

export function ActivePatientProvider({ children }: { children: ReactNode }) {
  const { user, role } = useAuth()
  const queryClient = useQueryClient()
  const userId = user?.id ?? null
  const isPaciente = role === 'paciente' && Boolean(userId)

  const [selectedId, setSelectedId] = useState<string | null>(() => {
    if (typeof window === 'undefined' || !userId) return null
    try {
      return window.localStorage.getItem(storageKeyForUser(userId))
    } catch {
      return null
    }
  })

  useEffect(() => {
    if (typeof window === 'undefined' || !userId) {
      setSelectedId(null)
      return
    }
    try {
      setSelectedId(window.localStorage.getItem(storageKeyForUser(userId)))
    } catch {
      setSelectedId(null)
    }
  }, [userId])

  const { data: patients = [], isLoading, refetch } = useQuery({
    queryKey: linkedPatientsQueryKeys.list(userId),
    queryFn: () => fetchLinkedPatients(userId!),
    enabled: isPaciente,
    staleTime: 60_000,
  })

  const activePatient = useMemo(() => {
    if (!patients.length) return null
    if (selectedId) {
      const matched = patients.find((p) => p.patientId === selectedId)
      if (matched) return matched
    }
    return patients[0] ?? null
  }, [patients, selectedId])

  const activePatientId = activePatient?.patientId ?? null

  const setActivePatientId = useCallback(
    (patientId: string) => {
      setSelectedId(patientId)
      if (typeof window !== 'undefined' && userId) {
        try {
          window.localStorage.setItem(storageKeyForUser(userId), patientId)
        } catch {
          // ignore storage quota errors
        }
      }
    },
    [userId],
  )

  const refreshPatients = useCallback(
    async (selectPatientId?: string) => {
      if (selectPatientId) {
        setActivePatientId(selectPatientId)
      }
      await queryClient.invalidateQueries({ queryKey: linkedPatientsQueryKeys.list(userId) })
      await refetch()
    },
    [queryClient, refetch, setActivePatientId, userId],
  )

  const value = useMemo<ActivePatientContextValue>(
    () => ({
      patients,
      activePatient,
      activePatientId,
      hasMultiplePatients: patients.length > 1,
      isLoading,
      setActivePatientId,
      refreshPatients,
    }),
    [patients, activePatient, activePatientId, isLoading, setActivePatientId, refreshPatients],
  )

  return <ActivePatientContext.Provider value={value}>{children}</ActivePatientContext.Provider>
}

export function useActivePatient() {
  return useContext(ActivePatientContext)
}
