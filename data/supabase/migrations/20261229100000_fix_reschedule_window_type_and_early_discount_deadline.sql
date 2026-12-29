-- =============================================================================
-- 2026-12-29:
-- 1. Corrige erro de tipo em pp_request_reschedule:
--    "column window_type is of type reschedule_window_type but expression is of type text"
-- 2. Limita o desconto de 5% no pagamento antecipado APENAS até o início da 1ª terapia
--    (depois da 1ª terapia iniciada, paciente ainda pode pagar durante o ciclo pelo valor
--    integral, ou no final do ciclo com vencimento em 7 dias úteis).
-- 3. Atualiza issue_pos_ciclo_charge para vencer em 7 dias úteis (add_business_days_from_date)
--    e cancelar eventual cobrança antecipada expirada/não sincronizada antes de emitir a final.
-- 4. Inclui public.notifications na publicação supabase_realtime para alertas sonoros em tempo real.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Fix pp_request_reschedule (v_window_type: text -> public.reschedule_window_type)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.pp_request_reschedule(
  p_session_id uuid,
  p_new_scheduled_at timestamp with time zone
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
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
  v_window_type public.reschedule_window_type;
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
      WHEN v_hours >= v_settings.cancellation_min_hours_notice THEN 'on_time'::public.reschedule_window_type
      ELSE 'late'::public.reschedule_window_type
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
    'late'::public.reschedule_window_type,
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
$function$;

-- -----------------------------------------------------------------------------
-- 2. Helper: indica se a 1ª terapia (não-avaliação) do ciclo já foi iniciada
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.cycle_has_first_therapy_started(p_cycle_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.care_sessions cs
    WHERE cs.cycle_id = p_cycle_id
      AND cs.is_assessment_session = false
      AND (
        cs.check_in_at IS NOT NULL
        OR cs.status IN (
          'realizada'::public.session_status,
          'falta'::public.session_status,
          'cancelada_sem_justificativa'::public.session_status
        )
      )
  );
$function$;

GRANT EXECUTE ON FUNCTION public.cycle_has_first_therapy_started(uuid) TO authenticated;

-- -----------------------------------------------------------------------------
-- 3. Trigger: ao iniciar a 1ª terapia em ciclo pos_ciclo, cancela cobrança
--    antecipada com desconto que já esteja expirada ou nunca sincronizada no Asaas
--    (preserva cobrança pendente do mesmo dia já criada no Asaas para evitar race de webhook)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.cancel_stale_early_discount_charge_on_first_therapy()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.is_assessment_session = false
     AND (
       NEW.check_in_at IS NOT NULL
       OR NEW.status IN (
         'realizada'::public.session_status,
         'falta'::public.session_status,
         'cancelada_sem_justificativa'::public.session_status
       )
     ) THEN
    UPDATE public.charges c
    SET
      payment_status = 'cancelado'::public.payment_status,
      updated_at = now()
    FROM public.care_cycles cc
    WHERE c.cycle_id = NEW.cycle_id
      AND cc.id = c.cycle_id
      AND cc.payment_timing = 'pos_ciclo'::public.cycle_payment_timing
      AND cc.payment_status <> 'pago'::public.payment_status
      AND c.charge_kind = 'cycle'::public.charge_kind
      AND c.payment_timing = 'antecipado'::public.cycle_payment_timing
      AND c.payment_status IN ('pendente'::public.payment_status, 'vencido'::public.payment_status)
      AND (
        c.payment_status = 'vencido'::public.payment_status
        OR c.due_date < current_date
        OR c.asaas_payment_id IS NULL
      );
  END IF;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_cancel_stale_early_discount_charge_on_first_therapy ON public.care_sessions;
CREATE TRIGGER trg_cancel_stale_early_discount_charge_on_first_therapy
  AFTER UPDATE OF check_in_at, status ON public.care_sessions
  FOR EACH ROW
  EXECUTE FUNCTION public.cancel_stale_early_discount_charge_on_first_therapy();

-- -----------------------------------------------------------------------------
-- 4. patient_pay_active_cycle_early:
--    - 5% de desconto SOMENTE antes de iniciar a 1ª terapia do ciclo
--    - Após a 1ª terapia iniciada, permite pagar durante o ciclo pelo valor integral
--      (sem desconto de 5%, mantendo o abatimento da taxa de avaliação no Ciclo #1)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.patient_pay_active_cycle_early(p_cycle_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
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
  v_first_therapy_started boolean;
  v_discount_eligible boolean;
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
    RAISE EXCEPTION 'Este ciclo não está disponível para pagamento';
  END IF;

  v_first_therapy_started := public.cycle_has_first_therapy_started(p_cycle_id);

  -- Se a 1ª terapia já começou, invalida eventual cobrança antecipada (com 5%) expirada ou não sincronizada
  IF v_first_therapy_started THEN
    UPDATE public.charges c
    SET
      payment_status = 'cancelado'::public.payment_status,
      updated_at = now()
    WHERE c.cycle_id = p_cycle_id
      AND c.charge_kind = 'cycle'::public.charge_kind
      AND c.payment_timing = 'antecipado'::public.cycle_payment_timing
      AND c.payment_status IN ('pendente'::public.payment_status, 'vencido'::public.payment_status)
      AND (
        c.payment_status = 'vencido'::public.payment_status
        OR c.due_date < current_date
        OR c.asaas_payment_id IS NULL
      );
  END IF;

  -- Idempotente: se já existe cobrança ativa (pendente/vencida) válida para este ciclo, retorna ela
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
      'discount_eligible', NOT v_first_therapy_started,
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
  v_discount_eligible := NOT v_first_therapy_started
    AND NOT COALESCE(v_patient.is_valor_social, false)
    AND COALESCE(v_settings.early_cycle_discount_pct, 0) > 0;

  IF v_discount_eligible THEN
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
        format('Pagamento ciclo %s (durante o ciclo)', v_cycle.cycle_number)
    END,
    'cycle',
    v_credit,
    CASE
      WHEN v_discount > 0 THEN 'antecipado'::public.cycle_payment_timing
      ELSE 'pos_ciclo'::public.cycle_payment_timing
    END
  )
  RETURNING id INTO v_charge_id;

  RETURN jsonb_build_object(
    'charge_id', v_charge_id,
    'cycle_id', p_cycle_id,
    'amount_cents', v_amount,
    'assessment_credit_cents', v_credit,
    'early_discount_cents', v_discount,
    'discount_eligible', v_discount_eligible,
    'already_existed', false
  );
END;
$function$;

-- -----------------------------------------------------------------------------
-- 5. issue_pos_ciclo_charge:
--    - Vencimento em 7 DIAS ÚTEIS via add_business_days_from_date(current_date, 7)
--    - Cancela eventual cobrança antecipada (5% OFF) expirada/não paga antes de
--      gerar a cobrança integral do fim do ciclo
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.issue_pos_ciclo_charge(p_cycle_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_cycle public.care_cycles%ROWTYPE;
  v_patient public.patients%ROWTYPE;
  v_settings public.platform_settings%ROWTYPE;
  v_charge_id uuid;
  v_credit integer := 0;
  v_amount integer;
  v_due_date date;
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

  -- Cancela cobrança antecipada (5% OFF) expirada/não sincronizada que ficou em aberto no início do ciclo
  UPDATE public.charges c
  SET
    payment_status = 'cancelado'::public.payment_status,
    updated_at = now()
  WHERE c.cycle_id = p_cycle_id
    AND c.charge_kind = 'cycle'::public.charge_kind
    AND c.payment_timing = 'antecipado'::public.cycle_payment_timing
    AND c.payment_status IN ('pendente'::public.payment_status, 'vencido'::public.payment_status)
    AND (
      c.payment_status = 'vencido'::public.payment_status
      OR c.due_date < current_date
      OR c.asaas_payment_id IS NULL
    );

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
  v_due_date := public.add_business_days_from_date(current_date, 7);

  INSERT INTO public.charges (
    patient_id, cycle_id, amount_cents, payment_method,
    payment_status, due_date, description, charge_kind, assessment_credit_cents, payment_timing
  ) VALUES (
    v_cycle.patient_id,
    v_cycle.id,
    v_amount,
    'PIX',
    'pendente',
    v_due_date,
    format('Pagamento ciclo %s — vencimento em 7 dias úteis', v_cycle.cycle_number),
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
      || ' terminaram. O pagamento vence em 7 dias úteis.',
    jsonb_build_object(
      'cycle_id', p_cycle_id,
      'charge_id', v_charge_id,
      'href', '/paciente/pagamentos'
    )
  );

  RETURN v_charge_id;
END;
$function$;

-- -----------------------------------------------------------------------------
-- 6. Habilita Supabase Realtime em public.notifications (protegida por RLS user_id = auth.uid())
-- -----------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime')
     AND NOT EXISTS (
       SELECT 1
       FROM pg_publication_tables
       WHERE pubname = 'supabase_realtime'
         AND schemaname = 'public'
         AND tablename = 'notifications'
     ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
  END IF;
END $$;
