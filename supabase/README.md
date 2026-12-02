# Supabase CMS setup

## 1. Create project
Create a project at https://supabase.com (or use your designated project).

## 2. Run SQL
SQL Editor -> New query -> paste and run the full contents of [`schema.sql`](./schema.sql).

## 3. Storage bucket
Storage -> New bucket:
- Name: `product-images`
- Public bucket: **ON**

## 4. Copy API keys
Project Settings -> API:
- Project URL -> `SUPABASE_URL`
- `service_role` secret -> `SUPABASE_SERVICE_ROLE_KEY` (server only, never commit, never `VITE_`)

Put both in `.env.local` and on your host.

## 5. Restart the app
```bash
npm run dev
```

Open `/dashboard/login`. First catalog load with empty tables auto-seeds the Amplifiers & Meters equipment categories; add equipment SKUs and day rates from `/dashboard/products`.

Without these env vars, the app falls back to local `data/cms.json` (or in-memory storage on serverless runtimes).
