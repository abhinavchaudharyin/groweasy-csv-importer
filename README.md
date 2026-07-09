# GrowEasy CSV Importer

An AI-powered CSV Importer that intelligently extracts CRM lead information from **any valid CSV format** and converts it into the standardized **GrowEasy CRM schema**.

Instead of relying on predefined column names, the application uses **Google Gemini** to understand the structure and meaning of uploaded CSV files, making it compatible with exports from Facebook Lead Ads, Google Ads, Excel sheets, real estate CRMs, sales reports, marketing agencies, and manually created spreadsheets.

---

# Live Demo

**Frontend:**
https://groweasy-csv-importer-9z1x3my97-abhinavchaudharyins-projects.vercel.app/

**Backend API:**
https://groweasy-csv-importer-lohi.onrender.com

**GitHub Repository:**
https://github.com/abhinavchaudharyin/groweasy-csv-importer

---

# Project Structure

```text
csv-importer/
│
├── backend/                 # Express + TypeScript API
│   ├── src/
│   ├── package.json
│   └── tsconfig.json
│
├── frontend/                # Next.js + TypeScript Application
│   ├── app/
│   ├── components/
│   ├── package.json
│   └── next.config.js
│
├── docker-compose.yml
└── README.md
```

---

# Features

## Frontend

* Responsive UI
* Drag & Drop CSV Upload
* File Picker Support
* CSV Preview before Import
* Scrollable Responsive Tables
* Sticky Table Headers
* Import Progress Indicator
* Loading States
* Import Statistics
* Imported & Skipped Record Tabs

---

## Backend

* Express + TypeScript API
* CSV Parsing
* Batch AI Processing
* Gemini-powered Intelligent Field Mapping
* Zod Schema Validation
* Retry Mechanism
* Heuristic Fallback Mapping
* Error Handling
* Stateless Architecture

---

# How It Works

## Step 1 — Upload CSV

Users upload any valid CSV file.

Examples include:

* Facebook Lead Export
* Google Ads Export
* Excel Sheets
* CRM Exports
* Sales Reports
* Marketing Agency CSVs
* Manual Spreadsheets

Nothing is sent to the backend during this step.

---

## Step 2 — Preview

The browser parses the CSV locally using **PapaParse**.

Users can preview the uploaded data inside a responsive table before importing.

Features include:

* Horizontal Scrolling
* Vertical Scrolling
* Sticky Headers
* Responsive Layout

No AI processing happens at this stage.

---

## Step 3 — Confirm Import

Once the user clicks **Confirm Import**, the original CSV file is uploaded to the backend.

The backend never trusts the frontend preview and parses the CSV again.

---

## Step 4 — AI Extraction

The backend performs the following steps:

1. Parse CSV
2. Split records into batches
3. Send each batch to Gemini
4. Validate AI response
5. Retry failed batches
6. Apply heuristic fallback if required
7. Return structured CRM records

---

## Step 5 — Display Results

The frontend displays:

* Imported Records
* Skipped Records
* Total Imported
* Total Skipped

All extracted data follows the GrowEasy CRM schema.

---

# AI Processing

The AI is responsible for intelligently mapping different CSV structures into the following CRM fields:

* created_at
* name
* email
* country_code
* mobile_without_country_code
* company
* city
* state
* country
* lead_owner
* crm_status
* crm_note
* data_source
* possession_time
* description

The prompt strictly follows the assignment rules, including:

* Allowed CRM Status values
* Allowed Data Source values
* Date formatting
* Handling multiple emails
* Handling multiple phone numbers
* Notes extraction
* Invalid row detection

---

# AI Fallback Strategy

The application is designed to never fail completely.

### Retry Logic

If an AI batch fails because of:

* Invalid JSON
* Network Error
* API Timeout
* Schema Validation Failure

the batch is automatically retried with exponential backoff.

---

### Heuristic Fallback

If retries fail, or no Gemini API key is configured, the system switches to a heuristic mapper.

The heuristic mapper uses:

