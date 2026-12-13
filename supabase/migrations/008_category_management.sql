ALTER TABLE public.catalog_categories
  ADD COLUMN IF NOT EXISTS image_path TEXT;

INSERT INTO public.catalog_categories AS existing_category (
  id,
  name,
  name_km,
  slug,
  sort_order,
  is_active
)
VALUES
  ('default-electronics', 'Electronics', 'អេឡិចត្រូនិក', 'electronics', 0, TRUE),
  ('default-fashion', 'Fashion', 'ម៉ូដ', 'fashion', 1, TRUE),
  ('default-home-living', 'Home & Living', 'ផ្ទះ និងការរស់នៅ', 'home-living', 2, TRUE),
  ('default-beauty', 'Beauty', 'សម្រស់', 'beauty', 3, TRUE),
  ('default-sports', 'Sports', 'កីឡា', 'sports', 4, TRUE),
  ('default-vehicles', 'Vehicles', 'យានយន្ត', 'vehicles', 5, TRUE),
  ('default-food-drinks', 'Food & Drinks', 'អាហារ និងភេសជ្ជៈ', 'food-drinks', 6, TRUE),
  ('default-accessories', 'Accessories', 'គ្រឿងបន្ថែម', 'accessories', 7, TRUE),
  ('default-other', 'Other', 'ផ្សេងៗ', 'other', 8, TRUE)
ON CONFLICT (slug) DO UPDATE
SET name_km = CASE
  WHEN existing_category.name_km = ''
    THEN EXCLUDED.name_km
  ELSE existing_category.name_km
END;

CREATE OR REPLACE FUNCTION public.prevent_category_delete_with_products()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.catalog_items
    WHERE category_slug = OLD.slug
  ) THEN
    RAISE EXCEPTION
      'Cannot delete a category with assigned products. Reassign or remove them first.';
  END IF;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS prevent_category_delete_with_products
  ON public.catalog_categories;
CREATE TRIGGER prevent_category_delete_with_products
  BEFORE DELETE ON public.catalog_categories
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_category_delete_with_products();

INSERT INTO storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
VALUES (
  'category-images',
  'category-images',
  TRUE,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
ON CONFLICT (id) DO UPDATE
SET
  public = TRUE,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS category_image_objects_read_public ON storage.objects;
CREATE POLICY category_image_objects_read_public
  ON storage.objects FOR SELECT TO anon, authenticated
  USING (bucket_id = 'category-images');

DROP POLICY IF EXISTS category_image_objects_insert_admin ON storage.objects;
CREATE POLICY category_image_objects_insert_admin
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'category-images'
    AND public.is_admin()
  );

DROP POLICY IF EXISTS category_image_objects_update_admin ON storage.objects;
CREATE POLICY category_image_objects_update_admin
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'category-images'
    AND public.is_admin()
  )
  WITH CHECK (
    bucket_id = 'category-images'
    AND public.is_admin()
  );

DROP POLICY IF EXISTS category_image_objects_delete_admin ON storage.objects;
CREATE POLICY category_image_objects_delete_admin
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'category-images'
    AND public.is_admin()
  );

CREATE OR REPLACE FUNCTION public.admin_reorder_catalog_categories(
  category_ids TEXT[]
)
RETURNS VOID
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  category_count BIGINT;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only administrators can reorder categories.';
  END IF;

  SELECT COUNT(*)
  INTO category_count
  FROM public.catalog_categories;

  IF category_ids IS NULL
    OR cardinality(category_ids) <> category_count
    OR EXISTS (
      SELECT 1
      FROM unnest(category_ids) AS submitted(id)
      GROUP BY submitted.id
      HAVING COUNT(*) > 1
    )
    OR EXISTS (
      SELECT 1
      FROM unnest(category_ids) AS submitted(id)
      LEFT JOIN public.catalog_categories AS category
        ON category.id = submitted.id
      WHERE category.id IS NULL
    )
  THEN
    RAISE EXCEPTION 'The submitted category order is invalid.';
  END IF;

  UPDATE public.catalog_categories AS category
  SET
    sort_order = submitted.ordinality - 1,
    updated_at = NOW()
  FROM unnest(category_ids) WITH ORDINALITY AS submitted(id, ordinality)
  WHERE category.id = submitted.id;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_reorder_catalog_categories(TEXT[])
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_reorder_catalog_categories(TEXT[])
  TO authenticated;
