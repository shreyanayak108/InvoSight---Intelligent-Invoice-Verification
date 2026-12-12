import React, { useCallback, useState } from 'react';
import { AlertTriangle, ShieldCheck, Sparkles, Zap } from 'lucide-react';

interface InvoiceHero3DProps {
  verifiedCount: number;
  totalCount: number;
  reviewCount: number;
}

/**
 * Lightweight GPU-composited CSS 3D floating invoice stack + dimensional verification panels.
 * Uses zero WebGL/Three.js dependencies and zero expensive continuous blur animations.
 */
export function InvoiceHero3D({
  verifiedCount,
  totalCount,
  reviewCount,
}: InvoiceHero3DProps) {
  const [tilt, setTilt] = useState({ rx: 7, ry: -13 });

  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: Number((6 - ny * 11).toFixed(2)),
      ry: Number((-12 + nx * 15).toFixed(2)),
    });
  }, []);

  const handleMouseLeave = useCallback(() => {
    setTilt({ rx: 7, ry: -13 });
  }, []);

  return (
    <div
      className="scene-3d relative w-full h-[305px] sm:h-[335px] flex items-center justify-center select-none"
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      aria-label="3D layered invoice extraction and financial verification visual"
    >
      {/* Crisp static SVG starlight grid & directional rim highlight (zero continuous GPU blur) */}
      <svg
        className="absolute inset-0 w-full h-full pointer-events-none opacity-65"
        viewBox="0 0 420 340"
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="invosightHeroGlow" cx="50%" cy="48%" r="48%">
            <stop offset="0%" stopColor="#00C6AE" stopOpacity="0.2" />
            <stop offset="52%" stopColor="#9C8CF5" stopOpacity="0.1" />
            <stop offset="100%" stopColor="#0B1020" stopOpacity="0" />
          </radialGradient>
        </defs>
        <ellipse cx="215" cy="170" rx="185" ry="135" fill="url(#invosightHeroGlow)" />
        <circle cx="52" cy="48" r="1.5" fill="#48E0B4" opacity="0.7" />
        <circle cx="372" cy="64" r="1.8" fill="#9C8CF5" opacity="0.8" />
        <circle cx="356" cy="278" r="1.5" fill="#00C6AE" opacity="0.7" />
        <circle cx="76" cy="264" r="1.3" fill="#E9B568" opacity="0.6" />
        <circle cx="290" cy="36" r="1.2" fill="#FFFFFF" opacity="0.45" />
      </svg>

      <div
        className="stage-3d relative w-[272px] sm:w-[314px] h-[224px] sm:h-[244px]"
        style={{
          transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
        }}
      >
        {/* Back Layer: Raw Multipage PDF Document */}
        <div
          className="layer-3d-back absolute inset-0 rounded-xl bg-[#151B2D]/95 border border-[#2B3552] p-4 shadow-xl"
          aria-hidden="true"
        >
          <div className="flex items-center justify-between text-[10px] font-mono text-[#7C8BA8]">
            <span>PDF WORKER STREAM</span>
            <span>TEXT LAYER</span>
          </div>
          <div className="mt-4 space-y-2.5 opacity-60">
            <div className="h-2 w-2/3 rounded bg-[#222A40]" />
            <div className="h-2 w-1/2 rounded bg-[#222A40]" />
            <div className="h-px bg-[#222A40] my-3" />
            <div className="grid grid-cols-3 gap-2">
              <div className="h-2 rounded bg-[#222A40]" />
              <div className="h-2 rounded bg-[#222A40]" />
              <div className="h-2 rounded bg-[#222A40]" />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="h-2 rounded bg-[#222A40]" />
              <div className="h-2 rounded bg-[#222A40]" />
              <div className="h-2 rounded bg-[#222A40]" />
            </div>
          </div>
        </div>

        {/* Middle Layer: Fixed JSON Schema Contract */}
        <div
          className="layer-3d-mid absolute inset-0 rounded-xl bg-[#121829] border border-[#344061] p-4 shadow-2xl overflow-hidden"
          aria-hidden="true"
        >
          <div className="text-[10px] font-mono text-[#9C8CF5] flex items-center justify-between">
            <span>STRUCTURED JSON</span>
            <span>FIXED SCHEMA</span>
          </div>
          <div className="mt-3 font-mono text-[10px] leading-relaxed text-[#95A4C2]">
            <div>{'{ "documentType": "invoice",'}</div>
            <div className="pl-3">{'"subtotal": 44000.00,'}</div>
            <div className="pl-3">{'"taxAmount": 7920.00,'}</div>
            <div className="pl-3 text-[#48E0B4]">{'"grandTotal": 51920.00 }'}</div>
          </div>
        </div>

        {/* Front Primary Rotating Invoice Sheet */}
        <div className="layer-3d-front absolute inset-0 rounded-xl bg-gradient-to-br from-[#1C243C] via-[#151B2D] to-[#0E1424] border border-[#3E4C73] p-4 sm:p-5 shadow-[0_26px_52px_rgba(0,0,0,0.52)] overflow-hidden">
          {/* Subtle metallic top sheen */}
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/35 to-transparent"
            aria-hidden="true"
          />

          <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
            <div>
              <div className="text-[10px] font-mono text-[#9C8CF5] tracking-wide">
                TAX INVOICE · VERIFIED
              </div>
              <div className="text-xs sm:text-[13px] font-display font-semibold text-white mt-0.5">
                Kaveri Cloud Systems
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-medium text-[#48E0B4]">
              <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <circle cx="10" cy="10" r="8.5" stroke="#00C6AE" strokeWidth="1.5" />
                <path
                  d="M6.2 10.3L8.8 12.8L14 7.4"
                  stroke="#48E0B4"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="animate-check-draw"
                />
              </svg>
              VALID
            </span>
          </div>

          <div className="mt-3 space-y-2 text-[11px] font-mono tabular-nums">
            <div className="flex items-center justify-between text-[#CBD5E8]">
              <span className="truncate pr-2">Kubernetes Cluster × 2</span>
              <span className="text-white">₹29,000.00</span>
            </div>
            <div className="flex items-center justify-between text-[#CBD5E8]">
              <span className="truncate pr-2">Backup Storage 5 TB</span>
              <span className="text-white">₹6,250.00</span>
            </div>
            <div className="flex items-center justify-between text-[#CBD5E8]">
              <span className="truncate pr-2">24×7 Enterprise SLA</span>
              <span className="text-white">₹8,750.00</span>
            </div>
          </div>

          <div className="mt-3.5 pt-2.5 border-t border-white/10 flex items-center justify-between font-mono tabular-nums">
            <span className="text-[10.5px] text-[#95A4C2]">GST 18% · ±₹0.01</span>
            <span className="text-sm font-semibold text-[#48E0B4]">₹51,920.00</span>
          </div>
        </div>

        {/* Floating 3D Data Panel — Top Right */}
        <div className="layer-3d-float absolute -top-5 -right-4 sm:-right-8 rounded-lg bg-[#0B1020]/95 border border-[#9C8CF5]/45 px-3 py-2 shadow-xl">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#D6CEFF] whitespace-nowrap">
            <Zap className="w-3.5 h-3.5 text-[#00C6AE]" aria-hidden="true" />
            <span>PDF Text Fast-Path</span>
          </div>
          <div className="text-[10px] font-mono text-[#95A4C2] mt-0.5 flex items-center gap-1">
            <Sparkles className="w-2.5 h-2.5 text-[#9C8CF5]" />
            <span>Worker parse · Low-latency AI</span>
          </div>
        </div>

        {/* Floating 3D Data Panel — Bottom Left */}
        <div className="layer-3d-float absolute -bottom-6 -left-3 sm:-left-8 rounded-lg bg-[#0B1020]/95 border border-[#00C6AE]/45 px-3 py-2 shadow-xl">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#48E0B4] whitespace-nowrap">
            <ShieldCheck className="w-3.5 h-3.5 text-[#00C6AE]" aria-hidden="true" />
            <span>
              {totalCount > 0
                ? `${verifiedCount}/${totalCount} Verified`
                : 'Decimal-Safe Verifier'}
            </span>
          </div>
          <div className="text-[10px] font-mono tabular-nums text-[#95A4C2] mt-0.5">
            {reviewCount > 0 ? (
              <span className="inline-flex items-center gap-1 text-[#E9B568]">
                <AlertTriangle className="w-3 h-3" />
                {reviewCount} flagged for review
              </span>
            ) : (
              '15 ground-truth samples ready'
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Interactive 3D document upload emblem that responds to drag-over state.
 */
export function AnimatedUpload3D({ active = false }: { active?: boolean }) {
  return (
    <div className="scene-3d w-24 h-20 mx-auto flex items-center justify-center" aria-hidden="true">
      <div
        className="stage-3d relative w-14 h-16"
        style={{
          transform: active
            ? 'rotateX(4deg) rotateY(-4deg) translateY(-5px) scale(1.06)'
            : 'rotateX(12deg) rotateY(-18deg)',
        }}
      >
        <div
          className="absolute inset-0 rounded-lg bg-[#E4E3DB] border border-[#CFD4E0]"
          style={{ transform: 'translateZ(-14px) translateX(-8px) translateY(5px)' }}
        />
        <div
          className="absolute inset-0 rounded-lg bg-[#F5F5F0] border border-[#CFD4E0]"
          style={{ transform: 'translateZ(-4px) translateX(-3px) translateY(2px)' }}
        />
        <div
          className={`absolute inset-0 rounded-lg p-2.5 flex flex-col justify-between shadow-lg border transition-colors ${
            active
              ? 'bg-[#151B2D] border-[#00C6AE]'
              : 'bg-[#0B1020] border-[#222A40]'
          }`}
          style={{ transform: 'translateZ(12px)' }}
        >
          <div className="flex items-center justify-between">
            <span className="w-3.5 h-1 rounded bg-[#9C8CF5]" />
            <span className="w-2 h-2 rounded-full bg-[#00C6AE]" />
          </div>
          <div className="space-y-1.5">
            <div className="h-1 w-full rounded bg-[#2B3552]" />
            <div className="h-1 w-3/4 rounded bg-[#2B3552]" />
            <div className="h-1 w-1/2 rounded bg-[#48E0B4]" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function MiniDocumentStack3D() {
  return <AnimatedUpload3D active={false} />;
}
