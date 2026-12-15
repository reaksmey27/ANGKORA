-- Allow the trusted seed script to remove stale image links when a demo
-- product switches from uploaded artwork to an in-app illustration.
GRANT DELETE ON TABLE public.product_images TO service_role;
