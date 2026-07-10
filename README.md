# GrowEasy CSV Importer

An AI-powered CRM lead importer. Upload a CSV in **any layout** (Facebook Lead
Export, Google Ads Export, a real-estate CRM export, a manual spreadsheet — anything)
and it gets intelligently mapped into GrowEasy's fixed CRM schema using an LLM.

- **Frontend:** Next.js 14 (App Router) + TypeScript + Tailwind CSS
- **Backend:** Node.js + Express + TypeScript
- **AI:** OpenAI `gpt-4o-mini` (swappable for Gemini/Claude — see below)

```
groweasy-csv-importer/
├── backend/   # Express API — CSV parsing + AI field mapping
└── frontend/  # Next.js UI — upload → preview → confirm → result
```

## How it works

1. **Upload** — user drops/selects a CSV. Nothing is sent to the server yet.
2. **Preview** — the file is parsed client-side (Papa Parse) and shown in a
   scrollable, sticky-header table exactly as uploaded. Still no AI calls.
3. **Confirm** — only when the user clicks "Confirm & import" is the raw file
   POSTed to the backend.
4. **AI extraction** — the backend re-parses the CSV, splits rows into batches
   (default 20 rows/batch, 3 batches in parallel), and sends each batch to the
   LLM with a system prompt encoding every rule from the spec (allowed
   `crm_status` values, allowed `data_source` values, date format, note-merging
   for extra emails/phones, skip logic, etc). Failed batches are retried with
   exponential backoff (2 retries) before being marked skipped rather than
   failing the whole import.
5. **Result** — the frontend shows imported vs skipped counts and both tables.

## 1. Local setup

### Prerequisites
- Node.js 18+
- An OpenAI API key (or adapt `backend/src/services/aiExtraction.ts` for
  Gemini/Claude — see "Using a different AI provider" below)

### Backend

```bash
cd backend
cp .env.example .env
# edit .env and paste your OPENAI_API_KEY
npm install
npm run dev
```

Runs on `http://localhost:8080`. Health check: `GET /health`.

### Frontend

```bash
cd frontend
cp .env.local.example .env.local
# NEXT_PUBLIC_API_URL should point at your backend, e.g. http://localhost:8080
npm install
npm run dev
```

Runs on `http://localhost:3000`.

Open it, drag in a CSV, preview it, confirm, and you'll see the AI-mapped CRM
records plus any skipped rows with reasons.


## 3. Free hosting (no cost)

**Backend → Render (free tier)**

1. Push this repo to GitHub.
2. Go to [render.com](https://render.com) → New → Web Service → connect your
   repo, root directory `backend`.
3. Build command: `npm install && npm run build`
   Start command: `npm start`
4. Add environment variables: `OPENAI_API_KEY`, `OPENAI_MODEL` (optional),
   `CORS_ORIGIN` = your Vercel frontend URL (set this after step below, or use
   `*` initially).
5. Deploy. Render gives you a URL like `https://groweasy-backend.onrender.com`.
   (Free tier spins down after inactivity — first request after idle takes a
   few seconds to wake up.)

Alternatives with similarly generous free tiers: **Railway**, **Fly.io**, or
Render's Docker deploy using the included `backend/Dockerfile`.

**Frontend → Vercel (free tier)**

1. Go to [vercel.com](https://vercel.com) → New Project → import the same
   repo, root directory `frontend`.
2. Add environment variable `NEXT_PUBLIC_API_URL` = your Render backend URL
   from above (e.g. `https://groweasy-backend.onrender.com`).
3. Deploy. Vercel gives you a URL like
   `https://groweasy-csv-importer.vercel.app`.
4. Go back to Render and set `CORS_ORIGIN` to this exact Vercel URL, then
   redeploy the backend so CORS is locked down properly.

That's it — both are on free tiers, no credit card required for either.

## 4. CRM field mapping rules implemented

All rules from the assignment are encoded in the system prompt
(`aiExtraction.ts`) and double-checked in code (`sanitizeRecord`):

- `crm_status` is forced to one of `GOOD_LEAD_FOLLOW_UP`, `DID_NOT_CONNECT`,
  `BAD_LEAD`, `SALE_DONE`, or `""` — any other value the model returns is
  discarded server-side, never passed through.
- `data_source` is forced to one of the 5 allowed values or `""`, same
  server-side safety net.
- `created_at` is requested in a JS-`Date`-parseable format.
- Extra emails/phone numbers beyond the first are appended into `crm_note`
  rather than dropped.
- Rows with neither an email nor a mobile number are skipped and reported
  back with a reason, never silently dropped.
- Newlines inside `crm_note` / `description` are escaped so the eventual CSV
  export stays valid.

## 5. Notes on production readiness / trade-offs

- Batching + limited concurrency + retries keep large files from timing out
  or hammering the AI API, and one bad batch doesn't fail the whole import.
- The app is intentionally stateless (no DB) — nothing about the assignment
  required persistence, and it keeps the deploy free/simple. Records live in
  the response and can be exported/copied from the result table.
- File size is capped at 15MB server-side and CSV-only server-side (multer
  `fileFilter`).
