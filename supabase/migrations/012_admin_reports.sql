CREATE INDEX IF NOT EXISTS idx_profiles_created_at
  ON public.profiles (created_at);

CREATE INDEX IF NOT EXISTS idx_catalog_items_created_at
  ON public.catalog_items (created_at);

CREATE INDEX IF NOT EXISTS idx_catalog_items_category_slug
  ON public.catalog_items (category_slug);

CREATE INDEX IF NOT EXISTS idx_inquiries_created_product
  ON public.inquiries (created_at, product_id);

CREATE OR REPLACE FUNCTION public.admin_get_reports(
  p_from TIMESTAMPTZ,
  p_to TIMESTAMPTZ,
  p_timezone TEXT DEFAULT 'Asia/Phnom_Penh'
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_timezone TEXT := COALESCE(NULLIF(p_timezone, ''), 'Asia/Phnom_Penh');
  v_bucket_unit TEXT;
  v_bucket_step INTERVAL;
  v_report JSONB;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only administrators can view reports.';
  END IF;

  IF p_from IS NULL OR p_to IS NULL OR p_to < p_from THEN
    RAISE EXCEPTION 'A valid report date range is required.';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_timezone_names
    WHERE name = v_timezone
  ) THEN
    RAISE EXCEPTION 'A valid report time zone is required.';
  END IF;

  IF p_to - p_from > INTERVAL '90 days' THEN
    v_bucket_unit := 'month';
    v_bucket_step := INTERVAL '1 month';
  ELSE
    v_bucket_unit := 'day';
    v_bucket_step := INTERVAL '1 day';
  END IF;

  WITH product_totals AS (
    SELECT
      COUNT(*)::INTEGER AS total_products,
      COUNT(*) FILTER (WHERE item.is_published)::INTEGER
        AS published_products,
      COUNT(*) FILTER (WHERE NOT item.is_published)::INTEGER
        AS draft_products
    FROM public.catalog_items AS item
  )
  SELECT pg_catalog.jsonb_build_object(
    'summary',
    (
      SELECT pg_catalog.jsonb_build_object(
        'totalProducts', product_totals.total_products,
        'publishedProducts', product_totals.published_products,
        'draftProducts', product_totals.draft_products,
        'productsCreated',
          (
            SELECT COUNT(*)::INTEGER
            FROM public.catalog_items AS item
            WHERE item.created_at >= p_from
              AND item.created_at <= p_to
          ),
        'totalUsers',
          (
            SELECT COUNT(*)::INTEGER
            FROM public.profiles
          ),
        'newUsers',
          (
            SELECT COUNT(*)::INTEGER
            FROM public.profiles AS profile
            WHERE profile.created_at >= p_from
              AND profile.created_at <= p_to
          )
      )
      FROM product_totals
    ),
    'productGrowth',
    (
      SELECT COALESCE(
        pg_catalog.jsonb_agg(
          pg_catalog.jsonb_build_object(
            'label',
              CASE
                WHEN v_bucket_unit = 'month'
                  THEN pg_catalog.to_char(series.bucket, 'YYYY-MM')
                ELSE pg_catalog.to_char(series.bucket, 'YYYY-MM-DD')
              END,
            'count', COALESCE(growth.item_count, 0)
          )
          ORDER BY series.bucket
        ),
        '[]'::JSONB
      )
      FROM pg_catalog.generate_series(
        pg_catalog.date_trunc(
          v_bucket_unit,
          p_from AT TIME ZONE v_timezone
        ),
        pg_catalog.date_trunc(
          v_bucket_unit,
          p_to AT TIME ZONE v_timezone
        ),
        v_bucket_step
      ) AS series(bucket)
      LEFT JOIN (
        SELECT
          pg_catalog.date_trunc(
            v_bucket_unit,
            item.created_at AT TIME ZONE v_timezone
          ) AS bucket,
          COUNT(*)::INTEGER AS item_count
        FROM public.catalog_items AS item
        WHERE item.created_at >= p_from
          AND item.created_at <= p_to
        GROUP BY 1
      ) AS growth ON growth.bucket = series.bucket
    ),
    'userGrowth',
    (
      SELECT COALESCE(
        pg_catalog.jsonb_agg(
          pg_catalog.jsonb_build_object(
            'label',
              CASE
                WHEN v_bucket_unit = 'month'
                  THEN pg_catalog.to_char(series.bucket, 'YYYY-MM')
                ELSE pg_catalog.to_char(series.bucket, 'YYYY-MM-DD')
              END,
            'count', COALESCE(growth.user_count, 0)
          )
          ORDER BY series.bucket
        ),
        '[]'::JSONB
      )
      FROM pg_catalog.generate_series(
        pg_catalog.date_trunc(
          v_bucket_unit,
          p_from AT TIME ZONE v_timezone
        ),
        pg_catalog.date_trunc(
          v_bucket_unit,
          p_to AT TIME ZONE v_timezone
        ),
        v_bucket_step
      ) AS series(bucket)
      LEFT JOIN (
        SELECT
          pg_catalog.date_trunc(
            v_bucket_unit,
            profile.created_at AT TIME ZONE v_timezone
          ) AS bucket,
          COUNT(*)::INTEGER AS user_count
        FROM public.profiles AS profile
        WHERE profile.created_at >= p_from
          AND profile.created_at <= p_to
        GROUP BY 1
      ) AS growth ON growth.bucket = series.bucket
    ),
    'categories',
    (
      SELECT COALESCE(
        pg_catalog.jsonb_agg(
          pg_catalog.jsonb_build_object(
            'id', category_rows.category_id,
            'slug', category_rows.category_slug,
            'name', category_rows.category_name,
            'nameKm', category_rows.category_name_km,
            'count', category_rows.product_count
          )
          ORDER BY category_rows.product_count DESC, category_rows.category_name
        ),
        '[]'::JSONB
      )
      FROM (
        SELECT
          category.id AS category_id,
          category.slug AS category_slug,
          category.name AS category_name,
          category.name_km AS category_name_km,
          COUNT(item.id)::INTEGER AS product_count
        FROM public.catalog_categories AS category
        LEFT JOIN public.catalog_items AS item
          ON item.category_slug = category.slug
        GROUP BY
          category.id,
          category.slug,
          category.name,
          category.name_km
        UNION ALL
        SELECT
          NULL::TEXT AS category_id,
          NULL::TEXT AS category_slug,
          'Uncategorized' AS category_name,
          '' AS category_name_km,
          COUNT(*)::INTEGER AS product_count
        FROM public.catalog_items AS uncategorized_item
        WHERE uncategorized_item.category_slug IS NULL
        HAVING COUNT(*) > 0
      ) AS category_rows
    ),
    'productPublishing',
    (
      SELECT pg_catalog.jsonb_build_object(
        'published', product_totals.published_products,
        'draft', product_totals.draft_products
      )
      FROM product_totals
    ),
    'productPerformance',
    (
      SELECT COALESCE(
        pg_catalog.jsonb_agg(
          pg_catalog.jsonb_build_object(
            'id', performance.product_id,
            'name', performance.product_name,
            'category', performance.category_name,
            'published', performance.is_published,
            'price', performance.price_usd,
            'inquiries', performance.inquiry_count
          )
          ORDER BY performance.inquiry_count DESC, performance.product_name
        ),
        '[]'::JSONB
      )
      FROM (
        SELECT
          item.id AS product_id,
          item.name AS product_name,
          COALESCE(category.name, 'Uncategorized') AS category_name,
          item.is_published,
          item.price_usd,
          COUNT(inquiry.id)::INTEGER AS inquiry_count
        FROM public.catalog_items AS item
        LEFT JOIN public.catalog_categories AS category
          ON category.slug = item.category_slug
        LEFT JOIN public.inquiries AS inquiry
          ON inquiry.product_id = item.id
          AND inquiry.created_at >= p_from
          AND inquiry.created_at <= p_to
        GROUP BY
          item.id,
          item.name,
          category.name,
          item.is_published,
          item.price_usd
        HAVING COUNT(inquiry.id) > 0
        ORDER BY inquiry_count DESC, item.name
        LIMIT 50
      ) AS performance
    ),
    'sales',
    pg_catalog.jsonb_build_object(
      'available', FALSE,
      'orders', NULL,
      'revenue', NULL,
      'message',
        'No order or payment records are available. Product inquiries are not counted as sales.'
    ),
    'range',
    pg_catalog.jsonb_build_object(
      'from', p_from,
      'to', p_to,
      'timezone', v_timezone,
      'bucket', v_bucket_unit
    )
  )
  INTO v_report;

  RETURN v_report;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_get_reports(TIMESTAMPTZ, TIMESTAMPTZ, TEXT)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_get_reports(TIMESTAMPTZ, TIMESTAMPTZ, TEXT)
  TO authenticated;
