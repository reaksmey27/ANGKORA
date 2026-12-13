ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS telegram_full_name TEXT,
  ADD COLUMN IF NOT EXISTS telegram_username TEXT,
  ADD COLUMN IF NOT EXISTS photo_url TEXT,
  ADD COLUMN IF NOT EXISTS last_active_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_profiles_verified_last_active
  ON public.profiles (last_active_at DESC NULLS LAST, created_at DESC)
  WHERE telegram_verified = TRUE;

CREATE OR REPLACE FUNCTION public.prevent_profile_privilege_changes()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
BEGIN
  IF current_user NOT IN ('service_role', 'postgres', 'supabase_admin') AND (
    NEW.member_tier IS DISTINCT FROM OLD.member_tier
    OR NEW.telegram_id IS DISTINCT FROM OLD.telegram_id
    OR NEW.telegram_verified IS DISTINCT FROM OLD.telegram_verified
    OR NEW.telegram_full_name IS DISTINCT FROM OLD.telegram_full_name
    OR NEW.telegram_username IS DISTINCT FROM OLD.telegram_username
    OR NEW.photo_url IS DISTINCT FROM OLD.photo_url
    OR NEW.last_active_at IS DISTINCT FROM OLD.last_active_at
    OR NEW.is_banned IS DISTINCT FROM OLD.is_banned
    OR NEW.banned_reason IS DISTINCT FROM OLD.banned_reason
  ) THEN
    RAISE EXCEPTION 'Verified identity, account status, and member role are managed by trusted server operations.'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS profiles_prevent_privilege_changes ON public.profiles;
CREATE TRIGGER profiles_prevent_privilege_changes
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_profile_privilege_changes();
GRANT EXECUTE ON FUNCTION public.prevent_profile_privilege_changes() TO service_role;

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = auth_user_id AND is_banned = FALSE)
  WITH CHECK (auth.uid() = auth_user_id AND is_banned = FALSE);

DROP POLICY IF EXISTS "Users manage own settings" ON public.user_settings;
CREATE POLICY "Users manage own settings"
  ON public.user_settings FOR ALL
  USING (
    profile_id IN (
      SELECT id FROM public.profiles
      WHERE auth_user_id = auth.uid() AND is_banned = FALSE
    )
  )
  WITH CHECK (
    profile_id IN (
      SELECT id FROM public.profiles
      WHERE auth_user_id = auth.uid() AND is_banned = FALSE
    )
  );

DROP POLICY IF EXISTS "Users manage own routine" ON public.routine_steps;
CREATE POLICY "Users manage own routine"
  ON public.routine_steps FOR ALL
  USING (
    profile_id IN (
      SELECT id FROM public.profiles
      WHERE auth_user_id = auth.uid() AND is_banned = FALSE
    )
  )
  WITH CHECK (
    profile_id IN (
      SELECT id FROM public.profiles
      WHERE auth_user_id = auth.uid() AND is_banned = FALSE
    )
  );

DROP POLICY IF EXISTS "Users manage own inquiries" ON public.inquiries;
CREATE POLICY "Users manage own inquiries"
  ON public.inquiries FOR ALL
  USING (
    profile_id IN (
      SELECT id FROM public.profiles
      WHERE auth_user_id = auth.uid() AND is_banned = FALSE
    )
  )
  WITH CHECK (
    profile_id IN (
      SELECT id FROM public.profiles
      WHERE auth_user_id = auth.uid() AND is_banned = FALSE
    )
  );

DROP POLICY IF EXISTS "Users view own activity" ON public.user_activity;
CREATE POLICY "Users view own activity"
  ON public.user_activity FOR ALL
  USING (
    profile_id IN (
      SELECT id FROM public.profiles
      WHERE auth_user_id = auth.uid() AND is_banned = FALSE
    )
  )
  WITH CHECK (
    profile_id IN (
      SELECT id FROM public.profiles
      WHERE auth_user_id = auth.uid() AND is_banned = FALSE
    )
  );

DROP POLICY IF EXISTS "Users manage own notifications" ON public.notifications;
CREATE POLICY "Users manage own notifications"
  ON public.notifications FOR ALL
  USING (
    profile_id IN (
      SELECT id FROM public.profiles
      WHERE auth_user_id = auth.uid() AND is_banned = FALSE
    )
  )
  WITH CHECK (
    profile_id IN (
      SELECT id FROM public.profiles
      WHERE auth_user_id = auth.uid() AND is_banned = FALSE
    )
  );

DROP POLICY IF EXISTS "Users manage own support tickets" ON public.support_tickets;
CREATE POLICY "Users manage own support tickets"
  ON public.support_tickets FOR ALL
  USING (
    profile_id IN (
      SELECT id FROM public.profiles
      WHERE auth_user_id = auth.uid() AND is_banned = FALSE
    )
  )
  WITH CHECK (
    profile_id IN (
      SELECT id FROM public.profiles
      WHERE auth_user_id = auth.uid() AND is_banned = FALSE
    )
  );

