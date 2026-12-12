import type { ExtractedDocumentData } from './types.ts';

export interface FixedSchemaResult {
  valid: boolean;
  engine: 'typescript-runtime-schema';
  issues: string[];
}

function isNullableString(val: unknown): boolean {
  return val === null || typeof val === 'string';
}

function isNullableFiniteNumber(val: unknown): boolean {
  return val === null || (typeof val === 'number' && Number.isFinite(val));
}

/**
 * Runtime fixed JSON schema validator enforcing the exact InvoSight contract
 * (matching python_schema/invoice_schema.py for Python/Pydantic deployments).
 * Never coerces missing values to zero or mutates input data.
 */
export function validateFixedSchema(input: unknown): FixedSchemaResult {
  const issues: string[] = [];

  if (!input || typeof input !== 'object') {
    return {
      valid: false,
      engine: 'typescript-runtime-schema',
      issues: ['Root document payload must be a JSON object.'],
    };
  }

  const doc = input as Partial<ExtractedDocumentData>;

  if (doc.documentType !== 'invoice' && doc.documentType !== 'receipt') {
    issues.push('documentType must be strictly "invoice" or "receipt".');
  }

  if (!doc.vendor || typeof doc.vendor !== 'object') {
    issues.push('vendor section must be an object.');
  } else {
    const v = doc.vendor as unknown as Record<string, unknown>;
    for (const key of ['name', 'address', 'taxId', 'email', 'phone']) {
      if (!isNullableString(v[key])) {
        issues.push(`vendor.${key} must be a string or null.`);
      }
    }
  }

  if (!doc.documentInfo || typeof doc.documentInfo !== 'object') {
    issues.push('documentInfo section must be an object.');
  } else {
    const d = doc.documentInfo as unknown as Record<string, unknown>;
    for (const key of ['documentNumber', 'issueDate', 'dueDate', 'poNumber', 'paymentMethod', 'currency']) {
      if (!isNullableString(d[key])) {
        issues.push(`documentInfo.${key} must be a string or null.`);
      }
    }
    if (doc.documentType === 'receipt' && (d.dueDate !== null || d.poNumber !== null)) {
      issues.push('Receipts must keep invoice-only fields (dueDate, poNumber) as null.');
    }
  }

  if (!Array.isArray(doc.lineItems)) {
    issues.push('lineItems must be an array.');
  } else {
    doc.lineItems.forEach((item, idx) => {
      if (!item || typeof item !== 'object') {
        issues.push(`lineItems[${idx}] must be an object.`);
        return;
      }
      const rec = item as unknown as Record<string, unknown>;
      if (typeof rec.description !== 'string') {
        issues.push(`lineItems[${idx}].description must be a string.`);
      }
      if (!isNullableFiniteNumber(rec.quantity)) {
        issues.push(`lineItems[${idx}].quantity must be a finite number or null.`);
      }
      if (!isNullableFiniteNumber(rec.unitPrice)) {
        issues.push(`lineItems[${idx}].unitPrice must be a finite number or null.`);
      }
      if (!isNullableFiniteNumber(rec.amount)) {
        issues.push(`lineItems[${idx}].amount must be a finite number or null.`);
      }
    });
  }

  if (!doc.financials || typeof doc.financials !== 'object') {
    issues.push('financials section must be an object.');
  } else {
    const f = doc.financials as unknown as Record<string, unknown>;
    for (const key of ['subtotal', 'taxRate', 'taxAmount', 'discountAmount', 'grandTotal']) {
      if (!isNullableFiniteNumber(f[key])) {
        issues.push(`financials.${key} must be a finite number or null.`);
      }
    }
  }

  if (doc.fieldConfidence !== undefined) {
    if (!doc.fieldConfidence || typeof doc.fieldConfidence !== 'object') {
      issues.push('fieldConfidence must be an object when present.');
    } else {
      for (const [k, score] of Object.entries(doc.fieldConfidence)) {
        if (score !== undefined && (typeof score !== 'number' || !Number.isFinite(score) || score < 0 || score > 1)) {
          issues.push(`fieldConfidence["${k}"] must be a number between 0 and 1.`);
        }
      }
    }
  }

  return {
    valid: issues.length === 0,
    engine: 'typescript-runtime-schema',
    issues,
  };
}
