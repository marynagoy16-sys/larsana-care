-- LarsanaCare:
-- 1. Ajusta desconto de pagamento no início do ciclo (antecipado) para 5% em platform_settings.
-- 2. Permite que a família/paciente escolha pagar no início do ciclo (antecipado, 5% OFF) ou
--    no final do ciclo (pos_ciclo, sem desconto) em accept_assessment_proposal.
-- 3. Atualiza get_patient_proposal_preview para expor early_cycle_discount_pct, payment_timing
--    e is_valor_social (incluindo suporte a valor social na prévia).
-- 4. Corrige confirm_charge_payment para ativar ciclos 'aguardando_pagamento' mesmo quando o
--    Ciclo #1 já possui a sessão 1 de avaliação (antes v_sessions_before > 0 pulava a ativação).
-- 5. Corrige issue_pos_ciclo_charge para descontar a taxa de avaliação no Ciclo #1 pós-ciclo.
-- 6. Cria RPC patient_pay_active_cycle_early(p_cycle_id) para pacientes em ciclo pos_ciclo ativo
--    anteciparem o pagamento com 5% de desconto (resolve também ciclos já abertos como pos_ciclo).
-- Migration: 20261228140000_patient_choice_payment_timing_and_5pct

-- =========================================================================
-- 1. Desconto antecipado = 5%
-- =========================================================================
UPDATE public.platform_settings
SET early_cycle_discount_pct = 5,
    updated_at = now();

