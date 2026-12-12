import { validateFixedSchema } from './schemaValidator.ts';
import type {
  ExtractedDocumentData,
  ProcessedDocument,
  ValidationCheck,
  ValidationReport,
  ValidationStatus,
} from './types.ts';

export interface ValidationOptions {
  tolerance?: number;
  existingDocuments?: ProcessedDocument[];
  currentDocumentId?: string;
  enableDuplicateDetection?: boolean;
  strictTaxRateCheck?: boolean;
}

/**
 * Converts a finite decimal number to integer minor units (paise/cents)
 * to avoid IEEE-754 floating-point drift during financial verification.
 */
export function toMinorUnits(value: number): number {
  return Math.round((value + Number.EPSILON) * 100);
}

export function fromMinorUnits(minor: number): number {
  return Number((minor / 100).toFixed(2));
}

export function isValidNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function withinTolerance(actual: number, expected: number, tolerance = 0.01): boolean {
  const diffMinor = Math.abs(toMinorUnits(actual) - toMinorUnits(expected));
  const tolMinor = Math.max(0, toMinorUnits(tolerance));
  return diffMinor <= tolMinor;
}

export function formatMoney(amount: number | null | undefined, currency?: string | null): string {
  if (!isValidNumber(amount)) return '—';
  const code = (currency || 'INR').toUpperCase();
  const symbol =
    code === 'INR' ? '₹' : code === 'USD' ? '$' : code === 'EUR' ? '€' : code === 'GBP' ? '£' : `${code} `;
  return `${symbol}${amount.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function normalizeKey(value: string | null | undefined): string {
  return (value ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function isValidIsoOrReadableDate(dateStr: string | null | undefined): boolean {
  if (!dateStr || !dateStr.trim()) return false;
  const trimmed = dateStr.trim();
  const parsed = Date.parse(trimmed);
  return !Number.isNaN(parsed);
}

/**
 * Deterministic, decimal-safe financial validation engine for invoices and receipts.
 * Preserves null/missing fields strictly without converting them into zero.
 */
export function validateDocument(
  data: ExtractedDocumentData,
  options: ValidationOptions = {},
): ValidationReport {
  const tolerance = isValidNumber(options.tolerance) && options.tolerance >= 0 ? options.tolerance : 0.01;
  const enableDuplicateDetection = options.enableDuplicateDetection ?? true;
  const strictTaxRateCheck = options.strictTaxRateCheck ?? true;
  const isReceipt = data.documentType === 'receipt';
  const currency = data.documentInfo.currency;

  const checks: ValidationCheck[] = [];
  const missingFields: string[] = [];
  const reviewReasons: string[] = [];

  // 0. Fixed JSON Schema Contract Check (runtime TypeScript validator mirroring Pydantic v2 schema)
  const schemaResult = validateFixedSchema(data);
  if (schemaResult.valid) {
    checks.push({
      id: 'schema-contract',
      category: 'schema',
      label: 'Fixed JSON Schema Contract',
      status: 'pass',
      message: 'Document matches fixed nullable-safe JSON schema types and receipt/invoice boundaries.',
    });
  } else {
    checks.push({
      id: 'schema-contract',
      category: 'schema',
      label: 'Fixed JSON Schema Contract',
      status: 'fail',
      message: schemaResult.issues.join(' '),
    });
  }

  // 1. Required Schema Checks (document-type aware — never forces invoice-only fields onto receipts)
  if (!data.vendor.name || !data.vendor.name.trim()) {
    missingFields.push('Vendor Name');
    checks.push({
      id: 'schema-vendor-name',
      category: 'schema',
      label: 'Vendor Name Present',
      status: 'fail',
      field: 'vendor.name',
      message: 'Vendor or merchant name is missing.',
    });
  } else {
    checks.push({
      id: 'schema-vendor-name',
      category: 'schema',
      label: 'Vendor Name Present',
      status: 'pass',
      field: 'vendor.name',
      message: `Identified vendor "${data.vendor.name.trim()}".`,
    });
  }

  if (!isReceipt) {
    if (!data.documentInfo.documentNumber || !data.documentInfo.documentNumber.trim()) {
      missingFields.push('Invoice Number');
      checks.push({
        id: 'schema-invoice-number',
        category: 'schema',
        label: 'Invoice Number Present',
        status: 'fail',
        field: 'documentInfo.documentNumber',
        message: 'Invoices require a unique invoice number for audit tracking.',
      });
    } else {
      checks.push({
        id: 'schema-invoice-number',
        category: 'schema',
        label: 'Invoice Number Present',
        status: 'pass',
        field: 'documentInfo.documentNumber',
        message: `Invoice reference ${data.documentInfo.documentNumber.trim()} recorded.`,
      });
    }
  } else {
    checks.push({
      id: 'schema-receipt-reference',
      category: 'schema',
      label: 'Receipt Metadata Mode',
      status: 'pass',
      field: 'documentInfo.documentNumber',
      message: data.documentInfo.documentNumber
        ? `Receipt reference ${data.documentInfo.documentNumber.trim()} recorded.`
        : 'Receipt mode active — invoice-only fields (due date, PO number) are not enforced.',
    });
  }

  if (!data.documentInfo.issueDate || !data.documentInfo.issueDate.trim()) {
    missingFields.push('Document Date');
    checks.push({
      id: 'schema-issue-date',
      category: 'schema',
      label: 'Document Date Present',
      status: 'fail',
      field: 'documentInfo.issueDate',
      message: 'Issue or transaction date is missing.',
    });
  } else if (!isValidIsoOrReadableDate(data.documentInfo.issueDate)) {
    reviewReasons.push('Unrecognized document date format');
    checks.push({
      id: 'schema-issue-date',
      category: 'schema',
      label: 'Document Date Format',
      status: 'warning',
      field: 'documentInfo.issueDate',
      message: `Date "${data.documentInfo.issueDate}" could not be parsed reliably.`,
    });
  } else {
    checks.push({
      id: 'schema-issue-date',
      category: 'schema',
      label: 'Document Date Valid',
      status: 'pass',
      field: 'documentInfo.issueDate',
      message: `Document dated ${data.documentInfo.issueDate}.`,
    });
  }

  if (!isReceipt && (!data.documentInfo.dueDate || !data.documentInfo.dueDate.trim())) {
    missingFields.push('Due Date');
    checks.push({
      id: 'schema-due-date',
      category: 'schema',
      label: 'Payment Due Date',
      status: 'warning',
      field: 'documentInfo.dueDate',
      message: 'Invoice payment due date is not specified.',
    });
  }

  if (!currency || !currency.trim()) {
    reviewReasons.push('Currency code missing or ambiguous');
    checks.push({
      id: 'schema-currency',
      category: 'schema',
      label: 'Currency Code',
      status: 'warning',
      field: 'documentInfo.currency',
      message: 'Currency code is missing; manual confirmation recommended.',
    });
  } else {
    checks.push({
      id: 'schema-currency',
      category: 'schema',
      label: 'Currency Code',
      status: 'pass',
      field: 'documentInfo.currency',
      message: `Currency detected as ${currency.toUpperCase()}.`,
    });
  }

  if (!isValidNumber(data.financials.grandTotal)) {
    missingFields.push('Grand Total');
    checks.push({
      id: 'schema-grand-total',
      category: 'schema',
      label: 'Grand Total Present',
      status: 'fail',
      field: 'financials.grandTotal',
      message: 'Grand total amount is missing and was not coerced to zero.',
    });
  } else if (data.financials.grandTotal < 0) {
    checks.push({
      id: 'schema-grand-total',
      category: 'arithmetic',
      label: 'Non-Negative Grand Total',
      status: 'fail',
      field: 'financials.grandTotal',
      expected: '>= 0.00',
      actual: formatMoney(data.financials.grandTotal, currency),
      message: 'Grand total cannot be negative on a standard invoice or receipt.',
    });
  } else {
    checks.push({
      id: 'schema-grand-total',
      category: 'schema',
      label: 'Grand Total Present',
      status: 'pass',
      field: 'financials.grandTotal',
      message: `Recorded grand total is ${formatMoney(data.financials.grandTotal, currency)}.`,
    });
  }

  // 2. Line Item Arithmetic Checks
  let computedSubtotalMinor: number | null = null;
  let allLinesHaveAmounts = data.lineItems.length > 0;
  let lineMismatchCount = 0;

  if (data.lineItems.length === 0) {
    missingFields.push('Line Items');
    checks.push({
      id: 'line-items-presence',
      category: 'schema',
      label: 'Line Item Breakdown',
      status: isReceipt ? 'warning' : 'fail',
      field: 'lineItems',
      message: isReceipt
        ? 'No itemized line entries were extracted from this receipt.'
        : 'Invoice contains no line items to verify against subtotal.',
    });
    if (isReceipt) {
      reviewReasons.push('Unitemized receipt requires visual verification');
    }
  } else {
    let runningMinor = 0;
    data.lineItems.forEach((item, idx) => {
      const lineNum = idx + 1;
      const qty = item.quantity;
      const unitPrice = item.unitPrice;
      const amount = item.amount;

      if (!isValidNumber(amount)) {
        allLinesHaveAmounts = false;
        missingFields.push(`Line ${lineNum} Amount`);
      } else {
        if (amount < 0) {
          lineMismatchCount += 1;
          checks.push({
            id: `line-${lineNum}-negative`,
            category: 'arithmetic',
            label: `Line ${lineNum} Non-Negative Amount`,
            status: 'fail',
            field: `lineItems[${idx}].amount`,
            expected: '>= 0.00',
            actual: formatMoney(amount, currency),
            message: `Line ${lineNum} ("${item.description || 'Untitled'}") has a negative amount.`,
          });
        }
        runningMinor += toMinorUnits(amount);
      }

      if (isValidNumber(qty) && isValidNumber(unitPrice) && isValidNumber(amount)) {
        const expectedAmount = fromMinorUnits(Math.round(qty * unitPrice * 100));
        if (!withinTolerance(amount, expectedAmount, tolerance)) {
          lineMismatchCount += 1;
          checks.push({
            id: `line-${lineNum}-math`,
            category: 'arithmetic',
            label: `Line ${lineNum} Multiplication`,
            status: 'fail',
            field: `lineItems[${idx}].amount`,
            expected: formatMoney(expectedAmount, currency),
            actual: formatMoney(amount, currency),
            message: `Line ${lineNum} (${qty} × ${formatMoney(unitPrice, currency)}) equals ${formatMoney(expectedAmount, currency)}, but document states ${formatMoney(amount, currency)}.`,
          });
        }
      }
    });

    if (allLinesHaveAmounts) {
      computedSubtotalMinor = runningMinor;
    }

    if (lineMismatchCount === 0 && allLinesHaveAmounts) {
      checks.push({
        id: 'line-items-math',
        category: 'arithmetic',
        label: 'Line Item Arithmetic',
        status: 'pass',
        field: 'lineItems',
        message: `All ${data.lineItems.length} line items pass quantity × unit price verification.`,
      });
    }
  }

  const computedSubtotal =
    computedSubtotalMinor !== null ? fromMinorUnits(computedSubtotalMinor) : null;

  // 3. Subtotal Verification
  const declaredSubtotal = data.financials.subtotal;
  if (computedSubtotal !== null && isValidNumber(declaredSubtotal)) {
    if (withinTolerance(declaredSubtotal, computedSubtotal, tolerance)) {
      checks.push({
        id: 'subtotal-match',
        category: 'arithmetic',
        label: 'Subtotal Verification',
        status: 'pass',
        field: 'financials.subtotal',
        expected: formatMoney(computedSubtotal, currency),
        actual: formatMoney(declaredSubtotal, currency),
        message: `Declared subtotal matches summed line items (${formatMoney(computedSubtotal, currency)}).`,
      });
    } else {
      checks.push({
        id: 'subtotal-match',
        category: 'arithmetic',
        label: 'Subtotal Verification',
        status: 'fail',
        field: 'financials.subtotal',
        expected: formatMoney(computedSubtotal, currency),
        actual: formatMoney(declaredSubtotal, currency),
        message: `Line items sum to ${formatMoney(computedSubtotal, currency)}, which differs from declared subtotal ${formatMoney(declaredSubtotal, currency)}.`,
      });
    }
  } else if (!isValidNumber(declaredSubtotal)) {
    missingFields.push('Subtotal');
    checks.push({
      id: 'subtotal-presence',
      category: 'schema',
      label: 'Subtotal Present',
      status: isReceipt ? 'warning' : 'fail',
      field: 'financials.subtotal',
      message: 'Subtotal is missing from the document summary.',
    });
    if (isReceipt) {
      reviewReasons.push('Subtotal not explicitly printed on receipt');
    }
  }

  // 4. Discount Validation
  const discountAmount = data.financials.discountAmount;
  if (isValidNumber(discountAmount)) {
    if (discountAmount < 0) {
      checks.push({
        id: 'discount-valid',
        category: 'discount',
        label: 'Discount Non-Negative',
        status: 'fail',
        field: 'financials.discountAmount',
        expected: '>= 0.00',
        actual: formatMoney(discountAmount, currency),
        message: 'Discount amount must be a positive deduction value.',
      });
    } else if (isValidNumber(declaredSubtotal) && discountAmount > declaredSubtotal) {
      checks.push({
        id: 'discount-valid',
        category: 'discount',
        label: 'Discount Bounds Check',
        status: 'fail',
        field: 'financials.discountAmount',
        expected: `<= ${formatMoney(declaredSubtotal, currency)}`,
        actual: formatMoney(discountAmount, currency),
        message: 'Discount exceeds declared subtotal.',
      });
    } else if (discountAmount > 0) {
      checks.push({
        id: 'discount-valid',
        category: 'discount',
        label: 'Discount Applied',
        status: 'pass',
        field: 'financials.discountAmount',
        message: `Trade discount of ${formatMoney(discountAmount, currency)} verified.`,
      });
    }
  }

  // 5. Tax Verification
  const taxRate = data.financials.taxRate;
  const taxAmount = data.financials.taxAmount;
  const effectiveSubtotal = isValidNumber(declaredSubtotal) ? declaredSubtotal : computedSubtotal;
  const taxableBase =
    isValidNumber(effectiveSubtotal)
      ? fromMinorUnits(
          toMinorUnits(effectiveSubtotal) -
            (isValidNumber(discountAmount) ? toMinorUnits(discountAmount) : 0),
        )
      : null;

  if (isValidNumber(taxAmount) && taxAmount < 0) {
    checks.push({
      id: 'tax-non-negative',
      category: 'tax',
      label: 'Tax Non-Negative',
      status: 'fail',
      field: 'financials.taxAmount',
      expected: '>= 0.00',
      actual: formatMoney(taxAmount, currency),
      message: 'Tax amount cannot be negative.',
    });
  } else if (isValidNumber(taxRate) && taxRate > 0 && !isValidNumber(taxAmount)) {
    missingFields.push('Tax Amount');
    checks.push({
      id: 'tax-missing',
      category: 'tax',
      label: 'Tax Amount Present',
      status: 'fail',
      field: 'financials.taxAmount',
      message: `Tax rate (${taxRate}%) is specified, but tax amount is missing.`,
    });
  } else if (
    strictTaxRateCheck &&
    isValidNumber(taxRate) &&
    isValidNumber(taxAmount) &&
    isValidNumber(effectiveSubtotal)
  ) {
    // Support both tax on raw subtotal and tax on post-discount taxable base (common in GST/VAT invoices)
    const expectedOnBase = fromMinorUnits(
      Math.round(((taxableBase ?? effectiveSubtotal) * taxRate) / 100 * 100),
    );
    const expectedOnSubtotal = fromMinorUnits(Math.round((effectiveSubtotal * taxRate) / 100 * 100));

    if (
      withinTolerance(taxAmount, expectedOnBase, tolerance) ||
      withinTolerance(taxAmount, expectedOnSubtotal, tolerance)
    ) {
      checks.push({
        id: 'tax-rate-match',
        category: 'tax',
        label: `Tax Calculation (${taxRate}%)`,
        status: 'pass',
        field: 'financials.taxAmount',
        expected: formatMoney(expectedOnBase, currency),
        actual: formatMoney(taxAmount, currency),
        message: `Tax amount ${formatMoney(taxAmount, currency)} matches ${taxRate}% tax rate within tolerance.`,
      });
    } else {
      checks.push({
        id: 'tax-rate-match',
        category: 'tax',
        label: `Tax Calculation (${taxRate}%)`,
        status: 'fail',
        field: 'financials.taxAmount',
        expected: formatMoney(expectedOnBase, currency),
        actual: formatMoney(taxAmount, currency),
        message: `Expected ${formatMoney(expectedOnBase, currency)} at ${taxRate}% tax, but document lists ${formatMoney(taxAmount, currency)}.`,
      });
    }
  } else if (!isReceipt && !isValidNumber(taxAmount) && !isValidNumber(taxRate)) {
    missingFields.push('Tax Breakdown');
    checks.push({
      id: 'tax-breakdown',
      category: 'tax',
      label: 'Tax Breakdown',
      status: 'warning',
      field: 'financials.taxAmount',
      message: 'No tax amount or tax rate found on this invoice.',
    });
  }

  // 6. Grand Total Verification (subtotal + tax - discount = grandTotal)
  let computedGrandTotal: number | null = null;
  if (isValidNumber(effectiveSubtotal) && !(isValidNumber(taxRate) && taxRate > 0 && !isValidNumber(taxAmount))) {
    const subtotalMinor = toMinorUnits(effectiveSubtotal);
    const taxMinor = isValidNumber(taxAmount) ? toMinorUnits(taxAmount) : 0;
    const discountMinor = isValidNumber(discountAmount) ? toMinorUnits(discountAmount) : 0;
    computedGrandTotal = fromMinorUnits(subtotalMinor + taxMinor - discountMinor);

    if (isValidNumber(data.financials.grandTotal)) {
      if (withinTolerance(data.financials.grandTotal, computedGrandTotal, tolerance)) {
        checks.push({
          id: 'grand-total-match',
          category: 'arithmetic',
          label: 'Grand Total Reconciliation',
          status: 'pass',
          field: 'financials.grandTotal',
          expected: formatMoney(computedGrandTotal, currency),
          actual: formatMoney(data.financials.grandTotal, currency),
          message: `Subtotal + Tax − Discount reconciles cleanly to ${formatMoney(computedGrandTotal, currency)} (±${formatMoney(tolerance, currency)}).`,
        });
      } else {
        checks.push({
          id: 'grand-total-match',
          category: 'arithmetic',
          label: 'Grand Total Reconciliation',
          status: 'fail',
          field: 'financials.grandTotal',
          expected: formatMoney(computedGrandTotal, currency),
          actual: formatMoney(data.financials.grandTotal, currency),
          message: `Computed total (${formatMoney(computedGrandTotal, currency)}) does not match stated grand total (${formatMoney(data.financials.grandTotal, currency)}).`,
        });
      }
    }
  }

  // 7. Field Confidence Review Checks (only when genuinely provided)
  if (data.fieldConfidence) {
    const lowConfidenceFields = Object.entries(data.fieldConfidence).filter(
      ([, score]) => isValidNumber(score) && score < 0.78,
    );
    if (lowConfidenceFields.length > 0) {
      const formattedList = lowConfidenceFields
        .map(([field, score]) => `${field} (${Math.round((score ?? 0) * 100)}%)`)
        .join(', ');
      reviewReasons.push(`Low extraction confidence on ${formattedList}`);
      checks.push({
        id: 'review-low-confidence',
        category: 'review',
        label: 'Field Confidence Threshold',
        status: 'warning',
        message: `Human review suggested for low-confidence fields: ${formattedList}.`,
      });
    }
  }

  // 8. Duplicate Document Detection
  let isDuplicate = false;
  let duplicateOfId: string | undefined;

  if (enableDuplicateDetection && options.existingDocuments && options.existingDocuments.length > 0) {
    const vendorKey = normalizeKey(data.vendor.name);
    const docNumKey = normalizeKey(data.documentInfo.documentNumber);
    const dateKey = normalizeKey(data.documentInfo.issueDate);
    const grandTotal = data.financials.grandTotal;

    const match = options.existingDocuments.find((existing) => {
      if (options.currentDocumentId && existing.id === options.currentDocumentId) return false;
      const existingVendor = normalizeKey(existing.data.vendor.name);
      if (!vendorKey || vendorKey !== existingVendor) return false;

      const existingDocNum = normalizeKey(existing.data.documentInfo.documentNumber);
      if (docNumKey && existingDocNum && docNumKey === existingDocNum) {
        return true;
      }

      if (
        dateKey &&
        dateKey === normalizeKey(existing.data.documentInfo.issueDate) &&
        isValidNumber(grandTotal) &&
        isValidNumber(existing.data.financials.grandTotal) &&
        withinTolerance(grandTotal, existing.data.financials.grandTotal, tolerance)
      ) {
        return true;
      }
      return false;
    });

    if (match) {
      isDuplicate = true;
      duplicateOfId = match.id;
      reviewReasons.push(
        `Possible duplicate of ${match.data.documentInfo.documentNumber || match.fileName}`,
      );
      checks.push({
        id: 'duplicate-check',
        category: 'duplicate',
        label: 'Duplicate Detection',
        status: 'warning',
        message: `Matches existing document "${match.fileName}" (${match.data.vendor.name ?? 'Unknown Vendor'}, ${match.data.documentInfo.documentNumber ?? match.data.documentInfo.issueDate ?? 'same date/total'}).`,
      });
    } else {
      checks.push({
        id: 'duplicate-check',
        category: 'duplicate',
        label: 'Duplicate Detection',
        status: 'pass',
        message: 'No matching duplicate found in processed document history.',
      });
    }
  }

  // Compute summary metrics & final deterministic status
  const mismatches = checks.filter(
    (c) =>
      c.status === 'fail' &&
      (c.category === 'arithmetic' || c.category === 'tax' || c.category === 'discount'),
  );
  const schemaFailures = checks.filter((c) => c.status === 'fail' && c.category === 'schema');
  const warnings = checks.filter((c) => c.status === 'warning');

  const hasTaxMissingFailure = checks.some((c) => c.id === 'tax-missing' && c.status === 'fail');
  const hasFinancialMismatch = mismatches.some((c) => c.id !== 'tax-missing');

  let status: ValidationStatus = 'VALID';
  if (hasFinancialMismatch) {
    status = 'MISMATCH';
  } else if (schemaFailures.length > 0 || hasTaxMissingFailure) {
    status = 'INCOMPLETE';
  } else if (isDuplicate || reviewReasons.length > 0 || warnings.length > 0) {
    // Missing invoice dueDate + missing tax breakdown together counts as INCOMPLETE on invoices
    const hasMissingDueDate = checks.some((c) => c.id === 'schema-due-date' && c.status === 'warning');
    const hasMissingTaxBreakdown = checks.some((c) => c.id === 'tax-breakdown' && c.status === 'warning');
    if (!isReceipt && hasMissingDueDate && hasMissingTaxBreakdown) {
      status = 'INCOMPLETE';
    } else {
      status = 'NEEDS_HUMAN_REVIEW';
    }
  }

  return {
    status,
    tolerance,
    schemaValid: schemaResult.valid,
    schemaIssues: schemaResult.issues,
    checks,
    passedCount: checks.filter((c) => c.status === 'pass').length,
    failedCount: checks.filter((c) => c.status === 'fail').length,
    warningCount: warnings.length,
    missingFields: Array.from(new Set(missingFields)),
    mismatches,
    reviewReasons: Array.from(new Set(reviewReasons)),
    isDuplicate,
    duplicateOfId,
    computedSubtotal,
    computedGrandTotal,
    validatedAt: new Date().toISOString(),
  };
}
