-- Allow the trusted backend seed script to link uploaded product images.
GRANT INSERT, UPDATE ON TABLE public.product_images TO service_role;