-- =========================================================================
-- 2. get_patient_proposal_preview: inclui is_valor_social, payment_timing e 5%
-- =========================================================================
CREATE OR REPLACE FUNCTION public.get_patient_proposal_preview(p_assessment_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_assessment public.initial_assessments%ROWTYPE;
  v_patient public.patients%ROWTYPE;
  v_professional_name text;
  v_settings public.platform_settings%ROWTYPE;
  v_options jsonb := '[]'::jsonb;
  v_freq integer;
  v_sessions integer;
  v_total integer;
  v_credit integer := 0;
  v_net integer;
  v_early_discount integer;
  v_early_total integer;
BEGIN
  SELECT * INTO v_assessment FROM public.initial_assessments WHERE id = p_assessment_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Avaliação não encontrada'; END IF;
  IF NOT (v_assessment.patient_id = ANY (public.current_patient_ids())) THEN
    RAISE EXCEPTION 'Sem permissão';
  END IF;
  IF v_assessment.status NOT IN ('proposta_enviada', 'em_analise') OR v_assessment.family_response IS NOT NULL THEN
    RAISE EXCEPTION 'Não há proposta pendente';
  END IF;

  SELECT * INTO v_patient FROM public.patients WHERE id = v_assessment.patient_id;

  SELECT pr.full_name INTO v_professional_name
  FROM public.professionals pr WHERE pr.id = v_assessment.evaluator_professional_id;

  SELECT * INTO v_settings FROM public.get_platform_settings();

  IF NOT COALESCE(v_patient.is_valor_social, false)
     AND public.patient_has_paid_assessment_fee(v_assessment.patient_id) THEN
    v_credit := v_settings.assessment_fee_cents;
  END IF;

  FOREACH v_freq IN ARRAY public.proposal_frequency_options(v_assessment.proposed_weekly_frequency)
  LOOP
    v_sessions := public.scale_session_count_for_frequency(
      v_assessment.proposed_session_count,
      v_assessment.proposed_weekly_frequency,
      v_freq
    );

    IF COALESCE(v_patient.is_valor_social, false) AND COALESCE(v_patient.valor_social_amount_cents, 0) > 0 THEN
      v_total := v_patient.valor_social_amount_cents;
    ELSE
      v_total := public.compute_proposal_total_cents(v_patient.region_id, v_assessment.proposed_patient_level, v_sessions);
    END IF;

    IF v_total IS NOT NULL THEN
      v_net := GREATEST(0, v_total - v_credit);
      IF NOT COALESCE(v_patient.is_valor_social, false) AND COALESCE(v_settings.early_cycle_discount_pct, 0) > 0 THEN
        v_early_discount := ROUND(v_net * v_settings.early_cycle_discount_pct / 100.0)::integer;
      ELSE
        v_early_discount := 0;
      END IF;
      v_early_total := GREATEST(0, v_net - v_early_discount);

      v_options := v_options || jsonb_build_object(
        'weekly_frequency', v_freq,
        'session_count', v_sessions,
        'total_amount_cents', v_net,
        'gross_amount_cents', v_total,
        'assessment_credit_cents', v_credit,
        'early_discount_cents', v_early_discount,
        'early_total_amount_cents', v_early_total,
        'is_recommended', v_freq = v_assessment.proposed_weekly_frequency
      );
    END IF;
  END LOOP;

  RETURN jsonb_build_object(
    'assessment_id', v_assessment.id,
    'patient_id', v_assessment.patient_id,
    'patient_name', v_patient.full_name,
    'professional_name', v_professional_name,
    'proposed_weekly_frequency', v_assessment.proposed_weekly_frequency,
    'proposed_session_count', v_assessment.proposed_session_count,
    'proposed_patient_level', v_assessment.proposed_patient_level,
    'proposal_sent_at', v_assessment.proposal_sent_at,
    'response_deadline_at', v_assessment.response_deadline_at,
    'status', v_assessment.status,
    'payment_timing', COALESCE(v_patient.payment_timing, 'pos_ciclo'::public.cycle_payment_timing),
    'is_valor_social', COALESCE(v_patient.is_valor_social, false),
    'options', v_options,
    'early_cycle_discount_pct', v_settings.early_cycle_discount_pct
  );
END;
$$;

-- =========================================================================
-- 3. accept_assessment_proposal: respeita p_payment_timing escolhido pela família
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
  v_draft_cycle public.care_cycles%ROWTYPE;
  v_extra_draft_id uuid;
  v_has_real_cycle boolean;
  v_charge_id uuid;
  v_cycle_number integer;
  v_now timestamptz := now();
  v_advance_id uuid;
  v_timing public.cycle_payment_timing;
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

  -- A família escolhe se paga no início do ciclo (antecipado, com desconto) ou no final (pos_ciclo).
  v_timing := COALESCE(p_payment_timing, v_patient.payment_timing, 'pos_ciclo'::public.cycle_payment_timing);

  IF v_patient.is_valor_social THEN
    IF v_patient.valor_social_amount_cents IS NULL OR v_patient.valor_social_amount_cents <= 0 THEN
      RAISE EXCEPTION 'Paciente de valor social sem o valor total do ciclo cadastrado';
    END IF;
    v_gross := v_patient.valor_social_amount_cents;
    v_credit := 0;
    v_total := v_gross;
    v_unit_price := (v_total + v_session_count - 1) / GREATEST(v_session_count, 1);
    SELECT id INTO v_pricing_version_id FROM public.pricing_matrix_versions WHERE is_active = true LIMIT 1;
  ELSE
    v_gross := public.compute_proposal_total_cents(v_patient.region_id, v_assessment.proposed_patient_level, v_session_count);
    IF v_gross IS NULL THEN RAISE EXCEPTION 'Não foi possível calcular valor do ciclo'; END IF;

    IF public.patient_has_paid_assessment_fee(v_assessment.patient_id) THEN
      v_credit := v_settings.assessment_fee_cents;
    END IF;

    v_total := GREATEST(0, v_gross - v_credit);

    IF v_timing = 'antecipado' AND v_settings.early_cycle_discount_pct > 0 THEN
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
  END IF;

  IF v_pricing_version_id IS NULL THEN
    RAISE EXCEPTION 'Não há tabela de preços ativa';
  END IF;

  UPDATE public.initial_assessments
  SET family_response = 'SIM', accepted_weekly_frequency = p_chosen_weekly_frequency,
      responded_at = v_now, responded_by_user_id = auth.uid(), status = 'respondida_sim', updated_at = v_now
  WHERE id = p_assessment_id;

  UPDATE public.patients
  SET suggested_weekly_frequency = p_chosen_weekly_frequency,
      patient_level = v_assessment.proposed_patient_level,
      payment_timing = v_timing,
      updated_at = v_now
  WHERE id = v_assessment.patient_id;

  SELECT EXISTS (
    SELECT 1 FROM public.care_cycles cc
    WHERE cc.patient_id = v_assessment.patient_id
      AND cc.status <> 'rascunho'::public.cycle_status
  ) INTO v_has_real_cycle;

  SELECT cc.* INTO v_draft_cycle
  FROM public.care_cycles cc
  WHERE cc.patient_id = v_assessment.patient_id
    AND cc.status = 'rascunho'::public.cycle_status
    AND NOT EXISTS (
      SELECT 1 FROM public.care_sessions cs
      WHERE cs.cycle_id = cc.id
        AND cs.is_assessment_session = false
        AND cs.session_number > 1
    )
    AND NOT EXISTS (SELECT 1 FROM public.charges ch WHERE ch.cycle_id = cc.id)
    AND NOT EXISTS (SELECT 1 FROM public.transfers tr WHERE tr.cycle_id = cc.id)
  ORDER BY cc.cycle_number ASC
  LIMIT 1
  FOR UPDATE;

  IF FOUND THEN
    v_cycle_id := v_draft_cycle.id;

    FOR v_extra_draft_id IN
      SELECT cc.id
      FROM public.care_cycles cc
      WHERE cc.patient_id = v_assessment.patient_id
        AND cc.status = 'rascunho'::public.cycle_status
        AND cc.id <> v_cycle_id
        AND NOT EXISTS (SELECT 1 FROM public.charges ch WHERE ch.cycle_id = cc.id)
        AND NOT EXISTS (SELECT 1 FROM public.transfers tr WHERE tr.cycle_id = cc.id)
        AND NOT EXISTS (SELECT 1 FROM public.medical_records mr WHERE mr.cycle_id = cc.id)
    LOOP
      UPDATE public.scheduling_proposals
      SET cycle_id = v_cycle_id, updated_at = v_now
      WHERE cycle_id = v_extra_draft_id;

      DELETE FROM public.care_cycles WHERE id = v_extra_draft_id;
    END LOOP;

    v_cycle_number := CASE
      WHEN NOT v_has_real_cycle THEN 1
      ELSE v_draft_cycle.cycle_number
    END;

    UPDATE public.care_cycles
    SET
      cycle_number = v_cycle_number,
      session_count = v_session_count,
      assigned_professional_id = v_assessment.evaluator_professional_id,
      pricing_version_id = v_pricing_version_id,
      region_id = v_patient.region_id,
      patient_level = v_assessment.proposed_patient_level,
      session_unit_price_cents = COALESCE(v_unit_price, 0),
      total_amount_cents = v_total,
      payment_status = 'pendente'::public.payment_status,
      payment_timing = v_timing,
      is_first_month_capture = (v_cycle_number = 1),
      updated_at = v_now
    WHERE id = v_cycle_id;

    UPDATE public.care_sessions
    SET
      session_number = 1,
      is_assessment_session = true,
      status = 'realizada'::public.session_status,
      professional_id = COALESCE(professional_id, v_assessment.evaluator_professional_id),
      updated_at = v_now
    WHERE cycle_id = v_cycle_id
      AND (is_assessment_session = true OR session_number = 1);
  ELSE
    SELECT COALESCE(max(cycle_number), 0) + 1 INTO v_cycle_number
    FROM public.care_cycles
    WHERE patient_id = v_assessment.patient_id;

    INSERT INTO public.care_cycles (
      patient_id, cycle_number, session_count, assigned_professional_id,
      pricing_version_id, region_id, patient_level, session_unit_price_cents,
      total_amount_cents, status, payment_status, payment_timing, is_first_month_capture
    ) VALUES (
      v_assessment.patient_id, v_cycle_number, v_session_count,
      v_assessment.evaluator_professional_id, v_pricing_version_id, v_patient.region_id,
      v_assessment.proposed_patient_level, COALESCE(v_unit_price, 0), v_total,
      'rascunho', 'pendente', v_timing, (v_cycle_number = 1)
    ) RETURNING id INTO v_cycle_id;
  END IF;

  PERFORM public.record_cycle_legal_acceptances(v_cycle_id, true, true);

  IF v_timing = 'pos_ciclo' THEN
    UPDATE public.care_cycles
    SET status = 'ativo',
        payment_status = 'pendente',
        started_at = v_now,
        updated_at = v_now
    WHERE id = v_cycle_id;

    PERFORM public.ensure_paid_cycle_sessions(v_cycle_id);
    PERFORM public.ensure_cycle_start_scheduling_demand(v_cycle_id);
  ELSE
    UPDATE public.care_cycles
    SET status = 'aguardando_pagamento', updated_at = v_now
    WHERE id = v_cycle_id;

    INSERT INTO public.charges (
      patient_id, cycle_id, assessment_id, amount_cents, payment_method,
      payment_status, due_date, description, charge_kind, assessment_credit_cents, payment_timing
    ) VALUES (
      v_assessment.patient_id, v_cycle_id, p_assessment_id, v_total, 'PIX', 'pendente',
      v_now::date,
      CASE
        WHEN v_discount > 0 THEN
          format('Pagamento ciclo %s — %s sessões (%sx/semana) com %s%% de desconto',
            v_cycle_number, v_session_count, p_chosen_weekly_frequency,
            trim(to_char(v_settings.early_cycle_discount_pct, 'FM999990.##')))
        ELSE
          format('Pagamento ciclo %s — %s sessões (%sx/semana)',
            v_cycle_number, v_session_count, p_chosen_weekly_frequency)
      END,
      'cycle', v_credit, 'antecipado'
    ) RETURNING id INTO v_charge_id;
  END IF;

  v_advance_id := public.finalize_assessment_advance(p_assessment_id, 'positive', v_cycle_id);

  RETURN jsonb_build_object(
    'assessment_id', p_assessment_id,
    'family_response', 'SIM',
    'cycle_id', v_cycle_id,
    'cycle_number', v_cycle_number,
    'charge_id', v_charge_id,
    'session_count', v_session_count,
    'amount_cents', v_total,
    'assessment_credit_cents', v_credit,
    'early_discount_cents', v_discount,
    'payment_timing', v_timing,
    'assessment_advance_id', v_advance_id
  );
END;
$$;

-- =========================================================================
-- 4. confirm_charge_payment: ativa corretamente Ciclo #1 aguardando_pagamento
--    mesmo quando já possui a sessão 1 de avaliação herdada do rascunho
-- =========================================================================
CREATE OR REPLACE FUNCTION public.confirm_charge_payment(p_charge_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_charge public.charges%ROWTYPE;
  v_cycle public.care_cycles%ROWTYPE;
  v_sessions_after integer;
  v_patient_name text;
  v_finalize jsonb;
  v_scheduling_demand_id uuid := NULL;
  v_therapy_sessions_before integer;
BEGIN
  SELECT * INTO v_charge FROM public.charges WHERE id = p_charge_id FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Cobrança não encontrada';
  END IF;

  IF v_charge.payment_status = 'pago' THEN
    IF v_charge.charge_kind = 'assessment_request' THEN
      v_finalize := public.patient_finalize_service_request_after_payment(p_charge_id);
      RETURN v_finalize || jsonb_build_object('charge_id', p_charge_id, 'already_paid', true);
    END IF;

    IF v_charge.cycle_id IS NOT NULL THEN
      PERFORM public.ensure_paid_cycle_sessions(v_charge.cycle_id);
    END IF;

    SELECT count(*) INTO v_sessions_after FROM public.care_sessions WHERE cycle_id = v_charge.cycle_id;
    RETURN jsonb_build_object(
      'charge_id', p_charge_id,
      'cycle_id', v_charge.cycle_id,
      'already_paid', true,
      'sessions_count', v_sessions_after
    );
  END IF;

  IF v_charge.payment_status NOT IN ('pendente', 'vencido') THEN
    RAISE EXCEPTION 'Cobrança não pode ser confirmada no status atual';
  END IF;

  UPDATE public.charges
  SET payment_status = 'pago', paid_at = now(), updated_at = now()
  WHERE id = p_charge_id;

  IF v_charge.charge_kind = 'assessment_request' THEN
    v_finalize := public.patient_finalize_service_request_after_payment(p_charge_id);

    SELECT p.full_name INTO v_patient_name FROM public.patients p WHERE p.id = v_charge.patient_id;

    PERFORM public.notify_patient_responsibles(
      v_charge.patient_id,
      'geral'::public.notification_type,
      'Pagamento da avaliação confirmado',
      coalesce(v_patient_name, 'Paciente') || ': estamos procurando um profissional parceiro para sua avaliação.',
      jsonb_build_object('charge_id', p_charge_id, 'href', '/paciente/solicitar')
    );

    RETURN v_finalize || jsonb_build_object('charge_id', p_charge_id, 'already_paid', false);
  END IF;

  IF v_charge.cycle_id IS NOT NULL THEN
    SELECT * INTO v_cycle FROM public.care_cycles WHERE id = v_charge.cycle_id;
    SELECT count(*) INTO v_therapy_sessions_before
    FROM public.care_sessions
    WHERE cycle_id = v_cycle.id
      AND is_assessment_session = false;

    IF v_cycle.status = 'aguardando_pagamento'::public.cycle_status
       OR (v_cycle.payment_timing = 'antecipado'::public.cycle_payment_timing AND v_therapy_sessions_before = 0 AND v_cycle.status <> 'fechado_financeiramente'::public.cycle_status) THEN
      UPDATE public.care_cycles
      SET status = 'ativo',
          payment_status = 'pago',
          started_at = COALESCE(started_at, now()),
          updated_at = now()
      WHERE id = v_cycle.id;

      PERFORM public.ensure_paid_cycle_sessions(v_cycle.id);

      SELECT pr.full_name INTO v_patient_name FROM public.patients pr WHERE pr.id = v_cycle.patient_id;

      v_scheduling_demand_id := public.ensure_cycle_start_scheduling_demand(v_cycle.id);

      PERFORM public.notify_patient_responsibles(
        v_charge.patient_id,
        'cobranca'::public.notification_type,
        'Pagamento confirmado',
        coalesce(v_patient_name, 'Paciente')
          || ': pagamento confirmado. Seu profissional parceiro vai registrar os horários fixos do ciclo.',
        jsonb_build_object(
          'charge_id', p_charge_id,
          'cycle_id', v_charge.cycle_id,
          'href', '/paciente/tratamento'
        )
      );
    ELSE
      UPDATE public.care_cycles
      SET payment_status = 'pago',
          payment_timing = COALESCE(v_charge.payment_timing, payment_timing),
          updated_at = now()
      WHERE id = v_cycle.id;

      SELECT pr.full_name INTO v_patient_name FROM public.patients pr WHERE pr.id = v_cycle.patient_id;

      PERFORM public.notify_patient_responsibles(
        v_charge.patient_id,
        'cobranca'::public.notification_type,
        'Pagamento do ciclo recebido',
        coalesce(v_patient_name, 'Paciente') || ': recebemos o pagamento do ciclo ' || v_cycle.cycle_number::text || '.',
        jsonb_build_object(
          'charge_id', p_charge_id,
          'cycle_id', v_charge.cycle_id,
          'href', '/paciente/pagamentos'
        )
      );
    END IF;
  END IF;

  SELECT count(*) INTO v_sessions_after FROM public.care_sessions WHERE cycle_id = v_charge.cycle_id;

  RETURN jsonb_build_object(
    'charge_id', p_charge_id,
    'cycle_id', v_charge.cycle_id,
    'sessions_count', coalesce(v_sessions_after, 0),
    'scheduling_demand_id', v_scheduling_demand_id,
    'already_paid', false
  );
END;
$$;

-- =========================================================================
-- 5. issue_pos_ciclo_charge: desconta taxa de avaliação já paga no Ciclo #1
-- =========================================================================
CREATE OR REPLACE FUNCTION public.issue_pos_ciclo_charge(p_cycle_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_cycle public.care_cycles%ROWTYPE;
  v_patient public.patients%ROWTYPE;
  v_settings public.platform_settings%ROWTYPE;
  v_charge_id uuid;
  v_credit integer := 0;
  v_amount integer;
BEGIN
  SELECT * INTO v_cycle FROM public.care_cycles WHERE id = p_cycle_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  IF v_cycle.payment_timing IS DISTINCT FROM 'pos_ciclo' THEN
    RETURN NULL;
  END IF;

  IF v_cycle.payment_status = 'pago' THEN
    RETURN NULL;
  END IF;

  IF NOT public.cycle_has_all_sessions_completed(p_cycle_id) THEN
    RETURN NULL;
  END IF;

  SELECT c.id INTO v_charge_id
  FROM public.charges c
  WHERE c.cycle_id = p_cycle_id
    AND c.charge_kind = 'cycle'
    AND c.payment_status IN ('pendente', 'vencido', 'pago')
  ORDER BY c.created_at DESC
  LIMIT 1;

  IF v_charge_id IS NOT NULL THEN
    RETURN v_charge_id;
  END IF;

  SELECT * INTO v_patient FROM public.patients WHERE id = v_cycle.patient_id;
  SELECT * INTO v_settings FROM public.get_platform_settings();

  IF v_cycle.cycle_number = 1
     AND NOT COALESCE(v_patient.is_valor_social, false)
     AND public.patient_has_paid_assessment_fee(v_cycle.patient_id) THEN
    v_credit := v_settings.assessment_fee_cents;
  END IF;

  v_amount := GREATEST(0, v_cycle.total_amount_cents - v_credit);

  INSERT INTO public.charges (
    patient_id, cycle_id, amount_cents, payment_method,
    payment_status, due_date, description, charge_kind, assessment_credit_cents, payment_timing
  ) VALUES (
    v_cycle.patient_id,
    v_cycle.id,
    v_amount,
    'PIX',
    'pendente',
    (current_date + 7),
    format('Pagamento ciclo %s — vencimento em 7 dias', v_cycle.cycle_number),
    'cycle',
    v_credit,
    'pos_ciclo'
  )
  RETURNING id INTO v_charge_id;

  PERFORM public.notify_patient_responsibles(
    v_cycle.patient_id,
    'cobranca'::public.notification_type,
    'Pagamento do ciclo disponível',
    coalesce(v_patient.full_name, 'Paciente')
      || ': as terapias do ciclo ' || v_cycle.cycle_number::text
      || ' terminaram. O pagamento vence em 7 dias.',
    jsonb_build_object(
      'cycle_id', p_cycle_id,
      'charge_id', v_charge_id,
      'href', '/paciente/pagamentos'
    )
  );

  RETURN v_charge_id;
END;
$$;

REVOKE ALL ON FUNCTION public.issue_pos_ciclo_charge(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.issue_pos_ciclo_charge(uuid) TO service_role;

-- =========================================================================
-- 6. patient_pay_active_cycle_early: permite antecipar ciclo pos_ciclo ativo
--    com desconto (5% OFF), gerando a cobrança PIX/boleto na hora
-- =========================================================================
CREATE OR REPLACE FUNCTION public.patient_pay_active_cycle_early(p_cycle_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_cycle public.care_cycles%ROWTYPE;
  v_patient public.patients%ROWTYPE;
  v_settings public.platform_settings%ROWTYPE;
  v_existing public.charges%ROWTYPE;
  v_charge_id uuid;
  v_credit integer := 0;
  v_base integer;
  v_discount integer := 0;
  v_amount integer;
  v_all_done boolean;
BEGIN
  SELECT * INTO v_cycle FROM public.care_cycles WHERE id = p_cycle_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Ciclo não encontrado';
  END IF;

  IF NOT (v_cycle.patient_id = ANY (public.current_patient_ids())) AND NOT public.is_staff() THEN
    RAISE EXCEPTION 'Sem permissão';
  END IF;

  IF v_cycle.payment_status = 'pago' THEN
    RAISE EXCEPTION 'Este ciclo já está pago';
  END IF;

  IF v_cycle.status NOT IN ('ativo', 'em_pausa', 'aguardando_pagamento') THEN
    RAISE EXCEPTION 'Este ciclo não está disponível para pagamento antecipado';
  END IF;

  -- Idempotente: se já existe cobrança pendente/vencida para este ciclo, retorna ela
  SELECT * INTO v_existing
  FROM public.charges c
  WHERE c.cycle_id = p_cycle_id
    AND c.charge_kind = 'cycle'
    AND c.payment_status IN ('pendente', 'vencido')
  ORDER BY c.created_at DESC
  LIMIT 1;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'charge_id', v_existing.id,
      'cycle_id', p_cycle_id,
      'amount_cents', v_existing.amount_cents,
      'assessment_credit_cents', COALESCE(v_existing.assessment_credit_cents, 0),
      'early_discount_cents', 0,
      'already_existed', true
    );
  END IF;

  SELECT * INTO v_patient FROM public.patients WHERE id = v_cycle.patient_id;
  SELECT * INTO v_settings FROM public.get_platform_settings();

  IF v_cycle.cycle_number = 1
     AND NOT COALESCE(v_patient.is_valor_social, false)
     AND public.patient_has_paid_assessment_fee(v_cycle.patient_id) THEN
    v_credit := v_settings.assessment_fee_cents;
  END IF;

  v_base := GREATEST(0, v_cycle.total_amount_cents - v_credit);
  v_all_done := public.cycle_has_all_sessions_completed(p_cycle_id);

  IF NOT v_all_done
     AND NOT COALESCE(v_patient.is_valor_social, false)
     AND COALESCE(v_settings.early_cycle_discount_pct, 0) > 0 THEN
    v_discount := ROUND(v_base * v_settings.early_cycle_discount_pct / 100.0)::integer;
  END IF;

  v_amount := GREATEST(0, v_base - v_discount);

  INSERT INTO public.charges (
    patient_id,
    cycle_id,
    amount_cents,
    payment_method,
    payment_status,
    due_date,
    description,
    charge_kind,
    assessment_credit_cents,
    payment_timing
  ) VALUES (
    v_cycle.patient_id,
    v_cycle.id,
    v_amount,
    'PIX',
    'pendente',
    current_date,
    CASE
      WHEN v_discount > 0 THEN
        format('Pagamento antecipado ciclo %s (%s%% de desconto)',
          v_cycle.cycle_number,
          trim(to_char(v_settings.early_cycle_discount_pct, 'FM999990.##')))
      ELSE
        format('Pagamento ciclo %s', v_cycle.cycle_number)
    END,
    'cycle',
    v_credit,
    CASE WHEN v_discount > 0 THEN 'antecipado'::public.cycle_payment_timing ELSE v_cycle.payment_timing END
  )
  RETURNING id INTO v_charge_id;

  RETURN jsonb_build_object(
    'charge_id', v_charge_id,
    'cycle_id', p_cycle_id,
    'amount_cents', v_amount,
    'assessment_credit_cents', v_credit,
    'early_discount_cents', v_discount,
    'already_existed', false
  );
END;
$$;

REVOKE ALL ON FUNCTION public.patient_pay_active_cycle_early(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.patient_pay_active_cycle_early(uuid) TO authenticated;
