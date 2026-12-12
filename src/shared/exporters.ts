import type { ProcessedDocument } from './types.ts';

/**
 * Escapes CSV values safely and neutralizes spreadsheet formula injection.
 */
export function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  let str = String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function documentToCsv(doc: ProcessedDocument): string {
  const headers = [
    'Document ID',
    'File Name',
    'Document Type',
    'Vendor Name',
    'Vendor Tax ID',
    'Document Number',
    'Issue Date',
    'Due Date',
    'Currency',
    'Line Item #',
    'Item Description',
    'Quantity',
    'Unit Price',
    'Line Amount',
    'Subtotal',
    'Tax Rate (%)',
    'Tax Amount',
    'Discount',
    'Grand Total',
    'Validation Status',
    'Source',
  ];

  const rows: string[][] = [];
  const items = doc.data.lineItems.length > 0 ? doc.data.lineItems : [null];

  items.forEach((item, index) => {
    rows.push([
      doc.id,
      doc.fileName,
      doc.data.documentType,
      doc.data.vendor.name ?? '',
      doc.data.vendor.taxId ?? '',
      doc.data.documentInfo.documentNumber ?? '',
      doc.data.documentInfo.issueDate ?? '',
      doc.data.documentInfo.dueDate ?? '',
      doc.data.documentInfo.currency ?? '',
      item ? String(index + 1) : '',
      item ? item.description : '',
      item && item.quantity !== null ? String(item.quantity) : '',
      item && item.unitPrice !== null ? item.unitPrice.toFixed(2) : '',
      item && item.amount !== null ? item.amount.toFixed(2) : '',
      doc.data.financials.subtotal !== null ? doc.data.financials.subtotal.toFixed(2) : '',
      doc.data.financials.taxRate !== null ? String(doc.data.financials.taxRate) : '',
      doc.data.financials.taxAmount !== null ? doc.data.financials.taxAmount.toFixed(2) : '',
      doc.data.financials.discountAmount !== null ? doc.data.financials.discountAmount.toFixed(2) : '',
      doc.data.financials.grandTotal !== null ? doc.data.financials.grandTotal.toFixed(2) : '',
      doc.validation.status,
      doc.source,
    ]);
  });

  return [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ].join('\n');
}

export function historyToCsv(documents: ProcessedDocument[]): string {
  const headers = [
    'Document ID',
    'File Name',
    'Type',
    'Vendor',
    'Document Number',
    'Issue Date',
    'Currency',
    'Subtotal',
    'Tax',
    'Discount',
    'Grand Total',
    'Validation Status',
    'Passed Checks',
    'Failed Checks',
    'Source',
    'Processed At',
  ];

  const rows = documents.map((doc) => [
    doc.id,
    doc.fileName,
    doc.data.documentType,
    doc.data.vendor.name ?? '',
    doc.data.documentInfo.documentNumber ?? '',
    doc.data.documentInfo.issueDate ?? '',
    doc.data.documentInfo.currency ?? '',
    doc.data.financials.subtotal !== null ? doc.data.financials.subtotal.toFixed(2) : '',
    doc.data.financials.taxAmount !== null ? doc.data.financials.taxAmount.toFixed(2) : '',
    doc.data.financials.discountAmount !== null ? doc.data.financials.discountAmount.toFixed(2) : '',
    doc.data.financials.grandTotal !== null ? doc.data.financials.grandTotal.toFixed(2) : '',
    doc.validation.status,
    String(doc.validation.passedCount),
    String(doc.validation.failedCount),
    doc.source,
    doc.createdAt,
  ]);

  return [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ].join('\n');
}

export function triggerFileDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