* Header Similarity Matching
* Regular Expressions
* Email Detection
* Phone Detection
* Basic Field Mapping

Although less accurate than AI, it ensures the import process always completes successfully.

---

# Technology Stack

## Frontend

* Next.js
* React
* TypeScript
* Tailwind CSS
* PapaParse

## Backend

* Node.js
* Express
* TypeScript
* Multer
* Zod

## AI

* Google Gemini API

## Deployment

* Vercel (Frontend)
* Render (Backend)

---

# Prerequisites

* Node.js 18+
* npm
* Gemini API Key (optional but recommended)

The application works without a Gemini API key by automatically switching to heuristic mapping.

---

# Installation

## Backend

```bash
cd backend

cp .env.example .env

npm install

npm run dev
```

The backend runs at:

```text
http://localhost:4000
```

---

## Frontend

```bash
cd frontend

cp .env.local.example .env.local

npm install

npm run dev
```

The frontend runs at:

```text
http://localhost:3000
```

---

# Environment Variables

## Backend (.env)

| Variable       | Description             | Default               |
| -------------- | ----------------------- | --------------------- |
| PORT           | Backend Port            | 4000                  |
| CORS_ORIGIN    | Allowed Frontend Origin | http://localhost:3000 |
| GEMINI_API_KEY | Gemini API Key          | Empty                 |
| GEMINI_MODEL   | Gemini Model            | gemini-3.5-flash      |
| AI_BATCH_SIZE  | Batch Size              | 15                    |
| AI_MAX_RETRIES | Retry Attempts          | 2                     |
| MAX_UPLOAD_MB  | Upload Limit            | 10                    |

---

## Frontend (.env.local)

| Variable                 | Description      |
| ------------------------ | ---------------- |
| NEXT_PUBLIC_API_BASE_URL | Backend Base URL |

---

# Running with Docker

```bash
GEMINI_API_KEY=your_api_key docker-compose up --build
```

Services:

Frontend

```text
http://localhost:3000
```

Backend

```text
http://localhost:4000
```

---

# API Endpoints

## POST /api/import

Accepts a CSV file using multipart/form-data.

Response:

```json
{
  "totalRows": 42,
  "totalImported": 39,
  "totalSkipped": 3,
  "records": [],
  "skipped": [],
  "warnings": [],
  "aiProvider": "gemini"
}
```

---

## GET /api/health

```json
{
  "status": "ok",
  "aiConfigured": true
}
```

---

# Design Decisions

### Server-side CSV Parsing

The backend always re-parses the uploaded CSV rather than trusting frontend data.

---

### Batch Processing

Large CSV files are divided into configurable batches to:

* Reduce token usage
* Improve performance
* Avoid model context limits

---

### Type Safety

Every AI response is validated using **Zod** before being accepted.

Invalid AI responses are automatically retried or processed using the fallback mapper.

---

### Graceful Degradation

The application remains functional even when:

* No API key is configured
* Gemini is unavailable
* Network errors occur
* AI responses fail validation

---

# Current Limitations

* Preview rendering is capped at 200 rows for UI performance (all rows are still imported).
* No database integration (stateless architecture).
* No automated unit tests (manual testing performed using TypeScript compilation and production builds).

---

# Future Improvements

* Virtualized Tables
* Streaming CSV Parsing
* Background Job Queue
* WebSocket Progress Updates
* Unit & Integration Tests
* Authentication
* Import History
* Bulk CRM Export
* Multiple AI Provider Support (OpenAI, Claude, Gemini)

---

# Assignment Checklist

* AI-powered Field Mapping
* Responsive Frontend
* CSV Preview
* Confirm Import Flow
* Express Backend
* Batch AI Processing
* Retry Mechanism
* Heuristic Fallback
* Error Handling
* Docker Support
* Deployment
* Complete README

---

# Author

**Abhinav Kumar Chaudhary**

GitHub: https://github.com/abhinavchaudharyin

LinkedIn: https://linkedin.com/in/abhinavchaudharyin
