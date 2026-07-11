# GrowEasy CSV Importer

An AI-powered CRM lead importer. Upload a CSV in **any layout** (Facebook Lead
Export, Google Ads Export, a real-estate CRM export, a manual spreadsheet — anything)
and it gets intelligently mapped into GrowEasy's fixed CRM schema using an LLM.

- **Frontend:** Next.js 14 (App Router) + TypeScript + Tailwind CSS
- **Backend:** Node.js + Express + TypeScript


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
