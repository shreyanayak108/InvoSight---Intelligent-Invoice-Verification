import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluateAgainstGroundTruth } from './accuracy.ts';
import { escapeCsvCell } from './exporters.ts';
import { SAMPLE_DOCUMENTS } from './sampleDocuments.ts';
import type { ExtractedDocumentData, ProcessedDocument } from './types.ts';
import { toMinorUnits, validateDocument, withinTolerance } from './validation.ts';

test('decimal-safe minor unit conversion avoids IEEE-754 drift', () => {
  assert.equal(toMinorUnits(0.1 + 0.2), 30);
  assert.equal(toMinorUnits(19.99), 1999);
  assert.equal(withinTolerance(100.01, 100.0, 0.01), true);
  assert.equal(withinTolerance(100.02, 100.0, 0.01), false);
});

test('receipts do not fail for missing invoice-only fields (dueDate, poNumber, invoiceNumber)', () => {
  const receipt: ExtractedDocumentData = {
    documentType: 'receipt',
    vendor: { name: 'Corner Coffee', address: null, taxId: null, email: null, phone: null },
    documentInfo: {
      documentNumber: null,
      issueDate: '2026-11-12',
      dueDate: null,
      poNumber: null,
      paymentMethod: 'UPI',
      currency: 'INR',
    },
    lineItems: [{ id: '1', description: 'Espresso', quantity: 2, unitPrice: 150, amount: 300 }],
    financials: { subtotal: 300, taxRate: 5, taxAmount: 15, discountAmount: null, grandTotal: 315 },
  };
  const report = validateDocument(receipt, { tolerance: 0.01 });
  assert.equal(report.status, 'VALID');
  assert.equal(report.failedCount, 0);
});

test('missing tax amount when tax rate > 0 is never coerced to zero', () => {
  const sample10 = SAMPLE_DOCUMENTS.find((s) => s.id === 'sample-10')!;
  const report = validateDocument(sample10.groundTruth, { tolerance: 0.01 });
  assert.equal(report.status, 'INCOMPLETE');
  assert.ok(report.missingFields.includes('Tax Amount'));
  assert.ok(report.missingFields.includes('Invoice Number'));
});

test('all 15 sample documents match their expected deterministic validation status', () => {
  assert.equal(SAMPLE_DOCUMENTS.length, 15);
  const processedHistory: ProcessedDocument[] = [];

  for (const sample of SAMPLE_DOCUMENTS) {
    const report = validateDocument(sample.groundTruth, {
      tolerance: 0.01,
      existingDocuments: processedHistory,
      enableDuplicateDetection: true,
    });
    assert.equal(
      report.status,
      sample.expectedStatus,
      `Sample ${sample.code} (${sample.title}) expected ${sample.expectedStatus} but got ${report.status}`,
    );

    processedHistory.push({
      id: `doc-${sample.id}`,
      fileName: `${sample.code}.txt`,
      mimeType: 'text/plain',
      source: 'offline_sample',
      sampleId: sample.id,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      data: sample.groundTruth,
      validation: report,
    });
  }
});

test('ground-truth evaluator distinguishes correct, incorrect, and missing fields', () => {
  const sample1 = SAMPLE_DOCUMENTS[0];
  const mutated: ExtractedDocumentData = {
    ...sample1.groundTruth,
    vendor: { ...sample1.groundTruth.vendor, taxId: null },
    financials: { ...sample1.groundTruth.financials, grandTotal: 52000 },
  };
  const report = validateDocument(mutated);
  const evaluation = evaluateAgainstGroundTruth(sample1, mutated, report, 'gemini_live', 0.01);
  assert.equal(evaluation.missingFields, 1);
  assert.equal(evaluation.incorrectFields, 1);
  assert.ok(evaluation.accuracyPercent < 100);
  assert.equal(evaluation.statusMatched, false);
});

test('CSV export neutralizes spreadsheet formula injection', () => {
  assert.equal(escapeCsvCell('=SUM(A1:A2)'), "'=SUM(A1:A2)");
  assert.equal(escapeCsvCell('+cmd|calc'), "'+cmd|calc");
  assert.equal(escapeCsvCell('Normal, Vendor'), '"Normal, Vendor"');
});

test('fixed JSON schema validator enforces nullable types and receipt boundaries', async () => {
  const { validateFixedSchema } = await import('./schemaValidator.ts');
  for (const sample of SAMPLE_DOCUMENTS) {
    const res = validateFixedSchema(sample.groundTruth);
    assert.equal(res.valid, true, `Sample ${sample.code} failed fixed schema: ${res.issues.join('; ')}`);
  }

  const invalidReceipt = structuredClone(SAMPLE_DOCUMENTS[2].groundTruth);
  invalidReceipt.documentInfo.dueDate = '2026-12-01';
  const receiptCheck = validateFixedSchema(invalidReceipt);
  assert.equal(receiptCheck.valid, false);

  const invalidNumber = structuredClone(SAMPLE_DOCUMENTS[0].groundTruth);
  invalidNumber.financials.grandTotal = Number.NaN;
  const numCheck = validateFixedSchema(invalidNumber);
  assert.equal(numCheck.valid, false);
});

