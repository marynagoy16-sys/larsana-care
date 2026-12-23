-- LarsanaCare: permite ao Profissional Parceiro (PP) alocado enviar exames, laudos
-- e documentos clínicos do paciente (bloqueando documentos pessoais como RG).
-- Migration: 20261223135500_patient_documents_pp_upload

-- =========================================================================
-- 1. Policy INSERT em public.patient_documents para o PP alocado ao paciente
-- =========================================================================
DROP POLICY IF EXISTS patient_documents_pp_clinical_insert ON public.patient_documents;

CREATE POLICY patient_documents_pp_clinical_insert ON public.patient_documents
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_assigned_pp(patient_id)
    AND visible_to_pp = true
    AND document_type IN (
      'EXAME'::public.patient_document_type,
      'LAUDO'::public.patient_document_type,
      'OUTRO'::public.patient_document_type
    )
    AND (uploaded_by IS NULL OR uploaded_by = auth.uid())
  );

-- =========================================================================
-- 2. Policy INSERT no Storage (bucket patient-documents) para o PP alocado
-- =========================================================================
DROP POLICY IF EXISTS storage_patient_docs_pp_clinical_insert ON storage.objects;

CREATE POLICY storage_patient_docs_pp_clinical_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'patient-documents'
    AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
    AND public.is_assigned_pp(((storage.foldername(name))[1])::uuid)
  );
