import * as pdfjsLib from 'pdfjs-dist';
import type { PDFDocumentLoadingTask, PDFDocumentProxy, RenderTask } from 'pdfjs-dist';

// Configure Web Worker once so PDF parsing runs off the main UI thread
let workerInitialized = false;
function ensurePdfWorker(): void {
  if (workerInitialized) return;
  pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/build/pdf.worker.min.mjs',
    import.meta.url,
  ).toString();
  workerInitialized = true;
}

export interface PdfInspectionResult {
  sessionKey: string;
  fileName: string;
  fileSizeBytes: number;
  pageCount: number;
  extractedText: string;
  extractedCharCount: number;
  hasEmbeddedText: boolean;
  inspectMs: number;
  textExtractMs: number;
  totalLocalMs: number;
  fromCache: boolean;
}

interface CachedPdfSession {
  key: string;
  loadingTask: PDFDocumentLoadingTask;
  pdfDoc: PDFDocumentProxy;
  result: Omit<PdfInspectionResult, 'fromCache'>;
  thumbnails: Map<number, string>;
  lastAccessedAt: number;
}

const MAX_CACHED_PDFS = 3;
const MAX_TEXT_PAGES = 12;
const MIN_EMBEDDED_TEXT_CHARS = 45;

const sessionCache = new Map<string, CachedPdfSession>();
const activeRenderTasks = new WeakMap<HTMLCanvasElement, RenderTask>();

export function getPdfSessionKey(file: File): string {
  return `${file.name}:${file.size}:${file.lastModified}`;
}

function evictOldSessions(keepKey?: string): void {
  if (sessionCache.size <= MAX_CACHED_PDFS) return;
  const entries = Array.from(sessionCache.values()).sort(
    (a, b) => a.lastAccessedAt - b.lastAccessedAt,
  );
  while (sessionCache.size > MAX_CACHED_PDFS && entries.length > 0) {
    const oldest = entries.shift();
    if (!oldest || oldest.key === keepKey) continue;
    sessionCache.delete(oldest.key);
    void oldest.loadingTask.destroy();
  }
}

export function releasePdfSession(sessionKey: string | null): void {
  if (!sessionKey) return;
  const session = sessionCache.get(sessionKey);
  if (session) {
    sessionCache.delete(sessionKey);
    void session.loadingTask.destroy();
  }
}

export function releaseAllPdfSessions(): void {
  for (const session of sessionCache.values()) {
    void session.loadingTask.destroy();
  }
  sessionCache.clear();
}

interface PositionedTextItem {
  str: string;
  x: number;
  y: number;
}

/**
 * Reconstructs visual table lines from PDF text items by grouping matching Y baselines
 * so vendor headers, line-item columns, and totals remain structured for Gemini.
 */
function reconstructPageText(items: Array<Record<string, unknown>>): string {
  const positioned: PositionedTextItem[] = [];
  for (const item of items) {
    const str = typeof item.str === 'string' ? item.str.trim() : '';
    if (!str) continue;
    const transform = Array.isArray(item.transform) ? item.transform : null;
    const x = transform && typeof transform[4] === 'number' ? transform[4] : 0;
    const y = transform && typeof transform[5] === 'number' ? transform[5] : 0;
    positioned.push({ str, x, y });
  }

  if (positioned.length === 0) return '';

  // Sort top-to-bottom (higher Y first in PDF coordinates), then left-to-right
  positioned.sort((a, b) => {
    if (Math.abs(a.y - b.y) > 3.5) return b.y - a.y;
    return a.x - b.x;
  });

  const lines: string[] = [];
  let currentLine: string[] = [];
  let currentY: number | null = null;

  for (const token of positioned) {
    if (currentY === null || Math.abs(token.y - currentY) <= 3.5) {
      currentLine.push(token.str);
      if (currentY === null) currentY = token.y;
    } else {
      lines.push(currentLine.join('  '));
      currentLine = [token.str];
      currentY = token.y;
    }
  }
  if (currentLine.length > 0) {
    lines.push(currentLine.join('  '));
  }

  return lines.join('\n');
}

/**
 * Parses a PDF inside a Web Worker, extracts embedded text directly (fast path),
 * and caches the document handle for instant page navigation and thumbnails.
 */
export async function inspectAndExtractPdf(file: File): Promise<PdfInspectionResult> {
  ensurePdfWorker();
  const key = getPdfSessionKey(file);

  const cached = sessionCache.get(key);
  if (cached) {
    cached.lastAccessedAt = Date.now();
    return {
      ...cached.result,
      fromCache: true,
    };
  }

  const t0 = performance.now();
  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(buffer),
    useSystemFonts: true,
  });

  const pdfDoc = await loadingTask.promise;
  const tInspectDone = performance.now();

  const pagesToRead = Math.min(pdfDoc.numPages, MAX_TEXT_PAGES);
  const pageTexts: string[] = [];

  for (let p = 1; p <= pagesToRead; p += 1) {
    const page = await pdfDoc.getPage(p);
    const content = await page.getTextContent();
    const reconstructed = reconstructPageText(
      content.items as unknown as Array<Record<string, unknown>>,
    );
    if (reconstructed) {
      pageTexts.push(pagesToRead > 1 ? `--- Page ${p} ---\n${reconstructed}` : reconstructed);
    }
    page.cleanup();
  }

  const tTextDone = performance.now();
  const extractedText = pageTexts.join('\n\n').trim();
  const nonWsCount = extractedText.replace(/\s+/g, '').length;

  const result: Omit<PdfInspectionResult, 'fromCache'> = {
    sessionKey: key,
    fileName: file.name,
    fileSizeBytes: file.size,
    pageCount: pdfDoc.numPages,
    extractedText,
    extractedCharCount: extractedText.length,
    hasEmbeddedText: nonWsCount >= MIN_EMBEDDED_TEXT_CHARS,
    inspectMs: Math.max(1, Math.round(tInspectDone - t0)),
    textExtractMs: Math.max(1, Math.round(tTextDone - tInspectDone)),
    totalLocalMs: Math.max(1, Math.round(tTextDone - t0)),
  };

  sessionCache.set(key, {
    key,
    loadingTask,
    pdfDoc,
    result,
    thumbnails: new Map(),
    lastAccessedAt: Date.now(),
  });
  evictOldSessions(key);

  return {
    ...result,
    fromCache: false,
  };
}

