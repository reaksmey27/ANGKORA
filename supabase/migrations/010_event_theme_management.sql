CREATE TABLE IF NOT EXISTS public.events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template_key TEXT NOT NULL DEFAULT 'custom'
    CHECK (template_key IN (
      'khmer-new-year',
      'pchum-ben',
      'water-festival',
      'christmas',
      'new-year',
      'valentines-day',
      'womens-day',
      'black-friday',
      'back-to-school',
      'summer-sale',
      'independence-day',
      'custom'
    )),
  name TEXT NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 120),
  name_km TEXT NOT NULL CHECK (length(btrim(name_km)) BETWEEN 1 AND 120),
  description TEXT NOT NULL DEFAULT '' CHECK (length(description) <= 1000),
  description_km TEXT NOT NULL DEFAULT '' CHECK (length(description_km) <= 1000),
  banner_image_path TEXT,
  selected_product_ids TEXT[] NOT NULL DEFAULT '{}'
    CHECK (cardinality(selected_product_ids) <= 100),
  theme_settings JSONB NOT NULL DEFAULT '{}'::jsonb
    CHECK (jsonb_typeof(theme_settings) = 'object'),
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT events_valid_schedule CHECK (ends_at > starts_at),
  CONSTRAINT events_no_overlapping_active_windows
    EXCLUDE USING gist (
      (tstzrange(starts_at, ends_at, '[)')) WITH &&
    )
    WHERE (is_active)
);

CREATE INDEX IF NOT EXISTS events_active_schedule_idx
  ON public.events (starts_at, ends_at)
  WHERE (is_active);

ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON TABLE public.events TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.events TO authenticated;
GRANT SELECT, UPDATE ON TABLE public.events TO service_role;

DROP POLICY IF EXISTS events_public_read_active ON public.events;
CREATE POLICY events_public_read_active
  ON public.events FOR SELECT TO anon, authenticated
  USING (
    is_active
    AND starts_at <= now()
    AND ends_at > now()
  );

DROP POLICY IF EXISTS events_admin_manage ON public.events;
CREATE POLICY events_admin_manage
  ON public.events FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE OR REPLACE FUNCTION public.expire_scheduled_events()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
  expired_count INTEGER;
BEGIN
  UPDATE public.events
  SET is_active = FALSE,
      updated_at = pg_catalog.now()
  WHERE is_active
    AND ends_at <= pg_catalog.now();

  GET DIAGNOSTICS expired_count = ROW_COUNT;
  RETURN expired_count;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_set_event_enabled(
  p_event_id UUID,
  p_is_active BOOLEAN
)
RETURNS public.events
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
  event_row public.events;
BEGIN
  SELECT * INTO event_row
  FROM public.events
  WHERE id = p_event_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Event not found.' USING ERRCODE = 'P0002';
  END IF;

  IF p_is_active AND event_row.ends_at <= pg_catalog.now() THEN
    RAISE EXCEPTION 'This event has expired. Edit its schedule before activating it.'
      USING ERRCODE = '22023';
  END IF;

  UPDATE public.events
  SET is_active = p_is_active,
      updated_at = pg_catalog.now()
  WHERE id = p_event_id
  RETURNING * INTO event_row;

  RETURN event_row;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_activate_event_now(p_event_id UUID)
RETURNS public.events
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
  event_row public.events;
BEGIN
  SELECT * INTO event_row
  FROM public.events
  WHERE id = p_event_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Event not found.' USING ERRCODE = 'P0002';
  END IF;

  IF event_row.ends_at <= pg_catalog.now() THEN
    RAISE EXCEPTION 'This event has expired. Edit its schedule before activating it.'
      USING ERRCODE = '22023';
  END IF;

  UPDATE public.events
  SET is_active = TRUE,
      starts_at = pg_catalog.now(),
      updated_at = pg_catalog.now()
  WHERE id = p_event_id
  RETURNING * INTO event_row;

  RETURN event_row;
END;
$function$;

CREATE OR REPLACE FUNCTION public.validate_active_event_schedule()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
BEGIN
  IF NEW.is_active AND NEW.ends_at <= pg_catalog.now() THEN
    RAISE EXCEPTION 'An expired event cannot be enabled. Change its schedule first.'
      USING ERRCODE = '22023';
  END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS events_validate_active_schedule ON public.events;
CREATE TRIGGER events_validate_active_schedule
  BEFORE INSERT OR UPDATE OF is_active, starts_at, ends_at
  ON public.events
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_active_event_schedule();

REVOKE ALL ON FUNCTION public.expire_scheduled_events() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_set_event_enabled(UUID, BOOLEAN) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_activate_event_now(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.expire_scheduled_events() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_set_event_enabled(UUID, BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_activate_event_now(UUID) TO authenticated;

INSERT INTO storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
VALUES (
  'event-images',
  'event-images',
  TRUE,
  10485760,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS event_images_public_read ON storage.objects;
CREATE POLICY event_images_public_read
  ON storage.objects FOR SELECT TO anon, authenticated
  USING (bucket_id = 'event-images');

DROP POLICY IF EXISTS event_images_admin_insert ON storage.objects;
CREATE POLICY event_images_admin_insert
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'event-images' AND public.is_admin());

DROP POLICY IF EXISTS event_images_admin_update ON storage.objects;
CREATE POLICY event_images_admin_update
  ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'event-images' AND public.is_admin())
  WITH CHECK (bucket_id = 'event-images' AND public.is_admin());

DROP POLICY IF EXISTS event_images_admin_delete ON storage.objects;
CREATE POLICY event_images_admin_delete
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'event-images' AND public.is_admin());
