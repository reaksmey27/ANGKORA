-- Malis Care (BE Cambodia) Admin Dashboard — Supabase PostgreSQL Schema & Security
-- Builds directly on 001_initial_schema.sql
-- Strictly NO payment, KHQR, ABA PayWay, or banking columns/tables.

-- 1. Extend Member Profiles with member roles (distinct from admin_users) and ban controls
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS member_role TEXT NOT NULL DEFAULT 'member'
    CHECK (member_role IN ('member', 'vip_member', 'ambassador')),
  ADD COLUMN IF NOT EXISTS is_banned BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS banned_reason TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS last_active_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- 2. Dedicated Admin Users Table (strictly isolated from regular profiles)
CREATE TABLE IF NOT EXISTS public.admin_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id UUID UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('super_admin', 'content_manager', 'support_moderator', 'analyst')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Content Categories Table
CREATE TABLE IF NOT EXISTS public.content_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Catalog & Content Items Table (synchronized with Telegram Mini App)
CREATE TABLE IF NOT EXISTS public.content_items (
  id TEXT PRIMARY KEY,
  sku TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  subtitle TEXT NOT NULL DEFAULT '',
  category_slug TEXT NOT NULL REFERENCES public.content_categories(slug) ON UPDATE CASCADE,
  volume TEXT NOT NULL DEFAULT '',
  key_ingredients TEXT[] NOT NULL DEFAULT '{}',
  ritual_step TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  image_url TEXT,
  illustration_key TEXT CHECK (illustration_key IN ('detangling-brush', 'scalp-brush', 'hair-towel')),
  featured BOOLEAN NOT NULL DEFAULT FALSE,
  availability TEXT NOT NULL DEFAULT 'In Stock' CHECK (availability IN ('In Stock', 'Limited Edition')),
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_by_admin_id UUID REFERENCES public.admin_users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Admin Audit Logs (immutable append-only operational trail)
CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_admin_id UUID REFERENCES public.admin_users(id) ON DELETE SET NULL,
  actor_email TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL DEFAULT '',
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Global Application Settings (singleton id = 1)
CREATE TABLE IF NOT EXISTS public.app_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  brand_name TEXT NOT NULL DEFAULT 'Malis Care',
  concierge_location TEXT NOT NULL DEFAULT 'Diamond Twin Tower, Koh Pich, Phnom Penh',
  support_hours TEXT NOT NULL DEFAULT 'Mon–Sun · 09:00–19:00 ICT',
  hero_notice TEXT NOT NULL DEFAULT '',
  maintenance_mode BOOLEAN NOT NULL DEFAULT FALSE,
  allow_new_inquiries BOOLEAN NOT NULL DEFAULT TRUE,
  default_language TEXT NOT NULL DEFAULT 'en' CHECK (default_language IN ('en', 'km')),
  default_theme TEXT NOT NULL DEFAULT 'light' CHECK (default_theme IN ('light', 'dark', 'telegram')),
  updated_by_admin_id UUID REFERENCES public.admin_users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_profiles_banned_role
  ON public.profiles (is_banned, member_role, last_active_at DESC);

CREATE INDEX IF NOT EXISTS idx_content_items_published_cat
  ON public.content_items (is_published, category_slug, featured);

CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_created
  ON public.admin_audit_logs (created_at DESC);

-- 7. Server-side Security Functions (SECURITY DEFINER with safe search_path)
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_users au
    WHERE au.auth_user_id = auth.uid()
      AND au.is_active = TRUE
  );
$$;

CREATE OR REPLACE FUNCTION public.has_admin_role(allowed_roles TEXT[])
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_users au
    WHERE au.auth_user_id = auth.uid()
      AND au.is_active = TRUE
      AND au.role = ANY (allowed_roles)
  );
$$;

-- Prevent regular members from self-assigning VIP roles, unbanning themselves, or altering verification
CREATE OR REPLACE FUNCTION public.guard_profile_privileged_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    NEW.member_role := OLD.member_role;
    NEW.is_banned := OLD.is_banned;
    NEW.banned_reason := OLD.banned_reason;
    NEW.telegram_verified := OLD.telegram_verified;
  END IF;
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_profile_privileged_columns ON public.profiles;
CREATE TRIGGER trg_guard_profile_privileged_columns
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_profile_privileged_columns();

-- 8. Enable Row Level Security (RLS) on all Admin & Content tables
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

-- Admin Users RLS: Admins can view directory; ONLY super_admin can insert/update other admins (never self-escalate)
CREATE POLICY "Admins view admin directory"
  ON public.admin_users FOR SELECT
  USING (public.is_admin());

CREATE POLICY "Super admins create admins"
  ON public.admin_users FOR INSERT
  WITH CHECK (public.has_admin_role(ARRAY['super_admin']));

CREATE POLICY "Super admins update admins"
  ON public.admin_users FOR UPDATE
  USING (public.has_admin_role(ARRAY['super_admin']))
  WITH CHECK (
    public.has_admin_role(ARRAY['super_admin'])
    AND (auth_user_id IS DISTINCT FROM auth.uid() OR role = 'super_admin')
  );

-- Content Categories & Items RLS: Public reads published/active; Content Managers & Super Admins write
CREATE POLICY "Public reads active categories"
  ON public.content_categories FOR SELECT
  USING (is_active = TRUE OR public.is_admin());

CREATE POLICY "Content admins manage categories"
  ON public.content_categories FOR ALL
  USING (public.has_admin_role(ARRAY['super_admin', 'content_manager']))
  WITH CHECK (public.has_admin_role(ARRAY['super_admin', 'content_manager']));

CREATE POLICY "Public reads published content"
  ON public.content_items FOR SELECT
  USING (is_published = TRUE OR public.is_admin());

CREATE POLICY "Content admins manage content"
  ON public.content_items FOR ALL
  USING (public.has_admin_role(ARRAY['super_admin', 'content_manager']))
  WITH CHECK (public.has_admin_role(ARRAY['super_admin', 'content_manager']));

-- Admin Profiles Read/Moderate Policies on User Tables
CREATE POLICY "Admins view all member profiles"
  ON public.profiles FOR SELECT
  USING (public.is_admin());

CREATE POLICY "Moderators update member ban and roles"
  ON public.profiles FOR UPDATE
  USING (public.has_admin_role(ARRAY['super_admin', 'support_moderator']))
  WITH CHECK (public.has_admin_role(ARRAY['super_admin', 'support_moderator']));

CREATE POLICY "Admins view all user activity"
  ON public.user_activity FOR SELECT
  USING (public.is_admin());

CREATE POLICY "Admins view all inquiries"
  ON public.inquiries FOR SELECT
  USING (public.is_admin());

-- Audit Logs RLS: Admins read; Admins append (never update/delete audit trail)
CREATE POLICY "Admins view audit logs"
  ON public.admin_audit_logs FOR SELECT
  USING (public.is_admin());

CREATE POLICY "Admins insert audit logs"
  ON public.admin_audit_logs FOR INSERT
  WITH CHECK (public.is_admin());

-- App Settings RLS: Public reads config; Super Admin updates
CREATE POLICY "Public reads app settings"
  ON public.app_settings FOR SELECT
  USING (TRUE);

CREATE POLICY "Super admins manage app settings"
  ON public.app_settings FOR ALL
  USING (public.has_admin_role(ARRAY['super_admin']))
  WITH CHECK (public.has_admin_role(ARRAY['super_admin']));
