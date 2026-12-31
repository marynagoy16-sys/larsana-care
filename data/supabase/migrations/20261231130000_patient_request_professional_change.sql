-- LarsanaCare: paciente/família pode solicitar a troca de profissional (PP)
-- Migration: 20261231130000_patient_request_professional_change
--
-- Pedido da Dra. Marina (31/12/2026):
--   • Na tela de tratamento, o paciente tem a mesma opção que o PP já tem
--     ("Solicitar troca de profissional").
--   • O paciente informa o motivo (obrigatório) — a equipe precisa saber para dar
--     atenção ao caso.
--   • NÃO precisa de aprovação do admin: o caso volta direto para o pool de demandas
--     como continuidade do MESMO ciclo pago (a família não paga de novo).
--   • Alerta final de confirmação + opção de indicar um PP já cadastrado.
--
-- Reaproveita a máquina do handover (care_handovers + demanda de continuidade +
-- trigger apply_continuidade_handover_on_alloc): o PP que sai recebe pelas sessões
-- já realizadas; quem assume recebe pelas que fizer.
--
-- Privacidade: o motivo informado pela família fica em care_handovers e vai só para
-- a equipe (admin/gestão). NÃO entra nas observações da demanda (visível a outros PPs)
-- nem na notificação do PP que sai.

-- =========================================================================
-- 1. care_handovers: novos motivos (paciente) + PP indicado pela família
-- =========================================================================
ALTER TABLE public.care_handovers
  DROP CONSTRAINT IF EXISTS care_handovers_reason_code_check;

ALTER TABLE public.care_handovers
  ADD CONSTRAINT care_handovers_reason_code_check CHECK (reason_code IN (
    'mudanca_cidade',
    'indisponibilidade',
    'questao_clinica',
    'solicitacao_paciente',
    'outro',
    'insatisfacao_atendimento',
    'incompatibilidade_horario',
    'preferencia_outro_profissional'
  ));

ALTER TABLE public.care_handovers
  ADD COLUMN IF NOT EXISTS preferred_professional_id uuid
    REFERENCES public.professionals (id) ON DELETE SET NULL;

-- Paciente/responsável enxerga os handovers do próprio paciente (status da troca).
DROP POLICY IF EXISTS care_handovers_patient_read ON public.care_handovers;
CREATE POLICY care_handovers_patient_read ON public.care_handovers
  FOR SELECT TO authenticated
  USING (patient_id = ANY (public.current_patient_ids()));

