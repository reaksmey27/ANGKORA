CREATE TABLE IF NOT EXISTS public.product_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id TEXT NOT NULL REFERENCES public.catalog_items(id) ON DELETE CASCADE,
  storage_path TEXT NOT NULL UNIQUE,
  alt_text TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_product_images_product_order
  ON public.product_images (product_id, sort_order, created_at);

ALTER TABLE public.product_images ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.product_images FROM anon, authenticated;
GRANT SELECT ON TABLE public.product_images TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.product_images TO authenticated;
GRANT SELECT ON TABLE public.product_images TO service_role;

DROP POLICY IF EXISTS product_images_read_published ON public.product_images;
CREATE POLICY product_images_read_published
  ON public.product_images FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.catalog_items
      WHERE catalog_items.id = product_images.product_id
        AND catalog_items.is_published = TRUE
    )
  );

DROP POLICY IF EXISTS product_images_manage_admin ON public.product_images;
CREATE POLICY product_images_manage_admin
  ON public.product_images FOR ALL TO authenticated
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
  'product-images',
  'product-images',
  FALSE,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
ON CONFLICT (id) DO UPDATE
SET
  public = FALSE,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS product_image_objects_read_published ON storage.objects;
CREATE POLICY product_image_objects_read_published
  ON storage.objects FOR SELECT TO anon, authenticated
  USING (
    bucket_id = 'product-images'
    AND EXISTS (
      SELECT 1
      FROM public.product_images
      JOIN public.catalog_items
        ON catalog_items.id = product_images.product_id
      WHERE product_images.storage_path = storage.objects.name
        AND catalog_items.is_published = TRUE
    )
  );

DROP POLICY IF EXISTS product_image_objects_read_admin ON storage.objects;
CREATE POLICY product_image_objects_read_admin
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'product-images'
    AND public.is_admin()
  );

DROP POLICY IF EXISTS product_image_objects_insert_admin ON storage.objects;
CREATE POLICY product_image_objects_insert_admin
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'product-images'
    AND public.is_admin()
  );

DROP POLICY IF EXISTS product_image_objects_update_admin ON storage.objects;
CREATE POLICY product_image_objects_update_admin
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'product-images'
    AND public.is_admin()
  )
  WITH CHECK (
    bucket_id = 'product-images'
    AND public.is_admin()
  );

DROP POLICY IF EXISTS product_image_objects_delete_admin ON storage.objects;
CREATE POLICY product_image_objects_delete_admin
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'product-images'
    AND public.is_admin()
  );
