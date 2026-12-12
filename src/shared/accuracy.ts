import type {
  ExtractedDocumentData,
  FieldComparisonResult,
  GroundTruthEvaluation,
  SampleDocument,
  ValidationReport,
} from './types.ts';
import { isValidNumber, withinTolerance } from './validation.ts';

function normalizeString(val: string | null | undefined): string | null {
  if (val === null || val === undefined) return null;
  const trimmed = val.trim().replace(/\s+/g, ' ');
  return trimmed.length > 0 ? trimmed.toLowerCase() : null;
}

function compareTextField(
  field: string,
  label: string,
  expected: string | null | undefined,
  actual: string | null | undefined,
): FieldComparisonResult | null {
  const normExp = normalizeString(expected);
  const normAct = normalizeString(actual);

  // Skip optional fields that are null in both ground truth and extraction
  if (normExp === null && normAct === null) return null;

  if (normExp !== null && normAct === null) {
    return {
      field,
      label,
      expected: expected ?? null,
      actual: null,
      outcome: 'missing',
    };
  }

  return {
    field,
    label,
    expected: expected ?? null,
    actual: actual ?? null,
    outcome: normExp === normAct ? 'correct' : 'incorrect',
  };
}

function compareNumberField(
  field: string,
  label: string,
  expected: number | null | undefined,
  actual: number | null | undefined,
  tolerance = 0.01,
): FieldComparisonResult | null {
  const hasExp = isValidNumber(expected);
  const hasAct = isValidNumber(actual);

  if (!hasExp && !hasAct) return null;

  if (hasExp && !hasAct) {
    return {
      field,
      label,
      expected: expected.toFixed(2),
      actual: null,
      outcome: 'missing',
    };
  }

  if (!hasExp && hasAct) {
    return {
      field,
      label,
      expected: null,
      actual: actual.toFixed(2),
      outcome: 'incorrect',
    };
  }

  const matched = withinTolerance(actual as number, expected as number, tolerance);
  return {
    field,
    label,
    expected: (expected as number).toFixed(2),
    actual: (actual as number).toFixed(2),
    outcome: matched ? 'correct' : 'incorrect',
  };
}

/**
 * Compares extracted structured fields against a sample's ground-truth JSON.
 * Clearly distinguishes live Gemini extraction evaluations from offline rule checks.
 */
export function evaluateAgainstGroundTruth(
  sample: SampleDocument,
  actualData: ExtractedDocumentData,
  actualValidation: ValidationReport,
  mode: 'gemini_live' | 'offline_validation',
  tolerance = 0.01,
  processingMs?: number,
): GroundTruthEvaluation {
  const gt = sample.groundTruth;
  const comparisons: Array<FieldComparisonResult | null> = [
    compareTextField('documentType', 'Document Type', gt.documentType, actualData.documentType),
    compareTextField('vendor.name', 'Vendor Name', gt.vendor.name, actualData.vendor.name),
    compareTextField('vendor.taxId', 'Vendor Tax ID', gt.vendor.taxId, actualData.vendor.taxId),
    compareTextField(
      'documentInfo.documentNumber',
      gt.documentType === 'receipt' ? 'Receipt Number' : 'Invoice Number',
      gt.documentInfo.documentNumber,
      actualData.documentInfo.documentNumber,
    ),
    compareTextField(
      'documentInfo.issueDate',
      'Issue Date',
      gt.documentInfo.issueDate,
      actualData.documentInfo.issueDate,
    ),
    compareTextField(
      'documentInfo.dueDate',
      'Due Date',
      gt.documentInfo.dueDate,
      actualData.documentInfo.dueDate,
    ),
    compareTextField(
      'documentInfo.currency',
      'Currency',
      gt.documentInfo.currency,
      actualData.documentInfo.currency,
    ),
    {
      field: 'lineItems.count',
      label: 'Line Items Count',
      expected: String(gt.lineItems.length),
      actual: String(actualData.lineItems.length),
      outcome: gt.lineItems.length === actualData.lineItems.length ? 'correct' : 'incorrect',
    },
    compareNumberField(
      'financials.subtotal',
      'Subtotal',
      gt.financials.subtotal,
      actualData.financials.subtotal,
      tolerance,
    ),
    compareNumberField(
      'financials.taxAmount',
      'Tax Amount',
      gt.financials.taxAmount,
      actualData.financials.taxAmount,
      tolerance,
    ),
    compareNumberField(
      'financials.discountAmount',
      'Discount Amount',
      gt.financials.discountAmount,
      actualData.financials.discountAmount,
      tolerance,
    ),
    compareNumberField(
      'financials.grandTotal',
      'Grand Total',
      gt.financials.grandTotal,
      actualData.financials.grandTotal,
      tolerance,
    ),
  ];

  const fieldResults = comparisons.filter((r): r is FieldComparisonResult => r !== null);
  const correctFields = fieldResults.filter((r) => r.outcome === 'correct').length;
  const incorrectFields = fieldResults.filter((r) => r.outcome === 'incorrect').length;
  const missingFields = fieldResults.filter((r) => r.outcome === 'missing').length;
  const totalFields = fieldResults.length;
  const accuracyPercent =
    totalFields > 0 ? Number(((correctFields / totalFields) * 100).toFixed(1)) : 0;

  return {
    sampleId: sample.id,
    sampleCode: sample.code,
    sampleTitle: sample.title,
    mode,
    evaluatedAt: new Date().toISOString(),
    expectedStatus: sample.expectedStatus,
    actualStatus: actualValidation.status,
    statusMatched: actualValidation.status === sample.expectedStatus,
    totalFields,
    correctFields,
    incorrectFields,
    missingFields,
    accuracyPercent,
    fieldResults,
    processingMs,
  };
}
