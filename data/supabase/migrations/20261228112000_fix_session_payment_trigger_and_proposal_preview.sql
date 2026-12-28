-- LarsanaCare:
-- 1. Atualiza block_session_without_payment() para não bloquear:
--    - sessões de avaliação (is_assessment_session = true), já cobertas pela taxa de avaliação;
--    - sessões de ciclos pós-ciclo (payment_timing = 'pos_ciclo'), cujo pagamento ocorre ao final.
--    Mantém o bloqueio de realização apenas para terapias de ciclos antecipados ainda não pagos.
-- 2. Inclui payment_timing no retorno de get_patient_proposal_preview(uuid) para a UI exibir
--    corretamente "Aceitar proposta" (pós-ciclo) vs "Aceitar e pagar" (antecipado).
-- Migration: 20261228112000_fix_session_payment_trigger_and_proposal_preview

CREATE OR REPLACE FUNCTION public.block_session_without_payment()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_payment_status public.payment_status;
  v_payment_timing public.cycle_payment_timing;
BEGIN
  IF NEW.status = 'realizada' THEN
    IF COALESCE(NEW.is_assessment_session, false) THEN
      RETURN NEW;
    END IF;

    SELECT c.payment_status, c.payment_timing
    INTO v_payment_status, v_payment_timing
    FROM public.care_cycles c
    WHERE c.id = NEW.cycle_id;

    IF v_payment_timing = 'pos_ciclo'::public.cycle_payment_timing THEN
      RETURN NEW;
    END IF;

    IF v_payment_status IS DISTINCT FROM 'pago' THEN
      RAISE EXCEPTION 'Sessão não pode ser realizada sem pagamento confirmado do ciclo';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_patient_proposal_preview(p_assessment_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_assessment public.initial_assessments%ROWTYPE;
  v_patient_name text;
  v_professional_name text;
  v_region_id uuid;
  v_payment_timing public.cycle_payment_timing;
  v_settings public.platform_settings%ROWTYPE;
  v_options jsonb := '[]'::jsonb;
  v_freq integer;
  v_sessions integer;
  v_total integer;
  v_credit integer := 0;
BEGIN
  SELECT * INTO v_assessment FROM public.initial_assessments WHERE id = p_assessment_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Avaliação não encontrada'; END IF;
  IF NOT (v_assessment.patient_id = ANY (public.current_patient_ids())) THEN
    RAISE EXCEPTION 'Sem permissão';
  END IF;
  IF v_assessment.status NOT IN ('proposta_enviada', 'em_analise') OR v_assessment.family_response IS NOT NULL THEN
    RAISE EXCEPTION 'Não há proposta pendente';
  END IF;

  SELECT p.full_name, p.region_id, COALESCE(p.payment_timing, 'pos_ciclo'::public.cycle_payment_timing)
  INTO v_patient_name, v_region_id, v_payment_timing
  FROM public.patients p
  WHERE p.id = v_assessment.patient_id;

  SELECT pr.full_name INTO v_professional_name
  FROM public.professionals pr WHERE pr.id = v_assessment.evaluator_professional_id;

  SELECT * INTO v_settings FROM public.get_platform_settings();

  IF public.patient_has_paid_assessment_fee(v_assessment.patient_id) THEN
    v_credit := v_settings.assessment_fee_cents;
  END IF;

  FOREACH v_freq IN ARRAY public.proposal_frequency_options(v_assessment.proposed_weekly_frequency)
  LOOP
    v_sessions := public.scale_session_count_for_frequency(
      v_assessment.proposed_session_count,
      v_assessment.proposed_weekly_frequency,
      v_freq
    );
    v_total := public.compute_proposal_total_cents(v_region_id, v_assessment.proposed_patient_level, v_sessions);
    IF v_total IS NOT NULL THEN
      v_options := v_options || jsonb_build_object(
        'weekly_frequency', v_freq,
        'session_count', v_sessions,
        'total_amount_cents', GREATEST(0, v_total - v_credit),
        'gross_amount_cents', v_total,
        'assessment_credit_cents', v_credit,
        'is_recommended', v_freq = v_assessment.proposed_weekly_frequency
      );
    END IF;
  END LOOP;

  RETURN jsonb_build_object(
    'assessment_id', v_assessment.id,
    'patient_id', v_assessment.patient_id,
    'patient_name', v_patient_name,
    'professional_name', v_professional_name,
    'proposed_weekly_frequency', v_assessment.proposed_weekly_frequency,
    'proposed_session_count', v_assessment.proposed_session_count,
    'proposed_patient_level', v_assessment.proposed_patient_level,
    'proposal_sent_at', v_assessment.proposal_sent_at,
    'response_deadline_at', v_assessment.response_deadline_at,
    'status', v_assessment.status,
    'payment_timing', v_payment_timing,
    'options', v_options,
    'early_cycle_discount_pct', v_settings.early_cycle_discount_pct
  );
END;
$$;