/**
 * Renders ONLY the requested page onto the preview canvas with DPR cap & cancellation safety.
 */
export async function renderPdfPageToCanvas(
  sessionKey: string,
  pageNumber: number,
  canvas: HTMLCanvasElement,
  zoomScale = 1,
): Promise<{ width: number; height: number }> {
  const session = sessionCache.get(sessionKey);
  if (!session) {
    throw new Error('PDF session is no longer cached.');
  }
  session.lastAccessedAt = Date.now();

  const existingTask = activeRenderTasks.get(canvas);
  if (existingTask) {
    existingTask.cancel();
    activeRenderTasks.delete(canvas);
  }

  const clampedPage = Math.max(1, Math.min(pageNumber, session.pdfDoc.numPages));
  const page = await session.pdfDoc.getPage(clampedPage);

  const baseViewport = page.getViewport({ scale: 1 });
  const targetCssWidth = Math.min(540, Math.max(280, baseViewport.width)) * zoomScale;
  const cssScale = targetCssWidth / baseViewport.width;
  const dpr = Math.min(window.devicePixelRatio || 1, 1.75);

  const renderViewport = page.getViewport({ scale: cssScale * dpr });
  const cssViewport = page.getViewport({ scale: cssScale });

  canvas.width = Math.floor(renderViewport.width);
  canvas.height = Math.floor(renderViewport.height);
  canvas.style.width = `${Math.floor(cssViewport.width)}px`;
  canvas.style.height = `${Math.floor(cssViewport.height)}px`;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    page.cleanup();
    throw new Error('Canvas 2D context unavailable.');
  }

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const renderTask = page.render({
    canvasContext: ctx,
    canvas,
    viewport: renderViewport,
  });
  activeRenderTasks.set(canvas, renderTask);

  try {
    await renderTask.promise;
  } catch (err: unknown) {
    if (err && typeof err === 'object' && 'name' in err && err.name === 'RenderingCancelledException') {
      return { width: cssViewport.width, height: cssViewport.height };
    }
    throw err;
  } finally {
    if (activeRenderTasks.get(canvas) === renderTask) {
      activeRenderTasks.delete(canvas);
    }
    page.cleanup();
  }

  return { width: cssViewport.width, height: cssViewport.height };
}

/**
 * Generates and caches a lightweight low-res thumbnail for multipage PDF strip navigation.
 */
export async function getPdfPageThumbnail(
  sessionKey: string,
  pageNumber: number,
): Promise<string | null> {
  const session = sessionCache.get(sessionKey);
  if (!session) return null;

  const existing = session.thumbnails.get(pageNumber);
  if (existing) return existing;

  const page = await session.pdfDoc.getPage(pageNumber);
  const baseViewport = page.getViewport({ scale: 1 });
  const scale = Math.min(0.26, 110 / Math.max(baseViewport.width, 1));
  const viewport = page.getViewport({ scale });

  const offscreen = document.createElement('canvas');
  offscreen.width = Math.max(1, Math.floor(viewport.width));
  offscreen.height = Math.max(1, Math.floor(viewport.height));

  const ctx = offscreen.getContext('2d');
  if (!ctx) {
    page.cleanup();
    return null;
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, offscreen.width, offscreen.height);

  await page.render({
    canvasContext: ctx,
    canvas: offscreen,
    viewport,
  }).promise;

  const dataUrl = offscreen.toDataURL('image/jpeg', 0.72);
  session.thumbnails.set(pageNumber, dataUrl);
  page.cleanup();
  return dataUrl;
}

/**
 * For scanned image-only PDFs (no embedded text), renders the target page at a balanced
 * readable resolution (~1600px) as JPEG to avoid uploading bloated multi-MB raw PDF binaries.
 */
export async function renderScannedPdfPageForAi(
  sessionKey: string,
  pageNumber = 1,
): Promise<{ base64: string; mimeType: string; bytes: number }> {
  const session = sessionCache.get(sessionKey);
  if (!session) {
    throw new Error('PDF session is no longer available.');
  }

  const page = await session.pdfDoc.getPage(pageNumber);
  const base = page.getViewport({ scale: 1 });
  const scale = Math.min(2.0, 1650 / Math.max(base.width, 1));
  const viewport = page.getViewport({ scale });

  const offscreen = document.createElement('canvas');
  offscreen.width = Math.floor(viewport.width);
  offscreen.height = Math.floor(viewport.height);

  const ctx = offscreen.getContext('2d');
  if (!ctx) {
    page.cleanup();
    throw new Error('Canvas 2D context unavailable.');
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, offscreen.width, offscreen.height);

  await page.render({
    canvasContext: ctx,
    canvas: offscreen,
    viewport,
  }).promise;

  const dataUrl = offscreen.toDataURL('image/jpeg', 0.86);
  page.cleanup();

  const base64 = dataUrl.split(',')[1] ?? '';
  return {
    base64,
    mimeType: 'image/jpeg',
    bytes: Math.floor((base64.length * 3) / 4),
  };
}
