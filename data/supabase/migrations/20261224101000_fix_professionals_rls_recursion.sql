-- =============================================================================
-- Migration: 20261224101000_fix_professionals_rls_recursion.sql
--
-- Corrige recursão infinita (42P17) na policy `professionals_patient_care_team_read`
-- causada pela referência direta a `public.demands` (cuja policy `demands_pp_read`
-- consulta `public.professionals`).
--
-- Solução definitiva: encapsular a resolução dos IDs dos profissionais da equipe
-- do paciente em uma função `SECURITY DEFINER`, eliminando qualquer referência
-- cruzada entre policies RLS de tabelas diferentes.
-- =============================================================================

BEGIN;

CREATE OR REPLACE FUNCTION public.patient_care_team_professional_ids()
RETURNS uuid[]
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  WITH pids AS (
    SELECT unnest(public.current_patient_ids()) AS patient_id
  )
  SELECT COALESCE(array_agg(DISTINCT prof_id), '{}'::uuid[])
  FROM (
    SELECT p.allocated_professional_id AS prof_id
    FROM public.patients p
    JOIN pids ON pids.patient_id = p.id
    WHERE p.allocated_professional_id IS NOT NULL

    UNION

    SELECT c.assigned_professional_id AS prof_id
    FROM public.care_cycles c
    JOIN pids ON pids.patient_id = c.patient_id
    WHERE c.assigned_professional_id IS NOT NULL

    UNION

    SELECT s.professional_id AS prof_id
    FROM public.care_sessions s
    JOIN public.care_cycles c ON c.id = s.cycle_id
    JOIN pids ON pids.patient_id = c.patient_id
    WHERE s.professional_id IS NOT NULL

    UNION

    SELECT ia.evaluator_professional_id AS prof_id
    FROM public.initial_assessments ia
    JOIN pids ON pids.patient_id = ia.patient_id
    WHERE ia.evaluator_professional_id IS NOT NULL

    UNION

    SELECT d.assigned_professional_id AS prof_id
    FROM public.demands d
    JOIN pids ON pids.patient_id = d.patient_id
    WHERE d.assigned_professional_id IS NOT NULL
  ) team;
$$;

GRANT EXECUTE ON FUNCTION public.patient_care_team_professional_ids() TO authenticated;

DROP POLICY IF EXISTS professionals_patient_care_team_read ON public.professionals;
CREATE POLICY professionals_patient_care_team_read
ON public.professionals
FOR SELECT
USING (
  public.current_user_role() = 'paciente'::public.user_role
  AND id = ANY (public.patient_care_team_professional_ids())
);

NOTIFY pgrst, 'reload schema';

COMMIT;
