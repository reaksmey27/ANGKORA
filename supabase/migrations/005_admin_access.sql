CREATE TABLE IF NOT EXISTS public.admin_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id UUID UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'admin',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.admin_users
  ADD COLUMN IF NOT EXISTS auth_user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS display_name TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'admin',
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE public.admin_users
  DROP CONSTRAINT IF EXISTS admin_users_role_check;

ALTER TABLE public.admin_users
  ADD CONSTRAINT admin_users_role_check
  CHECK (role IN ('admin', 'super_admin', 'content_manager', 'support_moderator', 'analyst'));

ALTER TABLE public.catalog_categories
  ADD COLUMN IF NOT EXISTS name_km TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS description TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS image_url TEXT,
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE public.catalog_items
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS seller_name TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS seller_contact TEXT NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_email TEXT NOT NULL DEFAULT '',
  action TEXT NOT NULL,
  entity TEXT NOT NULL,
  entity_id TEXT NOT NULL DEFAULT '',
  details JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_created_at
  ON public.admin_audit_logs (created_at DESC);

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_users
    WHERE auth_user_id = auth.uid()
      AND is_active = TRUE
      AND role IN ('admin', 'super_admin')
  );
$$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.admin_users FROM anon, authenticated;
GRANT SELECT ON TABLE public.admin_users TO authenticated;
REVOKE ALL ON TABLE public.admin_audit_logs FROM anon, authenticated;
GRANT SELECT, INSERT ON TABLE public.admin_audit_logs TO authenticated;

DROP POLICY IF EXISTS admin_users_read_self_or_admin ON public.admin_users;
CREATE POLICY admin_users_read_self_or_admin
  ON public.admin_users FOR SELECT TO authenticated
  USING (auth_user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS admin_audit_logs_read_admin ON public.admin_audit_logs;
CREATE POLICY admin_audit_logs_read_admin
  ON public.admin_audit_logs FOR SELECT TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS admin_audit_logs_insert_admin ON public.admin_audit_logs;
CREATE POLICY admin_audit_logs_insert_admin
  ON public.admin_audit_logs FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.catalog_categories,
  public.catalog_items
TO authenticated;

DROP POLICY IF EXISTS admin_manage_catalog_categories ON public.catalog_categories;
CREATE POLICY admin_manage_catalog_categories
  ON public.catalog_categories FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS admin_manage_catalog_items ON public.catalog_items;
CREATE POLICY admin_manage_catalog_items
  ON public.catalog_items FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.app_settings TO authenticated;

DROP POLICY IF EXISTS admin_manage_app_settings ON public.app_settings;
CREATE POLICY admin_manage_app_settings
  ON public.app_settings FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

GRANT SELECT ON TABLE
  public.profiles,
  public.inquiries,
  public.user_activity,
  public.support_tickets
TO authenticated;

DROP POLICY IF EXISTS admin_read_profiles ON public.profiles;
CREATE POLICY admin_read_profiles
  ON public.profiles FOR SELECT TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS admin_read_inquiries ON public.inquiries;
CREATE POLICY admin_read_inquiries
  ON public.inquiries FOR SELECT TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS admin_read_user_activity ON public.user_activity;
CREATE POLICY admin_read_user_activity
  ON public.user_activity FOR SELECT TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS admin_read_support_tickets ON public.support_tickets;
CREATE POLICY admin_read_support_tickets
  ON public.support_tickets FOR SELECT TO authenticated
  USING (public.is_admin());
