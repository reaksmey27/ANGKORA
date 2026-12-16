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

  IF NOT (
    (order_row.status = 'Pending Review' AND p_status IN ('Confirmed', 'Cancelled'))
    OR (order_row.status = 'Confirmed' AND p_status IN ('Completed', 'Cancelled'))
  ) THEN
    RAISE EXCEPTION 'This order can no longer be updated.'
      USING ERRCODE = '22023';
  END IF;

  UPDATE public.inquiries
  SET status = p_status
  WHERE id = order_row.id
  RETURNING * INTO order_row;

  RETURN pg_catalog.jsonb_build_object(
    'id', order_row.id,
    'status', order_row.status
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_update_order_status(UUID, TEXT)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_update_order_status(UUID, TEXT)
  TO authenticated;
