import { useState } from 'react';
import {
  CheckCircle2,
  Lock,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useInvoSight } from '../context/InvoSightContext.tsx';

export default function SettingsPage() {
  const {
    settings,
    health,
    healthLoading,
    documents,
    refreshHealth,
    updateSettings,
    clearWorkspaceData,
  } = useInvoSight();

  const [confirmClear, setConfirmClear] = useState(false);

  const securityChecks = [
    {
      title: 'Server-Side API Key Isolation',
      detail: 'GEMINI_API_KEY is read strictly on the Express backend and never bundled into browser code.',
    },
    {
      title: 'Strict Upload MIME & Size Enforcement',
      detail: `Only PDF, PNG, JPG, and JPEG files up to ${settings.maxFileSizeMb} MB are accepted on both client and server.`,
    },
    {
      title: 'Decimal-Safe Arithmetic Verification',
      detail: 'All subtotal, tax, discount, and grand total checks use integer minor-unit arithmetic to eliminate floating-point drift.',
    },
    {
      title: 'CSV Formula Injection Sanitization',
      detail: 'Exported CSV fields leading with =, +, -, or @ are escaped safely before download.',
    },
    {
      title: 'Fixed Runtime Schema & Pydantic Parity',
      detail: 'The active Node.js runtime enforces the fixed nullable-safe JSON schema via src/shared/schemaValidator.ts; python_schema/invoice_schema.py provides the matching Pydantic v2 schema for Python-enabled deployments.',
    },
    {
      title: 'No Secret Leakage or Raw Stack Traces',
      detail: 'API errors and quota limits return clean structured messages without exposing internal stack traces.',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Service Availability Overview */}
      <section className="bg-white border border-[#E5E7EB] rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#17212F]">
              Service & Offline Readiness
            </h2>
            <p className="text-xs text-[#5A6678] mt-0.5">
              Real-time status reported by <code className="font-mono">/api/health</code>. API
              keys are never exposed in the UI.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void refreshHealth()}
            disabled={healthLoading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E5E7EB] hover:bg-[#F8F7F2] text-xs font-medium text-[#17212F] whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${healthLoading ? 'animate-spin' : ''}`} />
            <span>Check Status</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
          <div className="p-4 rounded-lg bg-[#F8F7F2] border border-[#E5E7EB] space-y-1">
            <div className="text-xs text-[#5A6678] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#8B85D6]" />
              <span>Gemini AI Service</span>
            </div>
            <div className="font-display text-base font-semibold text-[#17212F]">
              {healthLoading
                ? 'Checking...'
                : !health?.configured
                  ? 'Not Configured'
                  : health.quotaExceeded
                    ? 'Quota Paused'
                    : 'Available'}
            </div>
            <div className="text-xs font-mono text-[#5A6678]">
              Model: {health?.model || 'gemini-4-hydrogen'}
            </div>
          </div>

          <div className="p-4 rounded-lg bg-[#F8F7F2] border border-[#E5E7EB] space-y-1">
            <div className="text-xs text-[#5A6678] flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#087F6E]" />
              <span>Local Validation Engine</span>
            </div>
            <div className="font-display text-base font-semibold text-[#087F6E]">Operational</div>
            <div className="text-xs font-mono tabular-nums text-[#5A6678]">
              Tolerance: ±{settings.tolerance.toFixed(2)} {settings.defaultCurrency}
            </div>
          </div>

          <div className="p-4 rounded-lg bg-[#F8F7F2] border border-[#E5E7EB] space-y-1">
            <div className="text-xs text-[#5A6678]">Offline Demo Mode</div>
            <div className="font-display text-base font-semibold text-[#087F6E]">Always Ready</div>
            <div className="text-xs text-[#5A6678]">
              15 ground-truth samples available without API quota
            </div>
          </div>
        </div>
      </section>

      {/* Validation & Upload Parameters */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white border border-[#E5E7EB] rounded-xl p-5 sm:p-6 space-y-5">
          <div>
            <h3 className="font-display text-base font-semibold text-[#17212F]">
              Validation & Processing Controls
            </h3>
            <p className="text-xs text-[#5A6678] mt-0.5">
              Updating rules immediately re-validates all documents in your current workspace.
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <label htmlFor="tolerance-input" className="block text-xs font-medium text-[#17212F] mb-1">
                Financial Rounding Tolerance (Default: 0.01)
              </label>
              <div className="flex items-center gap-2">
                {[0.01, 0.05, 0.1, 1.0].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => updateSettings({ tolerance: val })}
                    className={`px-3 py-1.5 rounded-lg text-xs font-mono tabular-nums border transition-colors ${
                      settings.tolerance === val
                        ? 'bg-[#101827] text-white border-[#101827]'
                        : 'bg-white text-[#17212F] border-[#E5E7EB] hover:bg-[#F8F7F2]'
                    }`}
                  >
                    ±{val.toFixed(2)}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="filesize-input" className="block text-xs font-medium text-[#17212F] mb-1">
                Maximum Upload File Size (Server cap: {health?.maxFileSizeMb ?? 10} MB)
              </label>
              <input
                id="filesize-input"
                type="range"
                min={1}
                max={health?.maxFileSizeMb ?? 10}
                value={settings.maxFileSizeMb}
                onChange={(e) => updateSettings({ maxFileSizeMb: Number(e.target.value) })}
                className="w-full accent-[#087F6E]"
              />
              <div className="flex justify-between text-[11px] font-mono tabular-nums text-[#5A6678]">
                <span>1 MB</span>
                <span className="font-semibold text-[#17212F]">{settings.maxFileSizeMb} MB</span>
                <span>{health?.maxFileSizeMb ?? 10} MB</span>
              </div>
            </div>

            <div className="pt-2 space-y-3 border-t border-[#E5E7EB]">
              <label className="flex items-start justify-between gap-3 cursor-pointer">
                <div>
                  <div className="text-xs font-medium text-[#17212F]">
                    Duplicate Invoice Detection
                  </div>
                  <div className="text-xs text-[#5A6678]">
                    Flags invoices matching an existing vendor + document number or identical date
                    and total.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.enableDuplicateDetection}
                  onChange={(e) => updateSettings({ enableDuplicateDetection: e.target.checked })}
                  className="mt-0.5 w-4 h-4 accent-[#087F6E] rounded"
                />
              </label>

              <label className="flex items-start justify-between gap-3 cursor-pointer">
                <div>
                  <div className="text-xs font-medium text-[#17212F]">
                    Strict Tax Rate Reconciliation
                  </div>
                  <div className="text-xs text-[#5A6678]">
                    Cross-checks stated tax amount against subtotal × tax rate% within tolerance.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.strictTaxRateCheck}
                  onChange={(e) => updateSettings({ strictTaxRateCheck: e.target.checked })}
                  className="mt-0.5 w-4 h-4 accent-[#087F6E] rounded"
                />
              </label>
            </div>
          </div>
        </div>

        {/* Security Verification Checklist */}
        <div className="lg:col-span-6 bg-white border border-[#E5E7EB] rounded-xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-[#087F6E]" />
            <h3 className="font-display text-base font-semibold text-[#17212F]">
              Security Safeguards
            </h3>
          </div>

          <ul className="divide-y divide-[#E5E7EB]">
            {securityChecks.map((item) => (
              <li key={item.title} className="py-3 first:pt-0 last:pb-0 flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#087F6E] shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-semibold text-[#17212F]">{item.title}</div>
                  <p className="text-xs text-[#5A6678] mt-0.5">{item.detail}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Environment Guidance & Workspace Reset */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-[#E5E7EB] rounded-xl p-5 sm:p-6 space-y-3">
          <h3 className="font-display text-base font-semibold text-[#17212F]">
            Environment Configuration Reference
          </h3>
          <p className="text-xs text-[#5A6678] leading-relaxed">
            Configure secrets exclusively via server environment variables or AI Studio{' '}
            <strong>Settings &gt; Secrets</strong>. Keep <code className="font-mono">.env</code>{' '}
            excluded from Git and preserve <code className="font-mono">.env.example</code> with
            placeholder values only.
          </p>
          <pre className="p-3.5 rounded-lg bg-[#101827] text-[#E2E8F0] text-xs font-mono overflow-x-auto">
{`# .env.example (placeholders only — never commit real secrets)
GEMINI_API_KEY="MY_GEMINI_API_KEY"
APP_URL="MY_APP_URL"`}
          </pre>
        </div>

        <div className="lg:col-span-5 bg-white border border-[#E5E7EB] rounded-xl p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <h3 className="font-display text-base font-semibold text-[#17212F]">
              Local Workspace Storage
            </h3>
            <p className="text-xs text-[#5A6678] leading-relaxed">
              Currently storing{' '}
              <strong className="font-mono text-[#17212F]">{documents.length}</strong> processed
              document{documents.length === 1 ? '' : 's'} in browser local storage for fast offline
              demonstrations.
            </p>
          </div>

          {!confirmClear ? (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              disabled={documents.length === 0}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg border border-[#F2C6C2] text-[#C64B45] hover:bg-[#FDF3F2] disabled:opacity-45 text-xs font-medium self-start"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear Processed Workspace Data</span>
            </button>
          ) : (
            <div className="p-3 rounded-lg bg-[#FDF3F2] border border-[#F2C6C2] space-y-2.5">
              <p className="text-xs text-[#9B2C26] font-medium">
                Remove all processed documents, evaluations, and activity logs from local storage?
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    clearWorkspaceData();
                    setConfirmClear(false);
                  }}
                  className="px-3 py-1.5 rounded-md bg-[#C64B45] hover:bg-[#A63A34] text-white text-xs font-medium"
                >
                  Confirm Clear
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="px-3 py-1.5 rounded-md bg-white border border-[#E5E7EB] text-xs font-medium text-[#17212F]"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
