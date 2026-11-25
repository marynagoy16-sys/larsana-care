-- LarsanaCare: descontinuidade / troca de PP (handover de continuidade)
-- Migration: 20261125120000_care_handover_dynamic
--
-- Fluxo (confirmado com o produto / Dra. Marina):
--   • Quem dispara a saída: o próprio PP titular (self-service) OU gestão/admin.
--   • Ao desligar, o paciente volta pro pool como uma demanda de CONTINUIDADE
--     ABERTA, vinculada ao MESMO ciclo pago (a família NÃO paga de novo).
--   • Outro PP elegível assume essa demanda (fluxo accept_demand já existente) e
--     passa a ser titular das sessões que faltam.
--   • Repasse PROPORCIONAL por sessão: quem saiu recebe pelas sessões que já fez;
--     quem assume recebe pelas que fizer dali pra frente. Reaproveita a máquina de
--     sub-PP (sub_pp_repasses + ensure_sub_pp_repasse), que já calcula isso por
--     sessão com o percentual do próprio profissional.
--   • Ação sensível: a confirmação/motivo é exigida na camada de aplicação; aqui o
--     motivo é persistido em care_handovers para auditoria.
--
-- Restrições de schema respeitadas:
--   • care_cycles.assigned_professional_id e care_sessions.professional_id são
--     NOT NULL -> não dá pra "zerar". Mantemos o PP que sai como titular nominal
--     do ciclo até alguém assumir; o "congelamento" do rateio do PP que sai é feito
--     no momento do assume (depois que o novo PP vira titular), criando os
--     sub_pp_repasses das sessões já realizadas por ele.

-- =========================================================================
-- 1. Tabela de auditoria do handover (motivo + quem disparou + vínculo demanda)
-- =========================================================================
CREATE TABLE IF NOT EXISTS public.care_handovers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cycle_id uuid NOT NULL REFERENCES public.care_cycles (id) ON DELETE CASCADE,
  patient_id uuid NOT NULL REFERENCES public.patients (id) ON DELETE CASCADE,
  demand_id uuid REFERENCES public.demands (id) ON DELETE SET NULL,
  from_professional_id uuid REFERENCES public.professionals (id) ON DELETE SET NULL,
  to_professional_id uuid REFERENCES public.professionals (id) ON DELETE SET NULL,
  reason_code text NOT NULL CHECK (reason_code IN (
    'mudanca_cidade', 'indisponibilidade', 'questao_clinica', 'solicitacao_paciente', 'outro'
  )),
  reason_text text,
  initiated_by_role text NOT NULL CHECK (initiated_by_role IN ('pp', 'gestao', 'paciente')),
  initiated_by_user uuid,
  status text NOT NULL DEFAULT 'aberta' CHECK (status IN ('aberta', 'assumida', 'cancelada')),
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_care_handovers_cycle ON public.care_handovers (cycle_id);
CREATE INDEX IF NOT EXISTS idx_care_handovers_patient ON public.care_handovers (patient_id);
CREATE INDEX IF NOT EXISTS idx_care_handovers_demand ON public.care_handovers (demand_id);
CREATE INDEX IF NOT EXISTS idx_care_handovers_status ON public.care_handovers (status);

ALTER TABLE public.care_handovers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS care_handovers_staff ON public.care_handovers;
CREATE POLICY care_handovers_staff ON public.care_handovers
  FOR ALL TO authenticated
  USING (public.is_staff_role(ARRAY['admin', 'gestao', 'financeiro']::public.user_role[]))
  WITH CHECK (public.is_staff_role(ARRAY['admin', 'gestao']::public.user_role[]));

DROP POLICY IF EXISTS care_handovers_pp_read ON public.care_handovers;
CREATE POLICY care_handovers_pp_read ON public.care_handovers
  FOR SELECT TO authenticated
  USING (
    from_professional_id = public.current_professional_id()
    OR to_professional_id = public.current_professional_id()
  );

-- =========================================================================
-- 2. Trigger: quando um PP ASSUME a demanda de continuidade do handover,
--    reatribui o ciclo + sessões futuras e congela o repasse do PP que saiu.
-- =========================================================================
CREATE OR REPLACE FUNCTION public.apply_continuidade_handover_on_alloc()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_departing uuid;
  v_new uuid := NEW.assigned_professional_id;
  v_session record;
