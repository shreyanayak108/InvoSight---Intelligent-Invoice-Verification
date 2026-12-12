# InvoSight — Intelligent Invoice Verification

**InvoSight** is an AI-powered invoice and receipt data extraction, fixed-schema validation, and deterministic financial verification platform built for accounts-payable automation.

## Problem Statement

Accounts-payable teams routinely key invoice and receipt fields into accounting tools by hand. InvoSight automates that workflow safely:

1. Upload invoices or receipts as **PDF, PNG, JPG, or JPEG** (or paste raw invoice text).
2. Extract vendor details, document metadata, line items, tax, discount, and grand total into **structured JSON** using **Gemini (`gemini-4-hydrogen`)** on a server-side Express route.
3. Validate extracted payloads against a **fixed nullable-safe JSON schema** without silently converting missing numbers to zero.
4. Run **deterministic, decimal-safe financial validation** (integer minor-unit paise/cent arithmetic with configurable `±₹0.01` tolerance) to catch line-item multiplication errors, subtotal drift, incorrect tax rates, missing required fields, and duplicate submissions.
5. Inspect the **original document side-by-side** with editable extracted fields, save corrections, and export clean **JSON** or formula-safe **CSV** files.
6. Explore **15 varied ground-truth sample invoices and receipts** (including deliberately incorrect totals) and measure genuine **field-level extraction accuracy** separately from offline deterministic rule verification.

---

## Architecture Overview

```
Browser (React 19 + TypeScript + Vite + Tailwind CSS v4)
  ├── Lazy-loaded Pages: Overview (3D Hero), Extraction, History,
  │   Validation Reports, Accuracy Analytics, Sample Library (15), Settings
  ├── Local Deterministic Engine: src/shared/schemaValidator.ts + validation.ts
  └── API Client ──▶ Express Backend (server.ts, Port 3000)
                       ├── GET  /api/health  (real service readiness, never leaks keys)
                       └── POST /api/extract (MIME/size guard + @google/genai SDK)
                                                 │
                                                 ▼
                                      Gemini API (gemini-4-hydrogen)
                                      Structured JSON responseSchema
```

### Fixed JSON Schema & Pydantic Note

- **Active Runtime (Node.js):** Every extracted and edited payload is validated at runtime by `src/shared/schemaValidator.ts`, enforcing strict nullable types, `invoice | receipt` boundaries, line-item structure, and `[0, 1]` confidence bounds.
- **Pydantic v2 Parity (`python_schema/invoice_schema.py`):** A matching Pydantic v2 schema is included for Python-enabled deployments (`pip install -r python_schema/requirements.txt`). Because this Node.js Cloud Run container does not include the `pydantic` Python package, Pydantic runtime execution remains a deployment requirement if a Python validation microservice is desired alongside Express.

---

## 15 Bundled Sample Documents

All 15 sample documents in `src/shared/sampleDocuments.ts` include raw document text, verified ground-truth JSON, and expected deterministic audit outcomes:

| Code | Vendor / Scenario | Type | Expected Status |
| :--- | :--- | :--- | :--- |
| `INV-S01` | Kaveri Cloud Systems — B2B GST Invoice (18%) | Invoice | `VALID` |
| `INV-S02` | Narmada Workspace Interiors — Trade Discount + GST | Invoice | `VALID` |
| `RCP-S03` | Third Wave Roasters — Retail Cafe POS Receipt | Receipt | `VALID` |
| `INV-S04` | Northstar Analytics Inc. — Annual USD SaaS Invoice | Invoice | `VALID` |
| `RCP-S05` | SkyBridge Airways — Corporate Airfare Receipt | Receipt | `VALID` |
| `INV-S06` | Deccan Freight Logistics — Line-Item Multiplication Error | Invoice | `MISMATCH` |
| `INV-S07` | Apex Silicon Components — Grand Total Discrepancy | Invoice | `MISMATCH` |
| `INV-S08` | PixelForge Creative Studio — Incorrect GST Calculation | Invoice | `MISMATCH` |
| `INV-S09` | MetroFiber Commercial Broadband — Missing Due Date & Tax | Invoice | `INCOMPLETE` |
| `INV-S10` | Vindhya Lab Supplies — Missing Invoice # & Tax Amount | Invoice | `INCOMPLETE` |
| `RCP-S11` | Copper Kettle Bistro — Unitemized Card Terminal Slip | Receipt | `NEEDS_HUMAN_REVIEW` |
| `INV-S12` | Meridian Advisory Partners — Omitted Currency & Low Confidence | Invoice | `NEEDS_HUMAN_REVIEW` |
| `RCP-S13` | Surya Print & Stationery — Fractional Decimal Cash Memo | Receipt | `VALID` |
| `INV-S14` | CloudPulse Observability — Decimal Usage Quantities | Invoice | `VALID` |
| `INV-S15` | Kaveri Cloud Systems — Duplicate Submission Test Case | Invoice | `NEEDS_HUMAN_REVIEW` |

---

## Local Setup & Commands

### Prerequisites
- Node.js 20+ (with `npm` or `bun`)
- Optional: Gemini API key set via environment variable `GEMINI_API_KEY` (not required for dashboard exploration or offline sample validation)

### Install & Run Locally

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables (never commit .env)
cp .env.example .env
# Edit .env and set GEMINI_API_KEY="<your-key>"

# 3. Start full-stack Express + Vite dev server on http://localhost:3000
npm run dev
```

### Verification & Testing Commands

```bash
# Run automated unit tests (financial validation, 15 samples, fixed schema, CSV safety)
npm test

# Run strict TypeScript type-checking
npm run lint

# Build production frontend bundle
npm run build

# Run production server (serves dist/ and /api/* on PORT=3000)
NODE_ENV=production npm start
```

---

## Deployment Guide

1. **Build the client bundle:** `npm run build` outputs the static SPA into `dist/`.
2. **Set server environment variables** in your hosting platform (Cloud Run, Render, Railway, or Fly.io):
   - `NODE_ENV=production`
   - `PORT=3000` (or platform-injected port)
   - `GEMINI_API_KEY=<server-side secret>`
3. **Start command:** `npm start` (`node server.ts` on Node 22+ with TypeScript support or `npx tsx server.ts`).
4. **Optional Python Pydantic validation sidecar:** Install `pip install -r python_schema/requirements.txt` in a Python 3.11+ service and validate incoming JSON against `python_schema/invoice_schema.py`.

---

## Evaluation Documentation

- [`docs/ENGINEERING_DECISIONS.md`](docs/ENGINEERING_DECISIONS.md) — Architectural rationale for frontend, backend, AI model, validation separation, schema contract, and security.
- [`docs/CODE_WALKTHROUGH.md`](docs/CODE_WALKTHROUGH.md) — Student-friendly walkthrough of data flow, math verification, accuracy analytics, and review methodology.
- [`docs/SECURITY.md`](docs/SECURITY.md) — Security controls, secret hygiene, upload limits, and safe CSV/JSON handling.
