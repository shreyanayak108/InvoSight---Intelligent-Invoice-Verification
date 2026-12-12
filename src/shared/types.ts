export type DocumentType = 'invoice' | 'receipt';

export type ValidationStatus =
  | 'VALID'
  | 'MISMATCH'
  | 'INCOMPLETE'
  | 'NEEDS_HUMAN_REVIEW';

export type ExtractionSource = 'gemini_live' | 'offline_sample' | 'manual_edit';

export interface LineItem {
  id: string;
  description: string;
  quantity: number | null;
  unitPrice: number | null;
  amount: number | null;
}

export interface VendorInfo {
  name: string | null;
  address: string | null;
  taxId: string | null;
  email: string | null;
  phone: string | null;
}

export interface DocumentInfo {
  documentNumber: string | null;
  issueDate: string | null;
  dueDate: string | null;
  poNumber: string | null;
  paymentMethod: string | null;
  currency: string | null;
}

export interface FinancialSummary {
  subtotal: number | null;
  taxRate: number | null;
  taxAmount: number | null;
  discountAmount: number | null;
  grandTotal: number | null;
}

export interface ExtractedDocumentData {
  documentType: DocumentType;
  vendor: VendorInfo;
  documentInfo: DocumentInfo;
  lineItems: LineItem[];
  financials: FinancialSummary;
  fieldConfidence?: Partial<Record<string, number>>;
  notes?: string | null;
}

export type CheckCategory = 'schema' | 'arithmetic' | 'tax' | 'discount' | 'duplicate' | 'review';
export type CheckOutcome = 'pass' | 'fail' | 'warning';

export interface ValidationCheck {
  id: string;
  category: CheckCategory;
  label: string;
  status: CheckOutcome;
  message: string;
  field?: string;
  expected?: string;
  actual?: string;
}

export interface ValidationReport {
  status: ValidationStatus;
  tolerance: number;
  schemaValid: boolean;
  schemaIssues: string[];
  checks: ValidationCheck[];
  passedCount: number;
  failedCount: number;
  warningCount: number;
  missingFields: string[];
  mismatches: ValidationCheck[];
  reviewReasons: string[];
  isDuplicate: boolean;
  duplicateOfId?: string;
  computedSubtotal: number | null;
  computedGrandTotal: number | null;
  validatedAt: string;
}

export interface ProcessedDocument {
  id: string;
  fileName: string;
  mimeType: string;
  fileSizeBytes?: number;
  rawTextPreview?: string;
  source: ExtractionSource;
  sampleId?: string;
  modelUsed?: string;
  processingMs?: number;
  createdAt: string;
  updatedAt: string;
  data: ExtractedDocumentData;
  validation: ValidationReport;
}

export type SampleCategory =
  | 'B2B GST Invoice'
  | 'SaaS Billing'
  | 'Retail Receipt'
  | 'Travel & Expense'
  | 'Logistics'
  | 'Audit & Edge Case';

export interface SampleDocument {
  id: string;
  code: string;
  title: string;
  category: SampleCategory;
  description: string;
  documentType: DocumentType;
  expectedStatus: ValidationStatus;
  rawText: string;
  groundTruth: ExtractedDocumentData;
  auditNotes: string;
}

export interface FieldComparisonResult {
  field: string;
  label: string;
  expected: string | null;
  actual: string | null;
  outcome: 'correct' | 'incorrect' | 'missing';
}

export interface GroundTruthEvaluation {
  sampleId: string;
  sampleCode: string;
  sampleTitle: string;
  mode: 'gemini_live' | 'offline_validation';
  evaluatedAt: string;
  expectedStatus: ValidationStatus;
  actualStatus: ValidationStatus;
  statusMatched: boolean;
  totalFields: number;
  correctFields: number;
  incorrectFields: number;
  missingFields: number;
  accuracyPercent: number;
  fieldResults: FieldComparisonResult[];
  processingMs?: number;
}

export interface AppSettings {
  tolerance: number;
  maxFileSizeMb: number;
  defaultCurrency: string;
  enableDuplicateDetection: boolean;
  strictTaxRateCheck: boolean;
}

export interface GeminiHealthStatus {
  configured: boolean;
  model: string;
  maxFileSizeMb: number;
  defaultTolerance: number;
  quotaExceeded: boolean;
  lastErrorMessage: string | null;
  checkedAt: string;
}

export interface ActivityEvent {
  id: string;
  timestamp: string;
  kind: 'extraction' | 'correction' | 'validation' | 'export' | 'error';
  title: string;
  detail: string;
  documentId?: string;
}

export type PageId =
  | 'overview'
  | 'extraction'
  | 'history'
  | 'reports'
  | 'analytics'
  | 'samples'
  | 'settings';
