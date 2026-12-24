-- =============================================================================
-- Migration: 20261223163000_cities_multi_state_support.sql
--
-- Libera o cadastro operacional de cidades de qualquer UF do Brasil em
-- `public.cities`, permitindo cidades homônimas em estados distintos na mesma
-- região e evitando duplicidade da mesma cidade/UF em regiões diferentes.
-- =============================================================================

BEGIN;

ALTER TABLE public.cities
  DROP CONSTRAINT IF EXISTS cities_region_id_name_key;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.cities'::regclass
      AND conname = 'cities_region_id_name_state_key'
  ) THEN
    ALTER TABLE public.cities
      ADD CONSTRAINT cities_region_id_name_state_key UNIQUE (region_id, name, state);
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS idx_cities_unique_name_state
  ON public.cities (lower(trim(name)), upper(trim(state)));

NOTIFY pgrst, 'reload schema';

COMMIT;
