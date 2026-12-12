import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { ToastViewport, type ToastItem } from '../components/Toast.tsx';
import { evaluateAgainstGroundTruth } from '../shared/accuracy.ts';
import { SAMPLE_DOCUMENTS } from '../shared/sampleDocuments.ts';
import type {
  ActivityEvent,
  AppSettings,
  ExtractedDocumentData,
  GeminiHealthStatus,
  GroundTruthEvaluation,
  PageId,
  ProcessedDocument,
  SampleDocument,
  ValidationReport,
} from '../shared/types.ts';
import { validateDocument } from '../shared/validation.ts';

const STORAGE_DOCS = 'invosight_documents_v1';
const STORAGE_EVALS = 'invosight_evaluations_v1';
const STORAGE_ACTIVITY = 'invosight_activity_v1';
const STORAGE_SETTINGS = 'invosight_settings_v1';

const DEFAULT_SETTINGS: AppSettings = {
  tolerance: 0.01,
  maxFileSizeMb: 10,
  defaultCurrency: 'INR',
  enableDuplicateDetection: true,
  strictTaxRateCheck: true,
};

function safeLoad<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeSave<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export interface InvoSightContextValue {
  activePage: PageId;
  setActivePage: (page: PageId) => void;
  documents: ProcessedDocument[];
  evaluations: GroundTruthEvaluation[];
  activities: ActivityEvent[];
  settings: AppSettings;
  health: GeminiHealthStatus | null;
  healthLoading: boolean;
  selectedDocumentId: string | null;
  setSelectedDocumentId: (id: string | null) => void;
  draftSampleId: string | null;
  setDraftSampleId: (sampleId: string | null) => void;
  globalSearch: string;
  setGlobalSearch: (query: string) => void;
  refreshHealth: () => Promise<void>;
  markQuotaExceeded: (message: string) => void;
  addDocument: (doc: ProcessedDocument) => void;
  updateDocumentData: (docId: string, data: ExtractedDocumentData) => ProcessedDocument | null;
  deleteDocument: (docId: string) => void;
  clearWorkspaceData: () => void;
  runOfflineSample: (sampleId: string) => ProcessedDocument | null;
  runAllOfflineSamples: () => void;
  recordLiveSampleEvaluation: (
    sample: SampleDocument,
    data: ExtractedDocumentData,
    validation: ValidationReport,
    processingMs?: number,
  ) => void;
  updateSettings: (partial: Partial<AppSettings>) => void;
  logActivity: (
    kind: ActivityEvent['kind'],
    title: string,
    detail: string,
    documentId?: string,
  ) => void;
  openDocumentInPage: (docId: string, targetPage: 'extraction' | 'reports') => void;
  openSampleInExtraction: (sampleId: string) => void;
  pushToast: (tone: ToastItem['tone'], title: string, detail?: string) => void;
}

const InvoSightContext = createContext<InvoSightContextValue | null>(null);

