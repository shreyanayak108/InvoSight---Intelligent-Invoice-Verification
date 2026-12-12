# InvoSight — Security & Safety Documentation

## 1. Secret Management & Credential Boundaries
- `GEMINI_API_KEY` is accessed exclusively in `server.ts` via `process.env.GEMINI_API_KEY`.
- The client bundle (`src/**`) never imports `@google/genai` and never reads or requests API keys.
- `.gitignore` excludes `.env*` while keeping `!.env.example` tracked with placeholder strings only (`MY_GEMINI_API_KEY`, `MY_APP_URL`).
- `/api/health` exposes only boolean availability (`configured: true | false`) and model name—never key prefixes or raw credentials.

## 2. Safe File Upload & Payload Validation
- **MIME Allowlist:** `server.ts` restricts file uploads strictly to `application/pdf`, `image/png`, `image/jpeg`, and `image/jpg`.
- **Size Limits:** Express enforces a 16 MB JSON body limit to accommodate base64-encoded documents up to the 10 MB binary limit, and rejects oversized files (`413 FILE_TOO_LARGE`) and pasted text above 100,000 characters (`413 TEXT_TOO_LARGE`).
- **Memory Cleanup:** Browser `URL.createObjectURL` previews are explicitly revoked via `URL.revokeObjectURL` on file replacement and component unmount.

## 3. Output & Export Safety
- **Safe Rendering:** All extracted vendor names, addresses, and raw text render through React's escaped text bindings (no `dangerouslySetInnerHTML` or `innerHTML`).
- **CSV Formula Injection Neutralization:** `src/shared/exporters.ts` prefixes any cell starting with `=`, `+`, `-`, `@`, tab, or carriage return with a leading single quote (`'`) so exported spreadsheets cannot trigger Excel/Sheets formula execution.
- **Error Hygiene:** Catch blocks in `/api/extract` map failures to concise user-facing error codes (`QUOTA_EXHAUSTED`, `AUTH_ERROR`, `EXTRACTION_FAILED`) without returning stack traces or upstream headers.
- **HTTP Headers:** Express disables `x-powered-by` and sets `X-Content-Type-Options: nosniff` and `Referrer-Policy: strict-origin-when-cross-origin`.

## 4. Pre-Deployment Security Checklist
- [ ] Verify `.env` is untracked (`git status` shows no `.env` file).
- [ ] Confirm `GEMINI_API_KEY` is stored in your cloud provider's secret manager (e.g., AI Studio **Settings > Secrets** or Cloud Run Secret Manager).
- [ ] Run `bun audit` / `npm audit` before production releases.
- [ ] Run `npm test && npm run lint && npm run build`.
