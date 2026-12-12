import { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  FileText,
  Loader2,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  getPdfPageThumbnail,
  renderPdfPageToCanvas,
  type PdfInspectionResult,
} from '../lib/pdfProcessor.ts';

interface PdfPreviewViewerProps {
  inspection: PdfInspectionResult;
  compact?: boolean;
}

const ZOOM_STEPS = [0.75, 1, 1.25, 1.5];

export default function PdfPreviewViewer({ inspection, compact = false }: PdfPreviewViewerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [zoomIdx, setZoomIdx] = useState(1); // 100%
  const [rendering, setRendering] = useState(false);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [showTextView, setShowTextView] = useState(false);
  const [thumbnails, setThumbnails] = useState<Record<number, string>>({});

  // Reset page when a new PDF is inspected
  useEffect(() => {
    setPageNumber(1);
    setZoomIdx(1);
    setShowTextView(false);
    setThumbnails({});
  }, [inspection.sessionKey]);

  // Render only the currently selected page
  useEffect(() => {
    if (showTextView || !canvasRef.current) return;
    let cancelled = false;
    setRendering(true);
    setRenderError(null);

    renderPdfPageToCanvas(
      inspection.sessionKey,
      pageNumber,
      canvasRef.current,
      ZOOM_STEPS[zoomIdx],
    )
      .then(() => {
        if (!cancelled) setRendering(false);
      })
      .catch(() => {
        if (!cancelled) {
          setRendering(false);
          setRenderError('Could not render this PDF page preview.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [inspection.sessionKey, pageNumber, showTextView, zoomIdx]);

  // Lazily generate lightweight thumbnails for multipage PDFs (capped to first 8 pages)
  useEffect(() => {
    if (inspection.pageCount <= 1 || showTextView) return;
    let cancelled = false;
    const maxThumbs = Math.min(inspection.pageCount, 8);

    const generateNext = async () => {
      for (let p = 1; p <= maxThumbs; p += 1) {
        if (cancelled) return;
        const url = await getPdfPageThumbnail(inspection.sessionKey, p);
        if (!cancelled && url) {
          setThumbnails((prev) => ({ ...prev, [p]: url }));
        }
        // Yield to main thread between thumbnails
        await new Promise((r) => window.setTimeout(r, 16));
      }
    };

    const timer = window.setTimeout(() => void generateNext(), 80);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [inspection.pageCount, inspection.sessionKey, showTextView]);

  const zoomPercent = Math.round(ZOOM_STEPS[zoomIdx] * 100);

  return (
    <div className="bg-white border border-[#E5E3DC] rounded-xl overflow-hidden">
      {/* Compact Viewer Toolbar */}
      <div className="px-3.5 py-2.5 bg-[#F5F5F0] border-b border-[#E5E3DC] flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-medium text-[#0B1020] truncate max-w-[180px]">
            {inspection.fileName}
          </span>
          <span className="text-[#525B6E] font-mono tabular-nums shrink-0">
            {inspection.pageCount} pg{inspection.pageCount === 1 ? '' : 's'}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {/* Page navigation */}
          {inspection.pageCount > 1 && !showTextView && (
            <div className="inline-flex items-center gap-1 mr-1 border-r border-[#D8D6CE] pr-2">
              <button
                type="button"
                disabled={pageNumber <= 1}
                onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
                className="p-1 rounded hover:bg-white disabled:opacity-40 text-[#0B1020]"
                aria-label="Previous PDF page"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="font-mono tabular-nums text-[11px] text-[#0B1020] min-w-[42px] text-center">
                {pageNumber} / {inspection.pageCount}
              </span>
              <button
                type="button"
                disabled={pageNumber >= inspection.pageCount}
                onClick={() => setPageNumber((p) => Math.min(inspection.pageCount, p + 1))}
                className="p-1 rounded hover:bg-white disabled:opacity-40 text-[#0B1020]"
                aria-label="Next PDF page"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Zoom controls */}
          {!showTextView && (
            <div className="inline-flex items-center gap-0.5 mr-1">
              <button
                type="button"
                disabled={zoomIdx <= 0}
                onClick={() => setZoomIdx((z) => Math.max(0, z - 1))}
                className="p-1 rounded hover:bg-white disabled:opacity-40 text-[#0B1020]"
                aria-label="Zoom out"
                title="Zoom out"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="font-mono tabular-nums text-[11px] text-[#525B6E] w-10 text-center">
                {zoomPercent}%
              </span>
              <button
                type="button"
                disabled={zoomIdx >= ZOOM_STEPS.length - 1}
                onClick={() => setZoomIdx((z) => Math.min(ZOOM_STEPS.length - 1, z + 1))}
                className="p-1 rounded hover:bg-white disabled:opacity-40 text-[#0B1020]"
                aria-label="Zoom in"
                title="Zoom in"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              {zoomIdx !== 1 && (
                <button
                  type="button"
                  onClick={() => setZoomIdx(1)}
                  className="p-1 rounded hover:bg-white text-[#525B6E]"
                  aria-label="Reset zoom"
                  title="Reset zoom"
                >
                  <RotateCcw className="w-3 h-3" />
                </button>
              )}
            </div>
          )}

          {/* Extracted text inspection toggle */}
          {inspection.hasEmbeddedText && (
            <button
              type="button"
              onClick={() => setShowTextView((v) => !v)}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-medium transition-colors whitespace-nowrap ${
                showTextView
                  ? 'bg-[#0B1020] text-white border-[#0B1020]'
                  : 'bg-white text-[#0B1020] border-[#E5E3DC] hover:bg-[#F5F5F0]'
              }`}
            >
              <FileText className="w-3 h-3" />
              <span>{showTextView ? 'Page View' : 'Extracted Text'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Canvas or Extracted Text Viewport */}
      {showTextView ? (
        <pre
          className={`p-4 text-[12px] font-mono leading-relaxed text-[#0B1020] whitespace-pre-wrap break-words overflow-auto bg-white ${
            compact ? 'max-h-[340px]' : 'max-h-[500px]'
          }`}
        >
          {inspection.extractedText}
        </pre>
      ) : (
        <div
          className={`relative bg-[#EDECE6] overflow-auto flex justify-center items-start p-4 ${
            compact ? 'min-h-[260px] max-h-[360px]' : 'min-h-[340px] max-h-[520px]'
          }`}
        >
          {rendering && (
            <div className="absolute inset-0 bg-[#EDECE6]/70 flex items-center justify-center z-10">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#0B1020] text-white text-xs font-medium shadow">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#00C6AE]" />
                <span>Rendering page {pageNumber}...</span>
              </div>
            </div>
          )}
          {renderError ? (
            <p className="text-xs text-[#C94545] py-10">{renderError}</p>
          ) : (
            <canvas
              ref={canvasRef}
              className="rounded shadow-md bg-white block"
              aria-label={`PDF page ${pageNumber} of ${inspection.pageCount}`}
            />
          )}
        </div>
      )}

      {/* Lightweight Multipage Thumbnail Strip */}
      {inspection.pageCount > 1 && !showTextView && (
        <div className="px-3 py-2.5 bg-[#F5F5F0] border-t border-[#E5E3DC] flex items-center gap-2 overflow-x-auto">
          {Array.from({ length: Math.min(inspection.pageCount, 8) }, (_, i) => i + 1).map((p) => {
            const thumb = thumbnails[p];
            const isSelected = p === pageNumber;
            return (
              <button
                key={p}
                type="button"
                onClick={() => setPageNumber(p)}
                className={`relative shrink-0 rounded-md overflow-hidden border transition-all ${
                  isSelected
                    ? 'border-[#008A78] ring-2 ring-[#00C6AE]/30'
                    : 'border-[#D8D6CE] hover:border-[#0B1020]'
                }`}
                aria-label={`Jump to page ${p}`}
              >
                {thumb ? (
                  <img
                    src={thumb}
                    alt={`Page ${p} thumbnail`}
                    className="w-12 h-16 object-cover bg-white block"
                  />
                ) : (
                  <div className="w-12 h-16 bg-white flex items-center justify-center text-[10px] font-mono text-[#525B6E]">
                    {p}
                  </div>
                )}
                <span className="absolute bottom-0 inset-x-0 bg-[#0B1020]/75 text-white text-[9px] font-mono text-center py-0.5">
                  p.{p}
                </span>
              </button>
            );
          })}
          {inspection.pageCount > 8 && (
            <span className="text-[11px] text-[#525B6E] font-mono shrink-0 px-2">
              +{inspection.pageCount - 8} more
            </span>
          )}
        </div>
      )}

      {/* Honest Local PDF Readiness Footer */}
      <div className="px-3.5 py-2 bg-white border-t border-[#E5E3DC] flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
        <span className={inspection.hasEmbeddedText ? 'text-[#008A78] font-medium' : 'text-[#A96B11] font-medium'}>
          {inspection.hasEmbeddedText
            ? `Embedded text extracted (${inspection.extractedCharCount.toLocaleString()} chars · Fast text payload)`
            : 'No embedded text detected · Will use compressed page vision mode'}
        </span>
        <span className="font-mono tabular-nums text-[#525B6E]">
          Local parse: {inspection.totalLocalMs} ms{inspection.fromCache ? ' (cached)' : ''}
        </span>
      </div>
    </div>
  );
}
