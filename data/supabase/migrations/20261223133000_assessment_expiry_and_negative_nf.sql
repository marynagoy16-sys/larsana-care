-- LarsanaCare: expiração automática de proposta após 5 dias úteis (Av. negativa)
-- + fluxo de nota fiscal (envio PP, validação e rejeição financeiro/admin) em assessment_pp_repasses.
-- Migration: 20261223133000_assessment_expiry_and_negative_nf

-- =========================================================================
-- 1. Colunas de vínculo direto e NF em public.assessment_pp_repasses
-- =========================================================================
ALTER TABLE public.assessment_pp_repasses
  ALTER COLUMN charge_id DROP NOT NULL;

ALTER TABLE public.assessment_pp_repasses
  ADD COLUMN IF NOT EXISTS assessment_id uuid REFERENCES public.initial_assessments (id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS patient_id uuid REFERENCES public.patients (id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS invoice_storage_path text,
  ADD COLUMN IF NOT EXISTS invoice_file_name text,
  ADD COLUMN IF NOT EXISTS invoice_uploaded_at timestamptz,
  ADD COLUMN IF NOT EXISTS invoice_validated_by uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS invoice_validated_at timestamptz,
  ADD COLUMN IF NOT EXISTS invoice_rejection_notes text;

CREATE UNIQUE INDEX IF NOT EXISTS idx_assessment_pp_repasses_assessment_unique
  ON public.assessment_pp_repasses (assessment_id)
  WHERE assessment_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_assessment_pp_repasses_patient
  ON public.assessment_pp_repasses (patient_id);

-- Backfill de patient_id e assessment_id nos registros já existentes via charges
UPDATE public.assessment_pp_repasses r
SET patient_id = c.patient_id
FROM public.charges c
WHERE r.charge_id = c.id
  AND r.patient_id IS NULL;

UPDATE public.assessment_pp_repasses r
SET assessment_id = sub.assessment_id
FROM (
  SELECT DISTINCT ON (r2.id)
    r2.id AS repasse_id,
    ia.id AS assessment_id
  FROM public.assessment_pp_repasses r2
  JOIN public.initial_assessments ia
    ON ia.patient_id = r2.patient_id
   AND ia.evaluator_professional_id = r2.professional_id
  WHERE r2.assessment_id IS NULL
  ORDER BY r2.id, ia.created_at DESC
) sub
WHERE r.id = sub.repasse_id
  AND r.assessment_id IS NULL
  AND NOT EXISTS (
    SELECT 1 FROM public.assessment_pp_repasses existing
    WHERE existing.assessment_id = sub.assessment_id
  );

-- =========================================================================
-- 2. Atualiza finalize_assessment_advance:
--    • Vincula assessment_id e patient_id (funciona mesmo sem charge_id pago)
--    • Negativo entra em status 'aguardando_nf' (prazo 30 dias em due_date)
--    • Positivo continua em 'liberado' (prazo 7 dias em due_date)
-- =========================================================================
CREATE OR REPLACE FUNCTION public.finalize_assessment_advance(
  p_assessment_id uuid,
  p_outcome text,
  p_cycle_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_assessment public.initial_assessments%ROWTYPE;
  v_calc record;
  v_charge_id uuid;
  v_due date;
  v_target_status public.transfer_status;
  v_existing public.assessment_pp_repasses%ROWTYPE;
  v_id uuid;
  v_ref_ts timestamptz;
BEGIN
  IF p_outcome NOT IN ('positive', 'negative') THEN
    RAISE EXCEPTION 'Desfecho inválido: %', p_outcome;
  END IF;

  SELECT * INTO v_assessment
  FROM public.initial_assessments
  WHERE id = p_assessment_id;

  IF NOT FOUND OR v_assessment.evaluator_professional_id IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT * INTO v_calc FROM public.compute_assessment_advance(p_assessment_id, p_outcome);
  IF v_calc.amount_cents IS NULL OR v_calc.amount_cents <= 0 THEN
    RETURN NULL;
  END IF;

  -- Vincula ao charge pago da taxa de avaliação quando existir
  SELECT c.id INTO v_charge_id
  FROM public.charges c
  WHERE c.patient_id = v_assessment.patient_id
    AND c.charge_kind = 'assessment_request'
    AND c.payment_status = 'pago'
  ORDER BY c.paid_at DESC NULLS LAST, c.created_at DESC
  LIMIT 1;

  IF p_outcome = 'positive' THEN
    v_due := (now() + interval '7 days')::date;
    v_target_status := 'liberado'::public.transfer_status;
  ELSE
    v_ref_ts := COALESCE(
      v_assessment.responded_at,
      LEAST(now(), COALESCE(v_assessment.response_deadline_at, now())),
      now()
    );
    v_due := (v_ref_ts + interval '30 days')::date;
    v_target_status := 'aguardando_nf'::public.transfer_status;
  END IF;

  -- Procura repasse já existente por assessment_id ou por charge_id
  SELECT * INTO v_existing
  FROM public.assessment_pp_repasses
  WHERE assessment_id = p_assessment_id
     OR (v_charge_id IS NOT NULL AND charge_id = v_charge_id)
  ORDER BY (assessment_id = p_assessment_id) DESC
  LIMIT 1
  FOR UPDATE;

  IF FOUND THEN
    UPDATE public.assessment_pp_repasses
    SET
      assessment_id = COALESCE(assessment_id, p_assessment_id),
      patient_id = COALESCE(patient_id, v_assessment.patient_id),
      charge_id = COALESCE(charge_id, v_charge_id),
      amount_cents = CASE
        WHEN status = 'transferido'::public.transfer_status THEN amount_cents
        ELSE v_calc.amount_cents
      END,
      outcome = p_outcome,
      cycle_id = COALESCE(p_cycle_id, cycle_id),
      base_session_price_cents = v_calc.base_session_price_cents,
      applied_percent = v_calc.applied_percent,
      due_date = v_due,
      status = CASE
        WHEN status IN ('transferido'::public.transfer_status, 'aguardando_validacao'::public.transfer_status) THEN status
        WHEN status = 'liberado'::public.transfer_status AND invoice_storage_path IS NOT NULL THEN status
        ELSE v_target_status
      END,
      updated_at = now()
    WHERE id = v_existing.id
    RETURNING id INTO v_id;
  ELSE
    INSERT INTO public.assessment_pp_repasses (
      charge_id,
      assessment_id,
      patient_id,
      professional_id,
      amount_cents,
      status,
      outcome,
      cycle_id,
      base_session_price_cents,
      applied_percent,
      due_date
    ) VALUES (
      v_charge_id,
      p_assessment_id,
      v_assessment.patient_id,
      v_assessment.evaluator_professional_id,
      v_calc.amount_cents,
      v_target_status,
      p_outcome,
      p_cycle_id,
      v_calc.base_session_price_cents,
      v_calc.applied_percent,
      v_due
    )
    RETURNING id INTO v_id;
  END IF;

  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.finalize_assessment_advance(uuid, text, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.finalize_assessment_advance(uuid, text, uuid) TO authenticated, service_role;

-- =========================================================================
-- 3. Rotina automática: expira propostas após 5 dias úteis (Av. negativa)
-- =========================================================================
CREATE OR REPLACE FUNCTION public.expire_overdue_assessment_proposals()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row record;
  v_count integer := 0;
  v_repasse_id uuid;
  v_pp_user_id uuid;
BEGIN
  FOR v_row IN
    SELECT
      ia.id,
      ia.patient_id,
      ia.evaluator_professional_id,
      ia.status AS old_status,
      p.full_name AS patient_name
    FROM public.initial_assessments ia
    JOIN public.patients p ON p.id = ia.patient_id
    WHERE ia.status IN ('proposta_enviada'::public.assessment_status, 'em_analise'::public.assessment_status)
      AND ia.family_response IS NULL
      AND ia.response_deadline_at IS NOT NULL
      AND now() >= ia.response_deadline_at
      AND p.care_status NOT IN ('CANCELADO'::public.patient_care_status, 'OBITO'::public.patient_care_status)
    FOR UPDATE OF ia SKIP LOCKED
  LOOP
    UPDATE public.initial_assessments
    SET
      status = 'vencida'::public.assessment_status,
      updated_at = now()
    WHERE id = v_row.id;

    -- O trigger de status já grava assessment_status_history; apenas complementa a nota no último registro.
    UPDATE public.assessment_status_history
    SET notes = 'Prazo de 5 dias úteis encerrado sem resposta da família (avaliação negativa).'
    WHERE id = (
      SELECT h.id
      FROM public.assessment_status_history h
      WHERE h.assessment_id = v_row.id
        AND h.to_status = 'vencida'::public.assessment_status
      ORDER BY h.changed_at DESC
      LIMIT 1
    );

    v_repasse_id := public.finalize_assessment_advance(v_row.id, 'negative', NULL);

    IF v_row.evaluator_professional_id IS NOT NULL THEN
      SELECT user_id INTO v_pp_user_id
      FROM public.professionals
      WHERE id = v_row.evaluator_professional_id;

      IF v_pp_user_id IS NOT NULL THEN
        INSERT INTO public.notifications (user_id, type, title, body, payload)
        VALUES (
          v_pp_user_id,
          'avaliacao_resposta'::public.notification_type,
          'Avaliação negativa — prazo encerrado',
          format(
            'A família de %s não respondeu à proposta no prazo de 5 dias úteis. Você receberá em até 30 dias o valor referente à avaliação após enviar a nota fiscal na aba Repasses.',
            COALESCE(v_row.patient_name, 'paciente')
          ),
          jsonb_build_object(
            'assessment_id', v_row.id,
            'patient_id', v_row.patient_id,
            'assessment_repasse_id', v_repasse_id,
            'outcome', 'negative'
          )
        );
      END IF;
    END IF;

    v_count := v_count + 1;
  END LOOP;

  RETURN v_count;
END;
$$;

REVOKE ALL ON FUNCTION public.expire_overdue_assessment_proposals() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.expire_overdue_assessment_proposals() TO service_role;

-- Agenda job horário no pg_cron (idempotente)
DO $$
DECLARE
  v_job_id bigint;
BEGIN
  SELECT jobid INTO v_job_id
  FROM cron.job
  WHERE jobname = 'expire-overdue-assessment-proposals'
  LIMIT 1;

  IF v_job_id IS NOT NULL THEN
    PERFORM cron.unschedule(v_job_id);
  END IF;

  PERFORM cron.schedule(
    'expire-overdue-assessment-proposals',
    '10 * * * *',
    $cron$SELECT public.expire_overdue_assessment_proposals();$cron$
  );
END $$;

-- =========================================================================
-- 4. RPCs de Nota Fiscal em public.assessment_pp_repasses
-- =========================================================================
CREATE OR REPLACE FUNCTION public.submit_pp_assessment_repasse_invoice(
  p_repasse_id uuid,
  p_storage_path text,
  p_file_name text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_professional_id uuid;
  v_repasse public.assessment_pp_repasses%ROWTYPE;
BEGIN
  v_professional_id := public.current_professional_id();
  IF v_professional_id IS NULL THEN
    RAISE EXCEPTION 'Profissional não identificado';
  END IF;

  SELECT * INTO v_repasse
  FROM public.assessment_pp_repasses
  WHERE id = p_repasse_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Repasse de avaliação não encontrado';
  END IF;

  IF v_repasse.professional_id <> v_professional_id THEN
    RAISE EXCEPTION 'Repasse não pertence ao profissional';
  END IF;

  IF v_repasse.status <> 'aguardando_nf'::public.transfer_status THEN
    RAISE EXCEPTION 'Este repasse não está aguardando nota fiscal';
  END IF;

  IF p_storage_path IS NULL OR p_storage_path = '' THEN
    RAISE EXCEPTION 'Caminho do arquivo inválido';
  END IF;

  IF NOT p_storage_path LIKE v_professional_id::text || '/%' THEN
    RAISE EXCEPTION 'Caminho do arquivo inválido';
  END IF;

  UPDATE public.assessment_pp_repasses
  SET
    invoice_storage_path = p_storage_path,
    invoice_file_name = NULLIF(trim(p_file_name), ''),
    invoice_uploaded_at = now(),
    invoice_rejection_notes = NULL,
    status = 'aguardando_validacao'::public.transfer_status,
    updated_at = now()
  WHERE id = p_repasse_id;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_pp_assessment_repasse_invoice(uuid, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_pp_assessment_repasse_invoice(uuid, text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.staff_validate_assessment_repasse_invoice(
  p_repasse_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_repasse public.assessment_pp_repasses%ROWTYPE;
BEGIN
  IF NOT public.is_staff_role(ARRAY['admin', 'financeiro']::public.user_role[]) THEN
    RAISE EXCEPTION 'Sem permissão para validar repasse';
  END IF;

  SELECT * INTO v_repasse
  FROM public.assessment_pp_repasses
  WHERE id = p_repasse_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Repasse de avaliação não encontrado';
  END IF;

  IF v_repasse.status <> 'aguardando_validacao'::public.transfer_status THEN
    RAISE EXCEPTION 'Repasse não está aguardando validação da NF';
  END IF;

  IF v_repasse.invoice_storage_path IS NULL THEN
    RAISE EXCEPTION 'Nota fiscal não encontrada para este repasse';
  END IF;

  UPDATE public.assessment_pp_repasses
  SET
    status = 'liberado'::public.transfer_status,
    invoice_validated_by = auth.uid(),
    invoice_validated_at = now(),
    updated_at = now()
  WHERE id = p_repasse_id;

  RETURN jsonb_build_object(
    'repasse_id', p_repasse_id,
    'status', 'liberado'
  );
END;
$$;

REVOKE ALL ON FUNCTION public.staff_validate_assessment_repasse_invoice(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.staff_validate_assessment_repasse_invoice(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.staff_reject_assessment_repasse_invoice(
  p_repasse_id uuid,
  p_notes text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_repasse public.assessment_pp_repasses%ROWTYPE;
BEGIN
  IF NOT public.is_staff_role(ARRAY['admin', 'financeiro']::public.user_role[]) THEN
    RAISE EXCEPTION 'Sem permissão para rejeitar repasse';
  END IF;

  SELECT * INTO v_repasse
  FROM public.assessment_pp_repasses
  WHERE id = p_repasse_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Repasse de avaliação não encontrado';
  END IF;

  IF v_repasse.status <> 'aguardando_validacao'::public.transfer_status THEN
    RAISE EXCEPTION 'Repasse não está aguardando validação da NF';
  END IF;

  UPDATE public.assessment_pp_repasses
  SET
    invoice_storage_path = NULL,
    invoice_file_name = NULL,
    invoice_uploaded_at = NULL,
    invoice_rejection_notes = NULLIF(trim(p_notes), ''),
    status = 'aguardando_nf'::public.transfer_status,
    updated_at = now()
  WHERE id = p_repasse_id;

  RETURN jsonb_build_object(
    'repasse_id', p_repasse_id,
    'status', 'aguardando_nf',
    'notes', p_notes
  );
END;
$$;

REVOKE ALL ON FUNCTION public.staff_reject_assessment_repasse_invoice(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.staff_reject_assessment_repasse_invoice(uuid, text) TO authenticated;

-- =========================================================================
-- 5. Regulariza imediatamente avaliações já vencidas no banco
-- =========================================================================
SELECT public.expire_overdue_assessment_proposals();
