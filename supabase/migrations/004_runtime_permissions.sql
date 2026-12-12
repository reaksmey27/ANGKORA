GRANT SELECT ON TABLE
  public.catalog_categories,
  public.catalog_items,
  public.app_settings
TO anon, authenticated;

GRANT ALL PRIVILEGES ON TABLE
  public.profiles,
  public.user_settings,
  public.inquiries,
  public.user_activity,
  public.notifications,
  public.support_tickets,
  public.catalog_categories,
  public.catalog_items,
  public.app_settings
TO service_role;
