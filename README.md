# gpu-cloud-client (Control Plane)

Next.js 16 control plane for GPUCloud (UI, Auth, Razorpay billing, Drizzle ORM over Neon HTTP, Supabase Storage, and Upstash Redis rate limiting).

## Environment Variables (`.env.local`)

Required:
- `DATABASE_URL`: Neon PostgreSQL connection string
- `AGENT_SECRET`: $\ge 32$-character shared secret for directional M2M JWTs (supports `AGENT_SECRET_V2` / `AGENT_SECRET_V1` for `kid` rotation)
- `CRON_SECRET`: $\ge 16$-character secret for `/api/internal/cron/reaper` and `/api/internal/cron/storage-reaper`
- `AUTH_SECRET`, `AUTH_TRUST_HOST`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `AUTH_GITHUB_ID`, `AUTH_GITHUB_SECRET`
- `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_UPLOADS_BUCKET`, `SUPABASE_RESULTS_BUCKET`, `SUPABASE_GENERAL_BUCKET`
- `NEXT_PUBLIC_RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`
- `MOCK_GPU=false` (set `false` when connecting to a live `GPUCloudHost`)

Optional (recommended in production):
- `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` (falls back to in-memory rate limiting when unset)
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` (falls back to Pino JSON logging in dev when unset)

## Running the Server

```bash
cd gpu-cloud-client
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

For production:
```bash
npm run build
npm run start
```

## Database & Tests

```bash
npm run db:generate       # generate Drizzle SQL migrations
npm run db:migrate        # apply migrations
npx tsc --noEmit          # TypeScript check
npm test                  # run Vitest suite (test/*.test.ts)
```
