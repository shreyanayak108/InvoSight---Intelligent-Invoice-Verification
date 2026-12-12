import { FileText } from 'lucide-react';

interface DocumentPaperPreviewProps {
  fileName?: string;
  mimeType?: string;
  objectUrl?: string | null;
  rawText?: string | null;
}

export function DocumentPaperPreview({
  fileName,
  mimeType,
  objectUrl,
  rawText,
}: DocumentPaperPreviewProps) {
  if (objectUrl && mimeType?.startsWith('image/')) {
    return (
      <div className="bg-[#F8F7F2] border border-[#E5E7EB] rounded-lg p-4 flex items-center justify-center min-h-[340px] max-h-[560px] overflow-auto">
        <img
          src={objectUrl}
          alt={fileName ? `Uploaded document preview: ${fileName}` : 'Uploaded document preview'}
          className="max-w-full max-h-[510px] object-contain rounded border border-[#E5E7EB] bg-white"
        />
      </div>
    );
  }

  if (objectUrl && mimeType === 'application/pdf') {
    return (
      <div className="bg-[#F8F7F2] border border-[#E5E7EB] rounded-lg overflow-hidden min-h-[420px] flex flex-col">
        <iframe
          src={objectUrl}
          title={fileName || 'PDF Document Preview'}
          className="w-full h-[480px] bg-white"
        />
        <div className="px-4 py-2 text-xs text-[#5A6678] border-t border-[#E5E7EB] bg-white flex items-center justify-between">
          <span className="truncate">{fileName}</span>
          <a
            href={objectUrl}
            download={fileName || 'document.pdf'}
            className="text-[#087F6E] font-medium hover:underline whitespace-nowrap shrink-0 ml-3"
          >
            Download PDF
          </a>
        </div>
      </div>
    );
  }

  if (rawText && rawText.trim()) {
    return (
      <div className="bg-white border border-[#E5E7EB] rounded-lg overflow-hidden">
        <div className="px-4 py-2.5 bg-[#F8F7F2] border-b border-[#E5E7EB] flex items-center justify-between text-xs text-[#5A6678]">
          <span className="inline-flex items-center gap-1.5 font-medium text-[#17212F] truncate">
            <FileText className="w-3.5 h-3.5 text-[#087F6E] shrink-0" />
            {fileName || 'Document Text Source'}
          </span>
          <span className="font-mono tabular-nums shrink-0 ml-2">
            {rawText.split('\n').length} lines
          </span>
        </div>
        <pre className="p-5 text-[12.5px] leading-relaxed font-mono text-[#17212F] whitespace-pre-wrap break-words max-h-[520px] overflow-auto bg-white">
          {rawText}
        </pre>
      </div>
    );
  }

  return (
    <div className="bg-[#F8F7F2] border border-dashed border-[#CBD5E1] rounded-lg p-10 text-center min-h-[280px] flex flex-col items-center justify-center">
      <FileText className="w-8 h-8 text-[#94A3B8] mb-3" />
      <p className="text-sm font-medium text-[#17212F]">No document preview loaded</p>
      <p className="text-xs text-[#5A6678] mt-1 max-w-xs">
        Upload a PDF, PNG, or JPG invoice, paste document text, or load one of the 15 sample documents to inspect it side-by-side.
      </p>
    </div>
  );
}
