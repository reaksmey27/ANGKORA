CREATE SEQUENCE IF NOT EXISTS public.angkora_order_number_seq
  AS BIGINT
  START WITH 1
  INCREMENT BY 1
  NO CYCLE;

ALTER TABLE public.inquiries
  ADD COLUMN IF NOT EXISTS order_number BIGINT,
  ADD COLUMN IF NOT EXISTS order_request_id UUID,
  ADD COLUMN IF NOT EXISTS order_item_index INTEGER,
  ADD COLUMN IF NOT EXISTS product_sku TEXT,
  ADD COLUMN IF NOT EXISTS unit_price_usd NUMERIC(10, 2),
  ADD COLUMN IF NOT EXISTS item_subtotal_usd NUMERIC(10, 2),
  ADD COLUMN IF NOT EXISTS delivery_instructions TEXT,
  ADD COLUMN IF NOT EXISTS delivery_method TEXT,
  ADD COLUMN IF NOT EXISTS delivery_fee_usd NUMERIC(10, 2),
  ADD COLUMN IF NOT EXISTS discount_usd NUMERIC(10, 2),
  ADD COLUMN IF NOT EXISTS grand_total_usd NUMERIC(10, 2),
  ADD COLUMN IF NOT EXISTS payment_method TEXT,
  ADD COLUMN IF NOT EXISTS payment_status TEXT,
  ADD COLUMN IF NOT EXISTS transaction_reference TEXT;

ALTER TABLE public.inquiries
  DROP CONSTRAINT IF EXISTS inquiries_order_item_index_check,
  DROP CONSTRAINT IF EXISTS inquiries_unit_price_nonnegative_check,
  DROP CONSTRAINT IF EXISTS inquiries_item_subtotal_nonnegative_check,
  DROP CONSTRAINT IF EXISTS inquiries_delivery_fee_nonnegative_check,
  DROP CONSTRAINT IF EXISTS inquiries_discount_nonnegative_check,
  DROP CONSTRAINT IF EXISTS inquiries_grand_total_nonnegative_check,
  DROP CONSTRAINT IF EXISTS inquiries_order_request_item_unique,
  DROP CONSTRAINT IF EXISTS inquiries_order_number_item_unique;

ALTER TABLE public.inquiries
  ADD CONSTRAINT inquiries_order_item_index_check
    CHECK (order_item_index IS NULL OR order_item_index BETWEEN 0 AND 19),
  ADD CONSTRAINT inquiries_unit_price_nonnegative_check
    CHECK (unit_price_usd IS NULL OR unit_price_usd >= 0),
  ADD CONSTRAINT inquiries_item_subtotal_nonnegative_check
    CHECK (item_subtotal_usd IS NULL OR item_subtotal_usd >= 0),
  ADD CONSTRAINT inquiries_delivery_fee_nonnegative_check
    CHECK (delivery_fee_usd IS NULL OR delivery_fee_usd >= 0),
  ADD CONSTRAINT inquiries_discount_nonnegative_check
    CHECK (discount_usd IS NULL OR discount_usd >= 0),
  ADD CONSTRAINT inquiries_grand_total_nonnegative_check
    CHECK (grand_total_usd IS NULL OR grand_total_usd >= 0),
  ADD CONSTRAINT inquiries_order_request_item_unique
    UNIQUE (profile_id, order_request_id, order_item_index),
  ADD CONSTRAINT inquiries_order_number_item_unique
    UNIQUE (order_number, order_item_index);

CREATE INDEX IF NOT EXISTS idx_inquiries_order_number
  ON public.inquiries (order_number DESC, order_item_index ASC)
  WHERE order_number IS NOT NULL;

CREATE OR REPLACE FUNCTION public.next_angkora_order_number()
RETURNS BIGINT
LANGUAGE SQL
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT pg_catalog.nextval('public.angkora_order_number_seq'::pg_catalog.regclass);
$function$;

REVOKE ALL ON FUNCTION public.next_angkora_order_number()
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.next_angkora_order_number()
  TO service_role;

GRANT USAGE, SELECT ON SEQUENCE public.angkora_order_number_seq
  TO service_role;

CREATE OR REPLACE FUNCTION public.admin_update_order_status(
  p_order_id UUID,
  p_status TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  order_row public.inquiries;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Administrator access is required.'
      USING ERRCODE = '42501';
  END IF;

  IF p_status NOT IN ('Confirmed', 'Completed', 'Cancelled') THEN
    RAISE EXCEPTION 'Unsupported order status.'
      USING ERRCODE = '22023';
  END IF;

  SELECT * INTO order_row
  FROM public.inquiries
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found.'
      USING ERRCODE = 'P0002';
  END IF;

  IF order_row.order_number IS NULL THEN
    IF NOT (
      order_row.status = p_status
      OR
      (order_row.status = 'Pending Review' AND p_status IN ('Confirmed', 'Cancelled'))
      OR (order_row.status = 'Confirmed' AND p_status IN ('Completed', 'Cancelled'))
    ) THEN
      RAISE EXCEPTION 'This order can no longer be updated.'
        USING ERRCODE = '22023';
    END IF;
    UPDATE public.inquiries
    SET status = p_status
    WHERE id = order_row.id;
  ELSE
    PERFORM id
    FROM public.inquiries
    WHERE order_number = order_row.order_number
    FOR UPDATE;

    IF EXISTS (
      SELECT 1
      FROM public.inquiries
      WHERE order_number = order_row.order_number
        AND NOT (
          status = p_status
          OR
          (status = 'Pending Review' AND p_status IN ('Confirmed', 'Cancelled'))
          OR (status = 'Confirmed' AND p_status IN ('Completed', 'Cancelled'))
        )
    ) THEN
      RAISE EXCEPTION 'This order can no longer be updated.'
        USING ERRCODE = '22023';
    END IF;

    UPDATE public.inquiries
    SET status = p_status
    WHERE order_number = order_row.order_number;
  END IF;

  RETURN pg_catalog.jsonb_build_object(
    'id', order_row.id,
    'order_number', order_row.order_number,
    'status', p_status
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_update_order_status(UUID, TEXT)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_update_order_status(UUID, TEXT)
  TO authenticated;
