# BE Cambodia — Malis Care

A React and JavaScript storefront for the BE Cambodia Telegram Mini App, with a product catalog, cart and inquiries, account tools, and a protected admin dashboard foundation.

No sample products, members, orders, or activity are bundled. The catalog loads published items from Supabase and stays empty until you add catalog rows.

## Run locally

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.
3. Start the Vite development server with `npm run dev`.
4. Open [http://localhost:5174/](http://localhost:5174/).

## Frontend structure

- `src/features/` contains domain-specific screens and flows; each feature exposes its public components from `index.js`.
- `src/components/`, `src/hooks/`, `src/layouts/`, `src/lib/`, `src/services/`, and `src/utils/` hold shared UI and app infrastructure.

## Supabase and Telegram setup

The app uses a Supabase Edge Function as its trusted API; you do not need to host a separate server.

1. Apply `supabase/migrations/001_initial_schema.sql`, `supabase/migrations/003_app_runtime.sql`, and `supabase/migrations/004_runtime_permissions.sql` in the Supabase SQL Editor. If migrations 001 and 003 were already applied, run only 004.
2. In the Supabase dashboard, add `TELEGRAM_BOT_TOKEN` under **Edge Functions → Secrets**. Do not put the bot token in a `VITE_` variable. Supabase provides the function URL and service-role key to the function runtime.
3. Install/use the Supabase CLI, log in, and link this folder to your project:

   ```sh
   npx supabase login
   npx supabase link --project-ref YOUR_PROJECT_REF
   npx supabase functions deploy telegram-app
   ```

4. Set your Telegram Mini App URL to the deployed HTTPS URL, then restart Vite after changing `.env`.
5. Add categories and products in the Supabase Table Editor using `catalog_categories` and `catalog_items`. Set catalog items to published to make them visible.

Telegram identity is verified by the Edge Function on every private operation. The function uses a service-role key, so all user-facing writes must go through its verified actions. Revoke any bot token that has been exposed before adding the replacement as a Supabase secret.

## Admin dashboard setup

1. Apply `supabase/migrations/005_admin_access.sql` in the Supabase SQL Editor.
2. Create the first admin user in **Supabase → Authentication → Users**. Do not create admin users through the app.
3. Link that Auth user to the protected `admin_users` table in the SQL Editor. Replace the sample email and display name:

   ```sql
   INSERT INTO public.admin_users (auth_user_id, email, display_name, role, is_active)
   SELECT id, email, 'Store Admin', 'admin', TRUE
   FROM auth.users
   WHERE email = lower('admin@example.com')
   ON CONFLICT (auth_user_id) DO UPDATE
   SET email = EXCLUDED.email,
       display_name = EXCLUDED.display_name,
       role = 'admin',
       is_active = TRUE;
   ```

4. Open `/admin` on the deployed site and sign in with that Supabase Auth account. The overview reads live user, product, category, and inquiry counts. Sales and revenue remain empty until real orders exist.

Admin data access is protected by Supabase RLS. The browser only receives the publishable key; never put the service-role key in frontend variables.

The current admin increment includes secure sign-in, a protected dashboard shell, and live overview counts. Product/category CRUD, banners, events, user moderation, and the remaining admin modules are not enabled yet.

## Production build

Run `npm run build` to create the production bundle in `dist/`.
