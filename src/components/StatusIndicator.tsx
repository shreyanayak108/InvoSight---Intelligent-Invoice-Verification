import { AlertCircle, AlertTriangle, CheckCircle2, Eye } from 'lucide-react';
import type { ExtractionSource, ValidationStatus } from '../shared/types.ts';

interface StatusIndicatorProps {
  status: ValidationStatus;
  compact?: boolean;
}

const STATUS_META: Record<
  ValidationStatus,
  { label: string; colorClass: string; Icon: typeof CheckCircle2 }
> = {
  VALID: {
    label: 'Valid',
    colorClass: 'text-[#0B8A7D]',
    Icon: CheckCircle2,
  },
  MISMATCH: {
    label: 'Mismatch',
    colorClass: 'text-[#C94545]',
    Icon: AlertCircle,
  },
  INCOMPLETE: {
    label: 'Incomplete',
    colorClass: 'text-[#A96B11]',
    Icon: AlertTriangle,
  },
  NEEDS_HUMAN_REVIEW: {
    label: 'Needs Review',
    colorClass: 'text-[#A96B11]',
    Icon: Eye,
  },
};

/**
 * Unboxed semantic status indicator pairing icon + clear text label
 * (no color-only signaling, no pill badge clutter).
 */
export function StatusIndicator({ status, compact = false }: StatusIndicatorProps) {
  const { label, colorClass, Icon } = STATUS_META[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 font-medium whitespace-nowrap ${
        compact ? 'text-xs' : 'text-sm'
      } ${colorClass}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function SourceText({ source }: { source: ExtractionSource }) {
  if (source === 'gemini_live') {
    return <span className="text-[#6A5BD6] font-medium">Gemini AI</span>;
  }
  if (source === 'offline_sample') {
    return <span className="text-[#525B6E]">Offline Sample</span>;
  }
  return <span className="text-[#10131D]">Manual Entry</span>;
}
