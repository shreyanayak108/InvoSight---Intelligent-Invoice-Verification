import { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  Play,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react';
import { ProcessingTrendChart, ValidationDistributionChart } from '../components/Charts.tsx';
import { InvoiceHero3D } from '../components/InvoiceHero3D.tsx';
import { SourceText, StatusIndicator } from '../components/StatusIndicator.tsx';
import { useInvoSight } from '../context/InvoSightContext.tsx';
import { SAMPLE_DOCUMENTS } from '../shared/sampleDocuments.ts';
import { formatMoney } from '../shared/validation.ts';

export default function OverviewPage() {
  const {
    documents,
    activities,
    health,
    healthLoading,
    refreshHealth,
    runAllOfflineSamples,
    setActivePage,
    openDocumentInPage,
    openSampleInExtraction,
  } = useInvoSight();

  const metrics = useMemo(() => {
    const totalDocs = documents.length;
    const verifiedDocs = documents.filter((d) => d.validation.status === 'VALID').length;
    const reviewDocs = documents.filter((d) => d.validation.status !== 'VALID').length;
    const mismatchDocs = documents.filter((d) => d.validation.status === 'MISMATCH').length;

    const currencyTotals = new Map<string, number>();
    for (const doc of documents) {
      const amt = doc.data.financials.grandTotal;
      if (typeof amt === 'number' && Number.isFinite(amt)) {
        const cur = (doc.data.documentInfo.currency || 'INR').toUpperCase();
        currencyTotals.set(cur, (currencyTotals.get(cur) ?? 0) + amt);
      }
    }

    const primaryCurrency = currencyTotals.has('INR')
      ? 'INR'
      : Array.from(currencyTotals.keys())[0] || 'INR';
    const primaryTotal = currencyTotals.get(primaryCurrency) ?? 0;
    const secondaryCurrencies = Array.from(currencyTotals.entries()).filter(
      ([code]) => code !== primaryCurrency,
    );

    const passRate = totalDocs > 0 ? Math.round((verifiedDocs / totalDocs) * 100) : null;

    return {
      totalDocs,
      verifiedDocs,
      reviewDocs,
      mismatchDocs,
      primaryCurrency,
      primaryTotal,
      secondaryCurrencies,
      passRate,
    };
  }, [documents]);

  const recentDocs = useMemo(() => documents.slice(0, 6), [documents]);
  const recentActivities = useMemo(() => activities.slice(0, 6), [activities]);

  return (
    <div className="space-y-6">
      {/* Deep Midnight Futuristic Hero with Lightweight CSS 3D Floating Invoice Stack */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0B1020] via-[#151B2D] to-[#111729] border border-[#222A40] px-6 py-7 sm:px-8 sm:py-8 text-white">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="text-xs font-medium text-[#9C8CF5] flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>AI Financial Intelligence Platform</span>
            </div>

            <div className="space-y-2.5">
              <h2 className="font-display text-3xl sm:text-[36px] font-bold tracking-tight text-white leading-[1.12]">
                Intelligent Invoice Verification
              </h2>
              <p className="text-sm sm:text-[15px] text-[#A8B2C8] leading-relaxed max-w-xl">
                Extract structured vendor, line-item, and tax records from PDFs or images with
                fast text-first PDF processing, fixed schema validation, and decimal-safe financial
                auditing.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => setActivePage('extraction')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#00C6AE] hover:bg-[#00B29C] text-[#0B1020] text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                <Upload className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Upload Invoice</span>
              </button>
              <button
                type="button"
                onClick={runAllOfflineSamples}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#222A40] hover:bg-[#2C3652] text-white border border-white/10 text-sm font-medium transition-colors whitespace-nowrap shrink-0"
              >
                <Play className="w-3.5 h-3.5 text-[#48E0B4] shrink-0" aria-hidden="true" />
                <span>Verify 15 Samples Offline</span>
              </button>
              <button
                type="button"
                onClick={() => setActivePage('samples')}
                className="inline-flex items-center gap-1.5 px-2 py-2 text-xs font-medium text-[#A8B2C8] hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                <span>Browse sample corpus</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="lg:col-span-5">
            <InvoiceHero3D
              verifiedCount={metrics.verifiedDocs}
              totalCount={metrics.totalDocs}
              reviewCount={metrics.reviewDocs}
            />
          </div>
        </div>
      </section>

      {/* Four Real KPI Cards with Subtle 3D Hover Depth */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4" aria-label="Key metrics">
        <div className="kpi-card-3d bg-white border border-[#E5E3DC] rounded-xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs font-medium text-[#525B6E]">
            <span>Documents Processed</span>
            <FileText className="w-4 h-4 text-[#525B6E]" aria-hidden="true" />
          </div>
          <div className="mt-3 flex items-baseline justify-between gap-2">
            <span className="font-display text-3xl font-bold text-[#0B1020] tabular-nums">
              {metrics.totalDocs}
            </span>
            <span className="text-xs text-[#525B6E]">
              {metrics.totalDocs === 0 ? 'No runs yet' : `${SAMPLE_DOCUMENTS.length} samples ready`}
            </span>
          </div>
        </div>

        <div className="kpi-card-3d bg-white border border-[#E5E3DC] rounded-xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs font-medium text-[#525B6E]">
            <span>Successfully Verified</span>
            <CheckCircle2 className="w-4 h-4 text-[#008A78]" aria-hidden="true" />
          </div>
          <div className="mt-3 flex items-baseline justify-between gap-2">
            <span className="font-display text-3xl font-bold text-[#008A78] tabular-nums">
              {metrics.verifiedDocs}
            </span>
            <span className="text-xs font-mono tabular-nums text-[#525B6E]">
              {metrics.passRate !== null ? `${metrics.passRate}% pass rate` : '—'}
            </span>
          </div>
        </div>

        <div className="kpi-card-3d bg-white border border-[#E5E3DC] rounded-xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs font-medium text-[#525B6E]">
            <span>Needs Review</span>
            <AlertTriangle className="w-4 h-4 text-[#E9B568]" aria-hidden="true" />
          </div>
          <div className="mt-3 flex items-baseline justify-between gap-2">
            <span className="font-display text-3xl font-bold text-[#0B1020] tabular-nums">
              {metrics.reviewDocs}
            </span>
            <span className="text-xs text-[#525B6E] tabular-nums">
              {metrics.mismatchDocs > 0
                ? `${metrics.mismatchDocs} financial mismatch`
                : 'Mismatch, incomplete, review'}
            </span>
          </div>
        </div>

        <div className="kpi-card-3d bg-white border border-[#E5E3DC] rounded-xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs font-medium text-[#525B6E]">
            <span>Total Invoice Value</span>
            <FileCheck2 className="w-4 h-4 text-[#525B6E]" aria-hidden="true" />
          </div>
          <div className="mt-3">
            <div className="font-display text-2xl sm:text-[26px] font-bold text-[#0B1020] tabular-nums truncate">
              {metrics.totalDocs > 0
                ? formatMoney(metrics.primaryTotal, metrics.primaryCurrency)
                : '—'}
            </div>
            <div className="text-xs text-[#525B6E] font-mono tabular-nums mt-0.5 truncate">
              {metrics.secondaryCurrencies.length > 0
                ? `+ ${metrics.secondaryCurrencies
                    .map(([cur, amt]) => formatMoney(amt, cur))
                    .join(' · ')}`
                : metrics.totalDocs > 0
                  ? `Across ${metrics.totalDocs} processed document${metrics.totalDocs === 1 ? '' : 's'}`
                  : 'Derived from actual processed totals'}
            </div>
          </div>
        </div>
      </section>

      {/* Honest Empty State Notice (only when zero documents exist yet) */}
      {documents.length === 0 && (
        <section className="bg-white border border-[#E5E3DC] rounded-xl p-5 sm:p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <h3 className="font-display text-base font-semibold text-[#10131D]">
              Zero fabricated metrics — run real extraction or offline sample verification
            </h3>
            <p className="text-xs sm:text-sm text-[#525B6E]">
              InvoSight never invents dashboard numbers or automatically calls Gemini on page load.
              Trigger offline verification across all 15 ground-truth samples or upload a real
              document to populate charts and reports.
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={runAllOfflineSamples}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#10131D] hover:bg-[#242B3D] text-white text-xs font-medium whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5 text-[#19C6B4]" />
              <span>Run Offline Verification</span>
            </button>
            <button
              type="button"
              onClick={() => setActivePage('samples')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E5E3DC] hover:bg-[#F5F4F0] text-xs font-medium text-[#10131D] whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#525B6E]" />
              <span>View 15 Samples</span>
            </button>
          </div>
        </section>
      )}

      {/* Charts Row */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white border border-[#E5E3DC] rounded-xl p-5 sm:p-6">
          <div className="mb-4">
            <h3 className="font-display text-base font-semibold text-[#10131D]">
              Processing Activity Trend
            </h3>
            <p className="text-xs text-[#525B6E] mt-0.5">
              Processed and verified volumes grouped by document issue date
            </p>
          </div>
          <ProcessingTrendChart documents={documents} />
        </div>

        <div className="lg:col-span-5 bg-white border border-[#E5E3DC] rounded-xl p-5 sm:p-6">
          <div className="mb-4">
            <h3 className="font-display text-base font-semibold text-[#10131D]">
              Validation Status Distribution
            </h3>
            <p className="text-xs text-[#525B6E] mt-0.5">
              Deterministic audit outcomes across processed records
            </p>
          </div>
          <ValidationDistributionChart documents={documents} />
        </div>
      </section>

      {/* Recent Documents + Right Service & Activity Rail */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-8 bg-white border border-[#E5E3DC] rounded-xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-[#E5E3DC] flex items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-semibold text-[#10131D]">
                Recent Documents
              </h3>
              <p className="text-xs text-[#525B6E] mt-0.5">
                Click any document to inspect its full schema and financial validation report
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActivePage('history')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0B8A7D] hover:underline whitespace-nowrap shrink-0"
            >
              <span>View all history</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {recentDocs.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm font-medium text-[#10131D]">No documents processed yet</p>
              <p className="text-xs text-[#525B6E] mt-1">
                Extracted invoices, receipts, and offline verified samples will appear here.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E5E3DC] bg-[#F5F4F0]/75 text-[11.5px] font-medium text-[#525B6E]">
                    <th className="py-2.5 px-5">Vendor & Reference</th>
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-3">Source</th>
                    <th className="py-2.5 px-3 text-right">Amount</th>
                    <th className="py-2.5 px-5 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E3DC] text-sm">
                  {recentDocs.map((doc) => (
                    <tr
                      key={doc.id}
                      onClick={() => openDocumentInPage(doc.id, 'reports')}
                      className="hover:bg-[#F5F4F0] transition-colors cursor-pointer"
                    >
                      <td className="py-3 px-5">
                        <div className="font-medium text-[#10131D] truncate max-w-[230px]">
                          {doc.data.vendor.name || doc.fileName}
                        </div>
                        <div className="text-xs text-[#525B6E] font-mono tabular-nums mt-0.5">
                          {doc.data.documentType === 'receipt' ? 'Receipt' : 'Invoice'}
                          {' · '}
                          {doc.data.documentInfo.documentNumber || 'No ref'}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-xs font-mono tabular-nums text-[#525B6E] whitespace-nowrap">
                        {doc.data.documentInfo.issueDate || '—'}
                      </td>
                      <td className="py-3 px-3 text-xs whitespace-nowrap">
                        <SourceText source={doc.source} />
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-xs font-medium text-[#10131D] whitespace-nowrap">
                        {formatMoney(
                          doc.data.financials.grandTotal,
                          doc.data.documentInfo.currency,
                        )}
                      </td>
                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        <StatusIndicator status={doc.validation.status} compact />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Right Rail: Service Status & Recent Activity */}
        <div className="xl:col-span-4 space-y-5">
          <div className="bg-white border border-[#E5E3DC] rounded-xl p-5">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h3 className="font-display text-sm font-semibold text-[#10131D] flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[#6A5BD6]" aria-hidden="true" />
                <span>System Readiness</span>
              </h3>
              <button
                type="button"
                onClick={() => void refreshHealth()}
                disabled={healthLoading}
                className="p-1.5 rounded-md text-[#525B6E] hover:text-[#10131D] hover:bg-[#F5F4F0] transition-colors"
                aria-label="Refresh service status"
                title="Refresh service status"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${healthLoading ? 'animate-spin' : ''}`} />
              </button>
            </div>

            <div className="divide-y divide-[#E5E3DC] text-xs">
              <div className="py-2.5 flex items-center justify-between gap-2">
                <span className="text-[#525B6E]">Gemini AI Service</span>
                <span
                  className={`font-medium ${
                    !health?.configured || health.quotaExceeded
                      ? 'text-[#A96B11]'
                      : 'text-[#0B8A7D]'
                  }`}
                >
                  {healthLoading
                    ? 'Checking...'
                    : !health?.configured
                      ? 'Unavailable'
                      : health.quotaExceeded
                        ? 'Quota Paused'
                        : 'Available'}
                </span>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-2">
                <span className="text-[#525B6E]">Fixed Schema Validator</span>
                <span className="font-medium text-[#0B8A7D]">Active (TS Runtime)</span>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-2">
                <span className="text-[#525B6E]">Local Financial Rules</span>
                <span className="font-medium text-[#0B8A7D] inline-flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Ready (±₹0.01)
                </span>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-2">
                <span className="text-[#525B6E]">Offline Sample Suite</span>
                <span className="font-medium text-[#0B8A7D]">15 Samples</span>
              </div>
            </div>

            {health?.quotaExceeded && (
              <p className="mt-3 text-xs text-[#8F590B] bg-[#FDF7EB] border border-[#F0D9AE] rounded-lg p-2.5">
                Live Gemini quota is paused. Offline validation and manual corrections remain fully
                operational.
              </p>
            )}

            <div className="mt-3 pt-3 border-t border-[#E5E3DC] flex items-center justify-between">
              <button
                type="button"
                onClick={() => openSampleInExtraction('sample-06')}
                className="text-xs font-medium text-[#0B8A7D] hover:underline"
              >
                Test mismatch sample
              </button>
              <button
                type="button"
                onClick={() => setActivePage('settings')}
                className="text-xs text-[#525B6E] hover:text-[#10131D]"
              >
                Settings
              </button>
            </div>
          </div>

          <div className="bg-white border border-[#E5E3DC] rounded-xl p-5">
            <h3 className="font-display text-sm font-semibold text-[#10131D] mb-3">
              Recent Activity
            </h3>
            {recentActivities.length === 0 ? (
              <p className="text-xs text-[#525B6E] py-3">
                No activity recorded yet. Extractions, saved edits, and exports will appear here.
              </p>
            ) : (
              <ul className="divide-y divide-[#E5E3DC]">
                {recentActivities.map((item) => (
                  <li key={item.id} className="py-2.5 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[#10131D] truncate">
                        {item.title}
                      </span>
                      <span className="text-[11px] font-mono tabular-nums text-[#525B6E] shrink-0">
                        {new Date(item.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <p className="text-xs text-[#525B6E] mt-0.5 line-clamp-2">{item.detail}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
