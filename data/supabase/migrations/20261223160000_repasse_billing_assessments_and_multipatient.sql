-- =============================================================================
-- Migration: 20261223160000_repasse_billing_assessments_and_multipatient.sql
--
-- 1. RPCs SECURITY DEFINER para dados de faturamento (Nome, CPF, Endereço e
--    Responsável) na emissão de NF de repasses de avaliação e de ciclos,
--    eliminando falhas de RLS ao consultar `charges` ou pacientes desalocados.
-- 2. RPC `patient_list_assessments` para expor a avaliação clínica na íntegra
--    (com nome do fisioterapeuta, CREFITO, diagnóstico, funcionalidade,
--    doenças/cirurgias prévias, conteúdo clínico e plano proposto) para
--    visualização e download em PDF no portal do paciente.
-- 3. RLS multi-paciente em `demands`, `patient_addresses` e `professionals`.
-- 4. Desbloqueio de `/paciente/solicitar` após avaliação vencida/recusada +
--    "Solicitar novamente" para o mesmo paciente ou para outra pessoa
--    (`patient_create_additional_patient`) com suporte multi-paciente via
--    parâmetro opcional `p_patient_id uuid DEFAULT NULL`.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. Dados de faturamento (NF) para PP — Repasse de Avaliação e Repasse de Ciclo
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.get_pp_assessment_repasse_billing(p_repasse_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_repasse public.assessment_pp_repasses%ROWTYPE;
  v_patient_id uuid;
  v_patient public.patients%ROWTYPE;
  v_address text;
  v_resp_name text;
  v_resp_cpf text;
  v_is_staff boolean := public.is_staff_role(ARRAY['admin'::public.user_role, 'financeiro'::public.user_role, 'gestao'::public.user_role]);
BEGIN
  SELECT * INTO v_repasse
  FROM public.assessment_pp_repasses
  WHERE id = p_repasse_id;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  IF NOT v_is_staff AND v_repasse.professional_id IS DISTINCT FROM public.current_professional_id() THEN
    RAISE EXCEPTION 'Sem permissão para acessar este repasse';
  END IF;

  v_patient_id := v_repasse.patient_id;

  IF v_patient_id IS NULL AND v_repasse.assessment_id IS NOT NULL THEN
    SELECT ia.patient_id INTO v_patient_id
    FROM public.initial_assessments ia
    WHERE ia.id = v_repasse.assessment_id;
  END IF;

  IF v_patient_id IS NULL AND v_repasse.charge_id IS NOT NULL THEN
    SELECT c.patient_id INTO v_patient_id
    FROM public.charges c
    WHERE c.id = v_repasse.charge_id;
  END IF;

  IF v_patient_id IS NULL AND v_repasse.demand_id IS NOT NULL THEN
    SELECT d.patient_id INTO v_patient_id
    FROM public.demands d
    WHERE d.id = v_repasse.demand_id;
  END IF;

  IF v_patient_id IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT * INTO v_patient
  FROM public.patients
  WHERE id = v_patient_id;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  SELECT COALESCE(
    NULLIF(trim(pa.full_address), ''),
    NULLIF(concat_ws(', ', NULLIF(trim(pa.street), ''), NULLIF(trim(pa.number), ''), NULLIF(trim(pa.neighborhood), ''), NULLIF(trim(pa.postal_code), '')), '')
  )
  INTO v_address
  FROM public.patient_addresses pa
  WHERE pa.patient_id = v_patient_id
  ORDER BY pa.is_primary DESC, pa.created_at ASC
  LIMIT 1;

  SELECT NULLIF(trim(pr.full_name), ''), NULLIF(trim(pr.cpf), '')
  INTO v_resp_name, v_resp_cpf
  FROM public.patient_responsibles pr
  WHERE pr.patient_id = v_patient_id
  ORDER BY pr.is_primary DESC, pr.created_at ASC
  LIMIT 1;

  RETURN jsonb_build_object(
    'patient_id', v_patient.id,
    'full_name', v_patient.full_name,
    'cpf', v_patient.cpf,
    'full_address', v_address,
    'responsible_name', v_resp_name,
    'responsible_cpf', v_resp_cpf
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_pp_assessment_repasse_billing(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_pp_transfer_billing(p_transfer_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_transfer public.transfers%ROWTYPE;
  v_patient_id uuid;
  v_patient public.patients%ROWTYPE;
  v_address text;
  v_resp_name text;
  v_resp_cpf text;
  v_is_staff boolean := public.is_staff_role(ARRAY['admin'::public.user_role, 'financeiro'::public.user_role, 'gestao'::public.user_role]);
BEGIN
  SELECT * INTO v_transfer
  FROM public.transfers
  WHERE id = p_transfer_id;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  IF NOT v_is_staff AND v_transfer.professional_id IS DISTINCT FROM public.current_professional_id() THEN
    RAISE EXCEPTION 'Sem permissão para acessar este repasse';
  END IF;

  SELECT cc.patient_id INTO v_patient_id
  FROM public.care_cycles cc
  WHERE cc.id = v_transfer.cycle_id;

  IF v_patient_id IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT * INTO v_patient
  FROM public.patients
  WHERE id = v_patient_id;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  SELECT COALESCE(
    NULLIF(trim(pa.full_address), ''),
    NULLIF(concat_ws(', ', NULLIF(trim(pa.street), ''), NULLIF(trim(pa.number), ''), NULLIF(trim(pa.neighborhood), ''), NULLIF(trim(pa.postal_code), '')), '')
  )
  INTO v_address
  FROM public.patient_addresses pa
  WHERE pa.patient_id = v_patient_id
  ORDER BY pa.is_primary DESC, pa.created_at ASC
  LIMIT 1;

  SELECT NULLIF(trim(pr.full_name), ''), NULLIF(trim(pr.cpf), '')
  INTO v_resp_name, v_resp_cpf
  FROM public.patient_responsibles pr
  WHERE pr.patient_id = v_patient_id
  ORDER BY pr.is_primary DESC, pr.created_at ASC
  LIMIT 1;

  RETURN jsonb_build_object(
    'patient_id', v_patient.id,
    'full_name', v_patient.full_name,
    'cpf', v_patient.cpf,
    'full_address', v_address,
    'responsible_name', v_resp_name,
    'responsible_cpf', v_resp_cpf
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_pp_transfer_billing(uuid) TO authenticated;

-- -----------------------------------------------------------------------------
-- 2. RLS multi-paciente em demands, patient_addresses e professionals
-- -----------------------------------------------------------------------------

DROP POLICY IF EXISTS demands_patient_read ON public.demands;
CREATE POLICY demands_patient_read
ON public.demands
FOR SELECT
USING (
  public.current_user_role() = 'paciente'::public.user_role
  AND patient_id = ANY (public.current_patient_ids())
);

DROP POLICY IF EXISTS patient_addresses_patient_read ON public.patient_addresses;
CREATE POLICY patient_addresses_patient_read
ON public.patient_addresses
FOR SELECT
USING (
  public.current_user_role() = 'paciente'::public.user_role
  AND patient_id = ANY (public.current_patient_ids())
);

DROP POLICY IF EXISTS professionals_patient_care_team_read ON public.professionals;
CREATE POLICY professionals_patient_care_team_read
ON public.professionals
FOR SELECT
USING (
  public.current_user_role() = 'paciente'::public.user_role
  AND (
    id IN (
      SELECT p.allocated_professional_id
      FROM public.patients p
      WHERE p.id = ANY (public.current_patient_ids())
        AND p.allocated_professional_id IS NOT NULL
    )
    OR id IN (
      SELECT c.assigned_professional_id
      FROM public.care_cycles c
      WHERE c.patient_id = ANY (public.current_patient_ids())
        AND c.assigned_professional_id IS NOT NULL
    )
    OR id IN (
      SELECT s.professional_id
      FROM public.care_sessions s
      JOIN public.care_cycles c ON c.id = s.cycle_id
      WHERE c.patient_id = ANY (public.current_patient_ids())
        AND s.professional_id IS NOT NULL
    )
    OR id IN (
      SELECT ia.evaluator_professional_id
      FROM public.initial_assessments ia
      WHERE ia.patient_id = ANY (public.current_patient_ids())
        AND ia.evaluator_professional_id IS NOT NULL
    )
    OR id IN (
      SELECT d.assigned_professional_id
      FROM public.demands d
      WHERE d.patient_id = ANY (public.current_patient_ids())
        AND d.assigned_professional_id IS NOT NULL
    )
  )
);

-- -----------------------------------------------------------------------------
-- 3. Helper para resolver paciente selecionado (multi-paciente)
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.resolve_patient_id_for_user(p_patient_id uuid DEFAULT NULL)
RETURNS uuid
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF p_patient_id IS NOT NULL THEN
    IF NOT (p_patient_id = ANY (public.current_patient_ids())) THEN
      RAISE EXCEPTION 'Paciente não vinculado à sua conta';
    END IF;
    RETURN p_patient_id;
  END IF;

  RETURN public.current_patient_id_for_user();
END;
$$;

GRANT EXECUTE ON FUNCTION public.resolve_patient_id_for_user(uuid) TO authenticated;

-- -----------------------------------------------------------------------------
-- 4. RPC para listar avaliações clínicas completas do paciente (tela + PDF)
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.patient_list_assessments(p_patient_id uuid DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_allowed_ids uuid[];
  v_result jsonb;
BEGIN
  IF public.current_user_role() <> 'paciente'::public.user_role THEN
    RAISE EXCEPTION 'Apenas responsáveis/pacientes podem consultar estas avaliações';
  END IF;

  v_allowed_ids := public.current_patient_ids();
  IF COALESCE(array_length(v_allowed_ids, 1), 0) = 0 THEN
    RETURN '[]'::jsonb;
  END IF;

  IF p_patient_id IS NOT NULL THEN
    IF NOT (p_patient_id = ANY (v_allowed_ids)) THEN
      RAISE EXCEPTION 'Paciente não vinculado à sua conta';
    END IF;
    v_allowed_ids := ARRAY[p_patient_id];
  END IF;

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id', ia.id,
        'patient_id', ia.patient_id,
        'patient_name', p.full_name,
        'patient_cpf', p.cpf,
        'patient_birth_date', p.birth_date,
        'patient_occupation', COALESCE(NULLIF(trim(ia.patient_occupation), ''), NULLIF(trim(p.occupation), '')),
        'patient_address', (
          SELECT pa.full_address
          FROM public.patient_addresses pa
          WHERE pa.patient_id = ia.patient_id
          ORDER BY pa.is_primary DESC, pa.created_at ASC
          LIMIT 1
        ),
        'region_code', r.code,
        'region_name', r.name,
        'city_name', c.name,
        'responsible_name', (
          SELECT pr.full_name
          FROM public.patient_responsibles pr
          WHERE pr.patient_id = ia.patient_id
          ORDER BY pr.is_primary DESC, pr.created_at ASC
          LIMIT 1
        ),
        'evaluator_professional_id', ia.evaluator_professional_id,
        'evaluator_name', prof.full_name,
        'crefito_number', ia.crefito_number,
        'status', ia.status,
        'created_at', ia.created_at,
        'proposal_sent_at', ia.proposal_sent_at,
        'response_deadline_at', ia.response_deadline_at,
        'family_response', ia.family_response,
        'responded_at', ia.responded_at,
        'primary_diagnosis', ia.primary_diagnosis,
        'comorbidities', ia.comorbidities,
        'mobility', ia.mobility,
        'functionality', ia.functionality,
        'prior_conditions', ia.prior_conditions,
        'surgeries', ia.surgeries,
        'clinical_content', ia.clinical_content,
        'proposed_patient_level', ia.proposed_patient_level,
        'proposed_weekly_frequency', ia.proposed_weekly_frequency,
        'proposed_session_count', ia.proposed_session_count,
        'accepted_weekly_frequency', ia.accepted_weekly_frequency
      )
      ORDER BY ia.created_at DESC
    ),
    '[]'::jsonb
  )
  INTO v_result
  FROM public.initial_assessments ia
  JOIN public.patients p ON p.id = ia.patient_id
  LEFT JOIN public.professionals prof ON prof.id = ia.evaluator_professional_id
  LEFT JOIN public.regions r ON r.id = p.region_id
  LEFT JOIN public.cities c ON c.id = p.city_id
  WHERE ia.patient_id = ANY (v_allowed_ids);

  RETURN v_result;
END;
$$;

GRANT EXECUTE ON FUNCTION public.patient_list_assessments(uuid) TO authenticated;

-- -----------------------------------------------------------------------------
-- 5. Taxa de avaliação paga não-consumida (permite solicitar novamente após
--    avaliação vencida/recusada sem reaproveitar pagamento já utilizado)
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.patient_has_paid_assessment_fee(p_patient_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.charges c
    WHERE c.patient_id = p_patient_id
      AND c.charge_kind = 'assessment_request'::public.charge_kind
      AND c.payment_status = 'pago'::public.payment_status
      AND NOT EXISTS (
        SELECT 1
        FROM public.initial_assessments ia
        WHERE ia.patient_id = p_patient_id
          AND ia.created_at >= c.created_at
          AND ia.status IN (
            'vencida'::public.assessment_status,
            'respondida_nao'::public.assessment_status,
            'cancelada'::public.assessment_status
          )
      )
      AND (
        c.demand_id IS NULL
        OR EXISTS (
          SELECT 1
          FROM public.demands d
          WHERE d.id = c.demand_id
            AND d.status <> 'cancelada'::public.demand_status
        )
      )
  );
$$;

-- -----------------------------------------------------------------------------
-- 6. Finalização pós-pagamento encerrando demanda de avaliação anterior vencida
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.patient_finalize_service_request_after_payment(p_charge_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_charge public.charges%ROWTYPE;
  v_patient public.patients%ROWTYPE;
  v_primary_address_id uuid;
  v_existing public.demands%ROWTYPE;
  v_new_id uuid;
BEGIN
  SELECT * INTO v_charge FROM public.charges WHERE id = p_charge_id FOR UPDATE;

  IF NOT FOUND OR v_charge.charge_kind <> 'assessment_request' THEN
    RAISE EXCEPTION 'Cobrança de avaliação inválida';
  END IF;

  IF v_charge.payment_status <> 'pago' THEN
    RAISE EXCEPTION 'Pagamento da avaliação ainda não confirmado';
  END IF;

  UPDATE public.patients
  SET assessment_fee_paid_charge_id = p_charge_id, updated_at = now()
  WHERE id = v_charge.patient_id;

  SELECT * INTO v_patient FROM public.patients WHERE id = v_charge.patient_id;

  SELECT pa.id INTO v_primary_address_id
  FROM public.patient_addresses pa
  WHERE pa.patient_id = v_charge.patient_id
  ORDER BY pa.is_primary DESC, pa.created_at ASC
  LIMIT 1;

  IF v_primary_address_id IS NULL THEN
    RAISE EXCEPTION 'Endereço do paciente não encontrado';
  END IF;

  -- Se existir demanda de avaliação antiga cuja proposta já venceu/foi recusada/cancelada,
  -- encerra-a para liberar a criação da nova demanda paga.
  UPDATE public.demands d
  SET
    status = 'cancelada'::public.demand_status,
    notes = COALESCE(NULLIF(trim(d.notes), ''), 'Encerrada para nova solicitação de avaliação'),
    updated_at = now()
  WHERE d.patient_id = v_charge.patient_id
    AND d.demand_type = 'avaliacao'::public.demand_type
    AND d.status IN ('aberta'::public.demand_status, 'alocada'::public.demand_status)
    AND EXISTS (
      SELECT 1
      FROM public.initial_assessments ia
      WHERE ia.patient_id = d.patient_id
        AND ia.created_at >= d.created_at
        AND ia.status IN (
          'vencida'::public.assessment_status,
          'respondida_nao'::public.assessment_status,
          'cancelada'::public.assessment_status
        )
    );

  SELECT * INTO v_existing
  FROM public.demands d
  WHERE d.patient_id = v_charge.patient_id
    AND d.status IN ('aberta', 'alocada')
    AND d.demand_type IS DISTINCT FROM 'substituicao'::public.demand_type
  ORDER BY d.created_at DESC
  LIMIT 1;

  IF v_existing.id IS NOT NULL THEN
    UPDATE public.charges SET demand_id = v_existing.id WHERE id = p_charge_id;
    RETURN jsonb_build_object(
      'success', true,
      'demand_id', v_existing.id,
      'already_exists', true,
      'status', v_existing.status
    );
  END IF;

  BEGIN
    INSERT INTO public.demands (patient_id, address_id, region_id, status, request_source)
    VALUES (v_charge.patient_id, v_primary_address_id, v_patient.region_id, 'aberta', 'paciente_app')
    RETURNING id INTO v_new_id;
  EXCEPTION
    WHEN unique_violation THEN
      SELECT * INTO v_existing
      FROM public.demands d
      WHERE d.patient_id = v_charge.patient_id
        AND d.status IN ('aberta', 'alocada')
        AND d.demand_type IS DISTINCT FROM 'substituicao'::public.demand_type
      ORDER BY d.created_at DESC
      LIMIT 1;

      IF v_existing.id IS NULL THEN
        RAISE;
      END IF;

      UPDATE public.charges SET demand_id = v_existing.id WHERE id = p_charge_id;
      RETURN jsonb_build_object(
        'success', true,
        'demand_id', v_existing.id,
        'already_exists', true,
        'status', v_existing.status
      );
  END;

  UPDATE public.charges SET demand_id = v_new_id WHERE id = p_charge_id;

  RETURN jsonb_build_object(
    'success', true,
    'demand_id', v_new_id,
    'already_exists', false,
    'status', 'aberta'
  );
END;
$$;

-- -----------------------------------------------------------------------------
-- 7. Status de solicitação do paciente (multi-paciente + pós-vencimento)
-- -----------------------------------------------------------------------------

DROP FUNCTION IF EXISTS public.patient_get_service_status();

CREATE OR REPLACE FUNCTION public.patient_get_service_status(p_patient_id uuid DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_patient_id uuid;
  v_patient public.patients%ROWTYPE;
  v_region public.regions%ROWTYPE;
  v_demand public.demands%ROWTYPE;
  v_waitlist public.patient_waitlist%ROWTYPE;
  v_latest_assessment public.initial_assessments%ROWTYPE;
  v_primary_address_id uuid;
  v_primary_address text;
  v_has_active_cycle boolean := false;
  v_assessment_concluded_for_demand boolean := false;
  v_can_request_again boolean := false;
BEGIN
  v_patient_id := public.resolve_patient_id_for_user(p_patient_id);
  IF v_patient_id IS NULL THEN
    RETURN jsonb_build_object('linked', false);
  END IF;

  SELECT * INTO v_patient FROM public.patients WHERE id = v_patient_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('linked', false);
  END IF;

  IF v_patient.region_id IS NOT NULL THEN
    SELECT * INTO v_region FROM public.regions WHERE id = v_patient.region_id;
  END IF;

  SELECT pa.id, pa.full_address
  INTO v_primary_address_id, v_primary_address
  FROM public.patient_addresses pa
  WHERE pa.patient_id = v_patient_id
  ORDER BY pa.is_primary DESC, pa.created_at ASC
  LIMIT 1;

  SELECT * INTO v_latest_assessment
  FROM public.initial_assessments ia
  WHERE ia.patient_id = v_patient_id
  ORDER BY ia.created_at DESC
  LIMIT 1;

  SELECT EXISTS (
    SELECT 1
    FROM public.care_cycles cc
    WHERE cc.patient_id = v_patient_id
      AND cc.status IN ('ativo'::public.cycle_status, 'aguardando_pagamento'::public.cycle_status, 'em_pausa'::public.cycle_status)
  ) INTO v_has_active_cycle;

  SELECT * INTO v_demand
  FROM public.demands d
  WHERE d.patient_id = v_patient_id
    AND d.status IN ('aberta', 'alocada')
    AND d.demand_type IS DISTINCT FROM 'substituicao'::public.demand_type
  ORDER BY d.created_at DESC
  LIMIT 1;

  -- Se a demanda é de avaliação mas já existe avaliação registrada depois dela,
  -- a etapa "aguardando visita/horários da avaliação" já foi concluída.
  IF v_demand.id IS NOT NULL
     AND v_demand.demand_type = 'avaliacao'::public.demand_type
     AND v_latest_assessment.id IS NOT NULL
     AND v_latest_assessment.created_at >= v_demand.created_at THEN
    v_assessment_concluded_for_demand := true;
    v_demand := NULL;
  END IF;

  IF v_latest_assessment.id IS NOT NULL
     AND v_demand.id IS NULL
     AND NOT v_has_active_cycle
     AND v_latest_assessment.status IN (
       'vencida'::public.assessment_status,
       'respondida_nao'::public.assessment_status,
       'cancelada'::public.assessment_status
     ) THEN
    v_can_request_again := true;
  END IF;

  SELECT * INTO v_waitlist
  FROM public.patient_waitlist w
  WHERE w.patient_id = v_patient_id
    AND w.status = 'pendente'
  ORDER BY w.created_at DESC
  LIMIT 1;

  RETURN jsonb_build_object(
    'linked', true,
    'patient_id', v_patient_id,
    'patient_name', v_patient.full_name,
    'region_id', v_patient.region_id,
    'region_code', v_region.code,
    'region_name', v_region.name,
    'service_available', public.region_has_patient_service(v_patient.region_id),
    'primary_address_id', v_primary_address_id,
    'primary_address', v_primary_address,
    'has_active_cycle', v_has_active_cycle,
    'can_request_again', v_can_request_again,
    'latest_assessment', CASE
      WHEN v_latest_assessment.id IS NULL THEN NULL
      ELSE jsonb_build_object(
        'id', v_latest_assessment.id,
        'status', v_latest_assessment.status,
        'created_at', v_latest_assessment.created_at,
        'proposal_sent_at', v_latest_assessment.proposal_sent_at,
        'response_deadline_at', v_latest_assessment.response_deadline_at,
        'family_response', v_latest_assessment.family_response,
        'responded_at', v_latest_assessment.responded_at
      )
    END,
    'active_demand', CASE
      WHEN v_demand.id IS NULL OR v_assessment_concluded_for_demand THEN NULL
      ELSE jsonb_build_object(
        'id', v_demand.id,
        'status', v_demand.status,
        'demand_type', v_demand.demand_type,
        'request_source', v_demand.request_source,
        'created_at', v_demand.created_at,
        'assigned_professional_id', v_demand.assigned_professional_id
      )
    END,
    'waitlist', CASE
      WHEN v_waitlist.id IS NULL THEN NULL
      ELSE jsonb_build_object(
        'id', v_waitlist.id,
        'status', v_waitlist.status,
        'created_at', v_waitlist.created_at
      )
    END
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.patient_get_service_status(uuid) TO authenticated;

-- -----------------------------------------------------------------------------
-- 8. Cadastro de paciente adicional vinculado ao mesmo responsável (ex.: pai/mãe)
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.patient_create_additional_patient(
  p_patient_full_name text,
  p_responsible_phone text DEFAULT NULL,
  p_use_same_address_from_patient_id uuid DEFAULT NULL,
  p_street text DEFAULT NULL,
  p_number text DEFAULT NULL,
  p_complement text DEFAULT NULL,
  p_neighborhood text DEFAULT NULL,
  p_postal_code text DEFAULT NULL,
  p_city_id uuid DEFAULT NULL,
  p_city_name text DEFAULT NULL,
  p_state text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_profile public.profiles%ROWTYPE;
  v_existing_resp public.patient_responsibles%ROWTYPE;
  v_source_address public.patient_addresses%ROWTYPE;
  v_source_patient public.patients%ROWTYPE;
  v_new_patient_id uuid;
  v_region_id uuid;
  v_city_id uuid;
  v_city_name text;
  v_state text;
  v_street text;
  v_number text;
  v_complement text;
  v_neighborhood text;
  v_postal_code text;
  v_full_address text;
  v_lat numeric;
  v_lng numeric;
  v_phone text;
  v_resp_name text;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Não autenticado';
  END IF;

  IF public.current_user_role() <> 'paciente'::public.user_role THEN
    RAISE EXCEPTION 'Apenas contas de paciente/responsável podem cadastrar outro paciente';
  END IF;

  IF NULLIF(trim(p_patient_full_name), '') IS NULL THEN
    RAISE EXCEPTION 'Informe o nome do novo paciente';
  END IF;

  SELECT * INTO v_profile FROM public.profiles WHERE id = v_user_id;

  SELECT * INTO v_existing_resp
  FROM public.patient_responsibles pr
  WHERE pr.user_id = v_user_id
  ORDER BY pr.is_primary DESC, pr.created_at ASC
  LIMIT 1;

  v_phone := COALESCE(NULLIF(trim(p_responsible_phone), ''), NULLIF(trim(v_existing_resp.phone), ''));
  v_resp_name := COALESCE(
    NULLIF(trim(v_existing_resp.full_name), ''),
    NULLIF(trim(v_profile.full_name), ''),
    split_part(COALESCE(v_profile.email, 'responsavel'), '@', 1)
  );

  IF p_use_same_address_from_patient_id IS NOT NULL THEN
    IF NOT (p_use_same_address_from_patient_id = ANY (public.current_patient_ids())) THEN
      RAISE EXCEPTION 'Paciente de referência não vinculado à sua conta';
    END IF;

    SELECT * INTO v_source_patient
    FROM public.patients
    WHERE id = p_use_same_address_from_patient_id;

    SELECT * INTO v_source_address
    FROM public.patient_addresses pa
    WHERE pa.patient_id = p_use_same_address_from_patient_id
    ORDER BY pa.is_primary DESC, pa.created_at ASC
    LIMIT 1;

    IF v_source_address.id IS NULL THEN
      RAISE EXCEPTION 'Endereço do paciente de referência não encontrado';
    END IF;

    v_city_id := COALESCE(v_source_address.city_id, v_source_patient.city_id);
    v_region_id := v_source_patient.region_id;
    IF v_region_id IS NULL AND v_city_id IS NOT NULL THEN
      SELECT c.region_id INTO v_region_id FROM public.cities c WHERE c.id = v_city_id;
    END IF;
    v_street := v_source_address.street;
    v_number := v_source_address.number;
    v_complement := v_source_address.complement;
    v_neighborhood := v_source_address.neighborhood;
    v_postal_code := v_source_address.postal_code;
    v_city_name := v_source_address.city_name;
    v_state := v_source_address.state_code;
    v_full_address := v_source_address.full_address;
    v_lat := v_source_address.latitude;
    v_lng := v_source_address.longitude;
  ELSE
    IF NULLIF(trim(p_street), '') IS NULL
      OR NULLIF(trim(p_number), '') IS NULL
      OR NULLIF(trim(p_neighborhood), '') IS NULL
      OR NULLIF(trim(p_postal_code), '') IS NULL THEN
      RAISE EXCEPTION 'Preencha o endereço completo do novo paciente';
    END IF;

    IF p_city_id IS NOT NULL THEN
      SELECT c.id, c.region_id, c.name, c.state
      INTO v_city_id, v_region_id, v_city_name, v_state
      FROM public.cities c
      WHERE c.id = p_city_id;

      IF v_city_name IS NULL THEN
        RAISE EXCEPTION 'Cidade inválida';
      END IF;
    ELSE
      v_city_id := NULL;
      v_region_id := NULL;
      v_city_name := NULLIF(trim(p_city_name), '');
      v_state := NULLIF(upper(trim(p_state)), '');
      IF v_city_name IS NULL OR v_state IS NULL OR length(v_state) <> 2 THEN
        RAISE EXCEPTION 'Informe a cidade e a UF do endereço';
      END IF;
    END IF;

    v_street := trim(p_street);
    v_number := trim(p_number);
    v_complement := NULLIF(trim(p_complement), '');
    v_neighborhood := trim(p_neighborhood);
    v_postal_code := trim(p_postal_code);
    v_full_address := trim(
      concat_ws(
        ', ',
        v_street || ', ' || v_number,
        v_complement,
        v_neighborhood,
        v_city_name || '/' || v_state
      )
    );
  END IF;

  INSERT INTO public.patients (
    full_name,
    city_id,
    region_id,
    care_status,
    is_data_complete,
    is_active
  ) VALUES (
    trim(p_patient_full_name),
    v_city_id,
    v_region_id,
    'ATIVO'::public.patient_care_status,
    false,
    true
  )
  RETURNING id INTO v_new_patient_id;

  INSERT INTO public.patient_responsibles (
    patient_id,
    user_id,
    full_name,
    cpf,
    phone,
    email,
    is_primary
  ) VALUES (
    v_new_patient_id,
    v_user_id,
    v_resp_name,
    v_existing_resp.cpf,
    v_phone,
    COALESCE(v_existing_resp.email, v_profile.email),
    true
  );

  INSERT INTO public.patient_addresses (
    patient_id,
    street,
    number,
    complement,
    neighborhood,
    postal_code,
    city_id,
    city_name,
    state_code,
    full_address,
    latitude,
    longitude,
    is_primary
  ) VALUES (
    v_new_patient_id,
    v_street,
    v_number,
    v_complement,
    v_neighborhood,
    v_postal_code,
    v_city_id,
    v_city_name,
    v_state,
    v_full_address,
    v_lat,
    v_lng,
    true
  );

  RETURN jsonb_build_object(
    'success', true,
    'patient_id', v_new_patient_id,
    'region_id', v_region_id,
    'city_name', v_city_name,
    'state_code', v_state,
    'service_available', public.region_has_patient_service(v_region_id)
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.patient_create_additional_patient(
  text, text, uuid, text, text, text, text, text, uuid, text, text
) TO authenticated;

-- -----------------------------------------------------------------------------
-- 9. Suporte multi-paciente (p_patient_id DEFAULT NULL) nas RPCs de solicitação,
--    checkout, lista de espera, coordenadas e chat
-- -----------------------------------------------------------------------------

DROP FUNCTION IF EXISTS public.patient_prepare_service_request(
  text, text, date, public.patient_attendance_period, text, public.patient_referral_source,
  text, text, text, public.patient_marital_status, public.patient_gender, boolean
);

CREATE OR REPLACE FUNCTION public.patient_prepare_service_request(
  p_patient_full_name text,
  p_patient_cpf text,
  p_birth_date date,
  p_attendance_period public.patient_attendance_period,
  p_diagnostic_hypothesis text,
  p_referral_source public.patient_referral_source,
  p_responsible_full_name text DEFAULT NULL,
  p_responsible_cpf text DEFAULT NULL,
  p_birth_place text DEFAULT NULL,
  p_marital_status public.patient_marital_status DEFAULT NULL,
  p_gender public.patient_gender DEFAULT NULL,
  p_terms_accepted boolean DEFAULT false,
  p_patient_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_patient_id uuid;
  v_patient public.patients%ROWTYPE;
  v_settings public.platform_settings%ROWTYPE;
  v_responsible_id uuid;
  v_existing_cpf_owner uuid;
  v_age integer;
  v_cpf text;
  v_resp_cpf text;
BEGIN
  IF public.current_user_role() <> 'paciente'::public.user_role THEN
    RAISE EXCEPTION 'Apenas responsáveis/pacientes podem solicitar atendimento';
  END IF;

  IF COALESCE(p_terms_accepted, false) IS NOT TRUE THEN
    RAISE EXCEPTION 'É necessário aceitar os termos para continuar';
  END IF;

  v_patient_id := public.resolve_patient_id_for_user(p_patient_id);
  IF v_patient_id IS NULL THEN
    RAISE EXCEPTION 'Nenhum paciente vinculado à sua conta';
  END IF;

  v_cpf := regexp_replace(COALESCE(p_patient_cpf, ''), '\D', '', 'g');
  IF length(v_cpf) <> 11 THEN
    RAISE EXCEPTION 'CPF do paciente inválido';
  END IF;

  IF p_birth_date IS NULL OR p_birth_date > current_date THEN
    RAISE EXCEPTION 'Data de nascimento inválida';
  END IF;

  v_age := date_part('year', age(current_date, p_birth_date))::integer;

  IF v_age < 18 THEN
    IF NULLIF(trim(p_responsible_full_name), '') IS NULL THEN
      RAISE EXCEPTION 'Informe o nome do responsável (obrigatório para menores de 18 anos)';
    END IF;
    v_resp_cpf := regexp_replace(COALESCE(p_responsible_cpf, ''), '\D', '', 'g');
    IF length(v_resp_cpf) <> 11 THEN
      RAISE EXCEPTION 'CPF do responsável inválido';
    END IF;
  ELSE
    v_resp_cpf := NULLIF(regexp_replace(COALESCE(p_responsible_cpf, ''), '\D', '', 'g'), '');
    IF v_resp_cpf IS NOT NULL AND length(v_resp_cpf) <> 11 THEN
      RAISE EXCEPTION 'CPF do responsável inválido';
    END IF;
  END IF;

  -- Evita sobrescrever outro paciente já cadastrado na mesma conta se o usuário
  -- digitar o CPF de outro familiar por engano ao criar um novo paciente.
  SELECT p.id INTO v_existing_cpf_owner
  FROM public.patients p
  WHERE p.cpf = v_cpf
  LIMIT 1;

  IF v_existing_cpf_owner IS NOT NULL
     AND v_existing_cpf_owner <> v_patient_id
     AND v_existing_cpf_owner = ANY (public.current_patient_ids()) THEN
    RAISE EXCEPTION 'Este CPF já pertence a outro paciente cadastrado na sua conta. Selecione-o na troca de paciente ou informe o CPF da nova pessoa.';
  END IF;

  v_patient_id := public.reconcile_patient_by_cpf_for_user(v_patient_id, v_cpf);

  SELECT * INTO v_patient FROM public.patients WHERE id = v_patient_id;

  IF NOT public.region_has_patient_service(v_patient.region_id) THEN
    RETURN jsonb_build_object(
      'success', false,
      'reason', 'no_coverage',
      'message', 'Ainda não estamos atendendo na sua região. Registramos seu interesse na lista de espera.',
      'can_checkout', false
    );
  END IF;

  UPDATE public.patients
  SET
    full_name = trim(p_patient_full_name),
    cpf = v_cpf,
    birth_date = p_birth_date,
    attendance_period = p_attendance_period,
    diagnostic_hypothesis = trim(p_diagnostic_hypothesis),
    referral_source = p_referral_source,
    birth_place = NULLIF(trim(p_birth_place), ''),
    marital_status = p_marital_status,
    gender = p_gender,
    is_data_complete = true,
    updated_at = now()
  WHERE id = v_patient_id;

  SELECT pr.id INTO v_responsible_id
  FROM public.patient_responsibles pr
  WHERE pr.patient_id = v_patient_id AND pr.user_id = auth.uid()
  LIMIT 1;

  IF v_responsible_id IS NOT NULL THEN
    UPDATE public.patient_responsibles
    SET
      full_name = COALESCE(NULLIF(trim(p_responsible_full_name), ''), full_name),
      cpf = COALESCE(v_resp_cpf, cpf),
      updated_at = now()
    WHERE id = v_responsible_id;
  END IF;

  INSERT INTO public.digital_acceptances (acceptor_role, acceptor_user_id, patient_id, term_id)
  SELECT 'paciente'::public.user_role, auth.uid(), v_patient_id, lt.id
  FROM public.legal_terms lt
  WHERE lt.is_current = true
    AND lt.term_type IN ('TCLE_FISIO', 'LGPD')
    AND NOT EXISTS (
      SELECT 1 FROM public.digital_acceptances da
      WHERE da.patient_id = v_patient_id AND da.term_id = lt.id
    );

  SELECT * INTO v_settings FROM public.get_platform_settings();

  RETURN jsonb_build_object(
    'success', true,
    'patient_id', v_patient_id,
    'can_checkout', true,
    'assessment_fee_cents', v_settings.assessment_fee_cents,
    'assessment_fee_message', 'Valor da avaliação domiciliar. Se você fechar o pacote de tratamento, este valor será descontado no primeiro ciclo.',
    'already_paid_assessment', public.patient_has_paid_assessment_fee(v_patient_id)
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.patient_prepare_service_request(
  text, text, date, public.patient_attendance_period, text, public.patient_referral_source,
  text, text, text, public.patient_marital_status, public.patient_gender, boolean, uuid
) TO authenticated;

DROP FUNCTION IF EXISTS public.patient_create_assessment_request_charge(public.payment_method);

CREATE OR REPLACE FUNCTION public.patient_create_assessment_request_charge(
  p_payment_method public.payment_method DEFAULT 'PIX'::public.payment_method,
  p_patient_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_patient_id uuid;
  v_patient public.patients%ROWTYPE;
  v_settings public.platform_settings%ROWTYPE;
  v_existing_charge uuid;
  v_charge_id uuid;
  v_amount_cents integer;
BEGIN
  IF public.current_user_role() <> 'paciente'::public.user_role THEN
    RAISE EXCEPTION 'Apenas pacientes podem criar cobrança de avaliação';
  END IF;

  v_patient_id := public.resolve_patient_id_for_user(p_patient_id);
  IF v_patient_id IS NULL THEN
    RAISE EXCEPTION 'Nenhum paciente vinculado';
  END IF;

  SELECT * INTO v_patient FROM public.patients WHERE id = v_patient_id;

  IF NOT public.region_has_patient_service(v_patient.region_id) THEN
    RAISE EXCEPTION 'Região sem cobertura — não é possível pagar avaliação';
  END IF;

  IF public.patient_has_paid_assessment_fee(v_patient_id) THEN
    RETURN jsonb_build_object(
      'already_paid', true,
      'message', 'Taxa de avaliação já paga'
    );
  END IF;

  SELECT * INTO v_settings FROM public.get_platform_settings();
  v_amount_cents := GREATEST(v_settings.assessment_fee_cents, 500);

  SELECT c.id INTO v_existing_charge
  FROM public.charges c
  WHERE c.patient_id = v_patient_id
    AND c.charge_kind = 'assessment_request'
    AND c.payment_status = 'pendente'
  ORDER BY c.created_at DESC
  LIMIT 1;

  IF v_existing_charge IS NOT NULL THEN
    UPDATE public.charges
    SET
      amount_cents = v_amount_cents,
      payment_method = p_payment_method,
      updated_at = now()
    WHERE id = v_existing_charge
      AND asaas_payment_id IS NULL
      AND amount_cents IS DISTINCT FROM v_amount_cents;

    RETURN jsonb_build_object(
      'charge_id', v_existing_charge,
      'amount_cents', v_amount_cents,
      'already_exists', true
    );
  END IF;

  BEGIN
    INSERT INTO public.charges (
      patient_id,
      amount_cents,
      payment_method,
      payment_status,
      due_date,
      description,
      charge_kind
    ) VALUES (
      v_patient_id,
      v_amount_cents,
      p_payment_method,
      'pendente',
      current_date,
      'Taxa de avaliação domiciliar Larsana Care',
      'assessment_request'
    )
    RETURNING id INTO v_charge_id;
  EXCEPTION
    WHEN unique_violation THEN
      SELECT c.id INTO v_existing_charge
      FROM public.charges c
      WHERE c.patient_id = v_patient_id
        AND c.charge_kind = 'assessment_request'
        AND c.payment_status = 'pendente'
      ORDER BY c.created_at DESC
      LIMIT 1;

      IF v_existing_charge IS NULL THEN
        RAISE;
      END IF;

      RETURN jsonb_build_object(
        'charge_id', v_existing_charge,
        'amount_cents', v_amount_cents,
        'already_exists', true
      );
  END;

  RETURN jsonb_build_object(
    'charge_id', v_charge_id,
    'amount_cents', v_amount_cents,
    'already_exists', false
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.patient_create_assessment_request_charge(public.payment_method, uuid) TO authenticated;

DROP FUNCTION IF EXISTS public.patient_join_waitlist(text);

CREATE OR REPLACE FUNCTION public.patient_join_waitlist(
  p_notes text DEFAULT NULL,
  p_patient_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_patient_id uuid;
  v_patient public.patients%ROWTYPE;
  v_existing public.patient_waitlist%ROWTYPE;
  v_new_id uuid;
  v_city_name text;
  v_state text;
BEGIN
  IF public.current_user_role() <> 'paciente' THEN
    RAISE EXCEPTION 'Apenas responsáveis/pacientes podem entrar na lista de espera';
  END IF;

  v_patient_id := public.resolve_patient_id_for_user(p_patient_id);
  IF v_patient_id IS NULL THEN
    RAISE EXCEPTION 'Nenhum paciente vinculado à sua conta';
  END IF;

  SELECT * INTO v_patient FROM public.patients WHERE id = v_patient_id;

  IF public.region_has_patient_service(v_patient.region_id) THEN
    RETURN jsonb_build_object(
      'success', false,
      'reason', 'already_available',
      'message', 'Sua região já possui atendimento. Use Solicitar atendimento.'
    );
  END IF;

  SELECT coalesce(c.name, pa.city_name), coalesce(c.state, pa.state_code)
  INTO v_city_name, v_state
  FROM public.patient_addresses pa
  LEFT JOIN public.cities c ON c.id = pa.city_id
  WHERE pa.patient_id = v_patient_id AND pa.is_primary = true
  ORDER BY pa.updated_at DESC
  LIMIT 1;

  SELECT * INTO v_existing
  FROM public.patient_waitlist w
  WHERE w.patient_id = v_patient_id
    AND w.status = 'pendente'
  LIMIT 1;

  IF v_existing.id IS NOT NULL THEN
    UPDATE public.patient_waitlist
    SET city_name = coalesce(v_city_name, city_name),
        state_code = coalesce(v_state, state_code),
        updated_at = now()
    WHERE id = v_existing.id;

    RETURN jsonb_build_object(
      'success', true,
      'waitlist_id', v_existing.id,
      'already_exists', true
    );
  END IF;

  INSERT INTO public.patient_waitlist (
    patient_id, region_id, notes, created_by_user_id, city_name, state_code
  ) VALUES (
    v_patient_id,
    v_patient.region_id,
    NULLIF(trim(p_notes), ''),
    auth.uid(),
    v_city_name,
    v_state
  )
  RETURNING id INTO v_new_id;

  RETURN jsonb_build_object(
    'success', true,
    'waitlist_id', v_new_id,
    'already_exists', false
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.patient_join_waitlist(text, uuid) TO authenticated;

DROP FUNCTION IF EXISTS public.patient_get_or_create_chat_thread();

CREATE OR REPLACE FUNCTION public.patient_get_or_create_chat_thread(p_patient_id uuid DEFAULT NULL)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_patient_id uuid;
  v_thread_id uuid;
BEGIN
  v_patient_id := public.resolve_patient_id_for_user(p_patient_id);
  IF v_patient_id IS NULL THEN
    RAISE EXCEPTION 'Paciente não vinculado';
  END IF;

  SELECT id INTO v_thread_id
  FROM public.patient_chat_threads
  WHERE patient_id = v_patient_id AND user_id = auth.uid();

  IF v_thread_id IS NULL THEN
    INSERT INTO public.patient_chat_threads (patient_id, user_id)
    VALUES (v_patient_id, auth.uid())
    RETURNING id INTO v_thread_id;

    INSERT INTO public.patient_chat_messages (thread_id, sender_role, template_code, body)
    VALUES (
      v_thread_id,
      'sara',
      'welcome',
      'Oi! Meu nome é Sara. Sou assistente da Larsana e estou aqui para te ajudar com confirmações de horário, lembretes e orientações sobre seu tratamento.'
    );
  END IF;

  RETURN v_thread_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.patient_get_or_create_chat_thread(uuid) TO authenticated;

DROP FUNCTION IF EXISTS public.patient_set_primary_address_coordinates(numeric, numeric);

CREATE OR REPLACE FUNCTION public.patient_set_primary_address_coordinates(
  p_latitude numeric,
  p_longitude numeric,
  p_patient_id uuid DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_patient_id uuid;
  v_address_id uuid;
BEGIN
  IF public.current_user_role() <> 'paciente'::public.user_role THEN
    RAISE EXCEPTION 'Apenas pacientes podem atualizar coordenadas do endereço';
  END IF;

  v_patient_id := public.resolve_patient_id_for_user(p_patient_id);
  IF v_patient_id IS NULL THEN
    RAISE EXCEPTION 'Nenhum paciente vinculado';
  END IF;

  IF p_latitude IS NULL OR p_longitude IS NULL THEN
    RAISE EXCEPTION 'Coordenadas inválidas';
  END IF;

  IF p_latitude NOT BETWEEN -90 AND 90 OR p_longitude NOT BETWEEN -180 AND 180 THEN
    RAISE EXCEPTION 'Coordenadas fora do intervalo válido';
  END IF;

  SELECT pa.id INTO v_address_id
  FROM public.patient_addresses pa
  WHERE pa.patient_id = v_patient_id
  ORDER BY pa.is_primary DESC, pa.created_at ASC
  LIMIT 1;

  IF v_address_id IS NULL THEN
    RAISE EXCEPTION 'Endereço do paciente não encontrado';
  END IF;

  UPDATE public.patient_addresses
  SET
    latitude = p_latitude,
    longitude = p_longitude,
    updated_at = now()
  WHERE id = v_address_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.patient_set_primary_address_coordinates(numeric, numeric, uuid) TO authenticated;

DROP FUNCTION IF EXISTS public.patient_submit_service_request(
  text, text, date, public.patient_attendance_period, text, public.patient_referral_source,
  text, text, boolean
);

CREATE OR REPLACE FUNCTION public.patient_submit_service_request(
  p_patient_full_name text,
  p_patient_cpf text,
  p_birth_date date,
  p_attendance_period public.patient_attendance_period,
  p_diagnostic_hypothesis text,
  p_referral_source public.patient_referral_source,
  p_responsible_full_name text DEFAULT NULL,
  p_responsible_cpf text DEFAULT NULL,
  p_terms_accepted boolean DEFAULT false,
  p_patient_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_patient_id uuid;
  v_prep jsonb;
BEGIN
  v_prep := public.patient_prepare_service_request(
    p_patient_full_name, p_patient_cpf, p_birth_date, p_attendance_period,
    p_diagnostic_hypothesis, p_referral_source, p_responsible_full_name, p_responsible_cpf,
    NULL, NULL, NULL, p_terms_accepted, p_patient_id
  );

  IF NOT (v_prep->>'success')::boolean THEN
    RETURN v_prep;
  END IF;

  v_patient_id := (v_prep->>'patient_id')::uuid;

  IF public.patient_has_paid_assessment_fee(v_patient_id) THEN
    RETURN public.patient_finalize_service_request_after_payment(
      (SELECT c.id FROM public.charges c
       WHERE c.patient_id = v_patient_id
         AND c.charge_kind = 'assessment_request'
         AND c.payment_status = 'pago'
       ORDER BY c.paid_at DESC NULLS LAST, c.created_at DESC
       LIMIT 1)
    );
  END IF;

  RETURN jsonb_build_object(
    'success', false,
    'reason', 'payment_required',
    'message', 'É necessário pagar a taxa de avaliação antes de abrir a demanda.',
    'assessment_fee_cents', v_prep->'assessment_fee_cents'
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.patient_submit_service_request(
  text, text, date, public.patient_attendance_period, text, public.patient_referral_source,
  text, text, boolean, uuid
) TO authenticated;

NOTIFY pgrst, 'reload schema';

COMMIT;
