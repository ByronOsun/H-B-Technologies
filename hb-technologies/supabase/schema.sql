-- ============================================================
--  VIZIA Technologies — Supabase Schema
--  Run this in: Supabase Dashboard → SQL Editor → New query
-- ============================================================

-- ── 1. Hero / Splash carousel slides ─────────────────────────
CREATE TABLE IF NOT EXISTS hero_slides (
  id          UUID        DEFAULT gen_random_uuid() PRIMARY KEY,
  image_url   TEXT        NOT NULL,
  badge       TEXT,
  title       TEXT,
  subtitle    TEXT,
  cta_label   TEXT        DEFAULT 'Request Consultation',
  cta_href    TEXT        DEFAULT '/book-consultation',
  sort_order  INTEGER     DEFAULT 0,
  active      BOOLEAN     DEFAULT true,
  created_at  TIMESTAMPTZ DEFAULT now()
);

-- ── 2. Team member profiles ───────────────────────────────────
CREATE TABLE IF NOT EXISTS team_members (
  id          UUID        DEFAULT gen_random_uuid() PRIMARY KEY,
  name        TEXT        NOT NULL,
  role        TEXT        NOT NULL,
  bio         TEXT,
  photo_url   TEXT,               -- Supabase Storage URL or external URL
  sort_order  INTEGER     DEFAULT 0,
  active      BOOLEAN     DEFAULT true,
  created_at  TIMESTAMPTZ DEFAULT now()
);

-- ── 3. Row-Level Security ─────────────────────────────────────
ALTER TABLE hero_slides  ENABLE ROW LEVEL SECURITY;
ALTER TABLE team_members ENABLE ROW LEVEL SECURITY;

-- Anyone can read (public site)
CREATE POLICY "Public read hero_slides"
  ON hero_slides FOR SELECT USING (true);

CREATE POLICY "Public read team_members"
  ON team_members FOR SELECT USING (true);

-- No write policies: the admin editor writes through server routes using the
-- service-role key, which bypasses RLS. Never grant anon write access here.

-- ── 4. Storage bucket ─────────────────────────────────────────
-- Run this or create the bucket manually in:
-- Supabase Dashboard → Storage → New bucket
--   Name:   vizia-media
--   Public: YES (toggle on)

INSERT INTO storage.buckets (id, name, public)
VALUES ('vizia-media', 'vizia-media', true)
ON CONFLICT (id) DO NOTHING;

-- Allow anyone to read files (public bucket)
CREATE POLICY "Public read vizia-media"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'vizia-media');

-- Uploads go through /api/upload with the service-role key, so there are no
-- INSERT/UPDATE/DELETE policies: anonymous users cannot add or remove files.
UPDATE storage.buckets
SET file_size_limit    = 104857600,
    allowed_mime_types = ARRAY['image/jpeg','image/png','image/webp','image/gif','image/avif',
                               'video/mp4','video/webm','video/ogg','video/quicktime']
WHERE id = 'vizia-media';

-- ── 5. Managed site content (read/written only by the server) ─
CREATE TABLE IF NOT EXISTS site_content (
  id          INTEGER     PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  content     JSONB       NOT NULL,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE site_content ENABLE ROW LEVEL SECURITY;
