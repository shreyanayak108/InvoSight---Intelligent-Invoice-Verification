import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Code2,
  Copy,
  Download,
  FileSpreadsheet,
  FileText,
  Loader2,
  Play,
  Plus,
  Save,
  Sparkles,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import { DocumentPaperPreview } from '../components/DocumentPaperPreview.tsx';
import { AnimatedUpload3D, MiniDocumentStack3D } from '../components/InvoiceHero3D.tsx';
import { StatusIndicator } from '../components/StatusIndicator.tsx';
import { useInvoSight } from '../context/InvoSightContext.tsx';
import { prepareImageForExtraction } from '../lib/imageOptimizer.ts';
import type { PdfInspectionResult } from '../lib/pdfProcessor.ts';
import { documentToCsv, triggerFileDownload } from '../shared/exporters.ts';
import { SAMPLE_DOCUMENTS } from '../shared/sampleDocuments.ts';
import type {
  DocumentType,
  ExtractedDocumentData,
  LineItem,
  ProcessedDocument,
  ValidationReport,
} from '../shared/types.ts';
import { formatMoney, validateDocument } from '../shared/validation.ts';

const PdfPreviewViewer = lazy(() => import('../components/PdfPreviewViewer.tsx'));

type InputMode = 'upload' | 'paste' | 'sample';

type StageKey =
  | 'uploaded'
  | 'inspected'
  | 'text_extracted'
  | 'ai_interpreting'
  | 'structured_generated'
  | 'validation_completed';

type StageStatus = 'pending' | 'active' | 'done' | 'error';

interface ExtractionTimings {
  localMs: number;
  aiMs: number;
  validationMs: number;
  payloadMode: 'embedded_text' | 'pasted_text' | 'multimodal_file';
  payloadBytes: number;
  modelUsed?: string;
  pdfCacheHit?: boolean;
}

const ALLOWED_EXTENSIONS = ['.pdf', '.png', '.jpg', '.jpeg'];
const ALLOWED_MIME = ['application/pdf', 'image/png', 'image/jpeg', 'image/jpg'];

function isPdfFile(file: File): boolean {
  return file.type.toLowerCase() === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
}

