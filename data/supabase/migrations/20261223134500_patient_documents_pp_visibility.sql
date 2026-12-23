-- LarsanaCare: visibilidade de exames, laudos e documentos clínicos de pacientes para o PP
-- Garante que documentos pessoais (RG) nunca fiquem acessíveis ao PP nem na tabela nem no Storage.
-- Migration: 20261223134500_patient_documents_pp_visibility

-- =========================================================================
-- 1. Coluna visible_to_pp e blindagem de RG em public.patient_documents
-- =========================================================================
ALTER TABLE public.patient_documents
  ADD COLUMN IF NOT EXISTS visible_to_pp boolean NOT NULL DEFAULT false;

-- Backfill seguro: libera automaticamente EXAME e LAUDO já existentes;
-- mantém RG, ATESTADO_REMARCACAO e OUTRO ocultos até marcação explícita.
UPDATE public.patient_documents
SET visible_to_pp = true
WHERE document_type IN ('EXAME'::public.patient_document_type, 'LAUDO'::public.patient_document_type)
  AND visible_to_pp = false;

UPDATE public.patient_documents
SET visible_to_pp = false
WHERE document_type = 'RG'::public.patient_document_type
  AND visible_to_pp = true;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'patient_documents_rg_never_visible_to_pp'
      AND conrelid = 'public.patient_documents'::regclass
  ) THEN
    ALTER TABLE public.patient_documents
      ADD CONSTRAINT patient_documents_rg_never_visible_to_pp
      CHECK (NOT (document_type = 'RG'::public.patient_document_type AND visible_to_pp = true));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_patient_documents_pp_visible
  ON public.patient_documents (patient_id)
  WHERE visible_to_pp = true;

-- =========================================================================
-- 2. RLS em public.patient_documents (separa staff/responsável de PP)
-- =========================================================================
DROP POLICY IF EXISTS patient_documents_access ON public.patient_documents;
DROP POLICY IF EXISTS patient_documents_staff_all ON public.patient_documents;
DROP POLICY IF EXISTS patient_documents_responsible_all ON public.patient_documents;
DROP POLICY IF EXISTS patient_documents_pp_clinical_read ON public.patient_documents;

CREATE POLICY patient_documents_staff_all ON public.patient_documents
  FOR ALL TO authenticated
  USING (public.is_staff())
  WITH CHECK (public.is_staff());

CREATE POLICY patient_documents_responsible_all ON public.patient_documents
  FOR ALL TO authenticated
  USING (patient_id = ANY (public.current_patient_ids()))
  WITH CHECK (patient_id = ANY (public.current_patient_ids()));

CREATE POLICY patient_documents_pp_clinical_read ON public.patient_documents
  FOR SELECT TO authenticated
  USING (
    public.is_assigned_pp(patient_id)
    AND visible_to_pp = true
    AND document_type <> 'RG'::public.patient_document_type
  );

-- =========================================================================
-- 3. RLS no Storage (bucket patient-documents) — leitura clínica para o PP
-- =========================================================================
DROP POLICY IF EXISTS storage_patient_docs_pp_clinical_read ON storage.objects;

CREATE POLICY storage_patient_docs_pp_clinical_read ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'patient-documents'
    AND EXISTS (
      SELECT 1
      FROM public.patient_documents pd
      WHERE pd.storage_path = name
        AND pd.visible_to_pp = true
        AND pd.document_type <> 'RG'::public.patient_document_type
        AND public.is_assigned_pp(pd.patient_id)
    )
  );
