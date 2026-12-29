-- LarsanaCare: YouTube video provider for Academy & LarsanaPill + normalize academy-content storage paths
-- Migration: 20261229120000_academy_youtube_and_storage_paths

-- 1. academy_lessons: video_provider + video_external_id
ALTER TABLE public.academy_lessons
  ADD COLUMN IF NOT EXISTS video_provider text NOT NULL DEFAULT 'storage',
  ADD COLUMN IF NOT EXISTS video_external_id text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'academy_lessons_video_provider_chk'
      AND conrelid = 'public.academy_lessons'::regclass
  ) THEN
    ALTER TABLE public.academy_lessons
      ADD CONSTRAINT academy_lessons_video_provider_chk
      CHECK (video_provider IN ('storage', 'youtube'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'academy_lessons_youtube_id_chk'
      AND conrelid = 'public.academy_lessons'::regclass
  ) THEN
    ALTER TABLE public.academy_lessons
      ADD CONSTRAINT academy_lessons_youtube_id_chk
      CHECK (video_provider <> 'youtube' OR video_external_id ~ '^[A-Za-z0-9_-]{11}$');
  END IF;
END $$;

-- 2. larsanapill_contents: video_provider + video_external_id
ALTER TABLE public.larsanapill_contents
  ADD COLUMN IF NOT EXISTS video_provider text NOT NULL DEFAULT 'storage',
  ADD COLUMN IF NOT EXISTS video_external_id text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'larsanapill_contents_video_provider_chk'
      AND conrelid = 'public.larsanapill_contents'::regclass
  ) THEN
    ALTER TABLE public.larsanapill_contents
      ADD CONSTRAINT larsanapill_contents_video_provider_chk
      CHECK (video_provider IN ('storage', 'youtube'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'larsanapill_contents_youtube_id_chk'
      AND conrelid = 'public.larsanapill_contents'::regclass
  ) THEN
    ALTER TABLE public.larsanapill_contents
      ADD CONSTRAINT larsanapill_contents_youtube_id_chk
      CHECK (video_provider <> 'youtube' OR video_external_id ~ '^[A-Za-z0-9_-]{11}$');
  END IF;
END $$;

-- 3. larsanapill_content_progress: last_position_seconds for video resume
ALTER TABLE public.larsanapill_content_progress
  ADD COLUMN IF NOT EXISTS last_position_seconds int NOT NULL DEFAULT 0;

-- 4. Normalize full Supabase Storage URLs in academy-content to relative object paths
UPDATE public.academy_lessons
SET storage_path = regexp_replace(
  storage_path,
  '^https?://[^/]+/storage/v1/object/(?:public|sign)/academy-content/([^?]+).*$',
  '\1'
)
WHERE storage_path ~ '^https?://[^/]+/storage/v1/object/(?:public|sign)/academy-content/';

UPDATE public.larsanapill_contents
SET storage_path = regexp_replace(
  storage_path,
  '^https?://[^/]+/storage/v1/object/(?:public|sign)/academy-content/([^?]+).*$',
  '\1'
)
WHERE storage_path ~ '^https?://[^/]+/storage/v1/object/(?:public|sign)/academy-content/';
