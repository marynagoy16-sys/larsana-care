import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ExternalLink, FileText, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { PacienteEmptyState, PacienteSubpageShell } from '@/components/paciente/PacienteSubpageShell'
import { PatientAssessmentCard } from '@/components/paciente/PatientAssessmentCard'
import { DocumentUploadModal } from '@/components/patients/DocumentUploadModal'
import { patientDocumentTypeLabels } from '@/constants/labels'
import { useActivePatient } from '@/contexts/ActivePatientContext'
import { formatDate } from '@/lib/formatters'
import { mapSupabaseError } from '@/lib/supabase-errors'
import { supabase } from '@/lib/supabase'
import { getPatientIdForCurrentUser } from '@/services/patientAccount'
import {
  listPatientAssessments,
  patientAssessmentsQueryKeys,
} from '@/services/patientAssessments'
import { getPatientDocumentSignedUrl } from '@/services/patients'

type DocumentRow = {
  id: string
  document_type: string
  file_name: string | null
  storage_path: string | null
  visible_to_pp: boolean
  created_at: string
}

export function PacienteDocumentosPage() {
  const { activePatientId } = useActivePatient()
  const [uploadOpen, setUploadOpen] = useState(false)
  const [openingDocId, setOpeningDocId] = useState<string | null>(null)

  const { data: fallbackPatientId } = useQuery({
    queryKey: ['paciente', 'current-patient-id'],
    queryFn: getPatientIdForCurrentUser,
    enabled: !activePatientId,
  })

  const patientId = activePatientId ?? fallbackPatientId ?? null

  const { data: assessments = [], isLoading: assessmentsLoading } = useQuery({
    queryKey: patientAssessmentsQueryKeys.byPatient(patientId),
    queryFn: () => listPatientAssessments(patientId),
    enabled: Boolean(patientId),
  })

  const { data, isLoading: docsLoading } = useQuery({
    queryKey: ['paciente', 'documents-list', patientId ?? 'all'],
    queryFn: async () => {
      let query = supabase
        .from('patient_documents')
        .select('id, document_type, file_name, storage_path, visible_to_pp, created_at')

      if (patientId) {
        query = query.eq('patient_id', patientId)
      }

      const { data, error } = await query.order('created_at', { ascending: false })
      if (error) throw error
      return (data ?? []) as DocumentRow[]
    },
  })

  const handleOpenDoc = async (doc: DocumentRow) => {
    if (!doc.storage_path) return
    setOpeningDocId(doc.id)
    try {
      const url = await getPatientDocumentSignedUrl(doc.storage_path)
      window.open(url, '_blank', 'noopener,noreferrer')
    } catch (error) {
      toast.error(mapSupabaseError(error instanceof Error ? error : null))
    } finally {
      setOpeningDocId(null)
    }
  }

  const documents = Array.isArray(data) ? data : []
  const isLoading = docsLoading || assessmentsLoading

  return (
    <PacienteSubpageShell title="Documentos" loading={isLoading}>
      <div className="space-y-6 pb-8">
        <section className="space-y-3">
          <div>
            <h2 className="text-sm font-semibold text-foreground">Avaliações clínicas</h2>
            <p className="text-xs text-muted-foreground">
              Relatório completo registrado pelo fisioterapeuta na avaliação domiciliar, disponível para leitura e download em PDF.
            </p>
          </div>

          {assessmentsLoading ? (
            <p className="text-sm text-muted-foreground">Carregando avaliações…</p>
          ) : assessments.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-muted/20 px-4 py-4 text-xs text-muted-foreground">
              Nenhuma avaliação clínica registrada ainda para este paciente.
            </div>
          ) : (
            <div className="space-y-3">
              {assessments.map((assessment) => (
                <PatientAssessmentCard
                  key={assessment.id}
                  assessment={assessment}
                  variant="compact"
                />
              ))}
            </div>
          )}
        </section>

        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-foreground">Exames, laudos e documentos</h2>
              <p className="text-xs text-muted-foreground">
                Arquivos enviados pela família, pelo profissional ou pela equipe Larsana
              </p>
            </div>
            {patientId ? (
              <Button type="button" size="sm" onClick={() => setUploadOpen(true)}>
                <Upload className="mr-1.5 size-4" />
                Enviar documento
              </Button>
            ) : null}
          </div>

          {docsLoading ? (
            <p className="text-sm text-muted-foreground">Carregando documentos…</p>
          ) : documents.length === 0 ? (
            <PacienteEmptyState message="Nenhum exame ou documento enviado ainda. Use o botão acima para anexar exames ou laudos do paciente." />
          ) : (
            <div className="space-y-2">
              {documents.map((doc) => {
                const isVisibleToPp = doc.document_type !== 'RG' && doc.visible_to_pp
                return (
                  <div
                    key={doc.id}
                    className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-4"
                  >
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10">
                      <FileText className="size-5 text-primary" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-foreground truncate">
                        {doc.file_name ?? 'Documento'}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span className="text-xs text-muted-foreground">
                          {patientDocumentTypeLabels[doc.document_type] ?? doc.document_type}
                          {' · '}
                          {formatDate(doc.created_at)}
                        </span>
                        <Badge
                          variant={isVisibleToPp ? 'secondary' : 'muted'}
                          className="h-5 px-1.5 text-[10px]"
                        >
                          {isVisibleToPp ? 'Visível ao profissional' : 'Privado (só gestão)'}
                        </Badge>
                      </div>
                    </div>
                    {doc.storage_path ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="shrink-0"
                        disabled={openingDocId === doc.id}
                        onClick={() => void handleOpenDoc(doc)}
                      >
                        <ExternalLink className="mr-1.5 size-3.5" />
                        {openingDocId === doc.id ? 'Abrindo…' : 'Abrir'}
                      </Button>
                    ) : null}
                  </div>
                )
              })}
            </div>
          )}
        </section>
      </div>

      {patientId ? (
        <DocumentUploadModal
          patientId={patientId}
          open={uploadOpen}
          onOpenChange={setUploadOpen}
          mode="paciente"
        />
      ) : null}
    </PacienteSubpageShell>
  )
}
