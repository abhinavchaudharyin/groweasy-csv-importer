# GrowEasy CSV Importer

Upload a CSV in whatever shape it arrives — a Facebook Lead Ads export, a Google Ads export, a
real-estate CRM dump, a sales report, or a spreadsheet someone made by hand — and get back leads
mapped onto the GrowEasy CRM schema. Column names are never assumed; an AI model (Gemini) reads
each row and maps it, batch by batch, according to an explicit rulebook.

```
csv-importer/
├── backend/    Express + TypeScript API — CSV parsing, batching, AI mapping, validation
├── frontend/   Next.js + TypeScript UI — upload, preview, confirm, results
└── docker-compose.yml
```

## How it works

1. **Upload** — drag & drop or pick a `.csv` file. Nothing is sent anywhere yet.
2. **Preview** — the browser parses the file itself (via `papaparse`) and shows every row in a
   scrollable, sticky-header table so you can sanity-check the file before committing to anything.
3. **Confirm** — only once you click **Confirm & import** does the file get uploaded to the
   backend.
4. **Extract** — the backend re-parses the CSV itself (it never trusts the client's parse),
   splits rows into batches, and sends each batch to Gemini with a system prompt that encodes
   every rule from the spec: allowed `crm_status` / `data_source` values, date formatting, folding
   extra emails/phones into `crm_note`, and skipping rows with neither an email nor a mobile
   number.
5. **Import** — the mapped records come back as structured JSON and render in a results table,
   split into **Imported** and **Skipped** tabs, with total counts up top.

If a batch's AI call fails (bad JSON, schema mismatch, network error) it's retried with backoff;
if it still fails, that batch falls back to a small heuristic column-matcher so one bad batch
never sinks the whole import. If no `GEMINI_API_KEY` is configured at all, the whole app runs on
the heuristic fallback instead of failing outright — useful for local dev without burning API
quota.

## Prerequisites

- Node.js 18 or later
- A Gemini API key (free tier is fine) — get one at https://aistudio.google.com/apikey
  - The app still runs without one, using the heuristic fallback mapper, but AI-quality mapping
    needs a real key.

## Setup

### 1. Backend

```bash
cd backend
cp .env.example .env
# edit .env and paste your GEMINI_API_KEY
npm install
npm run dev
```

The API starts on `http://localhost:4000`. Check `GET /api/health` to confirm it's up and whether
an AI key is configured.

### 2. Frontend

In a second terminal:

```bash
cd frontend
cp .env.local.example .env.local
npm install
npm run dev
```

Open `http://localhost:3000`.

### 3. Try it

Use the sample CRM-format CSV from the assignment brief, or any messy CSV with lead-like data —
different header names, extra columns, multiple phone numbers in one cell, free-text status
notes, etc. — to see the mapping handle real-world mess.

## Environment variables

**`backend/.env`**

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `4000` | API port |
| `CORS_ORIGIN` | `http://localhost:3000` | Allowed frontend origin |
| `GEMINI_API_KEY` | _(empty)_ | Gemini API key. Blank → heuristic fallback mode |
| `GEMINI_MODEL` | `gemini-1.5-flash` | Model used for extraction |
| `AI_BATCH_SIZE` | `15` | Rows sent to the AI per request |
| `AI_MAX_RETRIES` | `2` | Retries per batch before falling back |
| `MAX_UPLOAD_MB` | `10` | Max accepted upload size |

**`frontend/.env.local`**

| Variable | Default | Purpose |
|---|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | `http://localhost:4000` | Backend base URL |

## Docker (optional)

```bash
GEMINI_API_KEY=your-key-here docker-compose up --build
```

Runs the backend on `:4000` and frontend on `:3000`.

## API

### `POST /api/import`

`multipart/form-data`, field name `file` — the raw CSV.

```json
{
  "totalRows": 42,
  "totalImported": 39,
  "totalSkipped": 3,
  "records": [ { "created_at": "...", "name": "...", "...": "..." } ],
  "skipped": [ { "index": 7, "raw": { "...": "..." }, "reason": "No email or mobile number found in this row." } ],
  "warnings": [],
  "aiProvider": "gemini"
}
```

### `GET /api/health`

```json
{ "status": "ok", "aiConfigured": true }
```

## Design notes / trade-offs

- **Server re-parses the CSV.** The frontend's parse is only for the preview; the backend never
  trusts client-supplied JSON as the source of truth, and re-validates the "must have email or
  mobile" rule itself even after the AI has already applied it, in case the model is inconsistent.
- **Batching, not one-shot.** Large CSVs are chunked (`AI_BATCH_SIZE`) so a single file doesn't
  blow past model context/token limits, and a failure in one batch doesn't cost the whole import.
- **Heuristic fallback, not a hard failure.** Both "no API key configured" and "a batch failed
  every retry" degrade to a header-similarity + regex mapper rather than erroring out. It's
  intentionally lower quality than the AI path — it exists so the product still works end-to-end,
  not as a mapping strategy in its own right.
- **Type safety end-to-end.** Both backend and frontend are TypeScript; the AI's JSON response is
  validated against a `zod` schema before it's trusted, so a malformed model response degrades
  into a "skipped, please retry" outcome instead of corrupting the CRM.

## Not implemented (flagged rather than silently skipped)

- Virtualized table rendering for very large CSVs (preview currently caps the *rendered* rows at
  200 for performance, but all rows are still sent for import).
- A persistence layer — the app is intentionally stateless, per the assignment's optional-database
  note.
- Automated tests — given the scope, manual verification (`tsc --noEmit` on both packages, plus a
  full `next build`) was used instead.

## Submission checklist

- [x] Public GitHub repository
- [x] README with setup instructions (this file)
- [ ] Publicly hosted application — deploy `backend/` to Render/Railway and `frontend/` to Vercel
      (set `NEXT_PUBLIC_API_BASE_URL` to the deployed backend URL, and `CORS_ORIGIN` on the
      backend to the deployed frontend URL)
