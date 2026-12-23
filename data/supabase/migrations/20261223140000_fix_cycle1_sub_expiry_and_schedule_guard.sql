-- LarsanaCare:
-- 1. Corrige accept_assessment_proposal para promover o ciclo rascunho da avaliação
--    como Ciclo #1 (evitando nascer como Ciclo #2 com 8 sessões novas em vez de 7).
-- 2. Corrige pp_request_reschedule (não cria oferta SUB para sessão já vencida ou <30min)
--    e revert_unclaimed_substitute_sessions (envia aviso no chat SARA quando oferta SUB expira).
-- 3. Trava pp_register_fixed_cycle_schedule para não reenviar/duplicar horários já definidos.
-- Migration: 20261223140000_fix_cycle1_sub_expiry_and_schedule_guard

-- =========================================================================
-- 1. accept_assessment_proposal: reaproveita ciclo rascunho da avaliação como Ciclo #1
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

  -- Se existe um ciclo 'rascunho' criado só para alojar a sessão de avaliação,
  -- promove esse rascunho para o Ciclo #1 real em vez de somar +1 e criar Ciclo #2.
  SELECT cc.* INTO v_draft_cycle
  FROM public.care_cycles cc
  WHERE cc.patient_id = v_assessment.patient_id
    AND cc.status = 'rascunho'::public.cycle_status
    AND NOT EXISTS (
      SELECT 1 FROM public.care_sessions cs
      WHERE cs.cycle_id = cc.id
        AND cs.is_assessment_session = false
    )
  ORDER BY cc.cycle_number ASC
  LIMIT 1
  FOR UPDATE;

  IF FOUND THEN
    v_cycle_id := v_draft_cycle.id;
    v_cycle_number := v_draft_cycle.cycle_number;

    UPDATE public.care_cycles
    SET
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

    -- Garante que a sessão de avaliação do rascunho esteja marcada como sessão 1 realizada
    UPDATE public.care_sessions
    SET
      session_number = 1,
      status = 'realizada'::public.session_status,
      professional_id = COALESCE(professional_id, v_assessment.evaluator_professional_id),
      updated_at = v_now
    WHERE cycle_id = v_cycle_id
      AND is_assessment_session = true;
  ELSE
    SELECT COALESCE(max(cycle_number), 0) + 1 INTO v_cycle_number
    FROM public.care_cycles WHERE patient_id = v_assessment.patient_id;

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
      format('Pagamento ciclo %s — %s sessões (%sx/semana)', v_cycle_number, v_session_count, p_chosen_weekly_frequency),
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
-- 2. pp_request_reschedule: se faltam <= 30 min ou horário já passou,
--    pula a oferta de substituto (que expiraria na hora) e envia proposta de remarcação.
-- =========================================================================
CREATE OR REPLACE FUNCTION public.pp_request_reschedule(
  p_session_id uuid,
  p_new_scheduled_at timestamptz
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_pp_id uuid;
  v_session public.care_sessions%ROWTYPE;
  v_cycle public.care_cycles%ROWTYPE;
  v_settings public.platform_operational_settings%ROWTYPE;
  v_hours numeric;
  v_proposal_id uuid;
  v_request_id uuid;
  v_patient_name text;
  v_deadline timestamptz;
  v_window_type text;
BEGIN
  SELECT p.id INTO v_pp_id FROM public.professionals p WHERE p.user_id = auth.uid();
  IF v_pp_id IS NULL THEN
    RAISE EXCEPTION 'Profissional não encontrado';
  END IF;

  SELECT * INTO v_settings FROM public.get_operational_settings();
  IF NOT FOUND THEN
    v_settings.cancellation_min_hours_notice := 12;
    v_settings.reschedule_max_days_ahead := 14;
  END IF;

  SELECT * INTO v_session FROM public.care_sessions WHERE id = p_session_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Sessão não encontrada';
  END IF;
  IF v_session.professional_id <> v_pp_id AND NOT public.is_staff() THEN
    RAISE EXCEPTION 'Sem permissão';
  END IF;
  IF v_session.status NOT IN ('prevista', 'remarcada') THEN
    RAISE EXCEPTION 'Sessão não pode ser remarcada neste status';
  END IF;

  SELECT * INTO v_cycle FROM public.care_cycles WHERE id = v_session.cycle_id;
  v_hours := extract(epoch FROM (v_session.scheduled_at - now())) / 3600.0;
  v_deadline := GREATEST(v_session.scheduled_at, now()) + (v_settings.reschedule_max_days_ahead || ' days')::interval;

  -- Dentro do prazo normal OU quando já faltam <= 30 min / horário passou (substituto inviável):
  -- envia diretamente a proposta de remarcação ao paciente.
  IF v_hours >= v_settings.cancellation_min_hours_notice OR v_hours <= 0.5 THEN
    v_window_type := CASE
      WHEN v_hours >= v_settings.cancellation_min_hours_notice THEN 'on_time'
      ELSE 'late'
    END;

    INSERT INTO public.scheduling_proposals (
      patient_id,
      professional_id,
      cycle_id,
      session_id,
      proposal_type,
      status,
      expires_at
    ) VALUES (
      v_cycle.patient_id,
      v_pp_id,
      v_cycle.id,
      p_session_id,
      'remarcacao',
      'pendente',
      v_deadline
    )
    RETURNING id INTO v_proposal_id;

    INSERT INTO public.scheduling_proposal_slots (proposal_id, starts_at, ends_at, sort_order)
    VALUES (
      v_proposal_id,
      p_new_scheduled_at,
      p_new_scheduled_at + interval '1 hour',
      1
    );

    INSERT INTO public.session_reschedule_requests (
      session_id,
      cycle_id,
      patient_id,
      responsible_professional_id,
      initiated_by,
      window_type,
      status,
      original_scheduled_at,
      proposed_scheduled_at,
      reschedule_deadline,
      scheduling_proposal_id,
      created_by
    ) VALUES (
      p_session_id,
      v_cycle.id,
      v_cycle.patient_id,
      v_pp_id,
      'pp',
      v_window_type,
      'pending_patient',
      v_session.scheduled_at,
      p_new_scheduled_at,
      v_deadline,
      v_proposal_id,
      auth.uid()
    )
    RETURNING id INTO v_request_id;

    PERFORM public.push_scheduling_proposal_to_patient_chat(v_cycle.patient_id, v_proposal_id);
    SELECT p.full_name INTO v_patient_name FROM public.patients p WHERE p.id = v_cycle.patient_id;
    PERFORM public.notify_patient_responsibles(
      v_cycle.patient_id,
      'remarcacao_pendente_aceite'::public.notification_type,
      'Confirme a remarcação',
      coalesce(v_patient_name, 'Paciente') || ': seu profissional propôs remarcar o atendimento para '
        || to_char(p_new_scheduled_at AT TIME ZONE 'America/Sao_Paulo', 'DD/MM/YYYY HH24:MI') || '.',
      jsonb_build_object(
        'session_id', p_session_id,
        'proposal_id', v_proposal_id,
        'request_id', v_request_id,
        'href', '/paciente/chat?proposal=' || v_proposal_id::text
      )
    );

    RETURN jsonb_build_object(
      'flow', 'patient_acceptance',
      'proposal_id', v_proposal_id,
      'request_id', v_request_id,
      'status', 'pending_patient'
    );
  END IF;

  INSERT INTO public.session_reschedule_requests (
    session_id,
    cycle_id,
    patient_id,
    responsible_professional_id,
    initiated_by,
    window_type,
    status,
    original_scheduled_at,
    proposed_scheduled_at,
    reschedule_deadline,
    created_by
  ) VALUES (
    p_session_id,
    v_cycle.id,
    v_cycle.patient_id,
    v_pp_id,
    'pp',
    'late',
    'sub_offered',
    v_session.scheduled_at,
    v_session.scheduled_at,
    v_deadline,
    auth.uid()
  )
  RETURNING id INTO v_request_id;

  SELECT p.full_name INTO v_patient_name FROM public.patients p WHERE p.id = v_cycle.patient_id;
  PERFORM public.push_sub_offer_to_patient_chat(v_request_id, 'pp_late');
  PERFORM public.notify_patient_responsibles(
    v_cycle.patient_id,
    'sub_oferta'::public.notification_type,
    'Substituto disponível?',
    coalesce(v_patient_name, 'Paciente') || ': seu profissional não pode atender neste horário. Deseja um substituto no mesmo horário?',
    jsonb_build_object(
      'session_id', p_session_id,
      'request_id', v_request_id,
      'href', '/paciente/chat?request=' || v_request_id::text
    )
  );

  RETURN jsonb_build_object(
    'flow', 'sub_offer',
    'request_id', v_request_id,
    'status', 'sub_offered'
  );
END;
$$;

-- =========================================================================
-- 3. revert_unclaimed_substitute_sessions: avisa chat SARA e PP quando oferta SUB expira
-- =========================================================================
CREATE OR REPLACE FUNCTION public.revert_unclaimed_substitute_sessions()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row record;
  v_owner uuid;
  v_owner_name text;
  v_scheduled_label text;
  v_count integer := 0;
BEGIN
  FOR v_row IN
    SELECT
      d.id AS demand_id,
      srr.id AS request_id,
      srr.session_id,
      srr.patient_id,
      srr.responsible_professional_id,
      srr.original_professional_id,
      srr.original_scheduled_at
    FROM public.demands d
    JOIN public.session_reschedule_requests srr ON srr.id = d.reschedule_request_id
    JOIN public.care_sessions cs ON cs.id = d.session_id
    WHERE d.demand_type = 'substituicao'
      AND d.status = 'aberta'
      AND srr.status = 'sub_accepted'
      AND cs.scheduled_at IS NOT NULL
      AND cs.scheduled_at <= now()
    ORDER BY d.id
    FOR UPDATE OF d SKIP LOCKED
  LOOP
    v_owner := coalesce(v_row.original_professional_id, v_row.responsible_professional_id);
    UPDATE public.care_sessions
    SET professional_id = v_owner, updated_at = now()
    WHERE id = v_row.session_id
      AND professional_id IS DISTINCT FROM v_owner;

    UPDATE public.demands
    SET status = 'cancelada', updated_at = now()
    WHERE id = v_row.demand_id
      AND status = 'aberta';

    UPDATE public.session_reschedule_requests
    SET status = 'expired', substitute_professional_id = NULL, updated_at = now()
    WHERE id = v_row.request_id
      AND status = 'sub_accepted';

    SELECT p.full_name INTO v_owner_name
    FROM public.professionals p
    WHERE p.id = v_owner;

    v_scheduled_label := to_char(
      v_row.original_scheduled_at AT TIME ZONE 'America/Sao_Paulo',
      'DD/MM/YYYY "às" HH24:MI'
    );

    PERFORM public.push_substitute_notice_to_patient_chat(
      v_row.patient_id,
      v_row.request_id,
      v_row.session_id,
      format(
        'Ninguém assumiu o atendimento de %s. Ele volta para %s.',
        v_scheduled_label,
        coalesce(v_owner_name, 'o profissional responsável')
      ),
      'sub_unclaimed'
    );

    PERFORM public.notify_professional_user(
      v_owner,
      'sub_recusado'::public.notification_type,
      'Substituição não assumida',
      'Ninguém assumiu o atendimento de ' || v_scheduled_label || '. Ele continua com você.',
      jsonb_build_object(
        'session_id', v_row.session_id,
        'request_id', v_row.request_id,
        'href', '/profissional/agenda'
      )
    );

    v_count := v_count + 1;
  END LOOP;

  FOR v_row IN
    SELECT
      srr.id,
      srr.session_id,
      srr.patient_id,
      srr.responsible_professional_id,
      srr.original_professional_id,
      srr.original_scheduled_at
    FROM public.session_reschedule_requests srr
    JOIN public.care_sessions cs ON cs.id = srr.session_id
    WHERE srr.status = 'sub_offered'
      AND cs.scheduled_at IS NOT NULL
      AND cs.scheduled_at <= now()
    FOR UPDATE OF srr SKIP LOCKED
  LOOP
    v_owner := coalesce(v_row.original_professional_id, v_row.responsible_professional_id);
    UPDATE public.care_sessions
    SET professional_id = v_owner, updated_at = now()
    WHERE id = v_row.session_id
      AND professional_id IS DISTINCT FROM v_owner;

    UPDATE public.demands
    SET status = 'cancelada', updated_at = now()
    WHERE reschedule_request_id = v_row.id
      AND demand_type = 'substituicao'
      AND status = 'aberta';

    UPDATE public.session_reschedule_requests
    SET status = 'expired', updated_at = now()
    WHERE id = v_row.id
      AND status = 'sub_offered';

    SELECT p.full_name INTO v_owner_name
    FROM public.professionals p
    WHERE p.id = v_owner;

    v_scheduled_label := to_char(
      v_row.original_scheduled_at AT TIME ZONE 'America/Sao_Paulo',
      'DD/MM/YYYY "às" HH24:MI'
    );

    PERFORM public.push_substitute_notice_to_patient_chat(
      v_row.patient_id,
      v_row.id,
      v_row.session_id,
      format(
        'O prazo para escolher um substituto no atendimento de %s encerrou. %s enviará novas opções de horário para remarcação.',
        v_scheduled_label,
        coalesce(v_owner_name, 'Seu profissional responsável')
      ),
      'sub_offer_expired'
    );

    PERFORM public.notify_professional_user(
      v_owner,
      'sub_recusado'::public.notification_type,
      'Oferta de substituto expirada',
      'O horário de ' || v_scheduled_label || ' passou sem resposta do paciente. Envie uma nova opção de remarcação pela agenda.',
      jsonb_build_object(
        'session_id', v_row.session_id,
        'request_id', v_row.id,
        'href', '/profissional/agenda'
      )
    );

    v_count := v_count + 1;
  END LOOP;

  RETURN v_count;
END;
$$;

-- =========================================================================
-- 4. pp_register_fixed_cycle_schedule: bloqueia reenvio se horários já existem
-- =========================================================================
CREATE OR REPLACE FUNCTION public.pp_register_fixed_cycle_schedule(
  p_demand_id uuid,
  p_slots jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_demand public.demands%ROWTYPE;
  v_cycle public.care_cycles%ROWTYPE;
  v_pp uuid;
  v_freq integer;
  v_slot_count integer;
  v_slots timestamptz[];
  v_session record;
  v_index integer := 0;
  v_slot timestamptz;
  v_week integer;
  v_scheduled integer := 0;
  v_thread_id uuid;
  v_user_id uuid;
  v_summary text := '';
  v_local timestamp;
  v_label text;
BEGIN
  v_pp := public.current_professional_id();
  SELECT * INTO v_demand FROM public.demands WHERE id = p_demand_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Demanda não encontrada';
  END IF;
  IF v_demand.demand_type IS DISTINCT FROM 'continuidade' THEN
    RAISE EXCEPTION 'Horário fixo vale só para o ciclo pago';
  END IF;
  IF v_pp IS NULL OR v_demand.assigned_professional_id IS DISTINCT FROM v_pp THEN
    RAISE EXCEPTION 'Acesso negado';
  END IF;
  IF v_demand.cycle_id IS NULL THEN
    RAISE EXCEPTION 'Ciclo não vinculado à demanda';
  END IF;

  SELECT * INTO v_cycle FROM public.care_cycles WHERE id = v_demand.cycle_id;

  IF NOT EXISTS (
    SELECT 1
    FROM public.care_sessions
    WHERE cycle_id = v_cycle.id
      AND is_assessment_session = false
      AND scheduled_at IS NULL
  ) THEN
    RAISE EXCEPTION 'Os horários deste ciclo já foram definidos na agenda.';
  END IF;

  SELECT LEAST(
    3,
    GREATEST(1, ROUND(COALESCE(p.suggested_weekly_frequency, 2))::integer)
  ) INTO v_freq
  FROM public.patients p
  WHERE p.id = v_cycle.patient_id;

  IF v_freq IS NULL THEN
    v_freq := 2;
  END IF;

  SELECT coalesce(array_agg(parsed.starts_at ORDER BY parsed.ord), ARRAY[]::timestamptz[])
  INTO v_slots
  FROM (
    SELECT
      row_number() OVER (ORDER BY (value->>'starts_at')::timestamptz) - 1 AS ord,
      (value->>'starts_at')::timestamptz AS starts_at
    FROM jsonb_array_elements(
      CASE WHEN jsonb_typeof(p_slots) = 'array' THEN p_slots ELSE '[]'::jsonb END
    )
  ) parsed;

  v_slot_count := coalesce(array_length(v_slots, 1), 0);
  IF v_slot_count <> v_freq THEN
    RAISE EXCEPTION 'Selecione exatamente % horário(s) fixo(s)', v_freq;
  END IF;

  FOR v_session IN
    SELECT id, session_number
    FROM public.care_sessions
    WHERE cycle_id = v_cycle.id
      AND is_assessment_session = false
      AND scheduled_at IS NULL
    ORDER BY session_number
  LOOP
    v_slot := v_slots[(v_index % v_freq) + 1];
    v_week := v_index / v_freq;
    UPDATE public.care_sessions
    SET scheduled_at = v_slot + make_interval(weeks => v_week),
        status = 'prevista'::public.session_status,
        professional_id = v_pp,
        updated_at = now()
    WHERE id = v_session.id;
    v_index := v_index + 1;
    v_scheduled := v_scheduled + 1;
  END LOOP;

  FOREACH v_slot IN ARRAY v_slots
  LOOP
    v_local := v_slot AT TIME ZONE 'America/Sao_Paulo';
    v_label := CASE extract(dow FROM v_local)::integer
      WHEN 0 THEN 'domingo'
      WHEN 1 THEN 'segunda-feira'
      WHEN 2 THEN 'terça-feira'
      WHEN 3 THEN 'quarta-feira'
      WHEN 4 THEN 'quinta-feira'
      WHEN 5 THEN 'sexta-feira'
      ELSE 'sábado'
    END || ' às ' || to_char(v_local, 'HH24"h"MI');
    v_summary := v_summary || CASE WHEN v_summary = '' THEN '' ELSE ' e ' END || v_label;
  END LOOP;

  SELECT pr.user_id INTO v_user_id
  FROM public.patient_responsibles pr
  WHERE pr.patient_id = v_cycle.patient_id
  ORDER BY pr.is_primary DESC
  LIMIT 1;

  IF v_user_id IS NOT NULL THEN
    SELECT id INTO v_thread_id
    FROM public.patient_chat_threads
    WHERE patient_id = v_cycle.patient_id AND user_id = v_user_id
    LIMIT 1;

    IF v_thread_id IS NULL THEN
      INSERT INTO public.patient_chat_threads (patient_id, user_id)
      VALUES (v_cycle.patient_id, v_user_id)
      RETURNING id INTO v_thread_id;
    END IF;

    INSERT INTO public.patient_chat_messages (thread_id, sender_role, template_code, body)
    VALUES (
      v_thread_id,
      'sara',
      'ciclo_horario_fixo',
      'Confirmamos o início do seu ciclo de atendimentos, '
        || v_freq::text || ' vez(es) por semana: ' || v_summary
        || '. Esses horários ficam fixos até o fim do ciclo.'
    );
  END IF;

  PERFORM public.notify_patient_responsibles(
    v_cycle.patient_id,
    'geral'::public.notification_type,
    'Horários do ciclo confirmados',
    'Seu profissional parceiro definiu os horários fixos: ' || v_summary || '.',
    jsonb_build_object('cycle_id', v_cycle.id, 'href', '/paciente/tratamento')
  );

  RETURN jsonb_build_object('scheduled', v_scheduled, 'weekly_frequency', v_freq);
END;
$$;
