INSERT INTO public.event_theme_templates (
  template_key, name, name_km, description, description_km,
  theme_settings, is_system
)
VALUES (
  'default', 'Default', 'លំនាំដើម', 'Clean and modern marketplace design.',
  'រចនាប័ទ្មទីផ្សារស្អាត និងទំនើប។', '{}', TRUE
)
ON CONFLICT (template_key) DO NOTHING;

ALTER TABLE public.app_settings
  ADD COLUMN IF NOT EXISTS selected_theme_key TEXT NOT NULL DEFAULT 'default';

DO $migration$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'app_settings_selected_theme_key_fkey'
      AND conrelid = 'public.app_settings'::regclass
  ) THEN
    ALTER TABLE public.app_settings
      ADD CONSTRAINT app_settings_selected_theme_key_fkey
      FOREIGN KEY (selected_theme_key)
      REFERENCES public.event_theme_templates(template_key)
      ON UPDATE CASCADE ON DELETE RESTRICT;
  END IF;
END;
$migration$;

GRANT SELECT ON TABLE public.event_theme_templates TO service_role;

CREATE OR REPLACE FUNCTION public.admin_select_marketplace_theme(p_template_key TEXT)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Administrator access is required.'
      USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.event_theme_templates
    WHERE template_key = p_template_key
  ) THEN
    RAISE EXCEPTION 'Theme template not found.'
      USING ERRCODE = '22023';
  END IF;

  UPDATE public.app_settings
  SET selected_theme_key = p_template_key,
      updated_at = pg_catalog.now()
  WHERE id = TRUE;

  RETURN p_template_key;
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_select_marketplace_theme(TEXT)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_select_marketplace_theme(TEXT)
  TO authenticated;
