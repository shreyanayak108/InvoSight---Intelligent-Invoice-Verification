import { useMemo, useState } from 'react';
import type { ProcessedDocument, ValidationStatus } from '../shared/types.ts';
import { formatMoney } from '../shared/validation.ts';

interface TrendPoint {
  date: string;
  label: string;
  count: number;
  validCount: number;
  valueInr: number;
}

export function ProcessingTrendChart({ documents }: { documents: ProcessedDocument[] }) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const series = useMemo<TrendPoint[]>(() => {
    const map = new Map<string, TrendPoint>();
    for (const doc of documents) {
      const dateKey = doc.data.documentInfo.issueDate || doc.createdAt.slice(0, 10);
      const existing = map.get(dateKey);
      const val = doc.data.financials.grandTotal ?? 0;
      if (existing) {
        existing.count += 1;
        if (doc.validation.status === 'VALID') existing.validCount += 1;
        existing.valueInr += val;
      } else {
        const shortLabel = dateKey.length >= 10 ? dateKey.slice(5) : dateKey;
        map.set(dateKey, {
          date: dateKey,
          label: shortLabel,
          count: 1,
          validCount: doc.validation.status === 'VALID' ? 1 : 0,
          valueInr: val,
        });
      }
    }
    return Array.from(map.values())
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-10);
  }, [documents]);

  if (series.length === 0) {
    return (
      <div className="h-56 flex flex-col items-center justify-center text-center px-4">
        <p className="text-sm font-medium text-[#10131D]">No document trend data yet</p>
        <p className="text-xs text-[#525B6E] mt-1 max-w-xs">
          Process an invoice or verify sample documents to visualize real document volumes by date.
        </p>
      </div>
    );
  }

  const maxCount = Math.max(...series.map((s) => s.count), 1);
  const chartW = 540;
  const chartH = 190;
  const padX = 28;
  const padTop = 18;
  const padBottom = 32;
  const plotW = chartW - padX * 2;
  const plotH = chartH - padTop - padBottom;
  const barSlot = plotW / series.length;
  const barW = Math.min(34, Math.max(12, barSlot * 0.56));
  const activePoint = hoveredIndex !== null ? series[hoveredIndex] : null;

  return (
    <div className="relative">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#525B6E] mb-3 min-h-[20px]">
        {activePoint ? (
          <div className="flex items-center gap-2.5 font-mono tabular-nums text-[#10131D]">
            <span>{activePoint.date}</span>
            <span aria-hidden="true">·</span>
            <span>
              {activePoint.count} doc{activePoint.count === 1 ? '' : 's'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="text-[#0B8A7D]">{activePoint.validCount} verified</span>
            <span aria-hidden="true">·</span>
            <span>{formatMoney(activePoint.valueInr, 'INR')}</span>
          </div>
        ) : (
          <span>Hover or focus any bar to inspect daily volume and value</span>
        )}
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-[#00C6AE]" aria-hidden="true" />
            Verified
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-[#D8DFEE]" aria-hidden="true" />
            Total
          </span>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${chartW} ${chartH}`}
        className="w-full h-52 overflow-visible"
        role="img"
        aria-label="Document processing volume by document date"
      >
        {[0, 0.5, 1].map((ratio) => {
          const y = padTop + plotH * (1 - ratio);
          const tickVal = Math.round(maxCount * ratio);
          return (
            <g key={ratio}>
              <line
                x1={padX}
                y1={y}
                x2={chartW - padX}
                y2={y}
                stroke="#E6E4DD"
                strokeDasharray={ratio === 0 ? undefined : '3 3'}
              />
              <text
                x={padX - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-[#525B6E] text-[10px] font-mono tabular-nums"
              >
                {tickVal}
              </text>
            </g>
          );
        })}

        {series.map((point, idx) => {
          const cx = padX + barSlot * idx + barSlot / 2;
          const totalH = (point.count / maxCount) * plotH;
          const validH = (point.validCount / maxCount) * plotH;
          const isHovered = hoveredIndex === idx;

          return (
            <g
              key={point.date}
              tabIndex={0}
              className="cursor-pointer outline-none"
              onMouseEnter={() => setHoveredIndex(idx)}
              onMouseLeave={() => setHoveredIndex(null)}
              onFocus={() => setHoveredIndex(idx)}
              onBlur={() => setHoveredIndex(null)}
            >
              <rect
                x={cx - barW / 2}
                y={padTop + plotH - totalH}
                width={barW}
                height={Math.max(totalH, 2)}
                rx={4}
                fill={isHovered ? '#7C9CFF' : '#D8DFEE'}
                className="transition-colors duration-150"
              />
              {validH > 0 && (
                <rect
                  x={cx - barW / 2}
                  y={padTop + plotH - validH}
                  width={barW}
                  height={validH}
                  rx={4}
                  fill={isHovered ? '#008A78' : '#00C6AE'}
                  className="transition-colors duration-150"
                />
              )}
              <text
                x={cx}
                y={chartH - 10}
                textAnchor="middle"
                className={`text-[10px] font-mono tabular-nums ${
                  isHovered ? 'fill-[#10131D] font-semibold' : 'fill-[#525B6E]'
                }`}
              >
                {point.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

interface StatusSlice {
  status: ValidationStatus;
  label: string;
  count: number;
  color: string;
}

export function ValidationDistributionChart({ documents }: { documents: ProcessedDocument[] }) {
  const [hoveredStatus, setHoveredStatus] = useState<ValidationStatus | null>(null);

  const slices = useMemo<StatusSlice[]>(() => {
    const counts: Record<ValidationStatus, number> = {
      VALID: 0,
      MISMATCH: 0,
      INCOMPLETE: 0,
      NEEDS_HUMAN_REVIEW: 0,
    };
    for (const d of documents) {
      counts[d.validation.status] += 1;
    }
    return [
      { status: 'VALID', label: 'Verified Valid', count: counts.VALID, color: '#00C6AE' },
      { status: 'NEEDS_HUMAN_REVIEW', label: 'Needs Review', count: counts.NEEDS_HUMAN_REVIEW, color: '#E9B568' },
      { status: 'INCOMPLETE', label: 'Incomplete', count: counts.INCOMPLETE, color: '#9C8CF5' },
      { status: 'MISMATCH', label: 'Financial Mismatch', count: counts.MISMATCH, color: '#EF7777' },
    ];
  }, [documents]);

  const total = documents.length;

  if (total === 0) {
    return (
      <div className="h-56 flex flex-col items-center justify-center text-center px-4">
        <p className="text-sm font-medium text-[#10131D]">No validation results yet</p>
        <p className="text-xs text-[#525B6E] mt-1 max-w-xs">
          Status distribution appears once at least one document is extracted or validated.
        </p>
      </div>
    );
  }

  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  let offsetAcc = 0;
  const activeSlice = slices.find((s) => s.status === hoveredStatus);

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6 py-2">
      <div className="relative w-40 h-40 shrink-0">
        <svg viewBox="0 0 150 150" className="w-full h-full -rotate-90" role="img" aria-label="Validation status breakdown">
          <circle cx="75" cy="75" r={radius} fill="none" stroke="#ECEAE3" strokeWidth="16" />
          {slices.map((slice) => {
            if (slice.count === 0) return null;
            const dashLen = (slice.count / total) * circumference;
            const dashOffset = -offsetAcc;
            offsetAcc += dashLen;
            const isDimmed = hoveredStatus !== null && hoveredStatus !== slice.status;

            return (
              <circle
                key={slice.status}
                cx="75"
                cy="75"
                r={radius}
                fill="none"
                stroke={slice.color}
                strokeWidth={hoveredStatus === slice.status ? 19 : 16}
                strokeDasharray={`${Math.max(dashLen - 2, 1)} ${circumference}`}
                strokeDashoffset={dashOffset}
                opacity={isDimmed ? 0.35 : 1}
                className="transition-all duration-150 cursor-pointer"
                onMouseEnter={() => setHoveredStatus(slice.status)}
                onMouseLeave={() => setHoveredStatus(null)}
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
          <span className="text-2xl font-display font-bold text-[#10131D] tabular-nums">
            {activeSlice ? activeSlice.count : total}
          </span>
          <span className="text-[11px] text-[#525B6E] px-2 truncate max-w-[110px]">
            {activeSlice ? activeSlice.label : 'Documents'}
          </span>
        </div>
      </div>

      <div className="flex-1 w-full space-y-2.5">
        {slices.map((slice) => {
          const pct = Math.round((slice.count / total) * 100);
          return (
            <div
              key={slice.status}
              onMouseEnter={() => setHoveredStatus(slice.status)}
              onMouseLeave={() => setHoveredStatus(null)}
              className="flex items-center justify-between text-sm py-1 px-2 rounded-md hover:bg-[#F5F4F0] transition-colors cursor-default"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-xs shrink-0"
                  style={{ backgroundColor: slice.color }}
                  aria-hidden="true"
                />
                <span className="text-[#10131D] truncate">{slice.label}</span>
              </div>
              <div className="flex items-center gap-3 font-mono tabular-nums text-xs shrink-0">
                <span className="font-semibold text-[#10131D]">{slice.count}</span>
                <span className="text-[#525B6E] w-9 text-right">{pct}%</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export interface FieldAccuracyRow {
  field: string;
  label: string;
  correct: number;
  incorrect: number;
  missing: number;
  total: number;
  accuracyPercent: number;
}

export function FieldAccuracyChart({ rows }: { rows: FieldAccuracyRow[] }) {
  if (rows.length === 0) {
    return (
      <p className="text-sm text-[#525B6E] py-8 text-center">
        No field-level measurements recorded yet.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {rows.map((row) => (
        <div key={row.field} className="space-y-1">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-[#10131D]">{row.label}</span>
            <span className="font-mono tabular-nums text-[#525B6E]">
              <strong className="text-[#10131D]">{row.accuracyPercent.toFixed(1)}%</strong>
              {' · '}
              {row.correct}/{row.total} matched
              {row.incorrect > 0 ? ` · ${row.incorrect} wrong` : ''}
              {row.missing > 0 ? ` · ${row.missing} missing` : ''}
            </span>
          </div>
          <div className="h-2 bg-[#ECEAE3] rounded-full overflow-hidden flex">
            <div
              className="h-full bg-[#00C6AE] transition-all duration-200"
              style={{ width: `${(row.correct / Math.max(row.total, 1)) * 100}%` }}
            />
            <div
              className="h-full bg-[#EF7777] transition-all duration-200"
              style={{ width: `${(row.incorrect / Math.max(row.total, 1)) * 100}%` }}
            />
            <div
              className="h-full bg-[#E9B568] transition-all duration-200"
              style={{ width: `${(row.missing / Math.max(row.total, 1)) * 100}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
