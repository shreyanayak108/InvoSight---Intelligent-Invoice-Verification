import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type { ExtractedDocumentData, LineItem } from './src/shared/types.ts';
import { validateDocument } from './src/shared/validation.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const GEMINI_MODEL = 'gemini-4-hydrogen';
const MAX_FILE_SIZE_MB = 10;
const MAX_FILE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set(['application/pdf', 'image/png', 'image/jpeg', 'image/jpg']);

let quotaExceeded = false;
let lastErrorMessage: string | null = null;

function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key.length > 10 && key !== 'MY_GEMINI_API_KEY');
}

function getGeminiClient(): GoogleGenAI {
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function toNullableString(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function toNullableNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const cleaned = value.replace(/[₹$€£,\s]/g, '');
    const parsed = Number(cleaned);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function sanitizeExtractedPayload(raw: Record<string, unknown>): ExtractedDocumentData {
  const rawVendor = (raw.vendor ?? {}) as Record<string, unknown>;
  const rawDocInfo = (raw.documentInfo ?? {}) as Record<string, unknown>;
  const rawFinancials = (raw.financials ?? {}) as Record<string, unknown>;
  const rawItems = Array.isArray(raw.lineItems) ? raw.lineItems : [];

  const lineItems: LineItem[] = rawItems.map((item, idx) => {
    const rec = (item ?? {}) as Record<string, unknown>;
    return {
      id: `item-${idx + 1}-${Date.now()}`,
      description: toNullableString(rec.description) ?? `Line Item ${idx + 1}`,
      quantity: toNullableNumber(rec.quantity),
      unitPrice: toNullableNumber(rec.unitPrice),
      amount: toNullableNumber(rec.amount),
    };
  });

  const docType = raw.documentType === 'receipt' ? 'receipt' : 'invoice';

  let fieldConfidence: Partial<Record<string, number>> | undefined;
  if (raw.fieldConfidence && typeof raw.fieldConfidence === 'object') {
    const confEntries: Partial<Record<string, number>> = {};
    for (const [key, val] of Object.entries(raw.fieldConfidence as Record<string, unknown>)) {
      const num = toNullableNumber(val);
      if (num !== null && num >= 0 && num <= 1) {
        confEntries[key] = Number(num.toFixed(2));
      }
    }
    if (Object.keys(confEntries).length > 0) {
      fieldConfidence = confEntries;
    }
  }

  return {
    documentType: docType,
    vendor: {
      name: toNullableString(rawVendor.name),
      address: toNullableString(rawVendor.address),
      taxId: toNullableString(rawVendor.taxId),
      email: toNullableString(rawVendor.email),
      phone: toNullableString(rawVendor.phone),
    },
    documentInfo: {
      documentNumber: toNullableString(rawDocInfo.documentNumber),
      issueDate: toNullableString(rawDocInfo.issueDate),
      dueDate: docType === 'receipt' ? null : toNullableString(rawDocInfo.dueDate),
      poNumber: docType === 'receipt' ? null : toNullableString(rawDocInfo.poNumber),
      paymentMethod: toNullableString(rawDocInfo.paymentMethod),
      currency: toNullableString(rawDocInfo.currency)?.toUpperCase() ?? null,
    },
    lineItems,
    financials: {
      subtotal: toNullableNumber(rawFinancials.subtotal),
      taxRate: toNullableNumber(rawFinancials.taxRate),
      taxAmount: toNullableNumber(rawFinancials.taxAmount),
      discountAmount: toNullableNumber(rawFinancials.discountAmount),
      grandTotal: toNullableNumber(rawFinancials.grandTotal),
    },
    fieldConfidence,
    notes: toNullableString(raw.notes),
  };
}

const EXTRACTION_SYSTEM_INSTRUCTION = `You are InvoSight's financial document extraction engine.
Extract structured invoice or receipt fields accurately from the provided document.
Strict rules:
1. Classify documentType accurately as "invoice" or "receipt". Never fabricate invoice-only fields (dueDate, poNumber) for receipts.
2. Never invent missing values or convert missing numeric fields to 0. If a field is not explicitly present or legible, return null.
3. Preserve the exact numbers printed on the document without silently "fixing" arithmetic errors so downstream financial validation can detect discrepancies.
4. Normalize dates to YYYY-MM-DD when clearly parseable, otherwise preserve the printed date string.
5. Normalize currency to a 3-letter ISO code (e.g., INR, USD, EUR, GBP) if clearly indicated, otherwise null.
6. Provide realistic fieldConfidence scores between 0.0 and 1.0 only for fields you actually extracted or struggled to read.`;

const EXTRACTION_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    documentType: { type: Type.STRING, description: 'Either "invoice" or "receipt".' },
    vendor: {
      type: Type.OBJECT,
      properties: {
        name: { type: Type.STRING, nullable: true },
        address: { type: Type.STRING, nullable: true },
        taxId: { type: Type.STRING, nullable: true },
        email: { type: Type.STRING, nullable: true },
        phone: { type: Type.STRING, nullable: true },
      },
    },
    documentInfo: {
      type: Type.OBJECT,
      properties: {
        documentNumber: { type: Type.STRING, nullable: true },
        issueDate: { type: Type.STRING, nullable: true },
        dueDate: { type: Type.STRING, nullable: true },
        poNumber: { type: Type.STRING, nullable: true },
        paymentMethod: { type: Type.STRING, nullable: true },
        currency: { type: Type.STRING, nullable: true },
      },
    },
    lineItems: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          description: { type: Type.STRING },
          quantity: { type: Type.NUMBER, nullable: true },
          unitPrice: { type: Type.NUMBER, nullable: true },
          amount: { type: Type.NUMBER, nullable: true },
        },
      },
    },
    financials: {
      type: Type.OBJECT,
      properties: {
        subtotal: { type: Type.NUMBER, nullable: true },
        taxRate: { type: Type.NUMBER, nullable: true },
        taxAmount: { type: Type.NUMBER, nullable: true },
        discountAmount: { type: Type.NUMBER, nullable: true },
        grandTotal: { type: Type.NUMBER, nullable: true },
      },
    },
    fieldConfidence: {
      type: Type.OBJECT,
      properties: {
        'vendor.name': { type: Type.NUMBER, nullable: true },
        'documentInfo.documentNumber': { type: Type.NUMBER, nullable: true },
        'documentInfo.issueDate': { type: Type.NUMBER, nullable: true },
        'documentInfo.currency': { type: Type.NUMBER, nullable: true },
        'financials.subtotal': { type: Type.NUMBER, nullable: true },
        'financials.taxAmount': { type: Type.NUMBER, nullable: true },
        'financials.grandTotal': { type: Type.NUMBER, nullable: true },
      },
    },
    notes: { type: Type.STRING, nullable: true },
  },
};