export function InvoSightProvider({ children }: { children: React.ReactNode }) {
  const [activePage, setActivePage] = useState<PageId>('overview');
  const [documents, setDocuments] = useState<ProcessedDocument[]>(() =>
    safeLoad<ProcessedDocument[]>(STORAGE_DOCS, []),
  );
  const [evaluations, setEvaluations] = useState<GroundTruthEvaluation[]>(() =>
    safeLoad<GroundTruthEvaluation[]>(STORAGE_EVALS, []),
  );
  const [activities, setActivities] = useState<ActivityEvent[]>(() =>
    safeLoad<ActivityEvent[]>(STORAGE_ACTIVITY, []),
  );
  const [settings, setSettings] = useState<AppSettings>(() => ({
    ...DEFAULT_SETTINGS,
    ...safeLoad<Partial<AppSettings>>(STORAGE_SETTINGS, {}),
  }));
  const [health, setHealth] = useState<GeminiHealthStatus | null>(null);
  const [healthLoading, setHealthLoading] = useState<boolean>(true);
  const [selectedDocumentId, setSelectedDocumentId] = useState<string | null>(null);
  const [draftSampleId, setDraftSampleId] = useState<string | null>(null);
  const [globalSearch, setGlobalSearch] = useState<string>('');
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((tone: ToastItem['tone'], title: string, detail?: string) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { id, tone, title, detail }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  useEffect(() => {
    safeSave(STORAGE_DOCS, documents);
  }, [documents]);

  useEffect(() => {
    safeSave(STORAGE_EVALS, evaluations);
  }, [evaluations]);

  useEffect(() => {
    safeSave(STORAGE_ACTIVITY, activities.slice(0, 60));
  }, [activities]);

  useEffect(() => {
    safeSave(STORAGE_SETTINGS, settings);
  }, [settings]);

  const refreshHealth = useCallback(async () => {
    setHealthLoading(true);
    try {
      const res = await fetch('/api/health', { cache: 'no-store' });
      if (!res.ok) throw new Error('Health endpoint unavailable');
      const data = (await res.json()) as GeminiHealthStatus;
      setHealth(data);
    } catch {
      setHealth({
        configured: false,
        model: 'gemini-4-hydrogen',
        maxFileSizeMb: settings.maxFileSizeMb,
        defaultTolerance: settings.tolerance,
        quotaExceeded: false,
        lastErrorMessage: 'Backend API status check could not reach server.',
        checkedAt: new Date().toISOString(),
      });
    } finally {
      setHealthLoading(false);
    }
  }, [settings.maxFileSizeMb, settings.tolerance]);

  useEffect(() => {
    void refreshHealth();
  }, [refreshHealth]);

  const logActivity = useCallback(
    (
      kind: ActivityEvent['kind'],
      title: string,
      detail: string,
      documentId?: string,
    ) => {
      const event: ActivityEvent = {
        id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: new Date().toISOString(),
        kind,
        title,
        detail,
        documentId,
      };
      setActivities((prev) => [event, ...prev].slice(0, 60));
    },
    [],
  );

  const markQuotaExceeded = useCallback((message: string) => {
    setHealth((prev) =>
      prev
        ? {
            ...prev,
            quotaExceeded: true,
            lastErrorMessage: message,
            checkedAt: new Date().toISOString(),
          }
        : null,
    );
  }, []);

  const addDocument = useCallback(
    (doc: ProcessedDocument) => {
      setDocuments((prev) => {
        const validated = validateDocument(doc.data, {
          tolerance: settings.tolerance,
          existingDocuments: prev,
          currentDocumentId: doc.id,
          enableDuplicateDetection: settings.enableDuplicateDetection,
          strictTaxRateCheck: settings.strictTaxRateCheck,
        });
        const nextDoc: ProcessedDocument = { ...doc, validation: validated };
        return [nextDoc, ...prev.filter((d) => d.id !== doc.id)];
      });
      setSelectedDocumentId(doc.id);
    },
    [settings.enableDuplicateDetection, settings.strictTaxRateCheck, settings.tolerance],
  );

  const updateDocumentData = useCallback(
    (docId: string, updatedData: ExtractedDocumentData): ProcessedDocument | null => {
      let updatedResult: ProcessedDocument | null = null;
      setDocuments((prev) =>
        prev.map((doc) => {
          if (doc.id !== docId) return doc;
          const validation = validateDocument(updatedData, {
            tolerance: settings.tolerance,
            existingDocuments: prev,
            currentDocumentId: docId,
            enableDuplicateDetection: settings.enableDuplicateDetection,
            strictTaxRateCheck: settings.strictTaxRateCheck,
          });
          updatedResult = {
            ...doc,
            data: updatedData,
            validation,
            updatedAt: new Date().toISOString(),
          };
          return updatedResult;
        }),
      );
      if (updatedResult) {
        logActivity(
          'correction',
          'Saved document corrections',
          `${updatedData.vendor.name || 'Untitled document'} re-validated (${(updatedResult as ProcessedDocument).validation.status.replace(/_/g, ' ')})`,
          docId,
        );
        pushToast(
          'success',
          'Corrections saved',
          `Validation status: ${(updatedResult as ProcessedDocument).validation.status.replace(/_/g, ' ')}`,
        );
      }
      return updatedResult;
    },
    [logActivity, pushToast, settings.enableDuplicateDetection, settings.strictTaxRateCheck, settings.tolerance],
  );

  const deleteDocument = useCallback(
    (docId: string) => {
      setDocuments((prev) => prev.filter((d) => d.id !== docId));
      setSelectedDocumentId((prev) => (prev === docId ? null : prev));
      logActivity('validation', 'Removed document', 'Document deleted from local workspace history.');
      pushToast('warning', 'Document removed', 'Deleted from local workspace history.');
    },
    [logActivity, pushToast],
  );

  const clearWorkspaceData = useCallback(() => {
    setDocuments([]);
    setEvaluations([]);
    setActivities([]);
    setSelectedDocumentId(null);
    window.localStorage.removeItem(STORAGE_DOCS);
    window.localStorage.removeItem(STORAGE_EVALS);
    window.localStorage.removeItem(STORAGE_ACTIVITY);
  }, []);

  const runOfflineSample = useCallback(
    (sampleId: string): ProcessedDocument | null => {
      const sample = SAMPLE_DOCUMENTS.find((s) => s.id === sampleId);
      if (!sample) return null;

      let createdDoc: ProcessedDocument | null = null;
      const docId = `offline-${sample.id}`;
      const now = new Date().toISOString();

      setDocuments((prev) => {
        const existingWithoutSelf = prev.filter((d) => d.id !== docId);
        const validation = validateDocument(sample.groundTruth, {
          tolerance: settings.tolerance,
          existingDocuments: existingWithoutSelf,
          currentDocumentId: docId,
          enableDuplicateDetection: settings.enableDuplicateDetection,
          strictTaxRateCheck: settings.strictTaxRateCheck,
        });

        createdDoc = {
          id: docId,
          fileName: `${sample.code} — ${sample.title}`,
          mimeType: 'text/plain',
          rawTextPreview: sample.rawText,
          source: 'offline_sample',
          sampleId: sample.id,
          createdAt: now,
          updatedAt: now,
          data: structuredClone(sample.groundTruth),
          validation,
        };

        const evaluation = evaluateAgainstGroundTruth(
          sample,
          sample.groundTruth,
          validation,
          'offline_validation',
          settings.tolerance,
        );
        setEvaluations((prevEvals) => [
          evaluation,
          ...prevEvals.filter(
            (e) => !(e.sampleId === sample.id && e.mode === 'offline_validation'),
          ),
        ]);

        return [createdDoc, ...existingWithoutSelf];
      });

      setSelectedDocumentId(docId);
      logActivity(
        'validation',
        `Verified ${sample.code} offline`,
        `${sample.title} validated deterministically against financial rules.`,
        docId,
      );
      return createdDoc;
    },
    [logActivity, settings.enableDuplicateDetection, settings.strictTaxRateCheck, settings.tolerance],
  );

  const runAllOfflineSamples = useCallback(() => {
    const now = new Date().toISOString();
    setDocuments((prev) => {
      const nonSampleDocs = prev.filter((d) => d.source !== 'offline_sample');
      const runningDocs: ProcessedDocument[] = [...nonSampleDocs];
      const newEvals: GroundTruthEvaluation[] = [];

      for (const sample of SAMPLE_DOCUMENTS) {
        const docId = `offline-${sample.id}`;
        const validation = validateDocument(sample.groundTruth, {
          tolerance: settings.tolerance,
          existingDocuments: runningDocs,
          currentDocumentId: docId,
          enableDuplicateDetection: settings.enableDuplicateDetection,
          strictTaxRateCheck: settings.strictTaxRateCheck,
        });

        const doc: ProcessedDocument = {
          id: docId,
          fileName: `${sample.code} — ${sample.title}`,
          mimeType: 'text/plain',
          rawTextPreview: sample.rawText,
          source: 'offline_sample',
          sampleId: sample.id,
          createdAt: now,
          updatedAt: now,
          data: structuredClone(sample.groundTruth),
          validation,
        };
        runningDocs.push(doc);

        newEvals.push(
          evaluateAgainstGroundTruth(
            sample,
            sample.groundTruth,
            validation,
            'offline_validation',
            settings.tolerance,
          ),
        );
      }

      setEvaluations((prevEvals) => [
        ...newEvals,
        ...prevEvals.filter((e) => e.mode !== 'offline_validation'),
      ]);

      return runningDocs.reverse();
    });

    logActivity(
      'validation',
      'Ran offline verification suite',
      `Validated all ${SAMPLE_DOCUMENTS.length} sample documents using deterministic financial rules.`,
    );
    pushToast(
      'success',
      '15 samples verified offline',
      'Deterministic schema & financial audit completed with zero API calls.',
    );
  }, [logActivity, pushToast, settings.enableDuplicateDetection, settings.strictTaxRateCheck, settings.tolerance]);

  const recordLiveSampleEvaluation = useCallback(
    (
      sample: SampleDocument,
      data: ExtractedDocumentData,
      validation: ValidationReport,
      processingMs?: number,
    ) => {
      const evaluation = evaluateAgainstGroundTruth(
        sample,
        data,
        validation,
        'gemini_live',
        settings.tolerance,
        processingMs,
      );
      setEvaluations((prev) => [
        evaluation,
        ...prev.filter((e) => !(e.sampleId === sample.id && e.mode === 'gemini_live')),
      ]);
    },
    [settings.tolerance],
  );

  const updateSettings = useCallback(
    (partial: Partial<AppSettings>) => {
      setSettings((prev) => {
        const next = { ...prev, ...partial };
        // Re-validate stored documents with updated rules
        setDocuments((docs) => {
          const ordered = [...docs].reverse();
          const revalidated: ProcessedDocument[] = [];
          for (const doc of ordered) {
            const validation = validateDocument(doc.data, {
              tolerance: next.tolerance,
              existingDocuments: revalidated,
              currentDocumentId: doc.id,
              enableDuplicateDetection: next.enableDuplicateDetection,
              strictTaxRateCheck: next.strictTaxRateCheck,
            });
            revalidated.push({ ...doc, validation });
          }
          return revalidated.reverse();
        });
        return next;
      });
    },
    [],
  );

  const openDocumentInPage = useCallback(
    (docId: string, targetPage: 'extraction' | 'reports') => {
      setSelectedDocumentId(docId);
      setDraftSampleId(null);
      setActivePage(targetPage);
    },
    [],
  );

  const openSampleInExtraction = useCallback((sampleId: string) => {
    setDraftSampleId(sampleId);
    setSelectedDocumentId(null);
    setActivePage('extraction');
  }, []);

  const value = useMemo<InvoSightContextValue>(
    () => ({
      activePage,
      setActivePage,
      documents,
      evaluations,
      activities,
      settings,
      health,
      healthLoading,
      selectedDocumentId,
      setSelectedDocumentId,
      draftSampleId,
      setDraftSampleId,
      globalSearch,
      setGlobalSearch,
      refreshHealth,
      markQuotaExceeded,
      addDocument,
      updateDocumentData,
      deleteDocument,
      clearWorkspaceData,
      runOfflineSample,
      runAllOfflineSamples,
      recordLiveSampleEvaluation,
      updateSettings,
      logActivity,
      openDocumentInPage,
      openSampleInExtraction,
      pushToast,
    }),
    [
      activePage,
      activities,
      addDocument,
      clearWorkspaceData,
      deleteDocument,
      documents,
      draftSampleId,
      evaluations,
      globalSearch,
      health,
      healthLoading,
      logActivity,
      markQuotaExceeded,
      openDocumentInPage,
      openSampleInExtraction,
      pushToast,
      recordLiveSampleEvaluation,
      refreshHealth,
      runAllOfflineSamples,
      runOfflineSample,
      selectedDocumentId,
      settings,
      updateDocumentData,
      updateSettings,
    ],
  );

  return (
    <InvoSightContext.Provider value={value}>
      {children}
      <ToastViewport toasts={toasts} onDismiss={dismissToast} />
    </InvoSightContext.Provider>
  );
}

export function useInvoSight(): InvoSightContextValue {
  const ctx = useContext(InvoSightContext);
  if (!ctx) throw new Error('useInvoSight must be used inside InvoSightProvider');
  return ctx;
}
