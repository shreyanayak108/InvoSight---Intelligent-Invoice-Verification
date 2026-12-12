# InvoSight — Engineering Decisions

This document explains the core architectural trade-offs behind InvoSight for technical evaluation.

## 1. Why React 19 + TypeScript for the Frontend
- **Predictable complex form state:** Editing vendor fields, dynamic line items, and totals while recomputing live validation checks benefits from React's declarative rendering and `useMemo` derived state.
- **Compile-time safety:** TypeScript catches nullable field errors (`number | null`) across the UI, charts, exporters, and validation engine so missing numbers are never accidentally coerced to `0`.
- **Fast initial load:** All seven dashboard views are code-split with `React.lazy()` and lightweight CSS 3D transforms + inline SVG charts avoid heavy charting or WebGL bundles.

## 2. Why Express for the Backend (`server.ts`)
- **Single-origin full-stack simplicity:** Express serves both `/api/health` and `/api/extract` alongside Vite middleware in development and `dist/` in production on port 3000, eliminating CORS fragility.
- **Strict security boundary:** All calls to `@google/genai`, MIME/size checks, and error normalization execute on the server where `process.env.GEMINI_API_KEY` stays completely inaccessible to browser clients.

## 3. Why Gemini (`gemini-4-hydrogen`) for Document Understanding
- **Native multimodal extraction:** Gemini reads PDFs, PNGs, JPEGs, and raw text natively in a single request without maintaining fragile OCR + regex pipelines.
- **Structured JSON output:** Using `responseMimeType: "application/json"` with an explicit `responseSchema` aligns model output directly to InvoSight's extraction contract.

## 4. Why Deterministic Financial Validation Is Separate from AI Extraction
- **LLMs are probabilistic; accounting math must be deterministic.** An LLM might misread a digit or silently "correct" an invoice's printed total to match line items.
- InvoSight instructs Gemini to transcribe printed numbers verbatim, then runs an independent integer minor-unit (`paise`/`cents`) validator (`src/shared/validation.ts`) that detects line-item multiplication errors, subtotal mismatches, tax calculation drift, missing fields, and duplicate submissions with `±₹0.01` precision.

## 5. Why Fixed Schema Validation Is Necessary
- Downstream ERP/AP exports break when numeric amounts arrive as formatted currency strings (`"₹51,920.00"`), when missing values turn into `0`, or when invoice-only fields (`dueDate`, `poNumber`) leak onto retail receipts.
- `src/shared/schemaValidator.ts` enforces the exact runtime schema contract in Node.js, while `python_schema/invoice_schema.py` defines the identical Pydantic v2 model for Python-capable deployments.

## 6. Why Environment Variables Protect API Credentials
- Storing `GEMINI_API_KEY` solely in server environment variables (never prefixed with `VITE_`, never committed to Git, and excluded via `.gitignore`) prevents credential scraping from client bundles or repository history while keeping `.env.example` safe as a placeholder template.