CREATE OR REPLACE FUNCTION public.admin_list_users(
  p_search TEXT DEFAULT '',
  p_status TEXT DEFAULT 'all',
  p_limit INTEGER DEFAULT 20,
  p_offset INTEGER DEFAULT 0
)
RETURNS TABLE (
  profile_id UUID,
  full_name TEXT,
  telegram_username TEXT,
  telegram_id BIGINT,
  photo_url TEXT,
  created_at TIMESTAMPTZ,
  last_active_at TIMESTAMPTZ,
  is_banned BOOLEAN,
  total_count BIGINT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  search_term TEXT := pg_catalog.lower(pg_catalog.btrim(COALESCE(p_search, '')));
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Administrator access is required.'
      USING ERRCODE = '42501';
  END IF;
  IF p_status IS NULL OR p_status NOT IN ('all', 'active', 'blocked') THEN
    RAISE EXCEPTION 'Choose a valid user status filter.'
      USING ERRCODE = '22023';
  END IF;
  IF p_limit IS NULL OR p_limit < 1 OR p_limit > 100
    OR p_offset IS NULL OR p_offset < 0 THEN
    RAISE EXCEPTION 'Choose a valid user page.'
      USING ERRCODE = '22023';
  END IF;

  RETURN QUERY
  WITH filtered_users AS (
    SELECT
      p.id,
      COALESCE(NULLIF(p.telegram_full_name, ''), 'Telegram user') AS user_full_name,
      COALESCE(p.telegram_username, '') AS user_telegram_username,
      p.telegram_id,
      p.photo_url,
      p.created_at,
      p.last_active_at,
      p.is_banned
    FROM public.profiles AS p
    WHERE p.telegram_verified = TRUE
      AND (
        search_term = ''
        OR pg_catalog.strpos(pg_catalog.lower(COALESCE(p.telegram_full_name, '')), search_term) > 0
        OR pg_catalog.strpos(pg_catalog.lower(COALESCE(p.telegram_username, '')), search_term) > 0
        OR pg_catalog.strpos(p.telegram_id::TEXT, search_term) > 0
      )
      AND (
        p_status = 'all'
        OR (p_status = 'active' AND p.is_banned = FALSE)
        OR (p_status = 'blocked' AND p.is_banned = TRUE)
      )
  )
  SELECT
    users.id,
    users.user_full_name,
    users.user_telegram_username,
    users.telegram_id,
    users.photo_url,
    users.created_at,
    users.last_active_at,
    users.is_banned,
    pg_catalog.count(*) OVER ()
  FROM filtered_users AS users
  ORDER BY users.last_active_at DESC NULLS LAST, users.created_at DESC
  LIMIT p_limit
  OFFSET p_offset;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_get_user_details(p_profile_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  result JSONB;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Administrator access is required.'
      USING ERRCODE = '42501';
  END IF;

  SELECT pg_catalog.jsonb_build_object(
    'profileId', p.id,
    'fullName', COALESCE(NULLIF(p.telegram_full_name, ''), 'Telegram user'),
    'telegramUsername', COALESCE(p.telegram_username, ''),
    'telegramId', p.telegram_id,
    'photoUrl', p.photo_url,
    'createdAt', p.created_at,
    'lastActiveAt', p.last_active_at,
    'isBlocked', p.is_banned,
    'activity', COALESCE((
      SELECT pg_catalog.jsonb_agg(
        pg_catalog.jsonb_build_object(
          'id', activity.id,
          'title', activity.title,
          'category', activity.category,
          'createdAt', activity.created_at
        )
        ORDER BY activity.created_at DESC
      )
      FROM (
        SELECT a.id, a.title, a.category, a.created_at
        FROM public.user_activity AS a
        WHERE a.profile_id = p.id
        ORDER BY a.created_at DESC
        LIMIT 50
      ) AS activity
    ), '[]'::JSONB)
  )
  INTO result
  FROM public.profiles AS p
  WHERE p.id = p_profile_id
    AND p.telegram_verified = TRUE;

  RETURN result;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_set_user_blocked(
  p_profile_id UUID,
  p_is_blocked BOOLEAN
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  profile_row public.profiles;
  next_reason TEXT;
  actor_email TEXT;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Administrator access is required.'
      USING ERRCODE = '42501';
  END IF;
  IF p_is_blocked IS NULL THEN
    RAISE EXCEPTION 'Choose a valid account status.'
      USING ERRCODE = '22023';
  END IF;

  SELECT * INTO profile_row
  FROM public.profiles
  WHERE id = p_profile_id
    AND telegram_verified = TRUE
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Verified Telegram user not found.'
      USING ERRCODE = 'P0002';
  END IF;

  next_reason := CASE
    WHEN p_is_blocked THEN 'Blocked by an administrator'
    ELSE NULL
  END;

  IF profile_row.is_banned IS DISTINCT FROM p_is_blocked THEN
    UPDATE public.profiles
    SET is_banned = p_is_blocked,
        banned_reason = next_reason,
        updated_at = pg_catalog.now()
    WHERE id = profile_row.id
    RETURNING * INTO profile_row;

    actor_email := COALESCE(
      (auth.jwt() ->> 'email'),
      ''
    );
    INSERT INTO public.admin_audit_logs (
      actor_user_id,
      actor_email,
      action,
      entity,
      entity_id,
      details
    )
    VALUES (
      auth.uid(),
      actor_email,
      CASE WHEN p_is_blocked THEN 'user.block' ELSE 'user.unblock' END,
      'profile',
      profile_row.id::TEXT,
      pg_catalog.jsonb_build_object('is_blocked', p_is_blocked)
    );
  END IF;

  RETURN pg_catalog.jsonb_build_object(
    'profileId', profile_row.id,
    'isBlocked', profile_row.is_banned
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.prevent_profile_privilege_changes() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_list_users(TEXT, TEXT, INTEGER, INTEGER) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_get_user_details(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_set_user_blocked(UUID, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_users(TEXT, TEXT, INTEGER, INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_get_user_details(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_user_blocked(UUID, BOOLEAN) TO authenticated;
