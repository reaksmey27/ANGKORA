ALTER TABLE public.app_settings
  ALTER COLUMN marketplace_name SET DEFAULT 'ANGKORA';

UPDATE public.app_settings
SET marketplace_name = 'ANGKORA'
WHERE marketplace_name = 'Cambodia Deals';
