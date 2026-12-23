import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { mapSupabaseError } from '@/lib/supabase-errors'
import { patientKeys } from '@/hooks/queries/usePatients'
import {
  upsertResponsible,
  upsertAddress,
  uploadPatientDocument,
  updatePatientDocumentVisibility,
  deletePatientDocument,
} from '@/services/patients'
import type { ResponsibleStepValues, AddressStepValues } from '@/schemas/patient'
import type { Tables } from '@/types/database'

export function useUpsertResponsible(patientId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (values: ResponsibleStepValues & { id?: string }) =>
      upsertResponsible(patientId, values),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: patientKeys.detail(patientId) })
      toast.success('Responsável salvo')
    },
    onError: (error) => toast.error(mapSupabaseError(error)),
  })
}

export function useUpsertAddress(patientId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (values: AddressStepValues & { id?: string }) =>
      upsertAddress(patientId, values),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: patientKeys.detail(patientId) })
      toast.success('Endereço salvo')
    },
    onError: (error) => toast.error(mapSupabaseError(error)),
  })
}

export function useUploadPatientDocument(patientId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: {
      file: File
      document_type: Tables<'patient_documents'>['document_type']
      visible_to_pp?: boolean
    }) => uploadPatientDocument(patientId, input.file, input.document_type, input.visible_to_pp),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: patientKeys.detail(patientId) })
      queryClient.invalidateQueries({ queryKey: ['pp', 'patient_clinical_documents', patientId] })
      queryClient.invalidateQueries({ queryKey: ['paciente', 'documents-list'] })
      toast.success('Documento enviado')
    },
    onError: (error) => toast.error(mapSupabaseError(error)),
  })
}

export function useUpdatePatientDocumentVisibility(patientId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { documentId: string; visibleToPp: boolean }) =>
      updatePatientDocumentVisibility(input.documentId, input.visibleToPp),
    onSuccess: (_, input) => {
      queryClient.invalidateQueries({ queryKey: patientKeys.detail(patientId) })
      toast.success(
        input.visibleToPp
          ? 'Documento liberado para o profissional (PP)'
          : 'Documento ocultado do profissional (PP)',
      )
    },
    onError: (error) => toast.error(mapSupabaseError(error)),
  })
}

export function useDeletePatientDocument(patientId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (documentId: string) => deletePatientDocument(documentId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: patientKeys.detail(patientId) })
      toast.success('Documento removido')
    },
    onError: (error) => toast.error(mapSupabaseError(error)),
  })
}