BEGIN
  -- Só nos interessa a transição aberta -> alocada de uma continuidade de ciclo.
  IF NOT (
    COALESCE(OLD.status, 'aberta') = 'aberta'
    AND NEW.status = 'alocada'
    AND NEW.demand_type = 'continuidade'
    AND NEW.cycle_id IS NOT NULL
    AND v_new IS NOT NULL
  ) THEN
    RETURN NEW;
  END IF;

  SELECT assigned_professional_id INTO v_departing
  FROM public.care_cycles
  WHERE id = NEW.cycle_id;

  -- Reassumir pelo mesmo PP (ex.: demanda de agendamento do próprio ciclo) é no-op.
  IF v_departing IS NULL OR v_departing = v_new THEN
    RETURN NEW;
  END IF;

  -- Novo titular do ciclo.
  UPDATE public.care_cycles
  SET assigned_professional_id = v_new, updated_at = now()
  WHERE id = NEW.cycle_id;

  -- Sessões que ainda não aconteceram passam para o novo titular (serão reagendadas).
  UPDATE public.care_sessions
  SET professional_id = v_new, updated_at = now()
  WHERE cycle_id = NEW.cycle_id
    AND status IN ('prevista'::public.session_status, 'remarcada'::public.session_status);

  -- Congela o repasse do PP que saiu: para cada sessão JÁ realizada por ele,
  -- cria o repasse proporcional (percentual do próprio PP) via máquina de sub-PP.
  -- Como o titular do ciclo agora é o novo PP, ensure_sub_pp_repasse passa a tratar
  -- as sessões do PP que saiu como "substituto" e gera o repasse dele.
  -- A sessão de avaliação é remunerada à parte (assessment_pp_repasses / adiantamento),
  -- então fica de fora aqui para não pagar em dobro.
  FOR v_session IN
    SELECT s.id
    FROM public.care_sessions s
    WHERE s.cycle_id = NEW.cycle_id
      AND s.status = 'realizada'::public.session_status
      AND s.professional_id = v_departing
      AND s.is_assessment_session = false
  LOOP
    PERFORM public.ensure_sub_pp_repasse(v_session.id);
  END LOOP;

  -- Fecha o registro de handover.
  UPDATE public.care_handovers
  SET to_professional_id = v_new, status = 'assumida', resolved_at = now()
  WHERE demand_id = NEW.id AND status = 'aberta';

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_demands_continuidade_handover ON public.demands;
CREATE TRIGGER trg_demands_continuidade_handover
  AFTER UPDATE OF status ON public.demands
  FOR EACH ROW
  EXECUTE FUNCTION public.apply_continuidade_handover_on_alloc();