-- =========================================================================
-- 2. Lista de PPs cadastrados que a família pode indicar (opcional)
-- =========================================================================
CREATE OR REPLACE FUNCTION public.patient_list_professional_options(p_cycle_id uuid)
RETURNS TABLE (id uuid, full_name text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_cycle public.care_cycles%ROWTYPE;
  v_profession public.profession_type;
BEGIN
  SELECT * INTO v_cycle FROM public.care_cycles WHERE care_cycles.id = p_cycle_id;
  IF NOT FOUND OR NOT (v_cycle.patient_id = ANY (public.current_patient_ids())) THEN
    RAISE EXCEPTION 'Ciclo não encontrado';
  END IF;

  SELECT d.required_profession INTO v_profession
  FROM public.demands d
  WHERE d.patient_id = v_cycle.patient_id
  ORDER BY d.created_at DESC
  LIMIT 1;
  v_profession := COALESCE(v_profession, 'FISIO'::public.profession_type);

  RETURN QUERY
  SELECT p.id, p.full_name
  FROM public.professionals p
  WHERE p.credentialing_status = 'ativo'
    AND COALESCE(p.is_active, true)
    AND p.id IS DISTINCT FROM v_cycle.assigned_professional_id
    AND (p.profession IS NULL OR p.profession = v_profession)
    AND p.full_name IS NOT NULL
  ORDER BY p.full_name;
END;
$$;

REVOKE ALL ON FUNCTION public.patient_list_professional_options(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.patient_list_professional_options(uuid) TO authenticated;

-- =========================================================================
-- 3. RPC: paciente solicita a troca de profissional (sem aprovação do admin)
-- =========================================================================
CREATE OR REPLACE FUNCTION public.patient_request_professional_change(
  p_cycle_id uuid,
  p_reason_code text,
  p_reason_text text,
  p_preferred_professional_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_cycle public.care_cycles%ROWTYPE;
  v_patient public.patients%ROWTYPE;
  v_departing uuid;
  v_departing_user uuid;
  v_address_id uuid;
  v_region_id uuid;
  v_profession public.profession_type;
  v_demand_id uuid;
  v_handover_id uuid;
  v_preferred_name text;
  v_reason_label text;
  v_patient_name text;
  v_staff record;
BEGIN
  IF p_reason_code NOT IN (
    'insatisfacao_atendimento',
    'incompatibilidade_horario',
    'mudanca_cidade',
    'preferencia_outro_profissional',
    'outro'
  ) THEN
    RAISE EXCEPTION 'Motivo inválido';
  END IF;

  IF p_reason_text IS NULL OR length(btrim(p_reason_text)) < 5 THEN
    RAISE EXCEPTION 'Conte o motivo da troca para que possamos dar atenção ao seu caso';
  END IF;

  SELECT * INTO v_cycle FROM public.care_cycles WHERE id = p_cycle_id FOR UPDATE;
  IF NOT FOUND OR NOT (v_cycle.patient_id = ANY (public.current_patient_ids())) THEN
    RAISE EXCEPTION 'Ciclo não encontrado';
  END IF;

  IF v_cycle.status NOT IN ('ativo', 'em_pausa') THEN
    RAISE EXCEPTION 'A troca de profissional só pode ser solicitada em um ciclo em andamento';
  END IF;

  IF EXISTS (SELECT 1 FROM public.financial_closures fc WHERE fc.cycle_id = p_cycle_id) THEN
    RAISE EXCEPTION 'Ciclo já encerrado financeiramente';
  END IF;

  v_departing := v_cycle.assigned_professional_id;
  IF v_departing IS NULL THEN
    RAISE EXCEPTION 'Este ciclo ainda não tem profissional definido';
  END IF;

  -- Idempotência: já existe troca/continuidade aberta para este ciclo.
  SELECT d.id INTO v_demand_id
  FROM public.demands d
  WHERE d.cycle_id = p_cycle_id
    AND d.demand_type = 'continuidade'
    AND d.status = 'aberta'
  ORDER BY d.created_at DESC
  LIMIT 1;

  IF v_demand_id IS NOT NULL THEN
    RETURN jsonb_build_object(
      'cycle_id', p_cycle_id,
      'demand_id', v_demand_id,
      'already_open', true
    );
  END IF;

  IF p_preferred_professional_id IS NOT NULL THEN
    IF p_preferred_professional_id = v_departing THEN
      RAISE EXCEPTION 'Indique um profissional diferente do atual';
    END IF;

    SELECT p.full_name INTO v_preferred_name
    FROM public.professionals p
    WHERE p.id = p_preferred_professional_id
      AND p.credentialing_status = 'ativo'
      AND COALESCE(p.is_active, true);

    IF v_preferred_name IS NULL THEN
      RAISE EXCEPTION 'Profissional indicado não está disponível';
    END IF;
  END IF;

  v_reason_label := CASE p_reason_code
    WHEN 'insatisfacao_atendimento' THEN 'Insatisfação com o atendimento'
    WHEN 'incompatibilidade_horario' THEN 'Incompatibilidade de horários'
    WHEN 'mudanca_cidade' THEN 'Mudança de endereço/cidade'
    WHEN 'preferencia_outro_profissional' THEN 'Prefere outro profissional'
    ELSE 'Outro'
  END;

  SELECT * INTO v_patient FROM public.patients WHERE id = v_cycle.patient_id;
  v_patient_name := coalesce(v_patient.full_name, 'Paciente');
  v_region_id := COALESCE(v_cycle.region_id, v_patient.region_id);

  SELECT pa.id INTO v_address_id
  FROM public.patient_addresses pa
  WHERE pa.patient_id = v_cycle.patient_id
  ORDER BY pa.is_primary DESC, pa.created_at ASC
  LIMIT 1;

  SELECT d.required_profession INTO v_profession
  FROM public.demands d
  WHERE d.patient_id = v_cycle.patient_id
  ORDER BY d.created_at DESC
  LIMIT 1;
  v_profession := COALESCE(v_profession, 'FISIO'::public.profession_type);

  -- Libera o paciente (sem titular ativo até alguém assumir).
  UPDATE public.patients
  SET allocated_professional_id = NULL, updated_at = now()
  WHERE id = v_cycle.patient_id;

  -- Tira da agenda as sessões que ainda não aconteceram (o novo PP reagenda).
  UPDATE public.care_sessions
  SET scheduled_at = NULL, status = 'prevista'::public.session_status, updated_at = now()
  WHERE cycle_id = p_cycle_id
    AND status IN ('prevista'::public.session_status, 'remarcada'::public.session_status);

  -- Demanda de continuidade no pool (mesmo ciclo pago). Sem o motivo (privacidade).
  INSERT INTO public.demands (
    patient_id, address_id, region_id, required_profession, status,
    demand_type, request_source, technical_category, cycle_id, notes
  ) VALUES (
    v_cycle.patient_id, v_address_id, v_region_id, v_profession, 'aberta',
    'continuidade', 'paciente_app', v_patient.technical_category, p_cycle_id,
    format(
      'Troca de profissional solicitada pela família. Continuidade do ciclo %s.%s',
      v_cycle.cycle_number,
      CASE WHEN v_preferred_name IS NOT NULL
        THEN ' Profissional indicado pela família: ' || v_preferred_name || '.'
        ELSE '' END
    )
  )
  RETURNING id INTO v_demand_id;

  INSERT INTO public.care_handovers (
    cycle_id, patient_id, demand_id, from_professional_id, preferred_professional_id,
    reason_code, reason_text, initiated_by_role, initiated_by_user, status
  ) VALUES (
    p_cycle_id, v_cycle.patient_id, v_demand_id, v_departing, p_preferred_professional_id,
    p_reason_code, btrim(p_reason_text), 'paciente', auth.uid(), 'aberta'
  )
  RETURNING id INTO v_handover_id;

  -- Confirmação para a família.
  PERFORM public.notify_patient_responsibles(
    v_cycle.patient_id,
    'geral'::public.notification_type,
    'Troca de profissional solicitada',
    v_patient_name
      || ': recebemos seu pedido. Estamos designando um novo profissional parceiro para continuar o ciclo. Não é preciso pagar novamente.',
    jsonb_build_object('cycle_id', p_cycle_id, 'demand_id', v_demand_id, 'href', '/paciente/tratamento/ciclo/' || p_cycle_id)
  );

  -- Aviso neutro ao PP que sai (sem o motivo da família).
  SELECT user_id INTO v_departing_user FROM public.professionals WHERE id = v_departing;
  IF v_departing_user IS NOT NULL THEN
    PERFORM public.notify_professional_user(
      v_departing,
      'geral'::public.notification_type,
      'Troca de profissional',
      v_patient_name
        || ': a família solicitou a troca de profissional. As sessões já realizadas serão repassadas normalmente.',
      jsonb_build_object('cycle_id', p_cycle_id, 'handover_id', v_handover_id, 'href', '/profissional/agenda')
    );
  END IF;

  -- PP indicado pela família: convite para assumir a demanda.
  IF p_preferred_professional_id IS NOT NULL THEN
    PERFORM public.notify_professional_user(
      p_preferred_professional_id,
      'geral'::public.notification_type,
      'Você foi indicado por uma família',
      'A família de ' || v_patient_name
        || ' indicou você para continuar o atendimento. Veja a demanda de continuidade.',
      jsonb_build_object('demand_id', v_demand_id, 'href', '/profissional/demandas/' || v_demand_id)
    );
  END IF;

  -- Equipe (admin/gestão): motivo completo para dar atenção ao caso.
  FOR v_staff IN
    SELECT DISTINCT sp.user_id
    FROM public.staff_profiles sp
    WHERE sp.staff_role IN ('admin'::public.user_role, 'gestao'::public.user_role)
      AND sp.user_id IS NOT NULL
  LOOP
    INSERT INTO public.notifications (user_id, type, title, body, payload)
    VALUES (
      v_staff.user_id,
      'geral'::public.notification_type,
      'Paciente solicitou troca de profissional',
      v_patient_name || ' (ciclo ' || v_cycle.cycle_number || '). Motivo: ' || v_reason_label
        || ' — ' || btrim(p_reason_text)
        || CASE WHEN v_preferred_name IS NOT NULL
             THEN '. Indicou: ' || v_preferred_name ELSE '' END
        || '. O caso voltou para o pool de demandas.',
      jsonb_build_object(
        'cycle_id', p_cycle_id,
        'demand_id', v_demand_id,
        'handover_id', v_handover_id,
        'href', '/admin/demandas/' || v_demand_id
      )
    );
  END LOOP;

  RETURN jsonb_build_object(
    'cycle_id', p_cycle_id,
    'demand_id', v_demand_id,
    'handover_id', v_handover_id,
    'from_professional_id', v_departing,
    'preferred_professional_id', p_preferred_professional_id,
    'already_open', false
  );
END;
$$;

REVOKE ALL ON FUNCTION public.patient_request_professional_change(uuid, text, text, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.patient_request_professional_change(uuid, text, text, uuid) TO authenticated;
