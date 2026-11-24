-- LarsanaCare: regra dinâmica de repasse/adiantamento da avaliação
-- Migration: 20261119120000_assessment_advance_dynamic
--
-- Substitui o adiantamento fixo (R$100 positivo / R$50 negativo) por cálculo
-- dinâmico = valor do atendimento (nível do paciente + região) × percentual.
--
-- Regras (confirmadas com o produto):
--   • Positivo (família aceita = continua): equivale a 1 atendimento do 1º ciclo,
--     ou seja valor_atendimento × % de repasse do 1º ciclo (retenção do 1º mês),
--     igual para todas as patentes -> mesmo valor independentemente da patente.
--     Prazo: 7 dias.
--   • Negativo (não continua): valor_atendimento × 60% fixo (ignora patente). Prazo: 30 dias.
--   • Timing: o adiantamento é criado/finalizado SÓ quando o desfecho é conhecido
--     (em accept_assessment_proposal), não no aceite da demanda.
--   • Abatimento: no fechamento do 1º ciclo, o repasse do ciclo é reduzido pelo
--     adiantamento positivo já concedido (piso em 0), para não pagar em dobro.
--
-- Observação: o gating por NF do adiantamento negativo (além do prazo de 30 dias)
-- fica como follow-up; o prazo é registrado em due_date.