function parseOptionalNumber(val: string): number | null {
  const trimmed = val.trim();
  if (trimmed === '') return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function createInitialStages(): Record<StageKey, StageStatus> {
  return {
    uploaded: 'pending',
    inspected: 'pending',
    text_extracted: 'pending',
    ai_interpreting: 'pending',
    structured_generated: 'pending',
    validation_completed: 'pending',
  };
}

export default function ExtractionPage() {
  const {
    documents,
    settings,
    health,
    selectedDocumentId,
    draftSampleId,
    setDraftSampleId,
    addDocument,
    updateDocumentData,
    runOfflineSample,
    recordLiveSampleEvaluation,
    markQuotaExceeded,
    logActivity,
    openDocumentInPage,
    pushToast,
  } = useInvoSight();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const inFlightRef = useRef<boolean>(false);
  const pdfSessionRef = useRef<string | null>(null);

  const [inputMode, setInputMode] = useState<InputMode>('upload');
  const [dragActive, setDragActive] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileObjectUrl, setFileObjectUrl] = useState<string | null>(null);
  const [pdfInspection, setPdfInspection] = useState<PdfInspectionResult | null>(null);
  const [pdfInspecting, setPdfInspecting] = useState(false);

  const [pastedText, setPastedText] = useState('');
  const [chosenSampleId, setChosenSampleId] = useState<string>(SAMPLE_DOCUMENTS[0].id);

  const [isExtracting, setIsExtracting] = useState(false);
  const [stages, setStages] = useState<Record<StageKey, StageStatus>>(createInitialStages);
  const [showPipeline, setShowPipeline] = useState(false);
  const [lastTimings, setLastTimings] = useState<ExtractionTimings | null>(null);
  const [errorBanner, setErrorBanner] = useState<{ code?: string; message: string } | null>(null);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [copiedJson, setCopiedJson] = useState(false);
  const [previewTab, setPreviewTab] = useState<'document' | 'json'>('document');

  // Active working document (either freshly extracted or opened from History)
  const [activeDocId, setActiveDocId] = useState<string | null>(null);
  const [draftData, setDraftData] = useState<ExtractedDocumentData | null>(null);
  const [previewText, setPreviewText] = useState<string | null>(null);
  const [previewFileName, setPreviewFileName] = useState<string>('');
  const [previewMimeType, setPreviewMimeType] = useState<string>('text/plain');
  const [activePdfForPreview, setActivePdfForPreview] = useState<PdfInspectionResult | null>(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  // Revoke object URLs strictly to prevent memory leaks
  useEffect(() => {
    return () => {
      if (fileObjectUrl) {
        URL.revokeObjectURL(fileObjectUrl);
      }
    };
  }, [fileObjectUrl]);

  // If user clicked a sample from another page to open in Extraction
  useEffect(() => {
    if (draftSampleId) {
      const sample = SAMPLE_DOCUMENTS.find((s) => s.id === draftSampleId);
      if (sample) {
        setInputMode('sample');
        setChosenSampleId(sample.id);
        setPreviewText(sample.rawText);
        setPreviewFileName(`${sample.code} — ${sample.title}`);
        setPreviewMimeType('text/plain');
        setActivePdfForPreview(null);
        setErrorBanner(null);
      }
      setDraftSampleId(null);
    }
  }, [draftSampleId, setDraftSampleId]);

  // If user opened an existing processed document in Extraction to edit
  useEffect(() => {
    if (selectedDocumentId && !draftSampleId) {
      const existing = documents.find((d) => d.id === selectedDocumentId);
      if (existing) {
        setActiveDocId(existing.id);
        setDraftData(structuredClone(existing.data));
        setPreviewText(existing.rawTextPreview ?? null);
        setPreviewFileName(existing.fileName);
        setPreviewMimeType(existing.mimeType);
        if (existing.mimeType !== 'application/pdf') {
          setActivePdfForPreview(null);
        }
        setHasUnsavedChanges(false);
      }
    }
  }, [documents, draftSampleId, selectedDocumentId]);

  const activeSample = useMemo(
    () => SAMPLE_DOCUMENTS.find((s) => s.id === chosenSampleId) ?? SAMPLE_DOCUMENTS[0],
    [chosenSampleId],
  );

  const liveValidation: ValidationReport | null = useMemo(() => {
    if (!draftData) return null;
    return validateDocument(draftData, {
      tolerance: settings.tolerance,
      existingDocuments: documents,
      currentDocumentId: activeDocId ?? undefined,
      enableDuplicateDetection: settings.enableDuplicateDetection,
      strictTaxRateCheck: settings.strictTaxRateCheck,
    });
  }, [
    activeDocId,
    documents,
    draftData,
    settings.enableDuplicateDetection,
    settings.strictTaxRateCheck,
    settings.tolerance,
  ]);

  const handleClearSelectedFile = () => {
    if (fileObjectUrl) {
      URL.revokeObjectURL(fileObjectUrl);
    }
    if (pdfSessionRef.current) {
      const keyToRelease = pdfSessionRef.current;
      pdfSessionRef.current = null;
      void import('../lib/pdfProcessor.ts').then((mod) => mod.releasePdfSession(keyToRelease));
    }
    setSelectedFile(null);
    setFileObjectUrl(null);
    setPdfInspection(null);
    setPdfInspecting(false);
    setErrorBanner(null);
    setShowPipeline(false);
    setStages(createInitialStages());
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleFileSelection = async (file: File | null) => {
    if (!file) return;
    setErrorBanner(null);
    setSaveFeedback(null);

    const lowerName = file.name.toLowerCase();
    const validExt = ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
    const validMime = ALLOWED_MIME.includes(file.type.toLowerCase());

    if (!validExt && !validMime) {
      setErrorBanner({
        code: 'UNSUPPORTED_FILE_TYPE',
        message: 'Unsupported file format. Please select a PDF, JPG, JPEG, or PNG document.',
      });
      return;
    }

    const maxBytes = settings.maxFileSizeMb * 1024 * 1024;
    if (file.size > maxBytes) {
      setErrorBanner({
        code: 'FILE_TOO_LARGE',
        message: `File "${file.name}" is ${(file.size / (1024 * 1024)).toFixed(2)} MB, exceeding the ${settings.maxFileSizeMb} MB limit.`,
      });
      return;
    }

    if (fileObjectUrl) {
      URL.revokeObjectURL(fileObjectUrl);
    }

    setSelectedFile(file);
    setPreviewFileName(file.name);
    setShowPipeline(true);
    setLastTimings(null);

    if (isPdfFile(file)) {
      setFileObjectUrl(null);
      setPreviewMimeType('application/pdf');
      setPdfInspection(null);
      setPdfInspecting(true);
      setStages({
        uploaded: 'done',
        inspected: 'active',
        text_extracted: 'pending',
        ai_interpreting: 'pending',
        structured_generated: 'pending',
        validation_completed: 'pending',
      });

      try {
        // Lazy-load PDF.js Web Worker processor only when a PDF is actually selected
        const { inspectAndExtractPdf } = await import('../lib/pdfProcessor.ts');
        const inspection = await inspectAndExtractPdf(file);
        pdfSessionRef.current = inspection.sessionKey;
        setPdfInspection(inspection);
        setActivePdfForPreview(inspection);
        setPreviewText(inspection.hasEmbeddedText ? inspection.extractedText : null);
        setStages({
          uploaded: 'done',
          inspected: 'done',
          text_extracted: inspection.hasEmbeddedText ? 'done' : 'pending',
          ai_interpreting: 'pending',
          structured_generated: 'pending',
          validation_completed: 'pending',
        });
      } catch {
        setErrorBanner({
          code: 'PDF_PARSE_ERROR',
          message:
            'Could not inspect this PDF in the browser worker. Ensure the file is a valid, unencrypted PDF.',
        });
        setStages({
          uploaded: 'done',
          inspected: 'error',
          text_extracted: 'pending',
          ai_interpreting: 'pending',
          structured_generated: 'pending',
          validation_completed: 'pending',
        });
      } finally {
        setPdfInspecting(false);
      }
    } else {
      const url = URL.createObjectURL(file);
      setFileObjectUrl(url);
      setPdfInspection(null);
      setActivePdfForPreview(null);
      setPreviewMimeType(file.type || 'image/jpeg');
      setPreviewText(null);
      setStages({
        uploaded: 'done',
        inspected: 'done',
        text_extracted: 'pending',
        ai_interpreting: 'pending',
        structured_generated: 'pending',
        validation_completed: 'pending',
      });
    }
  };

  const handleExtractWithGemini = async () => {
    if (inFlightRef.current || pdfInspecting) return;

    setErrorBanner(null);
    setSaveFeedback(null);

    if (health?.quotaExceeded) {
      const msg =
        'Gemini API quota is currently paused. Use offline sample validation below or check Security & Settings to refresh status.';
      setErrorBanner({ code: 'QUOTA_EXHAUSTED', message: msg });
      pushToast('warning', 'Gemini quota paused', 'Offline validation remains ready.');
      return;
    }

    inFlightRef.current = true;
    setIsExtracting(true);
    setShowPipeline(true);
    setLastTimings(null);

    try {
      let payload: Record<string, unknown> = { tolerance: settings.tolerance };
      let fileName = 'Pasted Document';
      let mimeType = 'text/plain';
      let rawTextForPreview: string | undefined;
      let matchedSampleId: string | undefined;
      let localMs = 0;
      let pdfCacheHit = false;

      if (inputMode === 'upload') {
        if (!selectedFile) {
          setErrorBanner({ message: 'Choose a PDF, PNG, or JPG file before extracting.' });
          return;
        }
        fileName = selectedFile.name;

        if (isPdfFile(selectedFile)) {
          mimeType = 'application/pdf';
          setStages({
            uploaded: 'done',
            inspected: pdfInspection ? 'done' : 'active',
            text_extracted: pdfInspection?.hasEmbeddedText ? 'done' : 'active',
            ai_interpreting: 'pending',
            structured_generated: 'pending',
            validation_completed: 'pending',
          });

          const pdfMod = await import('../lib/pdfProcessor.ts');
          const inspection = pdfInspection ?? (await pdfMod.inspectAndExtractPdf(selectedFile));
          pdfSessionRef.current = inspection.sessionKey;
          setPdfInspection(inspection);
          setActivePdfForPreview(inspection);
          pdfCacheHit = inspection.fromCache;

          if (inspection.hasEmbeddedText) {
            // FAST PATH: Send compact extracted text (~1–4 KB) instead of multi-MB binary PDF
            localMs = inspection.totalLocalMs;
            rawTextForPreview = inspection.extractedText;
            setPreviewText(inspection.extractedText);
            payload = {
              ...payload,
              text: inspection.extractedText,
              payloadMode: 'embedded_text',
              fileName: selectedFile.name,
            };
          } else {
            // SCANNED PDF FALLBACK: Render first page to balanced JPEG (~1650px) instead of raw PDF upload
            const tRender = performance.now();
            const rendered = await pdfMod.renderScannedPdfPageForAi(inspection.sessionKey, 1);
            localMs = inspection.totalLocalMs + Math.max(1, Math.round(performance.now() - tRender));
            payload = {
              ...payload,
              fileBase64: rendered.base64,
              mimeType: rendered.mimeType,
              fileName: selectedFile.name,
            };
          }

          setStages({
            uploaded: 'done',
            inspected: 'done',
            text_extracted: 'done',
            ai_interpreting: 'active',
            structured_generated: 'pending',
            validation_completed: 'pending',
          });
        } else {
          // Image upload: downscale oversized phone/camera scans before sending
          mimeType = selectedFile.type || 'image/jpeg';
          setStages({
            uploaded: 'done',
            inspected: 'done',
            text_extracted: 'active',
            ai_interpreting: 'pending',
            structured_generated: 'pending',
            validation_completed: 'pending',
          });

          const optimized = await prepareImageForExtraction(selectedFile);
          localMs = optimized.processingMs;
          payload = {
            ...payload,
            fileBase64: optimized.base64,
            mimeType: optimized.mimeType,
            fileName: selectedFile.name,
          };

          setStages({
            uploaded: 'done',
            inspected: 'done',
            text_extracted: 'done',
            ai_interpreting: 'active',
            structured_generated: 'pending',
            validation_completed: 'pending',
          });
        }
      } else if (inputMode === 'paste') {
        if (!pastedText.trim()) {
          setErrorBanner({ message: 'Paste invoice or receipt text before extracting.' });
          return;
        }
        const t0 = performance.now();
        rawTextForPreview = pastedText.trim();
        payload = {
          ...payload,
          text: rawTextForPreview,
          payloadMode: 'pasted_text',
          fileName: 'Pasted Invoice Text',
        };
        setPreviewText(rawTextForPreview);
        setPreviewFileName(fileName);
        setPreviewMimeType('text/plain');
        setActivePdfForPreview(null);
        localMs = Math.max(1, Math.round(performance.now() - t0));

        setStages({
          uploaded: 'done',
          inspected: 'done',
          text_extracted: 'done',
          ai_interpreting: 'active',
          structured_generated: 'pending',
          validation_completed: 'pending',
        });
      } else {
        const t0 = performance.now();
        payload = {
          ...payload,
          text: activeSample.rawText,
          payloadMode: 'pasted_text',
          fileName: `${activeSample.code}.txt`,
        };
        fileName = `${activeSample.code} — ${activeSample.title}`;
        rawTextForPreview = activeSample.rawText;
        matchedSampleId = activeSample.id;
        setPreviewText(activeSample.rawText);
        setPreviewFileName(fileName);
        setPreviewMimeType('text/plain');
        setActivePdfForPreview(null);
        localMs = Math.max(1, Math.round(performance.now() - t0));

        setStages({
          uploaded: 'done',
          inspected: 'done',
          text_extracted: 'done',
          ai_interpreting: 'active',
          structured_generated: 'pending',
          validation_completed: 'pending',
        });
      }

      const res = await fetch('/api/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const body = (await res.json()) as {
        code?: string;
        message?: string;
        data?: ExtractedDocumentData;
        validation?: ValidationReport;
        modelUsed?: string;
        payloadMode?: 'embedded_text' | 'pasted_text' | 'multimodal_file';
        payloadBytes?: number;
        aiMs?: number;
        validationMs?: number;
        processingMs?: number;
      };

      if (!res.ok || !body.data) {
        setStages((prev) => ({ ...prev, ai_interpreting: 'error' }));
        const msg =
          body.message || 'Document extraction could not be completed. Please try again later.';
        if (res.status === 429 || body.code === 'QUOTA_EXHAUSTED') {
          markQuotaExceeded(msg);
          pushToast('warning', 'Gemini quota reached', 'Offline validation remains available.');
        } else {
          pushToast('error', 'Extraction failed', msg);
        }
        setErrorBanner({ code: body.code, message: msg });
        logActivity('error', 'Gemini extraction halted', msg);
        return;
      }

      setStages({
        uploaded: 'done',
        inspected: 'done',
        text_extracted: 'done',
        ai_interpreting: 'done',
        structured_generated: 'done',
        validation_completed: 'active',
      });

      const extracted = body.data;
      const tValStart = performance.now();
      const docId = `doc-${Date.now()}`;
      const validation = validateDocument(extracted, {
        tolerance: settings.tolerance,
        existingDocuments: documents,
        currentDocumentId: docId,
        enableDuplicateDetection: settings.enableDuplicateDetection,
        strictTaxRateCheck: settings.strictTaxRateCheck,
      });
      const clientValMs = Math.max(1, Math.round(performance.now() - tValStart));

      const now = new Date().toISOString();
      const totalMeasuredMs = localMs + (body.aiMs ?? body.processingMs ?? 0) + (body.validationMs ?? clientValMs);

      const newDoc: ProcessedDocument = {
        id: docId,
        fileName,
        mimeType,
        fileSizeBytes: selectedFile?.size,
        rawTextPreview: rawTextForPreview,
        source: 'gemini_live',
        sampleId: matchedSampleId,
        modelUsed: body.modelUsed,
        processingMs: totalMeasuredMs,
        createdAt: now,
        updatedAt: now,
        data: extracted,
        validation,
      };

      addDocument(newDoc);
      setActiveDocId(docId);
      setDraftData(structuredClone(extracted));
      setHasUnsavedChanges(false);

      setStages({
        uploaded: 'done',
        inspected: 'done',
        text_extracted: 'done',
        ai_interpreting: 'done',
        structured_generated: 'done',
        validation_completed: 'done',
      });

      setLastTimings({
        localMs,
        aiMs: body.aiMs ?? body.processingMs ?? 0,
        validationMs: body.validationMs ?? clientValMs,
        payloadMode: body.payloadMode ?? 'pasted_text',
        payloadBytes: body.payloadBytes ?? 0,
        modelUsed: body.modelUsed,
        pdfCacheHit,
      });

      logActivity(
        'extraction',
        `Extracted ${extracted.vendor.name || fileName}`,
        `Local ${localMs}ms · AI ${body.aiMs ?? body.processingMs ?? 0}ms · Validation ${body.validationMs ?? clientValMs}ms · Status: ${validation.status.replace(/_/g, ' ')}`,
        docId,
      );

      pushToast(
        validation.status === 'VALID' ? 'success' : 'warning',
        `Extracted ${extracted.vendor.name || fileName}`,
        `Status: ${validation.status.replace(/_/g, ' ')} · AI ${body.aiMs ?? body.processingMs ?? 0} ms`,
      );

      if (matchedSampleId) {
        const sample = SAMPLE_DOCUMENTS.find((s) => s.id === matchedSampleId);
        if (sample) {
          recordLiveSampleEvaluation(sample, extracted, validation, body.processingMs);
        }
      }
    } catch {
      setStages((prev) => ({ ...prev, ai_interpreting: 'error' }));
      const msg = 'Unable to reach the extraction server. Offline sample validation remains available.';
      setErrorBanner({ code: 'NETWORK_ERROR', message: msg });
      pushToast('error', 'Server unreachable', 'Offline validation remains ready.');
    } finally {
      inFlightRef.current = false;
      setIsExtracting(false);
    }
  };

  const handleRunSampleOffline = () => {
    setErrorBanner(null);
    setSaveFeedback(null);
    const t0 = performance.now();
    const doc = runOfflineSample(activeSample.id);
    const valMs = Math.max(1, Math.round(performance.now() - t0));
    if (doc) {
      setActiveDocId(doc.id);
      setDraftData(structuredClone(doc.data));
      setPreviewText(activeSample.rawText);
      setPreviewFileName(doc.fileName);
      setPreviewMimeType('text/plain');
      setActivePdfForPreview(null);
      setHasUnsavedChanges(false);
      setShowPipeline(true);
      setStages({
        uploaded: 'done',
        inspected: 'done',
        text_extracted: 'done',
        ai_interpreting: 'done',
        structured_generated: 'done',
        validation_completed: 'done',
      });
      setLastTimings({
        localMs: valMs,
        aiMs: 0,
        validationMs: valMs,
        payloadMode: 'pasted_text',
        payloadBytes: new Blob([activeSample.rawText]).size,
        modelUsed: 'Offline Deterministic Validator',
      });
      pushToast(
        'success',
        `Validated ${activeSample.code} offline`,
        `Status: ${doc.validation.status.replace(/_/g, ' ')} (${valMs} ms)`,
      );
    }
  };

  const updateDraft = (updater: (prev: ExtractedDocumentData) => ExtractedDocumentData) => {
    setDraftData((prev) => {
      if (!prev) return prev;
      setHasUnsavedChanges(true);
      setSaveFeedback(null);
      return updater(prev);
    });
  };

  const handleDocumentTypeChange = (nextType: DocumentType) => {
    updateDraft((prev) => ({
      ...prev,
      documentType: nextType,
      documentInfo:
        nextType === 'receipt'
          ? { ...prev.documentInfo, dueDate: null, poNumber: null }
          : prev.documentInfo,
    }));
  };

  const handleAddLineItem = () => {
    const newItem: LineItem = {
      id: `line-${Date.now()}`,
      description: '',
      quantity: 1,
      unitPrice: null,
      amount: null,
    };
    updateDraft((prev) => ({ ...prev, lineItems: [...prev.lineItems, newItem] }));
  };

  const handleRemoveLineItem = (id: string) => {
    updateDraft((prev) => ({
      ...prev,
      lineItems: prev.lineItems.filter((item) => item.id !== id),
    }));
  };

  const handleLineItemChange = (
    id: string,
    field: keyof Omit<LineItem, 'id'>,
    rawVal: string,
  ) => {
    updateDraft((prev) => ({
      ...prev,
      lineItems: prev.lineItems.map((item) => {
        if (item.id !== id) return item;
        if (field === 'description') {
          return { ...item, description: rawVal };
        }
        return { ...item, [field]: parseOptionalNumber(rawVal) };
      }),
    }));
  };

  const handleSaveCorrections = () => {
    if (!draftData || !liveValidation) return;
    if (activeDocId && documents.some((d) => d.id === activeDocId)) {
      updateDocumentData(activeDocId, draftData);
    } else {
      const now = new Date().toISOString();
      const newId = activeDocId || `manual-${Date.now()}`;
      addDocument({
        id: newId,
        fileName: previewFileName || 'Manual Document',
        mimeType: previewMimeType,
        rawTextPreview: previewText ?? undefined,
        source: 'manual_edit',
        createdAt: now,
        updatedAt: now,
        data: draftData,
        validation: liveValidation,
      });
      setActiveDocId(newId);
      pushToast('success', 'Document saved', 'Added to workspace history.');
    }
    setHasUnsavedChanges(false);
    setSaveFeedback('Corrections saved and validation ledger updated.');
  };

  const handleDownloadJson = () => {
    if (!draftData || !liveValidation) return;
    const payload = JSON.stringify({ data: draftData, validation: liveValidation }, null, 2);
    const slug = (draftData.documentInfo.documentNumber || 'invosight-document').replace(
      /[^a-zA-Z0-9_-]/g,
      '_',
    );
    triggerFileDownload(payload, `${slug}.json`, 'application/json');
    logActivity('export', 'Exported document JSON', `Downloaded ${slug}.json`, activeDocId ?? undefined);
    pushToast('success', 'JSON exported', `${slug}.json downloaded.`);
  };

  const handleDownloadCsv = () => {
    if (!draftData || !liveValidation) return;
    const tempDoc: ProcessedDocument = {
      id: activeDocId || 'draft',
      fileName: previewFileName || 'Document',
      mimeType: previewMimeType,
      source: 'manual_edit',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      data: draftData,
      validation: liveValidation,
    };
    const csv = documentToCsv(tempDoc);
    const slug = (draftData.documentInfo.documentNumber || 'invosight-document').replace(
      /[^a-zA-Z0-9_-]/g,
      '_',
    );
    triggerFileDownload(csv, `${slug}.csv`, 'text/csv;charset=utf-8;');
    logActivity('export', 'Exported document CSV', `Downloaded ${slug}.csv`, activeDocId ?? undefined);
    pushToast('success', 'CSV exported', `${slug}.csv downloaded.`);
  };

  const handleCopyJson = async () => {
    if (!draftData) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(draftData, null, 2));
      setCopiedJson(true);
      pushToast('success', 'JSON copied to clipboard');
      window.setTimeout(() => setCopiedJson(false), 1800);
    } catch {
      // Clipboard blocked in sandbox
    }
  };

  const stageList: Array<{ key: StageKey; label: string }> = [
    { key: 'uploaded', label: inputMode === 'upload' ? 'File uploaded' : 'Input prepared' },
    {
      key: 'inspected',
      label: selectedFile && isPdfFile(selectedFile) ? 'PDF inspected' : 'Document inspected',
    },
    {
      key: 'text_extracted',
      label:
        selectedFile && !isPdfFile(selectedFile) && inputMode === 'upload'
          ? 'Image optimized'
          : 'Text extracted',
    },
    { key: 'ai_interpreting', label: 'Document interpreted by AI' },
    { key: 'structured_generated', label: 'Structured data generated' },
    { key: 'validation_completed', label: 'Financial validation completed' },
  ];

  const isReceipt = draftData?.documentType === 'receipt';

  const payloadLabel =
    lastTimings?.payloadMode === 'embedded_text'
      ? 'Embedded PDF text fast-path'
      : lastTimings?.payloadMode === 'multimodal_file'
        ? 'Optimized visual payload'
        : 'Direct text payload';

  return (
    <div className="space-y-6">
      {/* Input & Fast-Path Pipeline Control Panel */}
      <section className="bg-white border border-[#E5E3DC] rounded-xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#0B1020]">
              Source Document Input
            </h2>
            <p className="text-xs text-[#525B6E] mt-0.5">
              PDFs extract embedded text directly in a Web Worker for low-latency AI parsing;
              scanned PDFs and photos are automatically optimized before upload.
            </p>
          </div>

          {/* Segmented Input Mode Control */}
          <div
            className="inline-flex items-center p-1 bg-[#F5F5F0] rounded-lg self-start border border-[#E5E3DC]"
            role="tablist"
            aria-label="Document input mode"
          >
            {(
              [
                { id: 'upload', label: 'Upload File' },
                { id: 'paste', label: 'Paste Text' },
                { id: 'sample', label: 'Sample Library' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={inputMode === tab.id}
                onClick={() => {
                  setInputMode(tab.id);
                  setErrorBanner(null);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  inputMode === tab.id
                    ? 'bg-white text-[#0B1020] shadow-xs'
                    : 'text-[#525B6E] hover:text-[#0B1020]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Mode 1: File Upload (Pre-Upload Spacious Dropzone vs Post-Upload Compact Preview) */}
        {inputMode === 'upload' && (
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
              className="hidden"
              onChange={(e) => void handleFileSelection(e.target.files?.[0] ?? null)}
            />

            {!selectedFile ? (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                  const file = e.dataTransfer.files?.[0] ?? null;
                  void handleFileSelection(file);
                }}
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                className={`border-2 border-dashed rounded-xl px-6 py-9 text-center cursor-pointer transition-all ${
                  dragActive
                    ? 'border-[#00C6AE] bg-[#00C6AE]/5'
                    : 'border-[#CFD4E0] bg-[#F5F5F0]/70 hover:border-[#008A78] hover:bg-[#F5F5F0]'
                }`}
              >
                <AnimatedUpload3D active={dragActive} />
                <p className="text-sm font-semibold text-[#0B1020] mt-3">
                  {dragActive
                    ? 'Release to inspect document'
                    : 'Drag and drop a PDF invoice or receipt photo'}
                </p>
                <p className="text-xs text-[#525B6E] mt-1">
                  PDF, JPG, JPEG, or PNG up to {settings.maxFileSizeMb} MB · Text-based PDFs bypass
                  image encoding automatically
                </p>
                <span className="mt-3.5 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0B1020] text-white text-xs font-medium hover:bg-[#151B2D] transition-colors">
                  Browse local files
                </span>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Compact File Header Bar */}
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#F5F5F0] border border-[#E5E3DC]">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-[#0B1020] text-[#00C6AE] flex items-center justify-center shrink-0">
                      <FileText className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#0B1020] truncate">
                        {selectedFile.name}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#525B6E] font-mono tabular-nums mt-0.5">
                        <span>{formatBytes(selectedFile.size)}</span>
                        {pdfInspecting && (
                          <span className="inline-flex items-center gap-1 text-[#6A5BD6]">
                            <Loader2 className="w-3 h-3 animate-spin" />
                            Inspecting PDF in Web Worker...
                          </span>
                        )}
                        {pdfInspection && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>
                              {pdfInspection.pageCount} pg{pdfInspection.pageCount === 1 ? '' : 's'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#008A78] font-medium">
                              {pdfInspection.hasEmbeddedText
                                ? `Fast text path (${pdfInspection.extractedCharCount.toLocaleString()} chars · ${pdfInspection.totalLocalMs} ms)`
                                : `Scanned page vision mode (${pdfInspection.totalLocalMs} ms)`}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isExtracting}
                      className="px-3 py-1.5 rounded-lg bg-white border border-[#E5E3DC] hover:bg-[#F5F5F0] text-xs font-medium text-[#0B1020] disabled:opacity-50"
                    >
                      Replace file
                    </button>
                    <button
                      type="button"
                      onClick={handleClearSelectedFile}
                      disabled={isExtracting}
                      className="p-1.5 rounded-lg text-[#525B6E] hover:text-[#C94545] hover:bg-white border border-transparent hover:border-[#E5E3DC] disabled:opacity-50"
                      aria-label="Clear selected file"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Post-Upload Pre-Extraction Preview (when results aren't open yet) */}
                {!draftData && (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                    <div className="lg:col-span-7">
                      {pdfInspection ? (
                        <Suspense
                          fallback={
                            <div className="h-64 rounded-xl border border-[#E5E3DC] bg-[#F5F5F0] flex items-center justify-center text-xs text-[#525B6E] gap-2">
                              <Loader2 className="w-4 h-4 animate-spin text-[#008A78]" />
                              Loading PDF preview viewer...
                            </div>
                          }
                        >
                          <PdfPreviewViewer inspection={pdfInspection} compact />
                        </Suspense>
                      ) : fileObjectUrl ? (
                        <div className="rounded-xl border border-[#E5E3DC] bg-[#F5F5F0] p-3 flex items-center justify-center max-h-[340px] overflow-hidden">
                          <img
                            src={fileObjectUrl}
                            alt={`Preview of ${selectedFile.name}`}
                            className="max-h-[310px] w-auto object-contain rounded shadow-sm"
                          />
                        </div>
                      ) : null}
                    </div>
                    <div className="lg:col-span-5 rounded-xl border border-[#E5E3DC] bg-[#F5F5F0]/50 p-4 space-y-3">
                      <div className="flex items-center gap-2 text-xs font-semibold text-[#0B1020]">
                        <Zap className="w-4 h-4 text-[#008A78]" />
                        <span>Ready for Structured Extraction</span>
                      </div>
                      <p className="text-xs text-[#525B6E] leading-relaxed">
                        {pdfInspection?.hasEmbeddedText
                          ? 'Embedded PDF text was extracted locally in the Web Worker. Only the structured text stream will be sent to Gemini, avoiding heavy binary uploads.'
                          : pdfInspection
                            ? 'This PDF appears to be scanned (no embedded text layer). Page 1 will be rendered to a balanced JPEG for Gemini Vision.'
                            : 'Oversized camera or mobile photos are automatically downscaled to 1800px max dimension before sending to Gemini.'}
                      </p>
                      <button
                        type="button"
                        onClick={() => void handleExtractWithGemini()}
                        disabled={isExtracting || pdfInspecting}
                        className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0B1020] hover:bg-[#151B2D] disabled:opacity-60 text-white text-sm font-medium transition-colors"
                      >
                        {isExtracting ? (
                          <Loader2 className="w-4 h-4 animate-spin text-[#00C6AE]" />
                        ) : (
                          <Sparkles className="w-4 h-4 text-[#9C8CF5]" />
                        )}
                        <span>{isExtracting ? 'Extracting...' : 'Extract Data'}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Mode 2: Paste Text */}
        {inputMode === 'paste' && (
          <div className="space-y-2">
            <label htmlFor="paste-invoice-text" className="block text-xs font-medium text-[#0B1020]">
              Invoice or Receipt Raw Text
            </label>
            <textarea
              id="paste-invoice-text"
              rows={6}
              value={pastedText}
              onChange={(e) => setPastedText(e.target.value)}
              placeholder="Paste vendor name, invoice number, dates, line items, tax, and totals..."
              className="w-full rounded-lg border border-[#E5E3DC] bg-[#F5F5F0]/50 focus:bg-white focus:border-[#008A78] p-3.5 text-xs font-mono text-[#0B1020] placeholder:text-[#525B6E]"
            />
          </div>
        )}

        {/* Mode 3: Sample Selector */}
        {inputMode === 'sample' && (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
            <div className="md:col-span-8 space-y-1.5">
              <label htmlFor="sample-select" className="block text-xs font-medium text-[#0B1020]">
                Select Ground-Truth Sample Document (15 available)
              </label>
              <select
                id="sample-select"
                value={chosenSampleId}
                onChange={(e) => {
                  setChosenSampleId(e.target.value);
                  const next = SAMPLE_DOCUMENTS.find((s) => s.id === e.target.value);
                  if (next) {
                    setPreviewText(next.rawText);
                    setPreviewFileName(`${next.code} — ${next.title}`);
                    setPreviewMimeType('text/plain');
                    setActivePdfForPreview(null);
                  }
                }}
                className="w-full h-10 px-3 rounded-lg border border-[#E5E3DC] bg-white text-sm text-[#0B1020]"
              >
                {SAMPLE_DOCUMENTS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code} — {s.title} ({s.expectedStatus.replace(/_/g, ' ')})
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-4 text-xs text-[#525B6E] pb-2">
              {activeSample.category} · Expected:{' '}
              <span className="font-medium text-[#0B1020]">
                {activeSample.expectedStatus.replace(/_/g, ' ')}
              </span>
            </div>
          </div>
        )}

        {/* Primary Action Row */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[#E5E3DC]">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void handleExtractWithGemini()}
              disabled={isExtracting || pdfInspecting}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0B1020] hover:bg-[#151B2D] disabled:opacity-60 text-white text-sm font-medium transition-colors whitespace-nowrap"
            >
              {isExtracting ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#00C6AE]" aria-hidden="true" />
              ) : (
                <Sparkles className="w-4 h-4 text-[#9C8CF5]" aria-hidden="true" />
              )}
              <span>{isExtracting ? 'Extracting...' : 'Extract Data'}</span>
            </button>

            {inputMode === 'sample' && (
              <button
                type="button"
                onClick={handleRunSampleOffline}
                disabled={isExtracting}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white hover:bg-[#F5F5F0] border border-[#E5E3DC] text-[#0B1020] text-sm font-medium transition-colors whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5 text-[#008A78]" aria-hidden="true" />
                <span>Validate Sample Offline</span>
              </button>
            )}
          </div>

          {/* Honest Measured Timings Bar */}
          {lastTimings && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono tabular-nums text-[#525B6E]">
              <span className="inline-flex items-center gap-1.5 text-[#0B1020] font-medium">
                <Clock className="w-3.5 h-3.5 text-[#008A78]" />
                Local: {lastTimings.localMs} ms{lastTimings.pdfCacheHit ? ' (cached)' : ''}
              </span>
              <span>
                AI: <strong className="text-[#0B1020]">{lastTimings.aiMs} ms</strong>
              </span>
              <span>
                Validation: <strong className="text-[#0B1020]">{lastTimings.validationMs} ms</strong>
              </span>
              <span className="text-[#008A78]">
                {payloadLabel} ({formatBytes(lastTimings.payloadBytes)})
              </span>
            </div>
          )}
        </div>

        {/* Real 6-Stage Extraction Progress (No Fake Percentages) */}
        {showPipeline && (
          <ol
            className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 pt-3 border-t border-[#E5E3DC]"
            aria-label="Extraction progress stages"
          >
            {stageList.map((stage) => {
              const status = stages[stage.key];
              return (
                <li
                  key={stage.key}
                  className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border text-[11.5px] transition-colors ${
                    status === 'done'
                      ? 'bg-[#EFFAF6] border-[#BCE8D9] text-[#007365] font-medium'
                      : status === 'active'
                        ? 'bg-[#F3F1FE] border-[#CFC6FA] text-[#5B4CC4] font-semibold'
                        : status === 'error'
                          ? 'bg-[#FDF3F2] border-[#F2C6C2] text-[#9B2C26] font-medium'
                          : 'bg-[#F5F5F0]/60 border-[#E5E3DC] text-[#525B6E]'
                  }`}
                >
                  {status === 'done' ? (
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-[#008A78]" aria-hidden="true" />
                  ) : status === 'active' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0 text-[#6A5BD6]" aria-hidden="true" />
                  ) : status === 'error' ? (
                    <AlertCircle className="w-3.5 h-3.5 shrink-0 text-[#C94545]" aria-hidden="true" />
                  ) : (
                    <span className="w-2 h-2 rounded-full bg-[#CBD5E1] shrink-0" aria-hidden="true" />
                  )}
                  <span className="truncate">{stage.label}</span>
                </li>
              );
            })}
          </ol>
        )}

        {/* Clean Error / Quota Banner */}
        {errorBanner && (
          <div
            role="alert"
            className="rounded-lg border border-[#F2C6C2] bg-[#FDF3F2] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm"
          >
            <div className="flex items-start gap-2.5 text-[#9B2C26]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-medium">
                  {errorBanner.code === 'QUOTA_EXHAUSTED'
                    ? 'Gemini API Quota Limit Reached'
                    : errorBanner.code === 'GEMINI_NOT_CONFIGURED'
                      ? 'Gemini Service Not Configured'
                      : 'Extraction Notice'}
                </p>
                <p className="text-xs mt-0.5 text-[#7F2925]">{errorBanner.message}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setInputMode('sample');
                handleRunSampleOffline();
              }}
              className="px-3 py-1.5 rounded-md bg-white border border-[#E5E3DC] text-xs font-medium text-[#0B1020] hover:bg-[#F5F5F0] whitespace-nowrap shrink-0"
            >
              Use Offline Validation
            </button>
          </div>
        )}
      </section>

      {/* Side-by-Side Document Preview & Structured Editable Extraction Workspace */}
      {draftData && liveValidation ? (
        <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left Pane: Original PDF / Document Preview & Raw JSON */}
          <div className="xl:col-span-5 xl:sticky xl:top-20 space-y-3">
            <div className="bg-white border border-[#E5E3DC] rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-[#E5E3DC] flex items-center justify-between gap-2">
                <div className="inline-flex items-center p-0.5 bg-[#F5F5F0] rounded-md border border-[#E5E3DC]">
                  <button
                    type="button"
                    onClick={() => setPreviewTab('document')}
                    className={`px-2.5 py-1 text-xs font-medium rounded-sm transition-colors ${
                      previewTab === 'document'
                        ? 'bg-white text-[#0B1020] shadow-2xs'
                        : 'text-[#525B6E] hover:text-[#0B1020]'
                    }`}
                  >
                    Document Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewTab('json')}
                    className={`px-2.5 py-1 text-xs font-medium rounded-sm transition-colors inline-flex items-center gap-1 ${
                      previewTab === 'json'
                        ? 'bg-white text-[#0B1020] shadow-2xs'
                        : 'text-[#525B6E] hover:text-[#0B1020]'
                    }`}
                  >
                    <Code2 className="w-3 h-3" />
                    JSON Output
                  </button>
                </div>

                {previewTab === 'json' && (
                  <button
                    type="button"
                    onClick={() => void handleCopyJson()}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#008A78] hover:underline"
                  >
                    {copiedJson ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedJson ? 'Copied' : 'Copy JSON'}</span>
                  </button>
                )}
              </div>

              <div className="p-4">
                {previewTab === 'document' ? (
                  activePdfForPreview && previewMimeType === 'application/pdf' ? (
                    <Suspense
                      fallback={
                        <div className="h-72 flex items-center justify-center text-xs text-[#525B6E] gap-2">
                          <Loader2 className="w-4 h-4 animate-spin text-[#008A78]" />
                          Loading interactive PDF viewer...
                        </div>
                      }
                    >
                      <PdfPreviewViewer inspection={activePdfForPreview} />
                    </Suspense>
                  ) : (
                    <DocumentPaperPreview
                      fileName={previewFileName}
                      mimeType={previewMimeType}
                      objectUrl={inputMode === 'upload' ? fileObjectUrl : null}
                      rawText={previewText}
                    />
                  )
                ) : (
                  <pre className="p-4 rounded-lg bg-[#0B1020] text-[#E2E8F0] text-[12px] font-mono leading-relaxed overflow-auto max-h-[540px]">
                    {JSON.stringify({ data: draftData, validation: liveValidation }, null, 2)}
                  </pre>
                )}
              </div>
            </div>
          </div>

          {/* Right Pane: Structured Editable Form & Live Validation */}
          <div className="xl:col-span-7 bg-white border border-[#E5E3DC] rounded-xl overflow-hidden">
            {/* Header & Export Toolbar */}
            <div className="px-5 py-4 border-b border-[#E5E3DC] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <h3 className="font-display text-base font-semibold text-[#0B1020]">
                  Extracted Financial Data
                </h3>
                <span aria-hidden="true" className="text-[#CBD5E1]">
                  ·
                </span>
                <StatusIndicator status={liveValidation.status} />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleSaveCorrections}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#008A78] hover:bg-[#007365] text-white text-xs font-medium transition-colors whitespace-nowrap"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{hasUnsavedChanges ? 'Save Corrections*' : 'Save Corrections'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadJson}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E3DC] hover:bg-[#F5F5F0] text-xs font-medium text-[#0B1020] whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5 text-[#525B6E]" />
                  <span>JSON</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadCsv}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E3DC] hover:bg-[#F5F5F0] text-xs font-medium text-[#0B1020] whitespace-nowrap"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-[#525B6E]" />
                  <span>CSV</span>
                </button>
              </div>
            </div>

            {saveFeedback && (
              <div className="px-5 py-2.5 bg-[#EFFAF6] border-b border-[#BCE8D9] text-xs font-medium text-[#007365] flex items-center justify-between">
                <span>{saveFeedback}</span>
                {activeDocId && (
                  <button
                    type="button"
                    onClick={() => openDocumentInPage(activeDocId, 'reports')}
                    className="underline hover:text-[#0B1020]"
                  >
                    View full validation report
                  </button>
                )}
              </div>
            )}

            <div className="p-5 sm:p-6 divide-y divide-[#E5E3DC] space-y-6">
              {/* Document Type Selector */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-medium text-[#525B6E] block">
                    Document Classification
                  </span>
                  <span className="text-xs text-[#525B6E]">
                    {isReceipt
                      ? 'Receipt mode: invoice-only fields (due date, PO number) are omitted.'
                      : 'Invoice mode: tracks invoice reference, payment due date, and PO reference.'}
                  </span>
                </div>
                <div className="inline-flex p-0.5 bg-[#F5F5F0] rounded-lg border border-[#E5E3DC]">
                  {(['invoice', 'receipt'] as const).map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => handleDocumentTypeChange(type)}
                      className={`px-3 py-1 text-xs font-medium rounded-md capitalize transition-colors ${
                        draftData.documentType === type
                          ? 'bg-white text-[#0B1020] shadow-2xs'
                          : 'text-[#525B6E] hover:text-[#0B1020]'
                      }`}
                    >
                      {type}
                    </button>
                  ))}
                </div>
              </div>

              {/* 1. Vendor Information */}
              <div className="pt-6 space-y-3">
                <h4 className="font-display text-sm font-semibold text-[#0B1020]">
                  1. Vendor Information
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="flex items-center justify-between text-xs text-[#525B6E] mb-1">
                      <span>Vendor Name</span>
                      {!draftData.vendor.name && (
                        <span className="text-[11px] font-medium text-[#A96B11]">Missing</span>
                      )}
                    </label>
                    <input
                      type="text"
                      value={draftData.vendor.name ?? ''}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          vendor: { ...p.vendor, name: e.target.value || null },
                        }))
                      }
                      placeholder="Missing vendor name"
                      className={`w-full h-9 px-3 rounded-lg border text-sm text-[#0B1020] focus:border-[#008A78] ${
                        !draftData.vendor.name ? 'border-[#E9B568]' : 'border-[#E5E3DC]'
                      }`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#525B6E] mb-1">Tax ID / GSTIN</label>
                    <input
                      type="text"
                      value={draftData.vendor.taxId ?? ''}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          vendor: { ...p.vendor, taxId: e.target.value || null },
                        }))
                      }
                      placeholder="Not specified"
                      className="w-full h-9 px-3 rounded-lg border border-[#E5E3DC] text-sm font-mono text-[#0B1020] focus:border-[#008A78]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#525B6E] mb-1">Vendor Email</label>
                    <input
                      type="email"
                      value={draftData.vendor.email ?? ''}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          vendor: { ...p.vendor, email: e.target.value || null },
                        }))
                      }
                      placeholder="Not specified"
                      className="w-full h-9 px-3 rounded-lg border border-[#E5E3DC] text-sm text-[#0B1020] focus:border-[#008A78]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#525B6E] mb-1">Vendor Phone</label>
                    <input
                      type="text"
                      value={draftData.vendor.phone ?? ''}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          vendor: { ...p.vendor, phone: e.target.value || null },
                        }))
                      }
                      placeholder="Not specified"
                      className="w-full h-9 px-3 rounded-lg border border-[#E5E3DC] text-sm font-mono text-[#0B1020] focus:border-[#008A78]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs text-[#525B6E] mb-1">Vendor Address</label>
                    <input
                      type="text"
                      value={draftData.vendor.address ?? ''}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          vendor: { ...p.vendor, address: e.target.value || null },
                        }))
                      }
                      placeholder="Not specified"
                      className="w-full h-9 px-3 rounded-lg border border-[#E5E3DC] text-sm text-[#0B1020] focus:border-[#008A78]"
                    />
                  </div>
                </div>
              </div>

              {/* 2. Invoice / Receipt Information */}
              <div className="pt-6 space-y-3">
                <h4 className="font-display text-sm font-semibold text-[#0B1020]">
                  2. {isReceipt ? 'Receipt Information' : 'Invoice Information'}
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div>
                    <label className="flex items-center justify-between text-xs text-[#525B6E] mb-1">
                      <span>{isReceipt ? 'Receipt Number (optional)' : 'Invoice Number'}</span>
                      {!isReceipt && !draftData.documentInfo.documentNumber && (
                        <span className="text-[11px] font-medium text-[#A96B11]">Missing</span>
                      )}
                    </label>
                    <input
                      type="text"
                      value={draftData.documentInfo.documentNumber ?? ''}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          documentInfo: { ...p.documentInfo, documentNumber: e.target.value || null },
                        }))
                      }
                      placeholder={isReceipt ? 'Optional' : 'Missing'}
                      className={`w-full h-9 px-3 rounded-lg border text-sm font-mono text-[#0B1020] focus:border-[#008A78] ${
                        !isReceipt && !draftData.documentInfo.documentNumber
                          ? 'border-[#E9B568]'
                          : 'border-[#E5E3DC]'
                      }`}
                    />
                  </div>
                  <div>
                    <label className="flex items-center justify-between text-xs text-[#525B6E] mb-1">
                      <span>{isReceipt ? 'Transaction Date' : 'Issue Date'}</span>
                      {!draftData.documentInfo.issueDate && (
                        <span className="text-[11px] font-medium text-[#A96B11]">Missing</span>
                      )}
                    </label>
                    <input
                      type="text"
                      value={draftData.documentInfo.issueDate ?? ''}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          documentInfo: { ...p.documentInfo, issueDate: e.target.value || null },
                        }))
                      }
                      placeholder="YYYY-MM-DD"
                      className={`w-full h-9 px-3 rounded-lg border text-sm font-mono text-[#0B1020] focus:border-[#008A78] ${
                        !draftData.documentInfo.issueDate ? 'border-[#E9B568]' : 'border-[#E5E3DC]'
                      }`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#525B6E] mb-1">Currency</label>
                    <input
                      type="text"
                      value={draftData.documentInfo.currency ?? ''}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          documentInfo: {
                            ...p.documentInfo,
                            currency: e.target.value ? e.target.value.toUpperCase() : null,
                          },
                        }))
                      }
                      placeholder="INR / USD"
                      className="w-full h-9 px-3 rounded-lg border border-[#E5E3DC] text-sm font-mono uppercase text-[#0B1020] focus:border-[#008A78]"
                    />
                  </div>

                  {!isReceipt && (
                    <>
                      <div>
                        <label className="block text-xs text-[#525B6E] mb-1">Due Date</label>
                        <input
                          type="text"
                          value={draftData.documentInfo.dueDate ?? ''}
                          onChange={(e) =>
                            updateDraft((p) => ({
                              ...p,
                              documentInfo: { ...p.documentInfo, dueDate: e.target.value || null },
                            }))
                          }
                          placeholder="YYYY-MM-DD"
                          className="w-full h-9 px-3 rounded-lg border border-[#E5E3DC] text-sm font-mono text-[#0B1020] focus:border-[#008A78]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-[#525B6E] mb-1">PO Number</label>
                        <input
                          type="text"
                          value={draftData.documentInfo.poNumber ?? ''}
                          onChange={(e) =>
                            updateDraft((p) => ({
                              ...p,
                              documentInfo: { ...p.documentInfo, poNumber: e.target.value || null },
                            }))
                          }
                          placeholder="Optional"
                          className="w-full h-9 px-3 rounded-lg border border-[#E5E3DC] text-sm font-mono text-[#0B1020] focus:border-[#008A78]"
                        />
                      </div>
                    </>
                  )}

                  <div>
                    <label className="block text-xs text-[#525B6E] mb-1">Payment Method</label>
                    <input
                      type="text"
                      value={draftData.documentInfo.paymentMethod ?? ''}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          documentInfo: { ...p.documentInfo, paymentMethod: e.target.value || null },
                        }))
                      }
                      placeholder="UPI / Card / NEFT"
                      className="w-full h-9 px-3 rounded-lg border border-[#E5E3DC] text-sm text-[#0B1020] focus:border-[#008A78]"
                    />
                  </div>
                </div>
              </div>

              {/* 3. Line Items */}
              <div className="pt-6 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-display text-sm font-semibold text-[#0B1020]">
                    3. Line Items ({draftData.lineItems.length})
                  </h4>
                  <button
                    type="button"
                    onClick={handleAddLineItem}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#008A78] hover:underline"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add line item</span>
                  </button>
                </div>

                {draftData.lineItems.length === 0 ? (
                  <p className="text-xs text-[#525B6E] py-3">
                    No itemized line items present. Click “Add line item” to enter line breakdown.
                  </p>
                ) : (
                  <div className="overflow-x-auto border border-[#E5E3DC] rounded-lg">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-[#F5F5F0] border-b border-[#E5E3DC] text-[11px] font-medium text-[#525B6E]">
                          <th className="py-2 px-3">Description</th>
                          <th className="py-2 px-2 w-20 text-right">Qty</th>
                          <th className="py-2 px-2 w-28 text-right">Unit Price</th>
                          <th className="py-2 px-2 w-28 text-right">Amount</th>
                          <th className="py-2 px-2 w-10" aria-label="Remove" />
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5E3DC]">
                        {draftData.lineItems.map((item) => (
                          <tr key={item.id}>
                            <td className="p-2">
                              <input
                                type="text"
                                value={item.description}
                                onChange={(e) =>
                                  handleLineItemChange(item.id, 'description', e.target.value)
                                }
                                placeholder="Item description"
                                className="w-full h-8 px-2 rounded border border-transparent hover:border-[#E5E3DC] focus:border-[#008A78] text-xs text-[#0B1020]"
                              />
                            </td>
                            <td className="p-2">
                              <input
                                type="number"
                                step="any"
                                value={item.quantity ?? ''}
                                onChange={(e) =>
                                  handleLineItemChange(item.id, 'quantity', e.target.value)
                                }
                                placeholder="—"
                                className="w-full h-8 px-2 text-right font-mono tabular-nums rounded border border-transparent hover:border-[#E5E3DC] focus:border-[#008A78] text-xs"
                              />
                            </td>
                            <td className="p-2">
                              <input
                                type="number"
                                step="0.01"
                                value={item.unitPrice ?? ''}
                                onChange={(e) =>
                                  handleLineItemChange(item.id, 'unitPrice', e.target.value)
                                }
                                placeholder="—"
                                className="w-full h-8 px-2 text-right font-mono tabular-nums rounded border border-transparent hover:border-[#E5E3DC] focus:border-[#008A78] text-xs"
                              />
                            </td>
                            <td className="p-2">
                              <input
                                type="number"
                                step="0.01"
                                value={item.amount ?? ''}
                                onChange={(e) =>
                                  handleLineItemChange(item.id, 'amount', e.target.value)
                                }
                                placeholder="—"
                                className="w-full h-8 px-2 text-right font-mono tabular-nums font-medium rounded border border-transparent hover:border-[#E5E3DC] focus:border-[#008A78] text-xs"
                              />
                            </td>
                            <td className="p-2 text-center">
                              <button
                                type="button"
                                onClick={() => handleRemoveLineItem(item.id)}
                                className="p-1 text-[#525B6E] hover:text-[#C94545] rounded"
                                aria-label="Remove line item"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* 4. Financial Summary */}
              <div className="pt-6 space-y-3">
                <h4 className="font-display text-sm font-semibold text-[#0B1020]">
                  4. Financial Summary (Subtotal, Tax, Discount & Grand Total)
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  <div>
                    <label className="flex items-center justify-between text-xs text-[#525B6E] mb-1">
                      <span>Subtotal</span>
                      {draftData.financials.subtotal === null && (
                        <span className="text-[11px] font-medium text-[#A96B11]">Missing</span>
                      )}
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={draftData.financials.subtotal ?? ''}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          financials: { ...p.financials, subtotal: parseOptionalNumber(e.target.value) },
                        }))
                      }
                      placeholder="Missing"
                      className={`w-full h-9 px-3 rounded-lg border text-sm font-mono tabular-nums text-[#0B1020] focus:border-[#008A78] ${
                        draftData.financials.subtotal === null ? 'border-[#E9B568]' : 'border-[#E5E3DC]'
                      }`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#525B6E] mb-1">Tax Rate (%)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={draftData.financials.taxRate ?? ''}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          financials: { ...p.financials, taxRate: parseOptionalNumber(e.target.value) },
                        }))
                      }
                      placeholder="—"
                      className="w-full h-9 px-3 rounded-lg border border-[#E5E3DC] text-sm font-mono tabular-nums text-[#0B1020] focus:border-[#008A78]"
                    />
                  </div>
                  <div>
                    <label className="flex items-center justify-between text-xs text-[#525B6E] mb-1">
                      <span>Tax Amount</span>
                      {draftData.financials.taxRate !== null &&
                        draftData.financials.taxRate > 0 &&
                        draftData.financials.taxAmount === null && (
                          <span className="text-[11px] font-medium text-[#A96B11]">Missing</span>
                        )}
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={draftData.financials.taxAmount ?? ''}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          financials: { ...p.financials, taxAmount: parseOptionalNumber(e.target.value) },
                        }))
                      }
                      placeholder="Missing"
                      className={`w-full h-9 px-3 rounded-lg border text-sm font-mono tabular-nums text-[#0B1020] focus:border-[#008A78] ${
                        draftData.financials.taxRate !== null &&
                        draftData.financials.taxRate > 0 &&
                        draftData.financials.taxAmount === null
                          ? 'border-[#E9B568]'
                          : 'border-[#E5E3DC]'
                      }`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#525B6E] mb-1">Discount</label>
                    <input
                      type="number"
                      step="0.01"
                      value={draftData.financials.discountAmount ?? ''}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          financials: {
                            ...p.financials,
                            discountAmount: parseOptionalNumber(e.target.value),
                          },
                        }))
                      }
                      placeholder="None"
                      className="w-full h-9 px-3 rounded-lg border border-[#E5E3DC] text-sm font-mono tabular-nums text-[#0B1020] focus:border-[#008A78]"
                    />
                  </div>
                  <div>
                    <label className="flex items-center justify-between text-xs font-medium text-[#0B1020] mb-1">
                      <span>Grand Total</span>
                      {draftData.financials.grandTotal === null && (
                        <span className="text-[11px] font-medium text-[#C94545]">Missing</span>
                      )}
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={draftData.financials.grandTotal ?? ''}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          financials: {
                            ...p.financials,
                            grandTotal: parseOptionalNumber(e.target.value),
                          },
                        }))
                      }
                      placeholder="Missing"
                      className={`w-full h-9 px-3 rounded-lg border bg-[#F5F5F0]/60 text-sm font-mono font-semibold tabular-nums text-[#0B1020] focus:bg-white focus:border-[#008A78] ${
                        draftData.financials.grandTotal === null
                          ? 'border-[#EF7777]'
                          : 'border-[#008A78]/50'
                      }`}
                    />
                  </div>
                </div>

                {/* Live Computed Reference */}
                <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-[#525B6E] font-mono tabular-nums pt-1">
                  <span>
                    Computed Subtotal:{' '}
                    <strong className="text-[#0B1020]">
                      {formatMoney(liveValidation.computedSubtotal, draftData.documentInfo.currency)}
                    </strong>
                  </span>
                  <span>
                    Computed Grand Total:{' '}
                    <strong className="text-[#0B1020]">
                      {formatMoney(
                        liveValidation.computedGrandTotal,
                        draftData.documentInfo.currency,
                      )}
                    </strong>
                  </span>
                  <span>
                    Tolerance: ±{formatMoney(settings.tolerance, draftData.documentInfo.currency)}
                  </span>
                </div>
              </div>

              {/* Field Confidence (only shown when genuinely provided by Gemini) */}
              {draftData.fieldConfidence && Object.keys(draftData.fieldConfidence).length > 0 && (
                <div className="pt-6 space-y-2.5">
                  <h4 className="font-display text-sm font-semibold text-[#0B1020]">
                    Extraction Field Confidence
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    {Object.entries(draftData.fieldConfidence).map(([field, score]) => {
                      const pct = Math.round((score ?? 0) * 100);
                      const isLow = pct < 78;
                      return (
                        <div
                          key={field}
                          className="flex items-center justify-between py-1.5 px-3 rounded-lg bg-[#F5F5F0] font-mono tabular-nums"
                        >
                          <span className="text-[#0B1020] truncate">{field}</span>
                          <span
                            className={`font-semibold ${
                              isLow ? 'text-[#A96B11]' : 'text-[#008A78]'
                            }`}
                          >
                            {pct}%
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 5. Live Deterministic Validation Results */}
              <div className="pt-6 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-display text-sm font-semibold text-[#0B1020]">
                    5. Validation Results
                  </h4>
                  <div className="text-xs font-mono tabular-nums text-[#525B6E]">
                    {liveValidation.passedCount} passed · {liveValidation.failedCount} failed ·{' '}
                    {liveValidation.warningCount} warning
                  </div>
                </div>

                <ul className="divide-y divide-[#E5E3DC] border border-[#E5E3DC] rounded-lg">
                  {liveValidation.checks.map((check) => (
                    <li
                      key={check.id}
                      className="px-3.5 py-2.5 flex items-start justify-between gap-3 text-xs"
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        {check.status === 'pass' ? (
                          <CheckCircle2 className="w-4 h-4 text-[#008A78] shrink-0 mt-0.5" />
                        ) : check.status === 'fail' ? (
                          <AlertCircle className="w-4 h-4 text-[#C94545] shrink-0 mt-0.5" />
                        ) : (
                          <AlertTriangle className="w-4 h-4 text-[#A96B11] shrink-0 mt-0.5" />
                        )}
                        <div className="min-w-0">
                          <div className="font-medium text-[#0B1020]">{check.label}</div>
                          <p className="text-[#525B6E] mt-0.5">{check.message}</p>
                        </div>
                      </div>
                      {(check.expected || check.actual) && (
                        <div className="text-right font-mono tabular-nums shrink-0 text-[11px] text-[#525B6E]">
                          {check.expected && <div>Exp: {check.expected}</div>}
                          {check.actual && <div>Act: {check.actual}</div>}
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>
      ) : (
        <section className="bg-white border border-[#E5E3DC] rounded-xl p-10 text-center space-y-3">
          <MiniDocumentStack3D />
          <h3 className="font-display text-base font-semibold text-[#0B1020]">
            Ready to extract and validate
          </h3>
          <p className="text-sm text-[#525B6E] max-w-md mx-auto">
            Upload a PDF or image, paste raw invoice text, or select one of the 15 samples above to
            inspect the side-by-side preview, editable financial fields, fixed schema contract, and
            deterministic math verification.
          </p>
        </section>
      )}
    </div>
  );
}