async function startServer() {
  const app = express();

  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(express.json({ limit: '16mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      configured: isGeminiConfigured(),
      model: GEMINI_MODEL,
      maxFileSizeMb: MAX_FILE_SIZE_MB,
      defaultTolerance: 0.01,
      quotaExceeded,
      lastErrorMessage,
      checkedAt: new Date().toISOString(),
    });
  });

  app.post('/api/extract', async (req, res) => {
    const startedAt = Date.now();

    if (!isGeminiConfigured()) {
      res.status(503).json({
        code: 'GEMINI_NOT_CONFIGURED',
        message:
          'Live Gemini extraction is currently unavailable because the server API key is not configured. You can still use offline sample validation and manual verification.',
      });
      return;
    }

    const body = (req.body ?? {}) as {
      text?: unknown;
      fileBase64?: unknown;
      mimeType?: unknown;
      fileName?: unknown;
      tolerance?: unknown;
      payloadMode?: unknown;
    };

    const hasText = typeof body.text === 'string' && body.text.trim().length > 0;
    const hasFile = typeof body.fileBase64 === 'string' && body.fileBase64.trim().length > 0;

    if (!hasText && !hasFile) {
      res.status(400).json({
        code: 'INVALID_INPUT',
        message: 'Provide either a supported document file (PDF, PNG, JPG) or pasted invoice/receipt text.',
      });
      return;
    }

    const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
    let resolvedPayloadMode: 'embedded_text' | 'pasted_text' | 'multimodal_file' = 'pasted_text';
    let payloadBytes = 0;

    if (hasFile) {
      const mimeType = typeof body.mimeType === 'string' ? body.mimeType.toLowerCase().trim() : '';
      if (!ALLOWED_MIME_TYPES.has(mimeType)) {
        res.status(400).json({
          code: 'UNSUPPORTED_FILE_TYPE',
          message: 'Unsupported file format. Only PDF, JPG, JPEG, and PNG documents are accepted.',
        });
        return;
      }

      const rawBase64 = (body.fileBase64 as string).replace(/^data:[^;]+;base64,/, '').trim();
      const approxBytes = Math.floor((rawBase64.length * 3) / 4);
      if (approxBytes > MAX_FILE_BYTES) {
        res.status(413).json({
          code: 'FILE_TOO_LARGE',
          message: `File exceeds the maximum allowed size of ${MAX_FILE_SIZE_MB} MB.`,
        });
        return;
      }

      resolvedPayloadMode = 'multimodal_file';
      payloadBytes = approxBytes;

      parts.push({
        inlineData: {
          mimeType: mimeType === 'image/jpg' ? 'image/jpeg' : mimeType,
          data: rawBase64,
        },
      });
      parts.push({
        text: 'Extract all structured invoice or receipt data from this document strictly following the JSON schema.',
      });
    } else if (hasText) {
      const text = (body.text as string).trim();
      if (text.length > 100_000) {
        res.status(413).json({
          code: 'TEXT_TOO_LARGE',
          message: 'Pasted document text exceeds the 100,000 character safety limit.',
        });
        return;
      }
      resolvedPayloadMode =
        body.payloadMode === 'embedded_text' ? 'embedded_text' : 'pasted_text';
      payloadBytes = Buffer.byteLength(text, 'utf8');
      parts.push({
        text: `Extract all structured invoice or receipt data from the following text strictly following the JSON schema:\n\n${text}`,
      });
    }

    try {
      const ai = getGeminiClient();
      const aiStart = Date.now();
      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: { parts },
        config: {
          systemInstruction: EXTRACTION_SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          responseSchema: EXTRACTION_RESPONSE_SCHEMA,
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.LOW,
          },
        },
      });
      const aiMs = Date.now() - aiStart;

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        throw new Error('EMPTY_MODEL_RESPONSE');
      }

      const validationStart = Date.now();
      const parsedJson = JSON.parse(rawText) as Record<string, unknown>;
      const extracted = sanitizeExtractedPayload(parsedJson);
      const tolerance =
        typeof body.tolerance === 'number' && Number.isFinite(body.tolerance) && body.tolerance >= 0
          ? body.tolerance
          : 0.01;
      const validation = validateDocument(extracted, { tolerance });
      const validationMs = Math.max(1, Date.now() - validationStart);

      quotaExceeded = false;
      lastErrorMessage = null;

      res.json({
        data: extracted,
        validation,
        modelUsed: GEMINI_MODEL,
        payloadMode: resolvedPayloadMode,
        payloadBytes,
        aiMs,
        validationMs,
        processingMs: Date.now() - startedAt,
      });
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : String(err);
      const lower = errMsg.toLowerCase();

      if (lower.includes('429') || lower.includes('resource_exhausted') || lower.includes('quota')) {
        quotaExceeded = true;
        lastErrorMessage = 'Gemini API quota limit reached.';
        res.status(429).json({
          code: 'QUOTA_EXHAUSTED',
          message:
            'Gemini API quota is currently exhausted. Live AI extraction is paused to avoid repeated retries—offline sample validation and manual editing remain fully available.',
        });
        return;
      }

      if (
        lower.includes('401') ||
        lower.includes('403') ||
        lower.includes('api_key_invalid') ||
        lower.includes('permission_denied')
      ) {
        lastErrorMessage = 'Gemini API authentication failed.';
        res.status(403).json({
          code: 'AUTH_ERROR',
          message:
            'Gemini API credentials could not be authorized. Verify your GEMINI_API_KEY in Settings > Secrets, or continue using offline sample validation.',
        });
        return;
      }

      lastErrorMessage = 'Extraction service encountered an error.';
      res.status(502).json({
        code: 'EXTRACTION_FAILED',
        message:
          'Document extraction could not be completed by Gemini right now. Please check the document clarity or try offline sample validation.',
      });
    }
  });

  // Vite dev middleware vs static production dist
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`InvoSight server listening on http://localhost:${PORT}`);
  });
}

startServer();
