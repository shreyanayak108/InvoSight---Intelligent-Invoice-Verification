# InvoSight — Student Code Walkthrough

This walkthrough explains how InvoSight works end-to-end so a presenter can trace any feature live during evaluation.

## 1. Application Architecture & Data Flow
1. **App Shell (`src/App.tsx`, `src/components/Layout.tsx`):** Wraps the app in `InvoSightProvider` (`src/context/InvoSightContext.tsx`) and lazy-loads the 7 views on demand.
2. **State Persistence:** Processed documents, ground-truth evaluations, activity logs, and validation settings are stored locally in `localStorage`. Startup never triggers automatic Gemini calls or processes all 15 samples automatically.
3. **Health Check:** On initial load, `InvoSightContext` calls `GET /api/health` once to check whether `GEMINI_API_KEY` is configured and whether quota has been paused.

## 2. Gemini Extraction Pipeline (`server.ts` & `src/pages/ExtractionPage.tsx`)
1. The user uploads a PDF/JPG/PNG (validated client-side for type and max size), pastes raw text, or selects one of the 15 samples.
2. Clicking **Extract Data** sends a single `POST /api/extract` request to `server.ts`.
3. `server.ts` re-validates MIME type and payload size (`<= 10 MB`), calls `ai.models.generateContent` on `gemini-4-hydrogen` with a strict system prompt and `responseSchema`, normalizes nullable fields without coercing blanks to `0`, and returns `{ data, validation, modelUsed, processingMs }`.
4. If Gemini returns `429 RESOURCE_EXHAUSTED`, the server sets `quotaExceeded = true` and returns a clean `429` JSON response. The frontend pauses live calls without retrying in a loop and offers immediate offline sample verification.

## 3. Fixed Schema & Decimal-Safe Financial Validation (`src/shared/`)
- **`schemaValidator.ts`:** Verifies `documentType` (`invoice | receipt`), nullable string/number types, receipt field boundaries (`dueDate` and `poNumber` must be `null` on receipts), and `[0, 1]` confidence ranges.
- **`validation.ts`:**
  - Converts finite decimals into integer minor units (`Math.round((value + Number.EPSILON) * 100)`) so `0.1 + 0.2 === 0.3` never suffers IEEE-754 float error.
  - Verifies each line item (`qty × unitPrice === amount`), summed line items vs. `subtotal`, tax rate math (`taxableBase × taxRate / 100 === taxAmount`), non-negative discounts, and `subtotal + tax - discount === grandTotal` within configured tolerance (`±₹0.01`).
  - Detects duplicates by matching normalized vendor + document number (or vendor + issue date + grand total) against existing history.
  - Assigns deterministic status in strict priority order: `MISMATCH` → `INCOMPLETE` → `NEEDS_HUMAN_REVIEW` → `VALID`.

## 4. Accuracy Analytics (`src/shared/accuracy.ts` & `src/pages/AccuracyAnalyticsPage.tsx`)
- Compares extracted fields against each sample's immutable `groundTruth` JSON field-by-field (`correct`, `incorrect`, `missing`).
- **Honest separation:** The Analytics page strictly separates **Live Gemini Accuracy** (real Gemini runs on sample documents) from **Offline Rule Audit** (deterministic validation of ground-truth samples). Offline rule checks are never misrepresented as AI extraction accuracy.

## 5. AI-Assisted Development & Verification Transparency
- UI layout scaffolding, CSS 3D hero transforms, and documentation drafts were accelerated with AI coding assistance.
- All financial validation arithmetic, schema boundary rules, 15 ground-truth sample datasets, CSV formula sanitization, and API error-handling paths were explicitly verified through automated unit tests (`npm test`), TypeScript strict checks (`npm run lint`), production build compilation (`npm run build`), dependency audit (`bun audit`), and live `/api/health` checks.
