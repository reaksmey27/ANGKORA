CREATE TABLE IF NOT EXISTS public.banners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 120),
  title_km TEXT NOT NULL CHECK (char_length(btrim(title_km)) BETWEEN 1 AND 120),
  description TEXT NOT NULL DEFAULT '' CHECK (char_length(description) <= 500),
  destination_url TEXT,
  desktop_image_path TEXT NOT NULL,
  mobile_image_path TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT banners_valid_schedule
    CHECK (starts_at IS NULL OR ends_at IS NULL OR ends_at > starts_at)
);

CREATE INDEX IF NOT EXISTS idx_banners_visibility_order
  ON public.banners (is_active, sort_order, starts_at, ends_at);

ALTER TABLE public.banners ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.banners FROM anon, authenticated;
GRANT SELECT ON TABLE public.banners TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.banners TO authenticated;
GRANT ALL PRIVILEGES ON TABLE public.banners TO service_role;

DROP POLICY IF EXISTS banners_read_visible ON public.banners;
CREATE POLICY banners_read_visible
  ON public.banners FOR SELECT TO anon, authenticated
  USING (
    is_active = TRUE
    AND (starts_at IS NULL OR starts_at <= NOW())
    AND (ends_at IS NULL OR ends_at > NOW())
  );

DROP POLICY IF EXISTS admin_manage_banners ON public.banners;
CREATE POLICY admin_manage_banners
  ON public.banners FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

INSERT INTO storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
VALUES (
  'banner-images',
  'banner-images',
  TRUE,
  10485760,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
ON CONFLICT (id) DO UPDATE
SET
  public = TRUE,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS banner_image_objects_read_public ON storage.objects;
CREATE POLICY banner_image_objects_read_public
  ON storage.objects FOR SELECT TO anon, authenticated
  USING (bucket_id = 'banner-images');

DROP POLICY IF EXISTS banner_image_objects_insert_admin ON storage.objects;
CREATE POLICY banner_image_objects_insert_admin
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'banner-images'
    AND public.is_admin()
  );

DROP POLICY IF EXISTS banner_image_objects_update_admin ON storage.objects;
CREATE POLICY banner_image_objects_update_admin
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'banner-images'
    AND public.is_admin()
  )
  WITH CHECK (
    bucket_id = 'banner-images'
    AND public.is_admin()
  );

DROP POLICY IF EXISTS banner_image_objects_delete_admin ON storage.objects;
CREATE POLICY banner_image_objects_delete_admin
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'banner-images'
    AND public.is_admin()
  );

CREATE OR REPLACE FUNCTION public.admin_reorder_banners(banner_ids UUID[])
RETURNS VOID
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  banner_count BIGINT;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only administrators can reorder banners.';
  END IF;

  SELECT COUNT(*)
  INTO banner_count
  FROM public.banners;

  IF banner_ids IS NULL
    OR cardinality(banner_ids) <> banner_count
    OR EXISTS (
      SELECT 1
      FROM unnest(banner_ids) AS submitted(id)
      GROUP BY submitted.id
      HAVING COUNT(*) > 1
    )
    OR EXISTS (
      SELECT 1
      FROM unnest(banner_ids) AS submitted(id)
      LEFT JOIN public.banners AS banner ON banner.id = submitted.id
      WHERE banner.id IS NULL
    )
  THEN
    RAISE EXCEPTION 'The submitted banner order is invalid.';
  END IF;

  UPDATE public.banners AS banner
  SET
    sort_order = submitted.ordinality - 1,
    updated_at = NOW()
  FROM unnest(banner_ids) WITH ORDINALITY AS submitted(id, ordinality)
  WHERE banner.id = submitted.id;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_reorder_banners(UUID[])
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_reorder_banners(UUID[])
  TO authenticated;
