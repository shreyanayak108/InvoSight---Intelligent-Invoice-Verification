import { useMemo, useState } from 'react';
import { Code2, Eye, Play, Search, Sparkles, X } from 'lucide-react';
import { StatusIndicator } from '../components/StatusIndicator.tsx';
import { useInvoSight } from '../context/InvoSightContext.tsx';
import { SAMPLE_DOCUMENTS } from '../shared/sampleDocuments.ts';
import type { SampleCategory, SampleDocument } from '../shared/types.ts';
import { formatMoney } from '../shared/validation.ts';

const CATEGORIES: Array<'ALL' | SampleCategory> = [
  'ALL',
  'B2B GST Invoice',
  'SaaS Billing',
  'Retail Receipt',
  'Travel & Expense',
  'Logistics',
  'Audit & Edge Case',
];

export default function SampleDocumentsPage() {
  const {
    documents,
    runOfflineSample,
    runAllOfflineSamples,
    openSampleInExtraction,
    openDocumentInPage,
  } = useInvoSight();

  const [category, setCategory] = useState<'ALL' | SampleCategory>('ALL');
  const [search, setSearch] = useState('');
  const [inspectSample, setInspectSample] = useState<SampleDocument | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return SAMPLE_DOCUMENTS.filter((s) => {
      if (category !== 'ALL' && s.category !== category) return false;
      if (q) {
        const hay = `${s.code} ${s.title} ${s.category} ${s.description} ${s.expectedStatus}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [category, search]);

  const verifiedIds = useMemo(
    () => new Set(documents.filter((d) => d.sampleId).map((d) => d.sampleId as string)),
    [documents],
  );

  return (
    <div className="space-y-5">
      {/* Header & Controls */}
      <section className="bg-white border border-[#E5E7EB] rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#17212F]">
              Ground-Truth Sample Corpus ({SAMPLE_DOCUMENTS.length} Documents)
            </h2>
            <p className="text-xs text-[#5A6678] mt-0.5">
              Inspect realistic B2B GST invoices, retail receipts, and audit edge cases. Run
              deterministic offline validation or test live Gemini extraction on demand.
            </p>
          </div>
          <button
            type="button"
            onClick={runAllOfflineSamples}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#087F6E] hover:bg-[#066B5C] text-white text-xs font-medium whitespace-nowrap shrink-0 self-start"
          >
            <Play className="w-3.5 h-3.5" />
            <span>Run Offline Verification on All 15</span>
          </button>
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  category === cat
                    ? 'bg-[#101827] text-white'
                    : 'bg-[#F8F7F2] text-[#5A6678] hover:text-[#17212F]'
                }`}
              >
                {cat === 'ALL' ? 'All Categories' : cat}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-64 shrink-0">
            <Search className="w-4 h-4 text-[#5A6678] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search samples..."
              aria-label="Search sample documents"
              className="w-full h-9 pl-9 pr-3 text-xs bg-[#F8F7F2] border border-[#E5E7EB] rounded-lg focus:bg-white focus:border-[#087F6E]"
            />
          </div>
        </div>
      </section>

      {/* Sample Table */}
      <section className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E5E7EB] bg-[#F8F7F2]/80 text-[11.5px] font-medium text-[#5A6678]">
                <th className="py-3 px-5">Sample</th>
                <th className="py-3 px-3">Category</th>
                <th className="py-3 px-3">Type</th>
                <th className="py-3 px-3 text-right">Total</th>
                <th className="py-3 px-3">Expected Audit</th>
                <th className="py-3 px-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB] text-sm">
              {filtered.map((sample) => {
                const isVerified = verifiedIds.has(sample.id);
                return (
                  <tr key={sample.id} className="hover:bg-[#F8F7F2]/60 transition-colors">
                    <td className="py-3.5 px-5">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs text-[#5A6678]">{sample.code}</span>
                        <span className="font-medium text-[#17212F]">{sample.title}</span>
                      </div>
                      <p className="text-xs text-[#5A6678] mt-0.5 max-w-md">{sample.description}</p>
                    </td>
                    <td className="py-3.5 px-3 text-xs text-[#5A6678] whitespace-nowrap">
                      {sample.category}
                    </td>
                    <td className="py-3.5 px-3 text-xs capitalize text-[#5A6678] whitespace-nowrap">
                      {sample.documentType}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums text-xs font-medium text-[#17212F] whitespace-nowrap">
                      {formatMoney(
                        sample.groundTruth.financials.grandTotal,
                        sample.groundTruth.documentInfo.currency,
                      )}
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <StatusIndicator status={sample.expectedStatus} compact />
                      {isVerified && (
                        <div className="text-[11px] text-[#087F6E] mt-0.5">Verified in history</div>
                      )}
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setInspectSample(sample)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#E5E7EB] hover:bg-white text-xs font-medium text-[#17212F]"
                        >
                          <Eye className="w-3.5 h-3.5 text-[#5A6678]" />
                          <span>Inspect</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const doc = runOfflineSample(sample.id);
                            if (doc) openDocumentInPage(doc.id, 'reports');
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#E5E7EB] hover:bg-white text-xs font-medium text-[#087F6E]"
                        >
                          <Play className="w-3.5 h-3.5" />
                          <span>Verify</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openSampleInExtraction(sample.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#101827] hover:bg-[#182536] text-white text-xs font-medium"
                        >
                          <Sparkles className="w-3 h-3 text-[#8B85D6]" />
                          <span>Extract</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Modal Dialog: Sample Document & Ground-Truth Comparison Preview */}
      {inspectSample && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#101827]/60 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="sample-modal-title"
        >
          <div className="bg-white border border-[#E5E7EB] rounded-xl max-w-5xl w-full max-h-[88vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-6 py-4 border-b border-[#E5E7EB] flex items-start justify-between gap-4">
              <div>
                <div className="text-xs text-[#5A6678] flex items-center gap-2">
                  <span className="font-mono">{inspectSample.code}</span>
                  <span aria-hidden="true">·</span>
                  <span>{inspectSample.category}</span>
                  <span aria-hidden="true">·</span>
                  <StatusIndicator status={inspectSample.expectedStatus} compact />
                </div>
                <h3
                  id="sample-modal-title"
                  className="font-display text-lg font-bold text-[#17212F] mt-1"
                >
                  {inspectSample.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInspectSample(null)}
                className="p-1.5 rounded-lg text-[#5A6678] hover:text-[#17212F] hover:bg-[#F8F7F2]"
                aria-label="Close sample preview"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="space-y-2">
                <div className="text-xs font-semibold text-[#17212F]">Raw Document Source</div>
                <pre className="p-4 rounded-lg bg-[#F8F7F2] border border-[#E5E7EB] text-xs font-mono text-[#17212F] whitespace-pre-wrap leading-relaxed max-h-[420px] overflow-auto">
                  {inspectSample.rawText}
                </pre>
                <p className="text-xs text-[#5A6678] pt-1">
                  <strong className="text-[#17212F]">Audit expectation:</strong>{' '}
                  {inspectSample.auditNotes}
                </p>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold text-[#17212F] inline-flex items-center gap-1.5">
                  <Code2 className="w-3.5 h-3.5 text-[#087F6E]" />
                  <span>Verified Ground-Truth JSON</span>
                </div>
                <pre className="p-4 rounded-lg bg-[#101827] text-[#E2E8F0] text-xs font-mono leading-relaxed max-h-[450px] overflow-auto">
                  {JSON.stringify(inspectSample.groundTruth, null, 2)}
                </pre>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-[#E5E7EB] bg-[#F8F7F2]/60 flex flex-wrap items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setInspectSample(null)}
                className="px-4 py-2 rounded-lg border border-[#E5E7EB] bg-white hover:bg-[#F8F7F2] text-xs font-medium text-[#17212F]"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  const doc = runOfflineSample(inspectSample.id);
                  setInspectSample(null);
                  if (doc) openDocumentInPage(doc.id, 'reports');
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#087F6E] text-[#087F6E] hover:bg-[#087F6E]/5 text-xs font-medium"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Run Offline Verification</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = inspectSample.id;
                  setInspectSample(null);
                  openSampleInExtraction(id);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#087F6E] hover:bg-[#066B5C] text-white text-xs font-medium"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Load in Extraction Workspace</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
