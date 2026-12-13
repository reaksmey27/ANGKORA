ALTER TABLE public.app_settings
  ADD COLUMN IF NOT EXISTS marketplace_name TEXT NOT NULL DEFAULT 'Cambodia Deals',
  ADD COLUMN IF NOT EXISTS marketplace_logo_path TEXT,
  ADD COLUMN IF NOT EXISTS marketplace_description TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS contact_email TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS contact_phone TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS contact_telegram TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS currency TEXT NOT NULL DEFAULT 'USD',
  ADD COLUMN IF NOT EXISTS khr_per_usd NUMERIC(12, 4),
  ADD COLUMN IF NOT EXISTS default_language TEXT NOT NULL DEFAULT 'en',
  ADD COLUMN IF NOT EXISTS default_theme TEXT NOT NULL DEFAULT 'light',
  ADD COLUMN IF NOT EXISTS primary_color TEXT NOT NULL DEFAULT '#801428',
  ADD COLUMN IF NOT EXISTS secondary_color TEXT NOT NULL DEFAULT '#C29B61',
  ADD COLUMN IF NOT EXISTS background_color TEXT NOT NULL DEFAULT '#FAF9F7',
  ADD COLUMN IF NOT EXISTS appearance_settings JSONB NOT NULL
    DEFAULT '{"homepageLayout":"standard","buttonStyle":"rounded","productCardStyle":"standard","categoryCardStyle":"standard"}'::JSONB,
  ADD COLUMN IF NOT EXISTS homepage_sections JSONB NOT NULL
    DEFAULT '{"heroBanner":true,"categories":true,"featuredProducts":true}'::JSONB,
  ADD COLUMN IF NOT EXISTS show_homepage_banners BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS featured_product_ids TEXT[];

ALTER TABLE public.app_settings
  DROP CONSTRAINT IF EXISTS app_settings_currency_check,
  DROP CONSTRAINT IF EXISTS app_settings_language_check,
  DROP CONSTRAINT IF EXISTS app_settings_theme_check,
  DROP CONSTRAINT IF EXISTS app_settings_primary_color_check,
  DROP CONSTRAINT IF EXISTS app_settings_secondary_color_check,
  DROP CONSTRAINT IF EXISTS app_settings_background_color_check,
  DROP CONSTRAINT IF EXISTS app_settings_appearance_object_check,
  DROP CONSTRAINT IF EXISTS app_settings_homepage_sections_object_check,
  DROP CONSTRAINT IF EXISTS app_settings_featured_products_limit_check,
  DROP CONSTRAINT IF EXISTS app_settings_marketplace_name_limit_check,
  DROP CONSTRAINT IF EXISTS app_settings_marketplace_description_limit_check;

ALTER TABLE public.app_settings
  ADD CONSTRAINT app_settings_currency_check
    CHECK (
      currency IN ('USD', 'KHR')
      AND (
        currency = 'USD'
        OR (khr_per_usd IS NOT NULL AND khr_per_usd > 0)
      )
    ),
  ADD CONSTRAINT app_settings_language_check
    CHECK (default_language IN ('en', 'km')),
  ADD CONSTRAINT app_settings_theme_check
    CHECK (default_theme IN ('light', 'dark')),
  ADD CONSTRAINT app_settings_primary_color_check
    CHECK (primary_color ~ '^#[0-9A-Fa-f]{6}$'),
  ADD CONSTRAINT app_settings_secondary_color_check
    CHECK (secondary_color ~ '^#[0-9A-Fa-f]{6}$'),
  ADD CONSTRAINT app_settings_background_color_check
    CHECK (background_color ~ '^#[0-9A-Fa-f]{6}$'),
  ADD CONSTRAINT app_settings_appearance_object_check
    CHECK (JSONB_TYPEOF(appearance_settings) = 'object'),
  ADD CONSTRAINT app_settings_homepage_sections_object_check
    CHECK (JSONB_TYPEOF(homepage_sections) = 'object'),
  ADD CONSTRAINT app_settings_featured_products_limit_check
    CHECK (
      featured_product_ids IS NULL
      OR CARDINALITY(featured_product_ids) <= 100
    ),
  ADD CONSTRAINT app_settings_marketplace_name_limit_check
    CHECK (LENGTH(BTRIM(marketplace_name)) BETWEEN 1 AND 100),
  ADD CONSTRAINT app_settings_marketplace_description_limit_check
    CHECK (LENGTH(marketplace_description) <= 2000);

INSERT INTO public.app_settings (id)
VALUES (TRUE)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.admin_users
  ADD COLUMN IF NOT EXISTS avatar_path TEXT;

CREATE OR REPLACE FUNCTION public.admin_update_profile(
  p_display_name TEXT,
  p_avatar_path TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  admin_row public.admin_users;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Administrator access is required.'
      USING ERRCODE = '42501';
  END IF;

  IF p_display_name IS NULL
    OR LENGTH(BTRIM(p_display_name)) < 1
    OR LENGTH(BTRIM(p_display_name)) > 120
  THEN
    RAISE EXCEPTION 'Admin name must be between 1 and 120 characters.'
      USING ERRCODE = '22023';
  END IF;

  IF p_avatar_path IS NOT NULL
    AND p_avatar_path NOT LIKE (
      'admin-avatars/' || auth.uid()::TEXT || '/%'
    )
  THEN
    RAISE EXCEPTION 'Profile image path does not belong to this administrator.'
      USING ERRCODE = '42501';
  END IF;

  UPDATE public.admin_users
  SET
    display_name = BTRIM(p_display_name),
    avatar_path = p_avatar_path,
    updated_at = pg_catalog.now()
  WHERE auth_user_id = auth.uid()
    AND role = 'admin'
    AND is_active = TRUE
  RETURNING * INTO admin_row;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Active administrator profile not found.'
      USING ERRCODE = 'P0002';
  END IF;

  RETURN pg_catalog.jsonb_build_object(
    'id', admin_row.id,
    'auth_user_id', admin_row.auth_user_id,
    'email', admin_row.email,
    'display_name', admin_row.display_name,
    'role', admin_row.role,
    'is_active', admin_row.is_active,
    'avatar_path', admin_row.avatar_path
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_update_profile(TEXT, TEXT)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_update_profile(TEXT, TEXT)
  TO authenticated;

INSERT INTO storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
VALUES (
  'marketplace-assets',
  'marketplace-assets',
  TRUE,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS marketplace_assets_public_read ON storage.objects;
CREATE POLICY marketplace_assets_public_read
  ON storage.objects FOR SELECT TO anon, authenticated
  USING (bucket_id = 'marketplace-assets');

DROP POLICY IF EXISTS marketplace_assets_admin_insert ON storage.objects;
CREATE POLICY marketplace_assets_admin_insert
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'marketplace-assets'
    AND public.is_admin()
  );

DROP POLICY IF EXISTS marketplace_assets_admin_update ON storage.objects;
CREATE POLICY marketplace_assets_admin_update
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'marketplace-assets'
    AND public.is_admin()
  )
  WITH CHECK (
    bucket_id = 'marketplace-assets'
    AND public.is_admin()
  );

DROP POLICY IF EXISTS marketplace_assets_admin_delete ON storage.objects;
CREATE POLICY marketplace_assets_admin_delete
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'marketplace-assets'
    AND public.is_admin()
  );
