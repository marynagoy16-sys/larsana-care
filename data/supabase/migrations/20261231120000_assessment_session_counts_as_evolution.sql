-- LarsanaCare: a avaliação inicial registrada vale como evolução da sessão de avaliação.
-- Migration: 20261231120000_assessment_session_counts_as_evolution
--
-- A sessão de avaliação (care_sessions.is_assessment_session) não recebe evolução em
-- medical_records: o registro clínico é a própria avaliação (initial_assessments).
-- O alerta "Prontuário incompleto" não deve ser gerado para ela.

CREATE OR REPLACE FUNCTION public.check_prontuario_24h()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count integer := 0;
  v_session record;
BEGIN
  FOR v_session IN
    SELECT s.id, s.cycle_id, s.professional_id, c.patient_id
    FROM public.care_sessions s
    JOIN public.care_cycles c ON c.id = s.cycle_id
    WHERE s.status = 'realizada'
      AND s.is_assessment_session = false
      AND COALESCE(s.check_out_at, s.updated_at) < now() - interval '7 days'
      AND NOT EXISTS (
        SELECT 1 FROM public.medical_records mr WHERE mr.session_id = s.id
      )
      AND NOT EXISTS (
        SELECT 1 FROM public.operational_alerts oa
        WHERE oa.entity_type = 'care_session'
          AND oa.entity_id = s.id
          AND oa.alert_type = 'prontuario_incompleto_24h'
          AND oa.resolved_at IS NULL
      )
  LOOP
    INSERT INTO public.operational_alerts (
      alert_type, entity_type, entity_id, severity, title, message
    ) VALUES (
      'prontuario_incompleto_24h',
      'care_session',
      v_session.id,
      'critical',
      'Prontuário incompleto',
      'Sessão realizada sem evolução registrada em 7 dias'
    );
    v_count := v_count + 1;
  END LOOP;
  RETURN v_count;
END;
$$;

COMMENT ON FUNCTION public.check_prontuario_24h IS
  'Executar via pg_cron ou Edge Function diariamente. Prazo de evolução: 7 dias. Sessão de avaliação não entra (a avaliação vale como evolução).';

-- Resolve alertas já abertos indevidamente para sessões de avaliação
UPDATE public.operational_alerts oa
SET resolved_at = now()
FROM public.care_sessions s
WHERE oa.entity_type = 'care_session'
  AND oa.entity_id = s.id
  AND oa.alert_type = 'prontuario_incompleto_24h'
  AND oa.resolved_at IS NULL
  AND s.is_assessment_session = true;
