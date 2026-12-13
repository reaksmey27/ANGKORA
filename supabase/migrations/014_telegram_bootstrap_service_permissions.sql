-- The Telegram Edge Function uses the service role for public catalog reads,
-- signed product images, and scheduled event expiration.
GRANT SELECT ON TABLE public.product_images TO service_role;
GRANT SELECT, UPDATE ON TABLE public.events TO service_role;
