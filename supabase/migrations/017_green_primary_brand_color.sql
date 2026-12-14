ALTER TABLE public.app_settings
  ALTER COLUMN primary_color SET DEFAULT '#059669';

UPDATE public.app_settings
SET primary_color = '#059669',
    updated_at = pg_catalog.now()
WHERE pg_catalog.lower(primary_color) = '#801428';
