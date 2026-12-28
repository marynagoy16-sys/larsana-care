-- LarsanaCare:
-- 1. Remove overloads legados de accept_assessment_proposal (sem fix de rascunho -> Ciclo #1).
-- 2. Blinda ensure_assessment_agenda_session para reutilizar qualquer rascunho de avaliação
--    do paciente (mesmo em troca de avaliador ou nova avaliação), evitando rascunho #2.
-- 3. Blinda accept_assessment_proposal para consolidar eventuais rascunhos órfãos e garantir
--    Ciclo #1 + is_first_month_capture = true quando o paciente ainda não possui ciclo real.
-- 4. Saneia pacientes antigos que ficaram com [1:rascunho, 2:ativo/em_pausa] (ex.: Itailde,
--    Davi e Eduardo Teste), migrando vínculos, removendo o rascunho órfão e renumerando o
--    primeiro ciclo real para Ciclo #1 com is_first_month_capture = true.
-- Migration: 20261228110000_fix_cycle1_draft_cleanup_and_hardening

-- =========================================================================
-- 1. Remover overloads legados de accept_assessment_proposal
-- =========================================================================
DROP FUNCTION IF EXISTS public.accept_assessment_proposal(uuid, public.family_response, integer);
DROP FUNCTION IF EXISTS public.accept_assessment_proposal(uuid, public.family_response, integer, public.cycle_payment_timing);

-- =========================================================================
-- 2. ensure_assessment_agenda_session: nunca acumular rascunhos para o mesmo paciente
-- =========================================================================
CREATE OR REPLACE FUNCTION public.ensure_assessment_agenda_session(
  p_patient_id uuid,
  p_professional_id uuid,
  p_scheduled_at timestamptz,
  p_proposal_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_patient public.patients%ROWTYPE;
  v_cycle public.care_cycles%ROWTYPE;
  v_cycle_id uuid;
  v_session_id uuid;
  v_pricing_version_id uuid;
  v_unit_price integer;
  v_cycle_number integer;
  v_patient_level public.patient_level;
  v_has_draft boolean := false;
BEGIN
  SELECT * INTO v_patient FROM public.patients WHERE id = p_patient_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Paciente não encontrado';
  END IF;

  v_patient_level := COALESCE(v_patient.patient_level, 'N1'::public.patient_level);

  -- 1) Tenta ciclo em andamento já atribuído ao mesmo profissional
  SELECT cc.* INTO v_cycle
  FROM public.care_cycles cc
  WHERE cc.patient_id = p_patient_id
    AND cc.assigned_professional_id = p_professional_id
    AND cc.status IN ('ativo', 'aguardando_pagamento')
  ORDER BY cc.cycle_number DESC
  LIMIT 1;

  IF FOUND THEN
    v_cycle_id := v_cycle.id;
  ELSE
    -- 2) Reaproveita qualquer ciclo rascunho de avaliação do paciente (independente do avaliador anterior)
    SELECT cc.* INTO v_cycle
    FROM public.care_cycles cc
    WHERE cc.patient_id = p_patient_id
      AND cc.status = 'rascunho'::public.cycle_status
      AND NOT EXISTS (
        SELECT 1 FROM public.care_sessions cs
        WHERE cs.cycle_id = cc.id
          AND cs.is_assessment_session = false
      )
      AND NOT EXISTS (SELECT 1 FROM public.charges ch WHERE ch.cycle_id = cc.id)
      AND NOT EXISTS (SELECT 1 FROM public.transfers tr WHERE tr.cycle_id = cc.id)
    ORDER BY cc.cycle_number ASC
    LIMIT 1
    FOR UPDATE;

    v_has_draft := FOUND;

    SELECT id INTO v_pricing_version_id
    FROM public.pricing_matrix_versions
    WHERE is_active = true
    ORDER BY created_at DESC
    LIMIT 1;

    IF v_pricing_version_id IS NULL THEN
      RAISE EXCEPTION 'Matriz de preços vigente não encontrada';
    END IF;

    SELECT e.session_price_cents INTO v_unit_price
    FROM public.pricing_matrix_entries e
    WHERE e.version_id = v_pricing_version_id
      AND e.region_id IS NOT DISTINCT FROM v_patient.region_id
      AND e.patient_level = v_patient_level
    LIMIT 1;

    IF v_unit_price IS NULL THEN
      SELECT e.session_price_cents INTO v_unit_price
      FROM public.pricing_matrix_entries e
      WHERE e.version_id = v_pricing_version_id
        AND e.patient_level = v_patient_level
      LIMIT 1;
    END IF;

    v_unit_price := COALESCE(v_unit_price, 0);

    IF v_has_draft THEN
      v_cycle_id := v_cycle.id;

      UPDATE public.care_cycles
      SET
        assigned_professional_id = p_professional_id,
        pricing_version_id = v_pricing_version_id,
        region_id = v_patient.region_id,
        patient_level = v_patient_level,
        session_unit_price_cents = v_unit_price,
        total_amount_cents = v_unit_price * session_count,
        payment_status = CASE
          WHEN public.patient_has_paid_assessment_fee(p_patient_id) THEN 'pago'::public.payment_status
          ELSE payment_status
        END,
        updated_at = now()
      WHERE id = v_cycle_id;
    ELSE
      SELECT COALESCE(max(cycle_number), 0) + 1 INTO v_cycle_number
      FROM public.care_cycles
      WHERE patient_id = p_patient_id;

      INSERT INTO public.care_cycles (
        patient_id,
        cycle_number,
        session_count,
        assigned_professional_id,
        pricing_version_id,
        region_id,
        patient_level,
        session_unit_price_cents,
        total_amount_cents,
        status,
        payment_status
      ) VALUES (
        p_patient_id,
        v_cycle_number,
        4,
        p_professional_id,
        v_pricing_version_id,
        v_patient.region_id,
        v_patient_level,
        v_unit_price,
        v_unit_price * 4,
        'rascunho',
        CASE
          WHEN public.patient_has_paid_assessment_fee(p_patient_id) THEN 'pago'::public.payment_status
          ELSE 'pendente'::public.payment_status
        END
      )
      RETURNING id INTO v_cycle_id;
    END IF;
  END IF;

  IF p_proposal_id IS NOT NULL THEN
    UPDATE public.scheduling_proposals
    SET cycle_id = v_cycle_id, updated_at = now()
    WHERE id = p_proposal_id;
  END IF;

  SELECT cs.id INTO v_session_id
  FROM public.care_sessions cs
  WHERE cs.cycle_id = v_cycle_id
    AND cs.is_assessment_session = true
  ORDER BY cs.session_number ASC
  LIMIT 1;

  IF v_session_id IS NULL THEN
    SELECT cs.id INTO v_session_id
    FROM public.care_sessions cs
    WHERE cs.cycle_id = v_cycle_id
    ORDER BY cs.session_number ASC
    LIMIT 1;
  END IF;

  IF v_session_id IS NOT NULL THEN
    UPDATE public.care_sessions
    SET
      scheduled_at = p_scheduled_at,
      status = 'prevista'::public.session_status,
      professional_id = p_professional_id,
      is_assessment_session = true,
      updated_at = now()
    WHERE id = v_session_id;
  ELSE
    INSERT INTO public.care_sessions (
      cycle_id,
      session_number,
      status,
      professional_id,
      scheduled_at,
      is_assessment_session
    ) VALUES (
      v_cycle_id,
      1,
      'prevista'::public.session_status,
      p_professional_id,
      p_scheduled_at,
      true
    )
    RETURNING id INTO v_session_id;
  END IF;

  RETURN v_session_id;
