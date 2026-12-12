# BE Cambodia — Malis Care

A React and JavaScript storefront for the BE Cambodia Telegram Mini App, with a product catalog, cart and inquiries, and account tools. The admin dashboard UI and routes have been removed.

No sample products, members, orders, or activity are bundled. The catalog UI starts empty and can be populated by a backend through `GET /api/public/bootstrap`; the API server is not included here.

## Run locally

1. Install dependencies with `npm install`.
2. Start the Vite development server with `npm run dev`.
3. Open [http://localhost:5174/](http://localhost:5174/).

Optional integrations, such as Google Maps and the Telegram Mini App bridge, can be configured through deployment environment variables.

## Production build

Run `npm run build` to create the production bundle in `dist/`.
