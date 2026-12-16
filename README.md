# ANGKORA

A React and JavaScript marketplace for the ANGKORA Telegram Mini App, with a product catalog, cart and inquiries, account tools, and a protected admin dashboard.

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
2. In the Supabase dashboard, add `TELEGRAM_BOT_TOKEN` and `TELEGRAM_OWNER_CHAT_ID` under **Edge Functions → Secrets**. Start the bot chat from the shop owner’s Telegram account before testing notifications. Never put either value in a `VITE_` variable. Supabase provides the function URL and service-role key to the function runtime.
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

1. Apply pending migrations `005_admin_access.sql` through `022_order_notification_details.sql` in numerical order. Migration 012 adds the admin-only aggregate reports function and indexes used by the Reports page. Migration 013 adds marketplace settings and profile image support. Migration 014 grants the Telegram Edge Function the database permissions needed to read product image metadata and expire scheduled events. Migration 015 seeds the reusable event theme library and admin-only template table. Migration 016 adds the persistent marketplace theme selection and its admin-only RPC. Migration 020 changes the default marketplace name to ANGKORA and updates only the existing default name. Migration 021 adds the admin-only order status update function used by the Orders page. Migration 022 adds sequential ANGKORA order numbers, catalog SKU/price snapshots, and idempotency fields used to avoid duplicate notifications.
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

4. Open `/admin` on the deployed site and sign in with that Supabase Auth account. The Reports page provides date-filtered product and user growth, category distribution, publishing status, and product inquiry interest. Inquiry counts are not sales; sales and revenue remain unavailable until real order and payment records exist.

Admin data access is protected by Supabase RLS. The browser only receives the publishable key; never put the service-role key in frontend variables.

Reports can be exported as CSV or printed from the Reports page.

## Vercel deployment

1. Push this project to a Git repository and import it into Vercel as a Vite project. Use `npm run build` as the build command and `dist` as the output directory. The included `vercel.json` rewrites `/admin` and its subroutes to the SPA entry point.
2. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in Vercel Project Settings → Environment Variables for Production and Preview as needed. These `VITE_` values are delivered to browsers and must contain public client credentials only.
3. Deploy the `telegram-app` Edge Function and set `TELEGRAM_BOT_TOKEN` and `TELEGRAM_OWNER_CHAT_ID` as Supabase Edge Function secrets. The owner chat ID receives a Telegram message after an order is saved. Supabase supplies `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` to the function runtime. Never add secrets to Vercel or a `VITE_` variable.
4. Set the Telegram Mini App URL to the Vercel HTTPS deployment URL in BotFather. Confirm Supabase Auth redirect/site URL settings include the deployment host before using the admin login.
5. Redeploy after changing Vercel environment variables. Verify the production URL and each preview URL separately; local `.env` values are not copied to Vercel.

## Verification checklist

Run `npm test` and `npm run build` before deployment. After deployment, check the following on actual devices and browsers; a successful build does not verify these runtime integrations:

- Open the Mini App from its Telegram bot on Android, iOS, and Desktop. Confirm signed user validation, catalog loading, navigation/back behavior, phone contact consent, haptics, and inquiry submission.
- Open the public site in mobile and desktop browsers. Check catalog, search, product detail, cart, language/theme settings, manual delivery-address entry, and responsive layout at narrow and wide viewport sizes.
- Sign in using an active Supabase admin account. Visit every admin section, refresh a nested `/admin/...` route, and test product/category/banner/event/settings edits, image upload, user moderation, reports, and sign out.
- In Supabase, confirm all migrations are applied, expected storage buckets exist, and public reads/admin writes behave according to RLS. Check Edge Function logs and browser network/console errors during these flows.
- Inspect the built output and deployed browser sources for accidental credentials. The publishable Supabase key and restricted Maps browser key are public by design; bot and service-role secrets must remain server-side.

## Production build

Run `npm run build` to create the production bundle in `dist/`.