END;
$$;

REVOKE ALL ON FUNCTION public.ensure_assessment_agenda_session(uuid, uuid, timestamptz, uuid) FROM PUBLIC;

-- =========================================================================
-- 3. accept_assessment_proposal: blindagem definitiva do Ciclo #1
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

  SELECT EXISTS (
    SELECT 1 FROM public.care_cycles cc
    WHERE cc.patient_id = v_assessment.patient_id
      AND cc.status <> 'rascunho'::public.cycle_status
  ) INTO v_has_real_cycle;

  -- Reaproveita o ciclo 'rascunho' de avaliação (sem cobranças/transferências/terapias)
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

    -- Consolida eventuais rascunhos extras órfãos do mesmo paciente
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

    -- Garante que a sessão de avaliação do rascunho esteja marcada como sessão 1 realizada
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
-- 4. Saneamento dos pacientes antigos com [1:rascunho, 2:ciclo real]
-- =========================================================================
DO $$
DECLARE
  v_pair record;
  v_first_real_session_id uuid;
BEGIN
  FOR v_pair IN
    SELECT
      d.id AS draft_id,
      r.id AS real_id,
      d.patient_id
    FROM public.care_cycles d
    JOIN public.care_cycles r
      ON r.patient_id = d.patient_id
     AND r.cycle_number = 2
     AND r.status <> 'rascunho'::public.cycle_status
    WHERE d.status = 'rascunho'::public.cycle_status
      AND d.cycle_number = 1
      AND NOT EXISTS (
        SELECT 1 FROM public.care_sessions cs
        WHERE cs.cycle_id = d.id AND cs.is_assessment_session = false
      )
      AND NOT EXISTS (SELECT 1 FROM public.charges ch WHERE ch.cycle_id = d.id)
      AND NOT EXISTS (SELECT 1 FROM public.transfers tr WHERE tr.cycle_id = d.id)
      AND NOT EXISTS (SELECT 1 FROM public.pause_events pe WHERE pe.cycle_id = d.id)
      AND NOT EXISTS (SELECT 1 FROM public.medical_records mr WHERE mr.cycle_id = d.id)
      AND NOT EXISTS (SELECT 1 FROM public.assessment_pp_repasses ar WHERE ar.cycle_id = d.id)
      AND NOT EXISTS (SELECT 1 FROM public.cycle_legal_acceptances cla WHERE cla.cycle_id = d.id)
      AND NOT EXISTS (SELECT 1 FROM public.demands dm WHERE dm.cycle_id = d.id)
      AND NOT EXISTS (SELECT 1 FROM public.financial_ledger fl WHERE fl.cycle_id = d.id)
  LOOP
    -- Migra propostas de agendamento (avaliação) do rascunho para o ciclo real
    UPDATE public.scheduling_proposals
    SET cycle_id = v_pair.real_id, updated_at = now()
    WHERE cycle_id = v_pair.draft_id;

    -- Migra eventuais respostas NPS ligadas ao rascunho/sessão de avaliação para o ciclo real
    SELECT cs.id INTO v_first_real_session_id
    FROM public.care_sessions cs
    WHERE cs.cycle_id = v_pair.real_id
    ORDER BY cs.session_number ASC
    LIMIT 1;

    UPDATE public.nps_surveys
    SET
      cycle_id = v_pair.real_id,
      session_id = CASE
        WHEN session_id IN (SELECT id FROM public.care_sessions WHERE cycle_id = v_pair.draft_id)
          THEN v_first_real_session_id
        ELSE session_id
      END
    WHERE cycle_id = v_pair.draft_id
       OR session_id IN (SELECT id FROM public.care_sessions WHERE cycle_id = v_pair.draft_id);

    -- Remove o rascunho órfão (cascade na sessão duplicada do rascunho)
    DELETE FROM public.care_cycles WHERE id = v_pair.draft_id;

    -- Promove o ciclo real #2 para Ciclo #1 + regra de 1º ciclo
    UPDATE public.care_cycles
    SET
      cycle_number = 1,
      is_first_month_capture = true,
      updated_at = now()
    WHERE id = v_pair.real_id;

    -- Ajusta descrição da cobrança se mencionava "ciclo 2"
    UPDATE public.charges
    SET
      description = regexp_replace(description, '^Pagamento ciclo 2\y', 'Pagamento ciclo 1'),
      updated_at = now()
    WHERE cycle_id = v_pair.real_id
      AND description ~ '^Pagamento ciclo 2\y';
  END LOOP;
END;
$$;