-- =========================================================================
-- 3. RPC: descontinuar/trocar o PP de um ciclo (dispara o handover)
--    Permissão: o PP titular do ciclo (self-service) OU gestão/admin.
-- =========================================================================
CREATE OR REPLACE FUNCTION public.discontinue_patient_care(
  p_cycle_id uuid,
  p_reason_code text,
  p_reason_text text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_cycle public.care_cycles%ROWTYPE;
  v_pp uuid := public.current_professional_id();
  v_is_staff boolean := public.is_staff_role(ARRAY['admin', 'gestao']::public.user_role[]);
  v_departing uuid;
  v_role text;
  v_patient public.patients%ROWTYPE;
  v_address_id uuid;
  v_region_id uuid;
  v_profession public.profession_type;
  v_tech_category public.pp_technical_category;
  v_patient_name text;
  v_departing_user uuid;
  v_demand_id uuid;
  v_handover_id uuid;
BEGIN
  IF p_reason_code NOT IN ('mudanca_cidade', 'indisponibilidade', 'questao_clinica', 'solicitacao_paciente', 'outro') THEN
    RAISE EXCEPTION 'Motivo inválido';
  END IF;
  IF p_reason_code = 'outro' AND (p_reason_text IS NULL OR btrim(p_reason_text) = '') THEN
    RAISE EXCEPTION 'Descreva o motivo da troca';
  END IF;

  SELECT * INTO v_cycle FROM public.care_cycles WHERE id = p_cycle_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Ciclo não encontrado';
  END IF;

  IF v_cycle.status = 'fechado_financeiramente'
     OR EXISTS (SELECT 1 FROM public.financial_closures fc WHERE fc.cycle_id = p_cycle_id) THEN
    RAISE EXCEPTION 'Ciclo já encerrado financeiramente';
  END IF;

  v_departing := v_cycle.assigned_professional_id;

  -- Permissão: titular do ciclo ou gestão/admin.
  IF v_is_staff THEN
    v_role := 'gestao';
  ELSIF v_pp IS NOT NULL AND v_pp = v_departing THEN
    v_role := 'pp';
  ELSE
    RAISE EXCEPTION 'Sem permissão para descontinuar este atendimento';
  END IF;

  -- Idempotência: se já existe continuidade aberta para este ciclo, devolve ela.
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

  SELECT * INTO v_patient FROM public.patients WHERE id = v_cycle.patient_id;
  v_patient_name := v_patient.full_name;
  v_region_id := COALESCE(v_cycle.region_id, v_patient.region_id);
  v_tech_category := v_patient.technical_category;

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

  -- Libera o paciente (operacionalmente sem titular ativo).
  UPDATE public.patients
  SET allocated_professional_id = NULL, updated_at = now()
  WHERE id = v_cycle.patient_id;

  -- Tira da agenda as sessões que ainda não aconteceram (serão reagendadas pelo
  -- novo titular ao assumir). professional_id continua = PP que saiu (NOT NULL)
  -- até o assume reatribuir.
  UPDATE public.care_sessions
  SET scheduled_at = NULL, status = 'prevista'::public.session_status, updated_at = now()
  WHERE cycle_id = p_cycle_id
    AND status IN ('prevista'::public.session_status, 'remarcada'::public.session_status);

  -- Abre a demanda de continuidade no pool, vinculada ao mesmo ciclo pago.
  INSERT INTO public.demands (
    patient_id, address_id, region_id, required_profession, status,
    demand_type, request_source, technical_category, cycle_id, notes
  ) VALUES (
    v_cycle.patient_id, v_address_id, v_region_id, v_profession, 'aberta',
    'continuidade', 'gestao', v_tech_category, p_cycle_id,
    format(
      'Troca de profissional (%s). Continuidade do ciclo %s. Motivo: %s%s',
      v_role,
      v_cycle.cycle_number,
      p_reason_code,
      CASE WHEN p_reason_text IS NOT NULL AND btrim(p_reason_text) <> ''
        THEN ' — ' || p_reason_text ELSE '' END
    )
  )
  RETURNING id INTO v_demand_id;

  INSERT INTO public.care_handovers (
    cycle_id, patient_id, demand_id, from_professional_id,
    reason_code, reason_text, initiated_by_role, initiated_by_user, status
  ) VALUES (
    p_cycle_id, v_cycle.patient_id, v_demand_id, v_departing,
    p_reason_code, p_reason_text, v_role, auth.uid(), 'aberta'
  )
  RETURNING id INTO v_handover_id;

  -- Avisa a família que estamos designando um novo profissional.
  PERFORM public.notify_patient_responsibles(
    v_cycle.patient_id,
    'geral'::public.notification_type,
    'Continuidade do atendimento',
    coalesce(v_patient_name, 'Paciente')
      || ': estamos designando um novo profissional parceiro para dar continuidade ao seu ciclo. Não é preciso pagar novamente.',
    jsonb_build_object('cycle_id', p_cycle_id, 'demand_id', v_demand_id, 'href', '/paciente/solicitar')
  );

  -- Avisa o PP que saiu (confirmação do desligamento).
  SELECT user_id INTO v_departing_user FROM public.professionals WHERE id = v_departing;
  IF v_departing_user IS NOT NULL THEN
    PERFORM public.notify_professional_user(
      v_departing,
      'geral'::public.notification_type,
      'Descontinuidade registrada',
      coalesce(v_patient_name, 'Paciente')
        || ': a descontinuidade foi registrada. As sessões já realizadas serão repassadas normalmente.',
      jsonb_build_object('cycle_id', p_cycle_id, 'handover_id', v_handover_id, 'href', '/profissional/agenda')
    );
  END IF;

  RETURN jsonb_build_object(
    'cycle_id', p_cycle_id,
    'demand_id', v_demand_id,
    'handover_id', v_handover_id,
    'from_professional_id', v_departing,
    'initiated_by_role', v_role,
    'already_open', false
  );
END;
$$;

REVOKE ALL ON FUNCTION public.discontinue_patient_care(uuid, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.discontinue_patient_care(uuid, text, text) TO authenticated;
