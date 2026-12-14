-- =========================================================
-- MEDCRAFT PUBLIC HOMEPAGE CONTENT MANAGEMENT
-- Adds admin-managed homepage settings, coach profiles,
-- published public updates, and a public media bucket.
-- Does not alter courses, payments, live classes, or certificates.
-- =========================================================

-- Existing Website Updates table: add a safe optional attachment field.
ALTER TABLE public.site_updates
  ADD COLUMN IF NOT EXISTS media_url TEXT;

-- Public homepage copy and introduction video settings.
CREATE TABLE IF NOT EXISTS public.site_homepage_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  hero_kicker TEXT NOT NULL DEFAULT 'MEDCRAFT TELEHEALTH ACADEMY',
  hero_title TEXT NOT NULL DEFAULT 'Become a Certified Medical Virtual Assistant From Anywhere in the World.',
  hero_description TEXT NOT NULL DEFAULT 'Gain practical, industry-relevant telehealth skills through expert-led online training and prepare for a rewarding career in virtual healthcare.',
  video_title TEXT NOT NULL DEFAULT 'Discover MedCraft Telehealth Academy',
  video_description TEXT NOT NULL DEFAULT 'Meet the academy, explore the learning experience and see how our training prepares students for virtual healthcare support.',
  video_url TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.site_homepage_settings (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;

-- Publicly displayed lead coach profiles.
CREATE TABLE IF NOT EXISTS public.site_coaches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  role_title TEXT NOT NULL DEFAULT 'Lead Coach',
  biography TEXT,
  photo_url TEXT,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS site_coaches_public_order_idx
  ON public.site_coaches (is_published, display_order, created_at);

ALTER TABLE public.site_homepage_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_coaches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_updates ENABLE ROW LEVEL SECURITY;

-- Public visitors may read homepage settings and published coach profiles.
DROP POLICY IF EXISTS "Public can read homepage settings" ON public.site_homepage_settings;
CREATE POLICY "Public can read homepage settings"
  ON public.site_homepage_settings
  FOR SELECT TO anon, authenticated
  USING (TRUE);

DROP POLICY IF EXISTS "Admins can manage homepage settings" ON public.site_homepage_settings;
CREATE POLICY "Admins can manage homepage settings"
  ON public.site_homepage_settings
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND LOWER(p.role) IN ('admin', 'super_admin')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND LOWER(p.role) IN ('admin', 'super_admin')
    )
  );

DROP POLICY IF EXISTS "Public can read published coaches" ON public.site_coaches;
CREATE POLICY "Public can read published coaches"
  ON public.site_coaches
  FOR SELECT TO anon, authenticated
  USING (is_published = TRUE);

DROP POLICY IF EXISTS "Admins can manage coach profiles" ON public.site_coaches;
CREATE POLICY "Admins can manage coach profiles"
  ON public.site_coaches
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND LOWER(p.role) IN ('admin', 'super_admin')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND LOWER(p.role) IN ('admin', 'super_admin')
    )
  );

-- Public site can read only updates marked published.
-- Existing admin CRUD policies are preserved.
DROP POLICY IF EXISTS "Public can read published site updates" ON public.site_updates;
CREATE POLICY "Public can read published site updates"
  ON public.site_updates
  FOR SELECT TO anon, authenticated
  USING (status = 'published');

GRANT SELECT ON TABLE public.site_homepage_settings TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.site_homepage_settings TO authenticated;
GRANT SELECT ON TABLE public.site_coaches TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.site_coaches TO authenticated;
GRANT SELECT ON TABLE public.site_updates TO anon, authenticated;

-- A separate public-only bucket keeps public homepage media separate from
-- any existing private course/student media objects.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'site-public',
  'site-public',
  TRUE,
  52428800,
  ARRAY['image/jpeg','image/png','image/webp','image/avif','video/mp4','video/webm','video/quicktime']
)
ON CONFLICT (id) DO UPDATE SET
  public = TRUE,
  file_size_limit = 52428800,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Public can read MedCraft public site media" ON storage.objects;
CREATE POLICY "Public can read MedCraft public site media"
  ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (bucket_id = 'site-public');

DROP POLICY IF EXISTS "Admins can upload MedCraft public site media" ON storage.objects;
CREATE POLICY "Admins can upload MedCraft public site media"
  ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'site-public'
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND LOWER(p.role) IN ('admin', 'super_admin')
    )
  );

DROP POLICY IF EXISTS "Admins can update MedCraft public site media" ON storage.objects;
CREATE POLICY "Admins can update MedCraft public site media"
  ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'site-public'
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND LOWER(p.role) IN ('admin', 'super_admin')
    )
  )
  WITH CHECK (
    bucket_id = 'site-public'
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND LOWER(p.role) IN ('admin', 'super_admin')
    )
  );

DROP POLICY IF EXISTS "Admins can delete MedCraft public site media" ON storage.objects;
CREATE POLICY "Admins can delete MedCraft public site media"
  ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'site-public'
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND LOWER(p.role) IN ('admin', 'super_admin')
    )
  );

NOTIFY pgrst, 'reload schema';

-- Verify all objects exist.
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
  AND table_name IN ('site_updates', 'site_homepage_settings', 'site_coaches')
ORDER BY table_name;

SELECT id, hero_kicker, hero_title, video_url
FROM public.site_homepage_settings
WHERE id = 1;

SELECT id, full_name, role_title, is_published
FROM public.site_coaches
ORDER BY display_order, created_at;
