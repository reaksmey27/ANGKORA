# BE Cambodia — Malis Care

A React and JavaScript storefront for the BE Cambodia Telegram Mini App, with a product catalog, cart and inquiries, and account tools. The admin dashboard UI and routes have been removed.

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

## Production build

Run `npm run build` to create the production bundle in `dist/`.
