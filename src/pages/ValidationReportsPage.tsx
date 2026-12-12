import { useMemo } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Download,
  Edit3,
  Eye,
  Play,
} from 'lucide-react';
import { SourceText, StatusIndicator } from '../components/StatusIndicator.tsx';
import { useInvoSight } from '../context/InvoSightContext.tsx';
import { triggerFileDownload } from '../shared/exporters.ts';
import { formatMoney } from '../shared/validation.ts';

export default function ValidationReportsPage() {
  const {
    documents,
    selectedDocumentId,
    setSelectedDocumentId,
    openDocumentInPage,
    runAllOfflineSamples,
    logActivity,
  } = useInvoSight();

  const activeDoc = useMemo(() => {
    if (documents.length === 0) return null;
    return documents.find((d) => d.id === selectedDocumentId) ?? documents[0];
  }, [documents, selectedDocumentId]);

  if (!activeDoc) {
    return (
      <div className="bg-white border border-[#E5E7EB] rounded-xl p-12 text-center space-y-3">
        <h2 className="font-display text-lg font-semibold text-[#17212F]">
          No validation reports generated yet
        </h2>
        <p className="text-sm text-[#5A6678] max-w-md mx-auto">
          Process an invoice or run offline verification across the 15 sample documents to review
          passed checks, financial mismatches, missing fields, and duplicate warnings.
        </p>
        <button
          type="button"
          onClick={runAllOfflineSamples}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#087F6E] hover:bg-[#066B5C] text-white text-sm font-medium mt-2"
        >
          <Play className="w-4 h-4" />
          <span>Verify 15 Samples Offline</span>
        </button>
      </div>
    );
  }

  const { validation, data } = activeDoc;
  const currency = data.documentInfo.currency;
  const failedChecks = validation.checks.filter((c) => c.status === 'fail');
  const warningChecks = validation.checks.filter((c) => c.status === 'warning');
  const passedChecks = validation.checks.filter((c) => c.status === 'pass');

  const handleDownloadReport = () => {
    const content = JSON.stringify(
      {
        documentId: activeDoc.id,
        fileName: activeDoc.fileName,
        vendor: data.vendor.name,
        documentNumber: data.documentInfo.documentNumber,
        validation,
      },
      null,
      2,
    );
    triggerFileDownload(
      content,
      `validation-report-${(data.documentInfo.documentNumber || activeDoc.id).replace(/[^a-zA-Z0-9_-]/g, '_')}.json`,
      'application/json',
    );
    logActivity('export', 'Exported validation report', `Downloaded report for ${activeDoc.fileName}`, activeDoc.id);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Rail: Document Selector */}
      <aside className="lg:col-span-4 bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
        <div className="px-4 py-3.5 border-b border-[#E5E7EB] flex items-center justify-between">
          <h2 className="font-display text-sm font-semibold text-[#17212F]">
            Audited Documents ({documents.length})
          </h2>
        </div>
        <div className="divide-y divide-[#E5E7EB] max-h-[680px] overflow-y-auto">
          {documents.map((doc) => {
            const isSelected = doc.id === activeDoc.id;
            return (
              <button
                key={doc.id}
                type="button"
                onClick={() => setSelectedDocumentId(doc.id)}
                className={`w-full text-left px-4 py-3 transition-colors ${
                  isSelected ? 'bg-[#F8F7F2]' : 'hover:bg-[#F8F7F2]/60'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#17212F] truncate">
                    {doc.data.vendor.name || doc.fileName}
                  </span>
                  <StatusIndicator status={doc.validation.status} compact />
                </div>
                <div className="mt-1 flex items-center justify-between text-[11px] font-mono tabular-nums text-[#5A6678]">
                  <span className="truncate">
                    {doc.data.documentInfo.documentNumber || doc.data.documentType}
                  </span>
                  <span>
                    {formatMoney(doc.data.financials.grandTotal, doc.data.documentInfo.currency)}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Right Pane: Structured Verification Report */}
      <section className="lg:col-span-8 bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
        {/* Report Header */}
        <div className="p-5 sm:p-6 border-b border-[#E5E7EB] flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#5A6678]">
              <span className="capitalize">{data.documentType}</span>
              <span aria-hidden="true">·</span>
              <SourceText source={activeDoc.source} />
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                Tolerance ±{formatMoney(validation.tolerance, currency)}
              </span>
            </div>
            <h2 className="font-display text-xl font-bold text-[#17212F] truncate">
              {data.vendor.name || activeDoc.fileName}
            </h2>
            <div className="flex flex-wrap items-center gap-3 pt-0.5">
              <StatusIndicator status={validation.status} />
              <span className="text-xs font-mono tabular-nums text-[#5A6678]">
                {validation.passedCount} passed · {validation.failedCount} failed ·{' '}
                {validation.warningCount} review flags
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => openDocumentInPage(activeDoc.id, 'extraction')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#087F6E] hover:bg-[#066B5C] text-white text-xs font-medium whitespace-nowrap"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Edit & Correct</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadReport}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E5E7EB] hover:bg-[#F8F7F2] text-xs font-medium text-[#17212F] whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-[#5A6678]" />
              <span>Export JSON</span>
            </button>
          </div>
        </div>

        <div className="p-5 sm:p-6 divide-y divide-[#E5E7EB] space-y-6">
          {/* Financial Reconciliation Matrix */}
          <div>
            <h3 className="font-display text-sm font-semibold text-[#17212F] mb-3">
              Financial Arithmetic Reconciliation
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
              <div>
                <div className="text-[#5A6678]">Declared Subtotal</div>
                <div className="font-mono tabular-nums text-sm font-semibold text-[#17212F] mt-0.5">
                  {formatMoney(data.financials.subtotal, currency)}
                </div>
                <div className="text-[11px] font-mono tabular-nums text-[#5A6678]">
                  Summed lines: {formatMoney(validation.computedSubtotal, currency)}
                </div>
              </div>
              <div>
                <div className="text-[#5A6678]">Tax</div>
                <div className="font-mono tabular-nums text-sm font-semibold text-[#17212F] mt-0.5">
                  {formatMoney(data.financials.taxAmount, currency)}
                </div>
                <div className="text-[11px] font-mono tabular-nums text-[#5A6678]">
                  Rate: {data.financials.taxRate !== null ? `${data.financials.taxRate}%` : '—'}
                </div>
              </div>
              <div>
                <div className="text-[#5A6678]">Discount</div>
                <div className="font-mono tabular-nums text-sm font-semibold text-[#17212F] mt-0.5">
                  {formatMoney(data.financials.discountAmount, currency)}
                </div>
                <div className="text-[11px] text-[#5A6678]">Deduction</div>
              </div>
              <div>
                <div className="text-[#5A6678]">Grand Total</div>
                <div className="font-mono tabular-nums text-sm font-semibold text-[#17212F] mt-0.5">
                  {formatMoney(data.financials.grandTotal, currency)}
                </div>
                <div className="text-[11px] font-mono tabular-nums text-[#5A6678]">
                  Computed: {formatMoney(validation.computedGrandTotal, currency)}
                </div>
              </div>
            </div>
          </div>

          {/* Failed Checks & Financial Mismatches */}
          {failedChecks.length > 0 && (
            <div className="pt-6 space-y-2.5">
              <h3 className="font-display text-sm font-semibold text-[#C64B45] flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4" />
                <span>Failed Checks & Financial Mismatches ({failedChecks.length})</span>
              </h3>
              <ul className="space-y-2">
                {failedChecks.map((check) => (
                  <li
                    key={check.id}
                    className="p-3.5 rounded-lg bg-[#FDF3F2] border border-[#F2C6C2] text-xs flex flex-col sm:flex-row sm:items-start justify-between gap-2"
                  >
                    <div>
                      <div className="font-semibold text-[#9B2C26]">{check.label}</div>
                      <p className="text-[#7F2925] mt-0.5">{check.message}</p>
                    </div>
                    {(check.expected || check.actual) && (
                      <div className="font-mono tabular-nums text-[11px] text-[#9B2C26] sm:text-right shrink-0">
                        {check.expected && <div>Expected: {check.expected}</div>}
                        {check.actual && <div>Document: {check.actual}</div>}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Missing Information */}
          {validation.missingFields.length > 0 && (
            <div className="pt-6 space-y-2">
              <h3 className="font-display text-sm font-semibold text-[#B37919] flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4" />
                <span>Missing Information ({validation.missingFields.length})</span>
              </h3>
              <p className="text-xs text-[#5A6678]">
                Missing values are preserved strictly as <code className="font-mono">null</code> and
                never silently converted into zero:
              </p>
              <div className="text-xs font-medium text-[#17212F]">
                {validation.missingFields.join(' · ')}
              </div>
            </div>
          )}

          {/* Review-Required Fields */}
          {warningChecks.length > 0 && (
            <div className="pt-6 space-y-2.5">
              <h3 className="font-display text-sm font-semibold text-[#B37919] flex items-center gap-1.5">
                <Eye className="w-4 h-4" />
                <span>Human Review Indicators ({warningChecks.length})</span>
              </h3>
              <ul className="space-y-2">
                {warningChecks.map((check) => (
                  <li
                    key={check.id}
                    className="p-3.5 rounded-lg bg-[#FEF9EC] border border-[#F2DFB6] text-xs"
                  >
                    <div className="font-semibold text-[#8A5A0F]">{check.label}</div>
                    <p className="text-[#7C5312] mt-0.5">{check.message}</p>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Passed Checks */}
          <div className="pt-6 space-y-2.5">
            <h3 className="font-display text-sm font-semibold text-[#087F6E] flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              <span>Passed Verification Checks ({passedChecks.length})</span>
            </h3>
            <ul className="divide-y divide-[#E5E7EB] border border-[#E5E7EB] rounded-lg">
              {passedChecks.map((check) => (
                <li
                  key={check.id}
                  className="px-3.5 py-2.5 flex items-start justify-between gap-3 text-xs"
                >
                  <div>
                    <div className="font-medium text-[#17212F]">{check.label}</div>
                    <p className="text-[#5A6678] mt-0.5">{check.message}</p>
                  </div>
                  <span className="font-mono text-[11px] text-[#087F6E] shrink-0">PASS</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