-- =========================================================================
-- 1. Colunas novas em assessment_pp_repasses
-- =========================================================================
ALTER TABLE public.assessment_pp_repasses
  ADD COLUMN IF NOT EXISTS outcome text
    CHECK (outcome IS NULL OR outcome IN ('positive', 'negative')),
  ADD COLUMN IF NOT EXISTS cycle_id uuid REFERENCES public.care_cycles (id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS base_session_price_cents integer,
  ADD COLUMN IF NOT EXISTS applied_percent numeric(5, 2),
  ADD COLUMN IF NOT EXISTS due_date date;

CREATE INDEX IF NOT EXISTS idx_assessment_pp_repasses_cycle
  ON public.assessment_pp_repasses (cycle_id);

-- =========================================================================
-- 2. Cálculo do valor do adiantamento (puro, reaproveitável)
--    Retorna: amount_cents, base_session_price_cents, applied_percent
-- =========================================================================
CREATE OR REPLACE FUNCTION public.compute_assessment_advance(
  p_assessment_id uuid,
  p_outcome text
)
RETURNS TABLE (
  amount_cents integer,
  base_session_price_cents integer,
  applied_percent numeric
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_assessment public.initial_assessments%ROWTYPE;
  v_region_id uuid;
  v_version_id uuid;
  v_unit_price integer;
  v_person_type text;
  v_retention numeric;
  v_pct numeric;
BEGIN
  SELECT * INTO v_assessment FROM public.initial_assessments WHERE id = p_assessment_id;
  IF NOT FOUND THEN
    RETURN;
  END IF;

  SELECT region_id INTO v_region_id FROM public.patients WHERE id = v_assessment.patient_id;

  SELECT id INTO v_version_id
  FROM public.pricing_matrix_versions
  WHERE is_active = true
  LIMIT 1;

  IF v_version_id IS NULL OR v_region_id IS NULL OR v_assessment.proposed_patient_level IS NULL THEN
    RETURN;
  END IF;

  -- VALOR_SOCIAL não possui preço de atendimento -> sem adiantamento
  SELECT e.session_price_cents INTO v_unit_price
  FROM public.pricing_matrix_entries e
  WHERE e.version_id = v_version_id
    AND e.region_id = v_region_id
    AND e.patient_level = v_assessment.proposed_patient_level
  LIMIT 1;

  IF v_unit_price IS NULL THEN
    RETURN;
  END IF;

  IF p_outcome = 'negative' THEN
    -- 60% fixo (compensação pela avaliação sem continuidade)
    v_pct := 60;
  ELSE
    -- Positivo: o adiantamento equivale a 1 atendimento do 1º ciclo.
    -- O 1º ciclo usa o percentual de repasse do 1º mês (retenção do 1º mês),
    -- igual para todas as patentes -> mesmo valor independentemente da patente.
    SELECT person_type::text INTO v_person_type
    FROM public.professionals
    WHERE id = v_assessment.evaluator_professional_id;

    SELECT fmr.larsana_percent INTO v_retention
    FROM public.first_month_retention_rules fmr
    WHERE fmr.version_id = v_version_id;

    v_retention := COALESCE(v_retention, CASE WHEN v_person_type = 'PJ' THEN 30 ELSE 40 END);
    IF v_person_type = 'PJ' AND v_retention = 40 THEN
      v_retention := 30;
    END IF;

    v_pct := 100 - v_retention;
  END IF;

  RETURN QUERY SELECT
    round(v_unit_price * v_pct / 100.0)::integer,
    v_unit_price,
    v_pct;
END;
$$;

REVOKE ALL ON FUNCTION public.compute_assessment_advance(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.compute_assessment_advance(uuid, text) TO authenticated, service_role;

-- =========================================================================
-- 3. Finaliza o adiantamento no desfecho (cria/atualiza a linha de repasse)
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
  v_id uuid;
BEGIN
  IF p_outcome NOT IN ('positive', 'negative') THEN
    RAISE EXCEPTION 'Desfecho inválido: %', p_outcome;
  END IF;

  SELECT * INTO v_assessment FROM public.initial_assessments WHERE id = p_assessment_id;
  IF NOT FOUND OR v_assessment.evaluator_professional_id IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT * INTO v_calc FROM public.compute_assessment_advance(p_assessment_id, p_outcome);
  IF v_calc.amount_cents IS NULL OR v_calc.amount_cents <= 0 THEN
    RETURN NULL;
  END IF;

  -- Vincula ao charge pago da taxa de avaliação (mesmo critério do fluxo antigo)
  SELECT c.id INTO v_charge_id
  FROM public.charges c
  WHERE c.patient_id = v_assessment.patient_id
    AND c.charge_kind = 'assessment_request'
    AND c.payment_status = 'pago'
  ORDER BY c.paid_at DESC NULLS LAST, c.created_at DESC
  LIMIT 1;

  IF v_charge_id IS NULL THEN
    RETURN NULL;
  END IF;

  v_due := (now() + CASE WHEN p_outcome = 'positive' THEN interval '7 days' ELSE interval '30 days' END)::date;

  INSERT INTO public.assessment_pp_repasses (
    charge_id, professional_id, amount_cents, status,
    outcome, cycle_id, base_session_price_cents, applied_percent, due_date
  ) VALUES (
    v_charge_id, v_assessment.evaluator_professional_id, v_calc.amount_cents, 'liberado'::public.transfer_status,
    p_outcome, p_cycle_id, v_calc.base_session_price_cents, v_calc.applied_percent, v_due
  )
  ON CONFLICT (charge_id) DO UPDATE SET
    amount_cents = EXCLUDED.amount_cents,
    outcome = EXCLUDED.outcome,
    cycle_id = COALESCE(EXCLUDED.cycle_id, public.assessment_pp_repasses.cycle_id),
    base_session_price_cents = EXCLUDED.base_session_price_cents,
    applied_percent = EXCLUDED.applied_percent,
    due_date = EXCLUDED.due_date,
    updated_at = now()
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.finalize_assessment_advance(uuid, text, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.finalize_assessment_advance(uuid, text, uuid) TO authenticated, service_role;

-- =========================================================================
-- 4. Desativa a criação do valor fixo no ACEITE da demanda.
--    O adiantamento agora é finalizado no desfecho (accept_assessment_proposal).
--    Mantida a assinatura para não quebrar chamadas existentes (no-op).
-- =========================================================================
CREATE OR REPLACE FUNCTION public.ensure_assessment_pp_repasse(
  p_demand_id uuid,
  p_professional_id uuid
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Deprecado: o adiantamento passou a ser dinâmico e criado no desfecho da
  -- avaliação (public.finalize_assessment_advance via accept_assessment_proposal).
  RETURN NULL;
END;
$$;

-- =========================================================================
-- 5. accept_assessment_proposal: cria o adiantamento no desfecho
--    (base: 20260903140000_accept_proposal_cycle_legal_acceptances.sql —
--     mantém assinatura/corpo atuais, apenas injeta finalize_assessment_advance)
-- =========================================================================
CREATE OR REPLACE FUNCTION public.accept_assessment_proposal(
  p_assessment_id uuid,
  p_response public.family_response,
  p_chosen_weekly_frequency integer DEFAULT NULL,
  p_payment_timing public.cycle_payment_timing DEFAULT 'antecipado',
  p_accept_anexo_i boolean DEFAULT false,
  p_accept_anexo_ii boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_assessment public.initial_assessments%ROWTYPE;
  v_patient public.patients%ROWTYPE;
  v_settings public.platform_settings%ROWTYPE;
  v_pricing_version_id uuid;
  v_unit_price integer;
  v_gross integer;
  v_total integer;
  v_credit integer := 0;
  v_discount integer := 0;
  v_session_count integer;
  v_cycle_id uuid;
  v_charge_id uuid;
  v_cycle_number integer;
  v_now timestamptz := now();
  v_due_date date;
  v_advance_id uuid;
BEGIN
  SELECT * INTO v_assessment FROM public.initial_assessments WHERE id = p_assessment_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Avaliação não encontrada'; END IF;
  IF NOT (v_assessment.patient_id = ANY (public.current_patient_ids())) THEN
    RAISE EXCEPTION 'Sem permissão';
  END IF;
  IF v_assessment.family_response IS NOT NULL THEN RAISE EXCEPTION 'Proposta já respondida'; END IF;
  IF v_assessment.status NOT IN ('proposta_enviada', 'em_analise') THEN
    RAISE EXCEPTION 'Proposta não aguarda resposta';
  END IF;

  SELECT * INTO v_settings FROM public.get_platform_settings();

  IF p_response = 'NAO' THEN
    UPDATE public.initial_assessments
    SET family_response = 'NAO', responded_at = v_now, responded_by_user_id = auth.uid(),
        status = 'respondida_nao', updated_at = v_now
    WHERE id = p_assessment_id;

    -- Adiantamento negativo (valor de 1 atendimento × 60% fixo, independe da patente)
    v_advance_id := public.finalize_assessment_advance(p_assessment_id, 'negative', NULL);

    RETURN jsonb_build_object(
      'assessment_id', p_assessment_id,
      'family_response', 'NAO',
      'assessment_advance_id', v_advance_id
    );
  END IF;

  IF p_chosen_weekly_frequency IS NULL THEN
    RAISE EXCEPTION 'Informe a frequência semanal escolhida';
  END IF;

  IF NOT COALESCE(p_accept_anexo_i, false) OR NOT COALESCE(p_accept_anexo_ii, false) THEN
    RAISE EXCEPTION 'Aceite dos Anexos I e II Comercial/Cancelamento é obrigatório';
  END IF;

  IF p_chosen_weekly_frequency NOT IN (SELECT unnest(public.proposal_frequency_options(v_assessment.proposed_weekly_frequency))) THEN
    RAISE EXCEPTION 'Frequência escolhida inválida para esta proposta';
  END IF;

  v_session_count := public.scale_session_count_for_frequency(
    v_assessment.proposed_session_count,
    v_assessment.proposed_weekly_frequency,
    p_chosen_weekly_frequency
  );

  SELECT * INTO v_patient FROM public.patients WHERE id = v_assessment.patient_id;

  v_gross := public.compute_proposal_total_cents(v_patient.region_id, v_assessment.proposed_patient_level, v_session_count);
  IF v_gross IS NULL THEN RAISE EXCEPTION 'Não foi possível calcular valor do ciclo'; END IF;

  IF public.patient_has_paid_assessment_fee(v_assessment.patient_id) THEN
    v_credit := v_settings.assessment_fee_cents;
  END IF;

  v_total := GREATEST(0, v_gross - v_credit);

  IF p_payment_timing = 'antecipado' AND v_settings.early_cycle_discount_pct > 0 THEN
    v_discount := ROUND(v_total * v_settings.early_cycle_discount_pct / 100.0)::integer;
    v_total := GREATEST(0, v_total - v_discount);
  END IF;

  SELECT id INTO v_pricing_version_id FROM public.pricing_matrix_versions WHERE is_active = true LIMIT 1;
  SELECT e.session_price_cents INTO v_unit_price
  FROM public.pricing_matrix_entries e
  WHERE e.version_id = v_pricing_version_id
    AND e.region_id = v_patient.region_id
    AND e.patient_level = v_assessment.proposed_patient_level
  LIMIT 1;

  UPDATE public.initial_assessments
  SET family_response = 'SIM', accepted_weekly_frequency = p_chosen_weekly_frequency,
      responded_at = v_now, responded_by_user_id = auth.uid(), status = 'respondida_sim', updated_at = v_now
  WHERE id = p_assessment_id;

  UPDATE public.patients
  SET suggested_weekly_frequency = p_chosen_weekly_frequency,
      patient_level = v_assessment.proposed_patient_level, updated_at = v_now
  WHERE id = v_assessment.patient_id;

  SELECT COALESCE(max(cycle_number), 0) + 1 INTO v_cycle_number
  FROM public.care_cycles WHERE patient_id = v_assessment.patient_id;

  INSERT INTO public.care_cycles (
    patient_id, cycle_number, session_count, assigned_professional_id,
    pricing_version_id, region_id, patient_level, session_unit_price_cents,
    total_amount_cents, status, payment_status
  ) VALUES (
    v_assessment.patient_id, v_cycle_number, v_session_count,
    v_assessment.evaluator_professional_id, v_pricing_version_id, v_patient.region_id,
    v_assessment.proposed_patient_level, v_unit_price, v_total,
    'rascunho', 'pendente'
  ) RETURNING id INTO v_cycle_id;

  PERFORM public.record_cycle_legal_acceptances(v_cycle_id, true, true);

  UPDATE public.care_cycles
  SET status = 'aguardando_pagamento', updated_at = v_now
  WHERE id = v_cycle_id;

  IF p_payment_timing = 'pos_ciclo' THEN
    v_due_date := (v_now + (v_session_count * interval '7 days') / GREATEST(1, p_chosen_weekly_frequency))::date;
    v_total := v_gross - v_credit;
    IF v_settings.late_fine_pct > 0 THEN
      v_total := v_total + ROUND(v_total * v_settings.late_fine_pct / 100.0)::integer;
    END IF;
  ELSE
    v_due_date := v_now::date;
  END IF;

  INSERT INTO public.charges (
    patient_id, cycle_id, assessment_id, amount_cents, payment_method,
    payment_status, due_date, description, charge_kind, assessment_credit_cents, payment_timing
  ) VALUES (
    v_assessment.patient_id, v_cycle_id, p_assessment_id, v_total, 'PIX', 'pendente',
    v_due_date,
    format('Pagamento ciclo %s — %s sessões (%sx/semana)', v_cycle_number, v_session_count, p_chosen_weekly_frequency),
    'cycle', v_credit, p_payment_timing
  ) RETURNING id INTO v_charge_id;

  -- Adiantamento positivo (valor de 1 atendimento × % da patente; Bronze 1º ciclo = 60%)
  v_advance_id := public.finalize_assessment_advance(p_assessment_id, 'positive', v_cycle_id);

  RETURN jsonb_build_object(
    'assessment_id', p_assessment_id,
    'family_response', 'SIM',
    'cycle_id', v_cycle_id,
    'charge_id', v_charge_id,
    'session_count', v_session_count,
    'amount_cents', v_total,
    'assessment_credit_cents', v_credit,
    'early_discount_cents', v_discount,
    'assessment_advance_id', v_advance_id
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.accept_assessment_proposal(
  uuid,
  public.family_response,
  integer,
  public.cycle_payment_timing,
  boolean,
  boolean
) TO authenticated;

-- =========================================================================
-- 6. Fechamento financeiro: abate o adiantamento positivo do repasse do ciclo
-- =========================================================================
CREATE OR REPLACE FUNCTION public._close_cycle_financially_impl(
  p_cycle_id uuid,
  p_pause_type public.pause_type DEFAULT 'none',
  p_admin_decision text DEFAULT NULL,
  p_created_by uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_cycle public.care_cycles%ROWTYPE;
  v_pp public.professionals%ROWTYPE;
  v_calc record;
  v_closure_id uuid;
  v_refund_id uuid;
  v_pause_id uuid;
  v_advance_offset integer := 0;
  v_pp_transfer integer;
BEGIN
  SELECT * INTO v_cycle FROM public.care_cycles WHERE id = p_cycle_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Ciclo não encontrado';
  END IF;

  IF v_cycle.status = 'fechado_financeiramente' THEN
    RAISE EXCEPTION 'Ciclo já fechado financeiramente';
  END IF;

  IF EXISTS (SELECT 1 FROM public.financial_closures fc WHERE fc.cycle_id = p_cycle_id) THEN
    RAISE EXCEPTION 'Fechamento financeiro já registrado para este ciclo';
  END IF;

  -- Adiantamento positivo já concedido para este ciclo (abate do repasse, piso 0)
  SELECT COALESCE(SUM(amount_cents), 0)::integer INTO v_advance_offset
  FROM public.assessment_pp_repasses
  WHERE cycle_id = p_cycle_id AND outcome = 'positive';

  SELECT * INTO v_calc FROM public.calculate_financial_closure(p_cycle_id, p_pause_type);

  v_pp_transfer := GREATEST(v_calc.pp_release_amount_cents - v_advance_offset, 0);

  INSERT INTO public.financial_closures (
    cycle_id,
    sessions_contracted,
    sessions_completed,
    gross_cycle_amount_cents,
    completed_amount_cents,
    remaining_amount_cents,
    pp_percentage,
    larsana_percentage,
    pp_release_amount_cents,
    larsana_commission_amount_cents,
    operational_fee_cents,
    family_refund_amount_cents,
    pause_type,
    snapshot,
    created_by
  ) VALUES (
    p_cycle_id,
    v_calc.sessions_contracted,
    v_calc.sessions_completed,
    v_calc.gross_cycle_amount_cents,
    v_calc.completed_amount_cents,
    v_calc.remaining_amount_cents,
    v_calc.pp_percentage,
    v_calc.larsana_percentage,
    v_calc.pp_release_amount_cents,
    v_calc.larsana_commission_amount_cents,
    v_calc.operational_fee_cents,
    v_calc.family_refund_amount_cents,
    p_pause_type,
    jsonb_build_object(
      'admin_decision', p_admin_decision,
      'larsana_total_cents', v_calc.larsana_total_cents,
      'auto_closed', p_created_by IS NULL,
      'assessment_advance_offset_cents', v_advance_offset,
      'pp_transfer_net_cents', v_pp_transfer
    ),
    p_created_by
  )
  RETURNING id INTO v_closure_id;

  INSERT INTO public.financial_ledger (cycle_id, closure_id, entry_type, amount_cents, metadata)
  VALUES
    (p_cycle_id, v_closure_id, 'pp_release', v_calc.pp_release_amount_cents, '{}'::jsonb),
    (p_cycle_id, v_closure_id, 'larsana_commission', v_calc.larsana_commission_amount_cents, '{}'::jsonb);

  IF v_calc.operational_fee_cents > 0 THEN
    INSERT INTO public.financial_ledger (cycle_id, closure_id, entry_type, amount_cents, metadata)
    VALUES (p_cycle_id, v_closure_id, 'operational_fee', v_calc.operational_fee_cents, '{}'::jsonb);
  END IF;

  IF v_calc.family_refund_amount_cents > 0 THEN
    INSERT INTO public.financial_ledger (cycle_id, closure_id, entry_type, amount_cents, metadata)
    VALUES (p_cycle_id, v_closure_id, 'refund', v_calc.family_refund_amount_cents, '{}'::jsonb);

    INSERT INTO public.refunds (cycle_id, closure_id, amount_cents, status)
    VALUES (p_cycle_id, v_closure_id, v_calc.family_refund_amount_cents, 'pendente')
    RETURNING id INTO v_refund_id;
  END IF;

  SELECT * INTO v_pp FROM public.professionals WHERE id = v_cycle.assigned_professional_id;

  INSERT INTO public.transfer_queue (cycle_id, professional_id, status)
  VALUES (p_cycle_id, v_cycle.assigned_professional_id, 'aguardando_nf')
  ON CONFLICT (cycle_id) DO UPDATE SET status = 'aguardando_nf';

  INSERT INTO public.transfers (
    cycle_id,
    professional_id,
    patient_charged_amount_cents,
    pp_transfer_amount_cents,
    larsana_margin_cents,
    pp_class,
    commission_percent,
    first_month_retention_applied,
    status
  ) VALUES (
    p_cycle_id,
    v_cycle.assigned_professional_id,
    v_calc.completed_amount_cents,
    v_pp_transfer,
    v_calc.larsana_commission_amount_cents + v_calc.operational_fee_cents,
    v_pp.pp_class,
    v_calc.pp_percentage,
    v_cycle.is_first_month_capture OR v_cycle.cycle_number = 1,
    'aguardando_nf'
  )
  ON CONFLICT (cycle_id) DO UPDATE SET
    patient_charged_amount_cents = EXCLUDED.patient_charged_amount_cents,
    pp_transfer_amount_cents = EXCLUDED.pp_transfer_amount_cents,
    larsana_margin_cents = EXCLUDED.larsana_margin_cents,
    commission_percent = EXCLUDED.commission_percent,
    first_month_retention_applied = EXCLUDED.first_month_retention_applied,
    status = 'aguardando_nf',
    updated_at = now();

  IF v_cycle.active_pause_id IS NOT NULL THEN
    UPDATE public.pause_events
    SET
      financial_closure_id = v_closure_id,
      closed_at = now(),
      admin_decision = COALESCE(p_admin_decision, admin_decision)
    WHERE id = v_cycle.active_pause_id
    RETURNING id INTO v_pause_id;
  ELSIF p_pause_type <> 'none' THEN
    INSERT INTO public.pause_events (
      cycle_id,
      patient_id,
      pause_type,
      justification,
      admin_decision,
      financial_closure_id,
      initiated_by,
      closed_at
    ) VALUES (
      p_cycle_id,
      v_cycle.patient_id,
      p_pause_type,
      p_admin_decision,
      p_admin_decision,
      v_closure_id,
      p_created_by,
      now()
    );
  END IF;

  UPDATE public.care_cycles
  SET
    status = 'fechado_financeiramente',
    closed_at = COALESCE(closed_at, now()),
    pp_percentage = v_calc.pp_percentage,
    larsana_percentage = v_calc.larsana_percentage,
    active_pause_id = NULL,
    updated_at = now()
  WHERE id = p_cycle_id;

  RETURN v_closure_id;
END;
$$;

REVOKE ALL ON FUNCTION public._close_cycle_financially_impl(uuid, public.pause_type, text, uuid) FROM PUBLIC;
