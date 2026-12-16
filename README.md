# GuestPost Pro

GuestPost Pro is a guest-post publishing marketplace. Customers browse publishers by category, authority, traffic, delivery time and price; save sites to a private selection; then submit an order with their contact, target URL and article requirements.

## Project layout

```text
frontend/       Next.js App Router website and customer checkout
  app/          Page, shared layout and Tailwind styles
  lib/api.ts    Typed browser API client
backend/        Express 5 REST API
  src/server.js HTTP routes and request validation
  src/store.js  Local JSON persistence for the starter setup
  src/sites.js  Server-owned marketplace catalog and prices
  data/         Local persisted data (ignored by Git)
```

The backend owns the publisher catalog and verifies selection prices and order totals. Each browser receives a random session ID; selections and orders are scoped to that ID. Keep publisher listing details and prices up to date. Local development can use the JSON store; production requires PostgreSQL through `DATABASE_URL`.

## Run locally

Requirements: Node.js 20.9 or later.

1. Install dependencies from the project root: `npm install`
2. Start both apps: `npm run dev`
3. Open [http://localhost:3000](http://localhost:3000). The API health check is at [http://localhost:4000/api/health](http://localhost:4000/api/health).

The frontend defaults to `http://localhost:4000/api`. Copy `frontend/.env.example` to `frontend/.env.local` to change `NEXT_PUBLIC_API_URL`. Copy `backend/.env.example` to `backend/.env` and set the payment credentials there; never put secret keys in frontend files or commit them. Set `FRONTEND_URL` to the exact URL the customer uses (for example, `http://localhost:3001` if Next.js selected port 3001).

## Stripe and PayPal checkout

The backend validates order totals from its own catalog and saves a pending order before payment. Stripe uses an embedded card Payment Element; PayPal redirects to approval and returns to the same saved order. Only after provider confirmation does the requirements step unlock. Checkout drafts are also saved in the same browser so refreshes do not clear the cart or form. Paid orders remain in PostgreSQL while customers complete requirements; fulfillment starts as `pending` for the admin.

1. Use provider **test/sandbox** credentials first. For Stripe testing, add matching `STRIPE_SECRET_KEY` (`sk_test_...`) and `STRIPE_PUBLISHABLE_KEY` (`pk_test_...`) to `backend/.env` or Render environment settings. The backend verifies successful test payments directly with Stripe, so a webhook is optional in test mode. The publishable key is safe for the website; keep secret keys backend-only. Leave `PAYPAL_ENVIRONMENT=sandbox` while testing.
2. Before enabling live Stripe payments, configure `https://YOUR_API_HOST/api/webhooks/stripe` for the `payment_intent.succeeded` event and add its `whsec_...` signing secret as `STRIPE_WEBHOOK_SECRET`. Live Stripe requires matching live keys and a webhook signing secret. For local webhook testing, forward Stripe CLI events to `http://localhost:4000/api/webhooks/stripe` and use the CLI's signing secret.
3. Restart the backend after changing `.env`. This catalog is priced in USD, so keep `PAYMENT_CURRENCY=USD` and configure both provider accounts for USD checkout.
4. Before live mode, deploy both apps with HTTPS, set the production `FRONTEND_URL`, and use the live provider credentials/webhook secret. Live keys and PayPal's live environment stay disabled until `PAYMENTS_LIVE_ENABLED=true` is explicitly set. The current integration collects buyer payment only. It does not split funds or pay publishers; automatic marketplace payouts need a provider platform account, seller onboarding, and payout configuration.

## Deploy: Vercel + Render + PostgreSQL

The root `render.yaml` is a Render Blueprint for the Express API and a PostgreSQL database in Singapore, colocated to use Render's private database connection. The database plan in that file is paid; review Render's current pricing and choose the region/plan before applying the Blueprint.

1. Push the repository to GitHub/GitLab and import it into Render as a Blueprint. Set `FRONTEND_URL` to your final Vercel URL and `FRONTEND_ORIGIN` to the allowed Vercel origin(s), comma separated. Keep payment secrets in Render's environment settings, not Git.
2. Create the Vercel project from the same repository. Set Root Directory to `frontend`, enable **Include source files outside of the Root Directory in the Build Step** (the npm workspace and lockfile are at the repo root), and set `NEXT_PUBLIC_API_URL` to `https://YOUR-RENDER-SERVICE.onrender.com/api` for Production, Preview, and Development as needed. Set `NEXT_PUBLIC_SITE_URL` to your canonical production website origin (for example, `https://your-domain.com`, with no trailing slash); this powers canonical links, the sitemap and structured data. To enable the floating support widget and Contact page, also set `NEXT_PUBLIC_WHATSAPP_NUMBER` to the WhatsApp number with country code and digits only (for example, `923001234567`), `NEXT_PUBLIC_TELEGRAM_USERNAME` to the Telegram username without `@`, and optionally `NEXT_PUBLIC_CONTACT_EMAIL` to your public support email. Add your Google Ads tag ID as `NEXT_PUBLIC_GOOGLE_ADS_ID` when available; the Google Ads tag stays unloaded until a visitor allows advertising measurement in the cookie settings.
3. Deploy the API and confirm `https://YOUR-RENDER-SERVICE.onrender.com/api/health` returns `status: ok`. Then deploy the frontend and test it against that API.
4. The Render app runs `initializeStore()` before listening. With `DATABASE_URL`, it creates indexed `marketplace_selections` and `marketplace_orders` tables and persists there. `backend/data/records.json` is gitignored, so if it has local records, migrate before deploying: set the new database's **External** URL in your local `backend/.env` and start the backend while the database is empty; startup imports those records once. Then put Render's **Internal** URL in the Render service environment. If your database already contains rows, the importer will not overwrite them. Keep the Render app and database in the same region; Render recommends the internal URL for same-region services.

## Admin orders and completion email

Open `/orders` on the deployed frontend. The API only returns paid orders after admin authentication; new paid orders start with fulfillment status `pending`. Set `ADMIN_PASSWORD` (at least 12 characters) and a unique random `ADMIN_TOKEN_SECRET` (at least 32 characters) in the backend environment. The dashboard uses a short-lived bearer token held in the current browser session; it is not stored in frontend source or a public environment variable.

Customer accounts are available from **My account** in the marketplace header. Set a unique random `USER_AUTH_SECRET` (at least 32 characters) on the backend and configure SMTP plus `FRONTEND_URL` to enable signup email verification. Customer passwords are stored as scrypt hashes; signed account tokens expire after 24 hours. After email verification, paid guest orders with the same email are linked to the account. The `/account` dashboard only returns paid orders owned by the signed-in customer. For local development, add the same settings to `backend/.env`; PostgreSQL is recommended when keeping account data.

## Blog publishing

Open `/dashboard/blogs` to publish blog posts. Configure `BLOG_ADMIN_PASSWORD` (at least 12 characters) and a unique random `BLOG_ADMIN_TOKEN_SECRET` (at least 32 characters) on the backend. Both values must be separate from `ADMIN_PASSWORD` and `ADMIN_TOKEN_SECRET`; blog credentials grant access only to blog management, not orders or business analytics.

Blog images can be uploaded directly in the editor (JPG, PNG, GIF, WebP, or AVIF; up to 5 MB). For production uploads, attach a Render persistent disk to the API service at `/var/data` and set `BLOG_MEDIA_DIR=/var/data/blog-media`. The upload endpoint stays disabled in production until that directory is configured. Render disks require a paid service and are attached to one instance; avoid scaling this API horizontally while using its local disk. In local development, uploads use `backend/data/blog-media`.

Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, and `SMTP_FROM` on Render to send mail. Set `ADMIN_NOTIFICATION_EMAIL` to the inbox that should receive new paid order alerts. After a customer pays and submits the campaign brief, the backend sends the customer an order confirmation and the configured admin inbox a detailed new-order email. The dashboard displays whether each order email was sent.

In the order detail, set the status to **Completed**, add a short note, and use **Add URL** to include each Google Sheet or shared file link. The live email preview highlights those links in a separate **Your files & links** block. **Mark complete & email customer** sends the template with the customer name, order ID, placements, total, note and links filled in. The dashboard records the sent time and allows an admin to send it again. Make sure each file's sharing permissions allow the customer to open it. SMTP credentials and the admin password must remain backend-only.

Vercel's Root Directory isolation and the Render database's internal connection URL are documented in their official deployment guides: [Vercel monorepos](https://vercel.com/docs/monorepos/monorepo-faq) and [Render Postgres connections](https://render.com/docs/postgresql-creating-connecting).

For separate development, use `npm run dev:frontend` and `npm run dev:backend` from the project root. From inside `backend/`, use `npm run dev` (or `npm run dev:backend`). `node server.js` also works from the backend folder. Build the website with `npm run build`; run production services with `npm start` after the build.

## API outline

All API responses use `{ "data": ... }`; errors use `{ "error": "..." }`.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Service health |
| `GET` | `/api/sites` | Public marketplace catalog |
| `POST` | `/api/auth/register` | Create customer account and send email verification |
| `POST` | `/api/auth/verify-email` | Verify email and link matching paid guest orders |
| `POST` | `/api/auth/login` | Sign in and receive a 24-hour customer token |
| `GET` | `/api/auth/me` | Get the signed-in customer profile |
| `GET` | `/api/account/orders` | List the signed-in customer's paid orders |
| `GET` | `/api/selections` | Current browser's saved sites |
| `POST` | `/api/selections` | Save a site from the catalog |
| `DELETE` | `/api/selections/:id` | Remove one saved site |
| `GET` | `/api/payments/config` | Show configured payment methods and currency |
| `POST` | `/api/payments/checkout` | Validate order and create provider checkout |
| `GET` | `/api/orders/:orderId` | Recover this browser session's saved order |
| `POST` | `/api/orders/:orderId/requirements` | Save requirements after payment confirmation |
| `GET` | `/api/payments/stripe/:sessionId` | Verify Stripe payment and return receipt |
| `GET` | `/api/payments/stripe-intent/:intentId` | Verify embedded Stripe card payment |
| `POST` | `/api/payments/paypal/capture` | Capture PayPal order and return receipt |
| `POST` | `/api/webhooks/stripe` | Verify Stripe payment events |

Selection and order routes require the frontend's `X-Session-Id` header. Order creation also requires an `Idempotency-Key` header.

## Production follow-up

When running locally without `DATABASE_URL`, the backend writes a JSON data file; with `DATABASE_URL`, it uses PostgreSQL. Customer contact details and submitted article content are stored in the order record. Before handling real customers, set retention/access controls, deploy the API behind HTTPS, and configure live provider credentials only when ready to accept live payments. Automatic publisher payouts are not part of this buyer checkout integration.
