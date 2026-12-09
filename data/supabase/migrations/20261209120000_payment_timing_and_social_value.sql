-- Momento do pagamento fixo por paciente + valor social como total do ciclo.
--
-- Decisão (Marina, dez/2026):
--   • A administração define uma vez se o paciente paga no começo ou no final.
--     Todo ciclo novo herda isso.
--   • Quem paga no final: o ciclo abre na hora. A cobrança sai só depois da
--     última terapia, com vencimento em 7 dias, valor cheio, sem multa e sem
--     desconto. No mesmo momento o profissional pode enviar a nota; o repasse
--     continua depois da conferência da nota.
--   • Quem paga no começo pode ter o desconto antecipado (7%).
--   • Valor social é o total fixo daquele ciclo, no lugar da tabela de preços.
--   • Pacientes e ciclos já existentes pagam no final. O ciclo em aberto foi
--     pago fora do app: não gerar cobrança de novo.

-- ===== 1. Momento do pagamento no paciente e no ciclo =====

ALTER TABLE public.patients
  ADD COLUMN IF NOT EXISTS payment_timing public.cycle_payment_timing;

UPDATE public.patients
SET payment_timing = 'pos_ciclo'
WHERE payment_timing IS NULL;

ALTER TABLE public.patients
  ALTER COLUMN payment_timing SET DEFAULT 'pos_ciclo',
  ALTER COLUMN payment_timing SET NOT NULL;

COMMENT ON COLUMN public.patients.payment_timing IS
  'Definido pela administração. Todo ciclo novo herda este momento de pagamento.';

ALTER TABLE public.care_cycles
  ADD COLUMN IF NOT EXISTS payment_timing public.cycle_payment_timing;

UPDATE public.care_cycles
SET payment_timing = 'pos_ciclo'
WHERE payment_timing IS NULL;

ALTER TABLE public.care_cycles
  ALTER COLUMN payment_timing SET DEFAULT 'pos_ciclo',
  ALTER COLUMN payment_timing SET NOT NULL;

COMMENT ON COLUMN public.care_cycles.payment_timing IS
  'Cópia do momento de pagamento do paciente no instante em que o ciclo foi aberto.';

COMMENT ON COLUMN public.patients.valor_social_amount_cents IS
  'Total fixo de cada ciclo quando is_valor_social. Substitui a tabela de preços.';

-- Desconto de quem paga no começo. Não mexe se a administração já definiu outro percentual.
UPDATE public.platform_settings
SET early_cycle_discount_pct = 7
WHERE early_cycle_discount_pct = 0;

-- ===== 2. Cobrança do pós-ciclo, só na última terapia =====

