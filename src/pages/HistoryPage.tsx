import { useMemo, useState } from 'react';
import {
  Download,
  Edit3,
  FileCheck2,
  FileSpreadsheet,
  Play,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { SourceText, StatusIndicator } from '../components/StatusIndicator.tsx';
import { useInvoSight } from '../context/InvoSightContext.tsx';
import { documentToCsv, historyToCsv, triggerFileDownload } from '../shared/exporters.ts';
import type { DocumentType, ValidationStatus } from '../shared/types.ts';
import { formatMoney } from '../shared/validation.ts';

type StatusFilter = 'ALL' | ValidationStatus;
type TypeFilter = 'ALL' | DocumentType;

export default function HistoryPage() {
  const {
    documents,
    deleteDocument,
    openDocumentInPage,
    runAllOfflineSamples,
    setActivePage,
    logActivity,
  } = useInvoSight();

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return documents.filter((doc) => {
      if (statusFilter !== 'ALL' && doc.validation.status !== statusFilter) return false;
      if (typeFilter !== 'ALL' && doc.data.documentType !== typeFilter) return false;

      const docDate = doc.data.documentInfo.issueDate || '';
      if (dateFrom && docDate && docDate < dateFrom) return false;
      if (dateTo && docDate && docDate > dateTo) return false;

      if (q) {
        const hay = [
          doc.fileName,
          doc.data.vendor.name,
          doc.data.documentInfo.documentNumber,
          doc.data.documentInfo.currency,
          doc.validation.status,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [dateFrom, dateTo, documents, query, statusFilter, typeFilter]);

  const handleExportBulkCsv = () => {
    if (filtered.length === 0) return;
    const csv = historyToCsv(filtered);
    triggerFileDownload(csv, `invosight-history-${new Date().toISOString().slice(0, 10)}.csv`, 'text/csv;charset=utf-8;');
    logActivity('export', 'Exported history CSV', `Exported ${filtered.length} documents to CSV.`);
  };

  const handleExportBulkJson = () => {
    if (filtered.length === 0) return;
    const json = JSON.stringify(filtered, null, 2);
    triggerFileDownload(json, `invosight-history-${new Date().toISOString().slice(0, 10)}.json`, 'application/json');
    logActivity('export', 'Exported history JSON', `Exported ${filtered.length} documents to JSON.`);
  };

  return (
    <div className="space-y-5">
      {/* Filter & Export Controls */}
      <section className="bg-white border border-[#E5E7EB] rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#17212F]">
              Processed Document Ledger
            </h2>
            <p className="text-xs text-[#5A6678] mt-0.5">
              Search, filter, audit, and export every extracted invoice and receipt stored in this workspace.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportBulkCsv}
              disabled={filtered.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E5E7EB] hover:bg-[#F8F7F2] disabled:opacity-45 text-xs font-medium text-[#17212F] whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#087F6E]" />
              <span>Export CSV ({filtered.length})</span>
            </button>
            <button
              type="button"
              onClick={handleExportBulkJson}
              disabled={filtered.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E5E7EB] hover:bg-[#F8F7F2] disabled:opacity-45 text-xs font-medium text-[#17212F] whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-[#5A6678]" />
              <span>Export JSON</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-[#5A6678] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter by vendor, document #, or filename..."
              aria-label="Filter document history"
              className="w-full h-9 pl-9 pr-3 text-sm bg-[#F8F7F2] border border-[#E5E7EB] rounded-lg focus:bg-white focus:border-[#087F6E]"
            />
          </div>

          <div className="md:col-span-2">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as TypeFilter)}
              aria-label="Filter by document type"
              className="w-full h-9 px-2.5 text-xs bg-white border border-[#E5E7EB] rounded-lg text-[#17212F]"
            >
              <option value="ALL">All types</option>
              <option value="invoice">Invoices</option>
              <option value="receipt">Receipts</option>
            </select>
          </div>

          <div className="md:col-span-5 flex items-center gap-2">
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              aria-label="Issue date from"
              className="w-full h-9 px-2.5 text-xs font-mono bg-white border border-[#E5E7EB] rounded-lg text-[#17212F]"
            />
            <span className="text-xs text-[#5A6678]">to</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              aria-label="Issue date to"
              className="w-full h-9 px-2.5 text-xs font-mono bg-white border border-[#E5E7EB] rounded-lg text-[#17212F]"
            />
          </div>
        </div>

        {/* Status Segmented Filter */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1" role="group" aria-label="Filter by validation status">
          {(
            [
              { id: 'ALL', label: `All (${documents.length})` },
              {
                id: 'VALID',
                label: `Valid (${documents.filter((d) => d.validation.status === 'VALID').length})`,
              },
              {
                id: 'MISMATCH',
                label: `Mismatch (${documents.filter((d) => d.validation.status === 'MISMATCH').length})`,
              },
              {
                id: 'INCOMPLETE',
                label: `Incomplete (${documents.filter((d) => d.validation.status === 'INCOMPLETE').length})`,
              },
              {
                id: 'NEEDS_HUMAN_REVIEW',
                label: `Needs Review (${documents.filter((d) => d.validation.status === 'NEEDS_HUMAN_REVIEW').length})`,
              },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setStatusFilter(item.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                statusFilter === item.id
                  ? 'bg-[#101827] text-white'
                  : 'bg-[#F8F7F2] text-[#5A6678] hover:text-[#17212F]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </section>

      {/* Table or Empty State */}
      <section className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
        {documents.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <h3 className="font-display text-base font-semibold text-[#17212F]">
              No processed documents in history
            </h3>
            <p className="text-sm text-[#5A6678] max-w-md mx-auto">
              Extract a new document or run deterministic offline verification across the 15 sample
              invoices and receipts to populate your audit ledger.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setActivePage('extraction')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#087F6E] hover:bg-[#066B5C] text-white text-xs font-medium"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Extract Document</span>
              </button>
              <button
                type="button"
                onClick={runAllOfflineSamples}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#E5E7EB] hover:bg-[#F8F7F2] text-xs font-medium text-[#17212F]"
              >
                <Play className="w-3.5 h-3.5 text-[#087F6E]" />
                <span>Verify 15 Samples Offline</span>
              </button>
            </div>
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm font-medium text-[#17212F]">No matching documents</p>
            <p className="text-xs text-[#5A6678]">
              Try clearing your search query or adjusting the status and date filters.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E5E7EB] bg-[#F8F7F2]/80 text-[11.5px] font-medium text-[#5A6678]">
                  <th className="py-3 px-5">Vendor</th>
                  <th className="py-3 px-3">Type</th>
                  <th className="py-3 px-3">Document #</th>
                  <th className="py-3 px-3">Issue Date</th>
                  <th className="py-3 px-3">Source</th>
                  <th className="py-3 px-3 text-right">Grand Total</th>
                  <th className="py-3 px-3">Validation</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB] text-sm">
                {filtered.map((doc) => (
                  <tr key={doc.id} className="hover:bg-[#F8F7F2]/70 transition-colors">
                    <td className="py-3 px-5">
                      <div className="font-medium text-[#17212F] truncate max-w-[220px]">
                        {doc.data.vendor.name || 'Unnamed Vendor'}
                      </div>
                      <div className="text-xs text-[#5A6678] truncate max-w-[220px]">
                        {doc.fileName}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-xs capitalize text-[#5A6678] whitespace-nowrap">
                      {doc.data.documentType}
                    </td>
                    <td className="py-3 px-3 text-xs font-mono tabular-nums text-[#17212F] whitespace-nowrap">
                      {doc.data.documentInfo.documentNumber || '—'}
                    </td>
                    <td className="py-3 px-3 text-xs font-mono tabular-nums text-[#5A6678] whitespace-nowrap">
                      {doc.data.documentInfo.issueDate || '—'}
                    </td>
                    <td className="py-3 px-3 text-xs whitespace-nowrap">
                      <SourceText source={doc.source} />
                    </td>
                    <td className="py-3 px-3 text-right text-xs font-mono tabular-nums font-medium text-[#17212F] whitespace-nowrap">
                      {formatMoney(doc.data.financials.grandTotal, doc.data.documentInfo.currency)}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <StatusIndicator status={doc.validation.status} compact />
                    </td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openDocumentInPage(doc.id, 'reports')}
                          className="p-1.5 rounded-md text-[#5A6678] hover:text-[#087F6E] hover:bg-[#F0EFE8]"
                          title="View validation report"
                          aria-label={`View validation report for ${doc.fileName}`}
                        >
                          <FileCheck2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openDocumentInPage(doc.id, 'extraction')}
                          className="p-1.5 rounded-md text-[#5A6678] hover:text-[#17212F] hover:bg-[#F0EFE8]"
                          title="Edit extracted fields"
                          aria-label={`Edit ${doc.fileName}`}
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            triggerFileDownload(
                              documentToCsv(doc),
                              `${(doc.data.documentInfo.documentNumber || doc.id).replace(/[^a-zA-Z0-9_-]/g, '_')}.csv`,
                              'text/csv;charset=utf-8;',
                            );
                          }}
                          className="p-1.5 rounded-md text-[#5A6678] hover:text-[#17212F] hover:bg-[#F0EFE8]"
                          title="Export single document CSV"
                          aria-label={`Export CSV for ${doc.fileName}`}
                        >
                          <Download className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteDocument(doc.id)}
                          className="p-1.5 rounded-md text-[#5A6678] hover:text-[#C64B45] hover:bg-[#FDF3F2]"
                          title="Delete document"
                          aria-label={`Delete ${doc.fileName}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
