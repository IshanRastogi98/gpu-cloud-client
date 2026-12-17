# gpu-cloud-client

Next.js 16.2.10 + React 19.2.4 control plane for the **GPUCloud** distributed GPU/CPU compute platform, deployed on Vercel.

> The previous version of this README is preserved verbatim in [`archive/README.prev.md`](archive/README.prev.md).

## Access & Deployment

- **Production Control Plane:** `https://gpu-cloud-pi.vercel.app`
- **Local Development:** `http://localhost:3000` (use `-H 0.0.0.0 -p 3000` when connecting a local WSL2 `GPUCloudHost` daemon)
- **User Roles:**
  - **Clients:** Sign in via email/password or OAuth, top up credits via Razorpay, upload datasets/jobs, launch GPU/CPU containers, stream logs, and download results.
  - **Host Operators:** Register and manage host nodes via `GPUCloudHost-Desktop` / `GPUCloudHost` using `AGENT_SECRET` or one-time onboarding tokens; reported GPU model (`hostNodes.gpuName`) is displayed dynamically across container cards and host listings.
  - **Admins:** Monitor active nodes, containers, billing ledgers, and system health.

## Architecture & Stack

- **Framework:** Next.js `16.2.10` (App Router) + React `19.2.4` + TypeScript `5` + Tailwind CSS `4`
- **Database:** Neon Serverless Postgres (`@neondatabase/serverless`) + Drizzle ORM (`drizzle-orm` `0.45.2`)
- **Auth:** NextAuth v5 (`next-auth` `5.0.0-beta.31`) + `bcryptjs` + JWT signing
- **Rate Limiting & Cache:** Upstash Redis (`@upstash/redis`)
- **Object Storage:** Supabase Storage (`@supabase/supabase-js`) / S3-compatible presigned URLs (`@aws-sdk/client-s3`)
- **Billing & Email:** Razorpay (`razorpay`) + Nodemailer SMTP (`nodemailer`)
- **Scheduled Maintenance (Vercel Cron in `vercel.json`):**
  - `/api/internal/cron/reaper` — daily at `00:00 UTC` (`0 0 * * *`)
  - `/api/internal/cron/storage-reaper` — daily at `01:00 UTC` (`0 1 * * *`)

## Environment Configuration

Create `.env.local` for local development or configure these in **Vercel -> Project Settings -> Environment Variables**.

### Required Core Variables
- `DATABASE_URL` — Neon Postgres connection string
- `AUTH_SECRET` — NextAuth v5 session signing secret (32+ random bytes)
- `NEXTAUTH_URL` — Canonical app URL (`https://gpu-cloud-pi.vercel.app` in production, `http://localhost:3000` locally)
- `NEXT_PUBLIC_APP_URL` — Public-facing app URL for callbacks and links
- `AGENT_SECRET` — Shared secret authenticating `GPUCloudHost` heartbeats and control-plane calls (supports comma-separated rotation alongside `AGENT_SECRET_PREVIOUS` if configured)
- `CRON_SECRET` — Bearer token authorizing Vercel Cron calls to `/api/internal/cron/*`

### Storage, Cache, Billing & Mail
- `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (and optional `SUPABASE_BUCKET`) — Dataset, job artifact, and result object storage
- `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` — Rate limiting and ephemeral state
- `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` — Credit purchases and webhook verification
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` — Verification OTPs and transactional email
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` — Optional Google OAuth sign-in

### Quota & Pricing Overrides (Optional)
- `MAX_STORAGE_MB` — Per-user persistent storage quota (MB)
- `MAX_RESULTS_MB` — Maximum job result bundle size (MB)
- `NEXT_PUBLIC_MAX_JOB_SIZE` — Client-side upload size guard for job packages
- `MAX_GENERAL_MB` — General upload size limit (MB)
- `CPU_JOB_DISCOUNT_PCT` — Discount percentage applied to CPU-only jobs relative to GPU rates

## Local Development

```bash
npm install
# Standard local dev:
npm run dev

# When testing with a local WSL2 GPUCloudHost daemon:
npx next dev -H 0.0.0.0 -p 3000
```

> **WSL2 Note:** When running `GPUCloudHost` inside WSL2 against your local Next.js server, point the host daemon's `CONTROL_PLANE_URL` to `http://<WSL_GATEWAY_IP>:3000` (not `localhost:3000`) and allow inbound TCP `3000` through Windows Firewall.

## Database, Typecheck & Testing

```bash
# Push Drizzle schema to Neon Postgres
npm run db:push

# Generate / run SQL migrations
npm run db:generate
npm run db:migrate

# Inspect tables in Drizzle Studio
npm run db:studio

# Typecheck, lint, test, and production build
npx tsc --noEmit
npm run lint
npm test
npm run build
```
