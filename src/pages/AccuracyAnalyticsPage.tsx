import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Info,
  Play,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { FieldAccuracyChart, type FieldAccuracyRow } from '../components/Charts.tsx';
import { StatusIndicator } from '../components/StatusIndicator.tsx';
import { useInvoSight } from '../context/InvoSightContext.tsx';
import { SAMPLE_DOCUMENTS } from '../shared/sampleDocuments.ts';

type AnalyticsMode = 'gemini_live' | 'offline_validation';

export default function AccuracyAnalyticsPage() {
  const { evaluations, runAllOfflineSamples, openSampleInExtraction } = useInvoSight();
  const [mode, setMode] = useState<AnalyticsMode>('gemini_live');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const liveEvaluations = useMemo(
    () => evaluations.filter((e) => e.mode === 'gemini_live'),
    [evaluations],
  );
  const offlineEvaluations = useMemo(
    () => evaluations.filter((e) => e.mode === 'offline_validation'),
    [evaluations],
  );

  const activeEvals = mode === 'gemini_live' ? liveEvaluations : offlineEvaluations;

  const summary = useMemo(() => {
    const totalSamples = activeEvals.length;
    const statusMatched = activeEvals.filter((e) => e.statusMatched).length;
    let totalFields = 0;
    let correct = 0;
    let incorrect = 0;
    let missing = 0;
    let latencySum = 0;
    let latencyCount = 0;

    const fieldMap = new Map<
      string,
      { label: string; correct: number; incorrect: number; missing: number; total: number }
    >();

    for (const ev of activeEvals) {
      totalFields += ev.totalFields;
      correct += ev.correctFields;
      incorrect += ev.incorrectFields;
      missing += ev.missingFields;
      if (typeof ev.processingMs === 'number') {
        latencySum += ev.processingMs;
        latencyCount += 1;
      }

      for (const f of ev.fieldResults) {
        const cur = fieldMap.get(f.field) ?? {
          label: f.label,
          correct: 0,
          incorrect: 0,
          missing: 0,
          total: 0,
        };
        cur.total += 1;
        if (f.outcome === 'correct') cur.correct += 1;
        else if (f.outcome === 'incorrect') cur.incorrect += 1;
        else cur.missing += 1;
        fieldMap.set(f.field, cur);
      }
    }

    const fieldRows: FieldAccuracyRow[] = Array.from(fieldMap.entries()).map(([field, data]) => ({
      field,
      label: data.label,
      correct: data.correct,
      incorrect: data.incorrect,
      missing: data.missing,
      total: data.total,
      accuracyPercent: data.total > 0 ? (data.correct / data.total) * 100 : 0,
    }));

    return {
      totalSamples,
      statusMatched,
      statusMatchPct: totalSamples > 0 ? (statusMatched / totalSamples) * 100 : null,
      totalFields,
      correct,
      incorrect,
      missing,
      overallFieldAccuracy: totalFields > 0 ? (correct / totalFields) * 100 : null,
      avgLatencyMs: latencyCount > 0 ? Math.round(latencySum / latencyCount) : null,
      fieldRows,
    };
  }, [activeEvals]);

  return (
    <div className="space-y-6">
      {/* Header & Honest Methodology Switcher */}
      <section className="bg-white border border-[#E5E7EB] rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <h2 className="font-display text-lg font-semibold text-[#17212F]">
              Ground-Truth Accuracy & Validation Audit
            </h2>
            <p className="text-xs text-[#5A6678] leading-relaxed">
              InvoSight strictly separates live Gemini AI extraction benchmarks from deterministic
              offline financial-rule audits. No accuracy scores are fabricated or inferred from
              offline validation.
            </p>
          </div>

          <div
            className="inline-flex p-1 bg-[#F0EFE8] rounded-lg self-start shrink-0"
            role="tablist"
            aria-label="Analytics dataset mode"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'gemini_live'}
              onClick={() => setMode('gemini_live')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                mode === 'gemini_live'
                  ? 'bg-white text-[#17212F] shadow-2xs'
                  : 'text-[#5A6678] hover:text-[#17212F]'
              }`}
            >
              Live Gemini Accuracy ({liveEvaluations.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'offline_validation'}
              onClick={() => setMode('offline_validation')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                mode === 'offline_validation'
                  ? 'bg-white text-[#17212F] shadow-2xs'
                  : 'text-[#5A6678] hover:text-[#17212F]'
              }`}
            >
              Offline Rule Audit ({offlineEvaluations.length})
            </button>
          </div>
        </div>

        {/* Methodology Callout */}
        <div className="rounded-lg bg-[#F8F7F2] border border-[#E5E7EB] p-3.5 text-xs text-[#5A6678] flex items-start gap-2.5">
          <Info className="w-4 h-4 text-[#087F6E] shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            {mode === 'gemini_live' ? (
              <span>
                <strong className="text-[#17212F]">Live Gemini Ground-Truth Testing:</strong>{' '}
                Measures real field-level extraction accuracy by comparing live Gemini API responses
                against each sample’s verified ground-truth JSON. Samples are only evaluated when you
                explicitly run Gemini extraction on them.
              </span>
            ) : (
              <span>
                <strong className="text-[#17212F]">Deterministic Offline Rule Audit:</strong>{' '}
                Verifies that InvoSight’s local decimal-safe validation engine classifies each
                ground-truth sample into its expected audit status (Valid, Mismatch, Incomplete,
                Needs Review). This verifies rule-engine correctness, not live Gemini extraction
                accuracy.
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Empty State when no actual measurements exist for the selected mode */}
      {activeEvals.length === 0 ? (
        <section className="bg-white border border-[#E5E7EB] rounded-xl p-10 text-center space-y-3">
          {mode === 'gemini_live' ? (
            <>
              <Sparkles className="w-8 h-8 text-[#8B85D6] mx-auto" />
              <h3 className="font-display text-base font-semibold text-[#17212F]">
                No live Gemini extraction benchmarks recorded yet
              </h3>
              <p className="text-sm text-[#5A6678] max-w-lg mx-auto">
                To measure real Gemini extraction accuracy without burning API quota automatically,
                open any of the {SAMPLE_DOCUMENTS.length} sample documents in the Extraction
                Workspace and click <strong>Extract Data</strong>.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => openSampleInExtraction('sample-01')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#087F6E] hover:bg-[#066B5C] text-white text-xs font-medium"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Test Sample INV-S01 with Gemini</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMode('offline_validation')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#E5E7EB] hover:bg-[#F8F7F2] text-xs font-medium text-[#17212F]"
                >
                  <span>View Offline Rule Audit</span>
                </button>
              </div>
            </>
          ) : (
            <>
              <h3 className="font-display text-base font-semibold text-[#17212F]">
                Offline validation suite has not been executed yet
              </h3>
              <p className="text-sm text-[#5A6678] max-w-lg mx-auto">
                Run the deterministic offline verifier to audit all {SAMPLE_DOCUMENTS.length}{' '}
                ground-truth samples instantaneously with zero API calls.
              </p>
              <button
                type="button"
                onClick={runAllOfflineSamples}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#087F6E] hover:bg-[#066B5C] text-white text-xs font-medium mt-2"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Run Offline Verification (15 Samples)</span>
              </button>
            </>
          )}
        </section>
      ) : (
        <>
          {/* Summary KPI Strip */}
          <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="bg-white border border-[#E5E7EB] rounded-xl p-5">
              <div className="text-xs text-[#5A6678]">Evaluated Samples</div>
              <div className="mt-2 font-display text-2xl font-bold text-[#17212F] tabular-nums">
                {summary.totalSamples}{' '}
                <span className="text-sm font-normal text-[#5A6678]">
                  / {SAMPLE_DOCUMENTS.length}
                </span>
              </div>
            </div>

            <div className="bg-white border border-[#E5E7EB] rounded-xl p-5">
              <div className="text-xs text-[#5A6678]">
                {mode === 'gemini_live' ? 'Field-Level Accuracy' : 'Rule Status Match Rate'}
              </div>
              <div className="mt-2 font-display text-2xl font-bold text-[#087F6E] tabular-nums">
                {mode === 'gemini_live'
                  ? summary.overallFieldAccuracy !== null
                    ? `${summary.overallFieldAccuracy.toFixed(1)}%`
                    : '—'
                  : summary.statusMatchPct !== null
                    ? `${summary.statusMatchPct.toFixed(1)}%`
                    : '—'}
              </div>
            </div>

            <div className="bg-white border border-[#E5E7EB] rounded-xl p-5">
              <div className="text-xs text-[#5A6678]">Field Outcome Breakdown</div>
              <div className="mt-2 font-mono text-sm tabular-nums text-[#17212F]">
                <span className="text-[#087F6E] font-semibold">{summary.correct}</span> correct ·{' '}
                <span className="text-[#C64B45] font-semibold">{summary.incorrect}</span> wrong ·{' '}
                <span className="text-[#B37919] font-semibold">{summary.missing}</span> missing
              </div>
            </div>

            <div className="bg-white border border-[#E5E7EB] rounded-xl p-5">
              <div className="text-xs text-[#5A6678]">
                {mode === 'gemini_live' ? 'Avg Gemini Extraction Time' : 'Expected Status Matches'}
              </div>
              <div className="mt-2 font-display text-2xl font-bold text-[#17212F] tabular-nums">
                {mode === 'gemini_live'
                  ? summary.avgLatencyMs !== null
                    ? `${summary.avgLatencyMs} ms`
                    : '—'
                  : `${summary.statusMatched} / ${summary.totalSamples}`}
              </div>
            </div>
          </section>

          {/* Field-Level Accuracy Chart */}
          <section className="bg-white border border-[#E5E7EB] rounded-xl p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="font-display text-base font-semibold text-[#17212F]">
                  Field-Level Breakdown
                </h3>
                <p className="text-xs text-[#5A6678] mt-0.5">
                  {mode === 'gemini_live'
                    ? 'Exact field matches against ground truth across live Gemini runs'
                    : 'Ground-truth field schema coverage verified by offline validation'}
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs text-[#5A6678]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#087F6E]" /> Correct
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#E16F68]" /> Incorrect
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#D99A35]" /> Missing
                </span>
              </div>
            </div>
            <FieldAccuracyChart rows={summary.fieldRows} />
          </section>

          {/* Sample-Wise Results Table */}
          <section className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E5E7EB]">
              <h3 className="font-display text-base font-semibold text-[#17212F]">
                Sample-Wise Evaluation Results
              </h3>
            </div>
            <div className="divide-y divide-[#E5E7EB]">
              {activeEvals.map((ev) => {
                const key = `${ev.mode}-${ev.sampleId}`;
                const isExpanded = expandedId === key;
                return (
                  <div key={key}>
                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : key)}
                      className="w-full px-5 py-3.5 hover:bg-[#F8F7F2]/70 transition-colors flex flex-wrap items-center justify-between gap-3 text-left"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[#17212F]">
                          <span className="font-mono text-xs text-[#5A6678] mr-2">
                            {ev.sampleCode}
                          </span>
                          {ev.sampleTitle}
                        </div>
                        <div className="text-xs text-[#5A6678] font-mono tabular-nums mt-0.5">
                          {ev.correctFields}/{ev.totalFields} fields matched ({ev.accuracyPercent}%)
                          {ev.incorrectFields > 0 ? ` · ${ev.incorrectFields} incorrect` : ''}
                          {ev.missingFields > 0 ? ` · ${ev.missingFields} missing` : ''}
                        </div>
                      </div>

                      <div className="flex items-center gap-4 shrink-0">
                        <div className="text-right">
                          <div className="text-[11px] text-[#5A6678]">Actual Status</div>
                          <StatusIndicator status={ev.actualStatus} compact />
                        </div>
                        <div className="text-xs font-medium">
                          {ev.statusMatched ? (
                            <span className="inline-flex items-center gap-1 text-[#087F6E]">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Match
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[#C64B45]">
                              <XCircle className="w-3.5 h-3.5" /> Differs
                            </span>
                          )}
                        </div>
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4 text-[#5A6678]" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-[#5A6678]" />
                        )}
                      </div>
                    </button>

                    {isExpanded && (
                      <div className="px-5 pb-4 pt-1 bg-[#F8F7F2]/50">
                        <div className="overflow-x-auto border border-[#E5E7EB] rounded-lg bg-white">
                          <table className="w-full text-left border-collapse text-xs">
                            <thead>
                              <tr className="border-b border-[#E5E7EB] bg-[#F8F7F2] text-[#5A6678]">
                                <th className="py-2 px-3">Field</th>
                                <th className="py-2 px-3">Ground Truth</th>
                                <th className="py-2 px-3">Evaluated Value</th>
                                <th className="py-2 px-3 text-right">Outcome</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#E5E7EB] font-mono tabular-nums">
                              {ev.fieldResults.map((fr) => (
                                <tr key={fr.field}>
                                  <td className="py-2 px-3 font-sans font-medium text-[#17212F]">
                                    {fr.label}
                                  </td>
                                  <td className="py-2 px-3 text-[#5A6678]">{fr.expected ?? 'null'}</td>
                                  <td className="py-2 px-3 text-[#17212F]">{fr.actual ?? 'null'}</td>
                                  <td className="py-2 px-3 text-right font-sans font-medium">
                                    {fr.outcome === 'correct' ? (
                                      <span className="text-[#087F6E]">Correct</span>
                                    ) : fr.outcome === 'missing' ? (
                                      <span className="text-[#B37919]">Missing</span>
                                    ) : (
                                      <span className="text-[#C64B45]">Incorrect</span>
                                    )}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