CREATE OR REPLACE FUNCTION public.issue_pos_ciclo_charge(p_cycle_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_cycle public.care_cycles%ROWTYPE;
  v_charge_id uuid;
  v_patient_name text;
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

  INSERT INTO public.charges (
    patient_id, cycle_id, amount_cents, payment_method,
    payment_status, due_date, description, charge_kind, assessment_credit_cents, payment_timing
  ) VALUES (
    v_cycle.patient_id,
    v_cycle.id,
    v_cycle.total_amount_cents,
    'PIX',
    'pendente',
    (current_date + 7),
    format('Pagamento ciclo %s — valor cheio, vencimento em 7 dias', v_cycle.cycle_number),
    'cycle',
    0,
    'pos_ciclo'
  )
  RETURNING id INTO v_charge_id;

  SELECT p.full_name INTO v_patient_name FROM public.patients p WHERE p.id = v_cycle.patient_id;

  PERFORM public.notify_patient_responsibles(
    v_cycle.patient_id,
    'cobranca'::public.notification_type,
    'Pagamento do ciclo disponível',
    coalesce(v_patient_name, 'Paciente')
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

-- ===== 3. Fechamento: pós-ciclo não espera o pagamento para liberar a nota =====

CREATE OR REPLACE FUNCTION public.try_auto_close_cycle_financially(p_cycle_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_cycle public.care_cycles%ROWTYPE;
  v_closure_id uuid;
  v_patient_name text;
BEGIN
  SELECT * INTO v_cycle FROM public.care_cycles WHERE id = p_cycle_id;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  IF v_cycle.status <> 'ativo'::public.cycle_status THEN
    RETURN NULL;
  END IF;

  IF v_cycle.active_pause_id IS NOT NULL THEN
    RETURN NULL;
  END IF;

  IF EXISTS (SELECT 1 FROM public.financial_closures fc WHERE fc.cycle_id = p_cycle_id) THEN
    RETURN NULL;
  END IF;

  IF NOT public.cycle_has_all_sessions_completed(p_cycle_id) THEN
    RETURN NULL;
  END IF;

  -- Pós-ciclo: a cobrança e o pedido de nota nascem juntos, na última terapia.
  -- O repasse segue o fluxo já existente (nota recebida e conferida).
  IF v_cycle.payment_timing = 'pos_ciclo' THEN
    PERFORM public.issue_pos_ciclo_charge(p_cycle_id);
  ELSIF v_cycle.payment_status <> 'pago'::public.payment_status THEN
    RETURN NULL;
  END IF;

  v_closure_id := public._close_cycle_financially_impl(
    p_cycle_id,
    'none'::public.pause_type,
    'Fechamento automático: todas as terapias realizadas',
    NULL
  );

  SELECT p.full_name INTO v_patient_name FROM public.patients p WHERE p.id = v_cycle.patient_id;

  IF v_cycle.assigned_professional_id IS NOT NULL THEN
    PERFORM public.notify_professional_user(
      v_cycle.assigned_professional_id,
      'geral'::public.notification_type,
      'Ciclo concluído',
      coalesce(v_patient_name, 'Paciente') || ': todas as terapias do ciclo '
        || v_cycle.cycle_number::text || ' foram realizadas. Envie a NF para liberar seu repasse.',
      jsonb_build_object(
        'cycle_id', p_cycle_id,
        'closure_id', v_closure_id,
        'href', '/profissional/repasses'
      )
    );
  END IF;

  IF v_cycle.payment_timing IS DISTINCT FROM 'pos_ciclo' THEN
    PERFORM public.notify_patient_responsibles(
      v_cycle.patient_id,
      'geral'::public.notification_type,
      'Ciclo concluído',
      'Parabéns! Você concluiu todas as terapias do ciclo ' || v_cycle.cycle_number::text || '.',
      jsonb_build_object(
        'cycle_id', p_cycle_id,
        'href', '/paciente/tratamento'
      )
    );
  END IF;

  RETURN v_closure_id;
END;
$$;

-- Base do repasse quando ainda não há cobrança paga: o total gravado no ciclo
-- (inclui valor social, que não fecha com preço unitário × sessões).
CREATE OR REPLACE FUNCTION public.calculate_financial_closure(
  p_cycle_id uuid,
  p_pause_type public.pause_type DEFAULT 'none'
)
RETURNS TABLE (
  sessions_contracted integer,
  sessions_completed integer,
  gross_cycle_amount_cents integer,
  completed_amount_cents integer,
  remaining_amount_cents integer,
  pp_percentage numeric,
  larsana_percentage numeric,
  pp_release_amount_cents integer,
  larsana_commission_amount_cents integer,
  operational_fee_cents integer,
  family_refund_amount_cents integer,
  larsana_total_cents integer
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_cycle public.care_cycles%ROWTYPE;
  v_pp_pct numeric;
  v_larsana_pct numeric;
  v_completed integer;
  v_assigned_completed integer;
  v_gross integer;
  v_charged integer;
  v_credit integer;
  v_completed_amt integer;
  v_assigned_amt integer;
  v_remaining integer;
  v_pp_release integer;
  v_sub_total integer;
  v_larsana_comm integer;
  v_oper_fee integer := 0;
  v_refund integer := 0;
BEGIN
  SELECT * INTO v_cycle FROM public.care_cycles WHERE id = p_cycle_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Cycle not found: %', p_cycle_id;
  END IF;

  SELECT r.pp_percent, r.larsana_percent
  INTO v_pp_pct, v_larsana_pct
  FROM public.resolve_cycle_split_percentages(p_cycle_id) r;

  v_completed := (
    SELECT count(*)::integer
    FROM public.care_sessions s
    WHERE s.cycle_id = p_cycle_id
      AND s.status = 'realizada'::public.session_status
  );

  v_assigned_completed := public.count_assigned_pp_completed_sessions(p_cycle_id);
  v_sub_total := public.sum_sub_pp_repasses_for_cycle(p_cycle_id);

  SELECT c.amount_cents, coalesce(c.assessment_credit_cents, 0)
  INTO v_charged, v_credit
  FROM public.charges c
  WHERE c.cycle_id = p_cycle_id AND c.payment_status = 'pago'
  ORDER BY c.paid_at DESC NULLS LAST
  LIMIT 1;

  v_gross := coalesce(v_charged + v_credit, v_cycle.total_amount_cents);
  v_completed_amt := least(v_completed * v_cycle.session_unit_price_cents, v_gross);
  v_assigned_amt := least(v_assigned_completed * v_cycle.session_unit_price_cents, v_gross);
  v_remaining := greatest(v_gross - v_completed_amt, 0);

  IF p_pause_type = 'none' THEN
    v_pp_release := round(v_assigned_amt * v_pp_pct / 100)::integer;
    v_larsana_comm := greatest(v_completed_amt - v_pp_release - v_sub_total, 0);
    v_oper_fee := 0;
    v_refund := 0;
  ELSE
    v_pp_release := round(v_assigned_amt * v_pp_pct / 100)::integer;
    v_larsana_comm := greatest(v_completed_amt - v_pp_release - v_sub_total, 0);

    IF p_pause_type = 'justified' OR p_pause_type = 'professional_or_operation_issue' THEN
      v_oper_fee := 0;
      v_refund := v_remaining;
    ELSIF p_pause_type = 'unjustified' THEN
      v_oper_fee := round(v_remaining * 0.20)::integer;
      v_refund := v_remaining - v_oper_fee;
    END IF;
  END IF;

  -- Quem paga no final ainda não adiantou o valor: não há o que devolver.
  IF v_cycle.payment_timing = 'pos_ciclo' AND v_cycle.payment_status <> 'pago' THEN
    v_refund := 0;
  END IF;

  RETURN QUERY SELECT
    v_cycle.session_count,
    v_completed,
    v_gross,
    v_completed_amt,
    v_remaining,
    v_pp_pct,
    v_larsana_pct,
    v_pp_release,
    v_larsana_comm,
    v_oper_fee,
    v_refund,
    v_larsana_comm + v_oper_fee;
END;
$$;

-- ===== 4. Aceite da proposta usa a regra do paciente =====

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

  -- A família não escolhe. Vale o que a administração gravou no paciente.
  v_timing := COALESCE(v_patient.payment_timing, 'pos_ciclo');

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
      patient_level = v_assessment.proposed_patient_level, updated_at = v_now
  WHERE id = v_assessment.patient_id;

  SELECT COALESCE(max(cycle_number), 0) + 1 INTO v_cycle_number
  FROM public.care_cycles WHERE patient_id = v_assessment.patient_id;

  INSERT INTO public.care_cycles (
    patient_id, cycle_number, session_count, assigned_professional_id,
    pricing_version_id, region_id, patient_level, session_unit_price_cents,
    total_amount_cents, status, payment_status, payment_timing
  ) VALUES (
    v_assessment.patient_id, v_cycle_number, v_session_count,
    v_assessment.evaluator_professional_id, v_pricing_version_id, v_patient.region_id,
    v_assessment.proposed_patient_level, COALESCE(v_unit_price, 0), v_total,
    'rascunho', 'pendente', v_timing
  ) RETURNING id INTO v_cycle_id;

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
      format('Pagamento ciclo %s — %s sessões (%sx/semana)', v_cycle_number, v_session_count, p_chosen_weekly_frequency),
      'cycle', v_credit, 'antecipado'
    ) RETURNING id INTO v_charge_id;
  END IF;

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
    'payment_timing', v_timing,
    'assessment_advance_id', v_advance_id
  );
END;
$$;

-- Pagar a cobrança do fim do ciclo não pode reabrir um ciclo já fechado.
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
  v_sessions_before integer;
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
    SELECT count(*) INTO v_sessions_before FROM public.care_sessions WHERE cycle_id = v_cycle.id;

    IF v_cycle.payment_timing = 'pos_ciclo' OR v_sessions_before > 0 OR v_cycle.status = 'fechado_financeiramente' THEN
      UPDATE public.care_cycles
      SET payment_status = 'pago', updated_at = now()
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
    ELSE
      UPDATE public.care_cycles
      SET status = 'ativo', payment_status = 'pago', updated_at = now()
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
          'href', '/paciente/solicitar'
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

-- Lembrete de sessão também para quem já está atendendo e só paga no final.
CREATE OR REPLACE FUNCTION public.process_session_24h_chat_reminders()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row record;
  v_count integer := 0;
BEGIN
  FOR v_row IN
    SELECT cs.id
    FROM public.care_sessions cs
    JOIN public.care_cycles cc ON cc.id = cs.cycle_id
    WHERE cs.status IN ('prevista', 'remarcada')
      AND cs.scheduled_at BETWEEN now() + interval '23 hours' AND now() + interval '25 hours'
      AND cs.session_reminder_chat_sent_at IS NULL
      AND cc.status = 'ativo'
      AND (
        cc.payment_status = 'pago'
        OR cc.payment_timing = 'pos_ciclo'
      )
  LOOP
    PERFORM public.push_session_reminder_to_patient_chat(v_row.id);
    UPDATE public.care_sessions
    SET session_reminder_chat_sent_at = now()
    WHERE id = v_row.id;
    v_count := v_count + 1;
  END LOOP;

  RETURN v_count;
END;
$$;

-- ===== 5. Ciclos já abertos: pagos fora do app, sem cobrança nova =====

UPDATE public.charges c
SET payment_status = 'cancelado', updated_at = now()
WHERE c.charge_kind = 'cycle'
  AND c.payment_status IN ('pendente', 'vencido')
  AND c.cycle_id IN (
    SELECT cc.id
    FROM public.care_cycles cc
    WHERE cc.status IN ('aguardando_pagamento', 'ativo', 'em_pausa', 'em_analise')
  );

UPDATE public.care_cycles
SET
  status = CASE
    WHEN status = 'aguardando_pagamento' THEN 'ativo'::public.cycle_status
    ELSE status
  END,
  payment_status = 'pago',
  payment_timing = 'pos_ciclo',
  started_at = COALESCE(started_at, now()),
  updated_at = now()
WHERE status IN ('aguardando_pagamento', 'ativo', 'em_pausa', 'em_analise')
  AND payment_status <> 'pago';

DO $$
DECLARE
  v_id uuid;
BEGIN
  FOR v_id IN
    SELECT cc.id
    FROM public.care_cycles cc
    WHERE cc.status = 'ativo'
      AND cc.payment_status = 'pago'
      AND NOT EXISTS (
        SELECT 1 FROM public.care_sessions s WHERE s.cycle_id = cc.id
      )
  LOOP
    PERFORM public.ensure_paid_cycle_sessions(v_id);
  END LOOP;
END $$;

-- Aviso de agenda vale para pagamento no começo e no final.
CREATE OR REPLACE FUNCTION public.ensure_cycle_start_scheduling_demand(p_cycle_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_cycle public.care_cycles%ROWTYPE;
  v_patient public.patients%ROWTYPE;
  v_demand_id uuid;
  v_address_id uuid;
  v_pp_user_id uuid;
  v_patient_name text;
  v_reused boolean := false;
BEGIN
  SELECT * INTO v_cycle FROM public.care_cycles WHERE id = p_cycle_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Ciclo não encontrado';
  END IF;

  IF v_cycle.assigned_professional_id IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT id INTO v_demand_id
  FROM public.demands d
  WHERE d.cycle_id = p_cycle_id
    AND d.status = 'alocada'
  ORDER BY d.created_at DESC
  LIMIT 1;

  IF v_demand_id IS NOT NULL THEN
    RETURN v_demand_id;
  END IF;

  SELECT * INTO v_patient FROM public.patients WHERE id = v_cycle.patient_id;

  SELECT pa.id INTO v_address_id
  FROM public.patient_addresses pa
  WHERE pa.patient_id = v_cycle.patient_id
  ORDER BY pa.is_primary DESC, pa.created_at ASC
  LIMIT 1;

  SELECT id INTO v_demand_id
  FROM public.demands d
  WHERE d.patient_id = v_cycle.patient_id
    AND d.status IN ('aberta', 'alocada')
  ORDER BY d.created_at DESC
  LIMIT 1;

  IF v_demand_id IS NOT NULL THEN
    UPDATE public.demands
    SET
      address_id = COALESCE(v_address_id, address_id),
      region_id = COALESCE(v_cycle.region_id, v_patient.region_id),
      status = 'alocada',
      assigned_professional_id = v_cycle.assigned_professional_id,
      demand_type = 'continuidade',
      request_source = 'gestao',
      cycle_id = p_cycle_id,
      updated_at = now()
    WHERE id = v_demand_id;

    v_reused := true;
  ELSE
    BEGIN
      INSERT INTO public.demands (
        patient_id,
        address_id,
        region_id,
        status,
        assigned_professional_id,
        demand_type,
        request_source,
        cycle_id
      ) VALUES (
        v_cycle.patient_id,
        v_address_id,
        COALESCE(v_cycle.region_id, v_patient.region_id),
        'alocada',
        v_cycle.assigned_professional_id,
        'continuidade',
        'gestao',
        p_cycle_id
      )
      RETURNING id INTO v_demand_id;
    EXCEPTION
      WHEN unique_violation THEN
        SELECT id INTO v_demand_id
        FROM public.demands d
        WHERE d.patient_id = v_cycle.patient_id
          AND d.status IN ('aberta', 'alocada')
        ORDER BY d.created_at DESC
        LIMIT 1;

        IF v_demand_id IS NULL THEN
          RAISE;
        END IF;

        UPDATE public.demands
        SET
          address_id = COALESCE(v_address_id, address_id),
          region_id = COALESCE(v_cycle.region_id, v_patient.region_id),
          status = 'alocada',
          assigned_professional_id = v_cycle.assigned_professional_id,
          demand_type = 'continuidade',
          request_source = 'gestao',
          cycle_id = p_cycle_id,
          updated_at = now()
        WHERE id = v_demand_id;

        v_reused := true;
    END;
  END IF;

  SELECT p.full_name INTO v_patient_name FROM public.patients p WHERE p.id = v_cycle.patient_id;

  SELECT pr.user_id INTO v_pp_user_id
  FROM public.professionals pr
  WHERE pr.id = v_cycle.assigned_professional_id;

  IF v_pp_user_id IS NOT NULL THEN
    INSERT INTO public.notifications (user_id, type, title, body, payload)
    VALUES (
      v_pp_user_id,
      'agendamento'::public.notification_type,
      'Envie horários da primeira terapia',
      coalesce(v_patient_name, 'Paciente')
        || ': o ciclo foi liberado. Envie opções de horário para a primeira sessão.',
      jsonb_build_object(
        'patient_id', v_cycle.patient_id,
        'cycle_id', p_cycle_id,
        'demand_id', v_demand_id,
        'reused_demand', v_reused,
        'href', '/profissional/demandas/' || v_demand_id::text || '/agendar'
      )
    );
  END IF;

  RETURN v_demand_id;
END;
$$;

