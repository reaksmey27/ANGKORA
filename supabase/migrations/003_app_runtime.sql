ALTER TABLE public.profiles
  ALTER COLUMN city SET DEFAULT '',
  ALTER COLUMN hair_profile SET DEFAULT '',
  ALTER COLUMN member_tier SET DEFAULT 'Buyer',
  ADD COLUMN IF NOT EXISTS address_lat DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS address_lng DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS address_place_id TEXT,
  ADD COLUMN IF NOT EXISTS address_note TEXT,
  ADD COLUMN IF NOT EXISTS is_banned BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS banned_reason TEXT;

ALTER TABLE public.inquiries
  ADD COLUMN IF NOT EXISTS phone TEXT,
  ADD COLUMN IF NOT EXISTS delivery_lat DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS delivery_lng DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS delivery_place_id TEXT;

ALTER TABLE public.user_settings
  ALTER COLUMN theme SET DEFAULT 'light';

CREATE TABLE IF NOT EXISTS public.catalog_categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS public.catalog_items (
  id TEXT PRIMARY KEY,
  sku TEXT,
  name TEXT NOT NULL,
  subtitle TEXT NOT NULL DEFAULT '',
  brand TEXT,
  volume TEXT,
  category_slug TEXT REFERENCES public.catalog_categories(slug) ON DELETE SET NULL,
  description TEXT NOT NULL DEFAULT '',
  key_ingredients TEXT[] NOT NULL DEFAULT '{}',
  image_url TEXT,
  illustration_key TEXT,
  price_usd NUMERIC(10, 2),
  original_price_usd NUMERIC(10, 2),
  discount_percent INTEGER,
  featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.app_settings (
  id BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (id = TRUE),
  concierge_location TEXT NOT NULL DEFAULT '',
  support_hours TEXT NOT NULL DEFAULT '',
  hero_notice TEXT NOT NULL DEFAULT '',
  maintenance_mode BOOLEAN NOT NULL DEFAULT FALSE,
  allow_new_inquiries BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_catalog_items_published_order
  ON public.catalog_items (is_published, sort_order);

ALTER TABLE public.catalog_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.catalog_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view active catalog categories"
  ON public.catalog_categories FOR SELECT
  USING (is_active = TRUE);

CREATE POLICY "Anyone can view published catalog items"
  ON public.catalog_items FOR SELECT
  USING (is_published = TRUE);

CREATE POLICY "Anyone can view public app settings"
  ON public.app_settings FOR SELECT
  USING (TRUE);
