-- The dated-design importer uses the server-only Supabase secret key.
-- service_role bypasses RLS, but PostgreSQL table privileges are still required.
grant insert, update on public.products, public.variants,
  public.product_images, public.configurator_assets, public.catalogue_options
  to service_role;
