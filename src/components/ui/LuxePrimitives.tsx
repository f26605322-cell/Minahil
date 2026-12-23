import React, { useEffect, useRef, useState } from 'react';
import { Upload, Sparkles, SlidersHorizontal, RotateCcw } from 'lucide-react';
import type { ComparativeGroup, FilterState } from '../../types/analytics';

export const TURBINE_BANNER_SRC = '/src/assets/images/luxe_turbine_banner_1798000435266.jpg';
export const ENGINEER_AVATAR_SRC = '/src/assets/images/engineer_avatar_1798000433483.jpg';

export function VgtLogoMark({ size = 34 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="40" height="40" rx="12" fill="url(#vgtBg)" />
      <rect x="0.75" y="0.75" width="38.5" height="38.5" rx="11.25" stroke="#F0D8E4" strokeWidth="1.2" />
      <circle cx="20" cy="20" r="11.5" stroke="#D9A7B8" strokeWidth="1.2" strokeOpacity="0.9" />
      <circle cx="20" cy="20" r="4.2" fill="#493344" />
      <circle cx="20" cy="20" r="1.8" fill="#FCE7F3" />
      {/* Precision stylized turbine vanes */}
      {[0, 45, 90, 135, 180, 225, 270, 315].map((deg, idx) => (
        <path
          key={deg}
          d="M20 9.5C22.4 11.4 23.2 13.8 22.3 16.2"
          stroke={idx % 2 === 0 ? '#E879A9' : '#B9A3D8'}
          strokeWidth="2"
          strokeLinecap="round"
          transform={`rotate(${deg} 20 20)`}
        />
      ))}
      <defs>
        <linearGradient id="vgtBg" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFF5FA" />
          <stop offset="1" stopColor="#F1EAFD" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export function AnimatedNumber({
  value,
  decimals = 2,
  disabled = false,
  className = '',
  prefix = '',
  suffix = '',
}: {
  value: number;
  decimals?: number;
  disabled?: boolean;
  className?: string;
  prefix?: string;
  suffix?: string;
}) {
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(value);

  useEffect(() => {
    const prefersReduced =
      disabled ||
      (typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

    if (prefersReduced || !Number.isFinite(value)) {
      setDisplay(value);
      prevRef.current = value;
      return;
    }

    const from = prevRef.current;
    const to = value;
    if (Math.abs(to - from) < 1e-6) {
      setDisplay(to);
      return;
    }

    const duration = 420;
    const start = performance.now();
    let frameId = 0;

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(from + (to - from) * eased);
      if (t < 1) {
        frameId = requestAnimationFrame(tick);
      } else {
        prevRef.current = to;
      }
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [value, disabled]);

  const formatted = Number.isFinite(display)
    ? decimals === 0
      ? Math.round(display).toLocaleString()
      : display.toLocaleString(undefined, {
          minimumFractionDigits: decimals,
          maximumFractionDigits: decimals,
        })
    : '—';

  return (
    <span className={`tabular-nums ${className}`}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}

export function LuxeButton({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'lavender';
  size?: 'sm' | 'md' | 'lg';
}) {
  const sizes = {
    sm: 'px-3.5 py-2 text-xs',
    md: 'px-4 py-2.5 text-sm',
    lg: 'px-5 py-3 text-sm',
  }[size];

  const variants = {
    primary:
      'bg-[#E879A9] hover:bg-[#D76697] active:bg-[#BE6B91] text-white shadow-[0_6px_16px_-6px_rgba(232,121,169,0.65)] disabled:opacity-50',
    secondary:
      'bg-white hover:bg-[#FCE7F3]/55 text-[#493344] border border-[#F0E3EA] hover:border-[#D9A7B8] disabled:opacity-50',
    lavender:
      'bg-[#E8DDF9] hover:bg-[#DDD0F4] text-[#493344] border border-[#DDD0F4] disabled:opacity-50',
    ghost:
      'bg-transparent hover:bg-[#FCE7F3]/60 text-[#493344] disabled:opacity-50',
  }[variant];

  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center gap-2 rounded-xl font-medium whitespace-nowrap shrink-0 cursor-pointer transition-all duration-150 ${sizes} ${variants} ${className}`}
    >
      {children}
    </button>
  );
}

export function EmptyDatasetState({
  title = 'Upload a VGT dataset to begin analysis',
  description = 'Drop a CSV or Excel workbook containing Time_s, VGT_Position_percent, and MAP_kPa columns. Statistical measures remain blank until real data is loaded—or explore with a clearly labeled demonstration run.',
  onGoToUpload,
  onLoadSample,
  compact = false,
}: {
  title?: string;
  description?: string;
  onGoToUpload: () => void;
  onLoadSample: () => void;
  compact?: boolean;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="luxe-card overflow-hidden animate-luxe-enter">
      <div className={`grid ${compact ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-12'} items-stretch`}>
        <div
          className={`${compact ? 'p-7' : 'lg:col-span-7 p-8 md:p-10'} flex flex-col justify-center`}
        >
          <p className="text-xs font-medium text-[#BE6B91] tracking-wide mb-2">
            No active dataset · Ready for ingestion
          </p>
          <h2 className="text-2xl md:text-[28px] font-semibold text-[#493344] leading-tight tracking-tight [text-wrap:balance]">
            {title}
          </h2>
          <p className="mt-3 text-sm md:text-[15px] text-[#8D7B87] leading-relaxed max-w-xl">
            {description}
          </p>

          <div className="mt-5 flex flex-wrap items-center gap-2 text-xs text-[#8D7B87]">
            <span className="font-mono text-[#493344]">Time_s</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-[#493344]">VGT_Position_percent</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-[#493344]">MAP_kPa</span>
          </div>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <LuxeButton onClick={onGoToUpload} size="lg">
              <Upload className="w-4 h-4" />
              Upload CSV or Excel
            </LuxeButton>
            <LuxeButton onClick={onLoadSample} variant="secondary" size="lg">
              <Sparkles className="w-4 h-4 text-[#B9A3D8]" />
              Load Sample Dataset
            </LuxeButton>
          </div>
        </div>

        {!compact && (
          <div className="lg:col-span-5 relative min-h-[220px] bg-gradient-to-br from-[#FCE7F3] via-[#FFF9FC] to-[#E8DDF9] overflow-hidden">
            {!imgFailed ? (
              <img
                src={TURBINE_BANNER_SRC}
                alt="Precision brushed rose-gold variable geometry turbocharger vane ring"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover object-right lg:absolute lg:inset-0"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center p-8">
                <VgtLogoMark size={92} />
              </div>
            )}
            <div className="hidden lg:block absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-white to-transparent pointer-events-none" />
          </div>
        )}
      </div>
    </div>
  );
}

export function GlobalFilterBar({
  bounds,
  filters,
  comparativeGroups,
  activeCount,
  totalCount,
  onChange,
  onReset,
}: {
  bounds: { timeMin: number; timeMax: number; vgtMin: number; vgtMax: number };
  filters: FilterState;
  comparativeGroups: ComparativeGroup[];
  activeCount: number;
  totalCount: number;
  onChange: (next: FilterState) => void;
  onReset: () => void;
}) {
  const isFiltered =
    filters.timeRange[0] > bounds.timeMin + 0.001 ||
    filters.timeRange[1] < bounds.timeMax - 0.001 ||
    filters.vgtRange[0] > bounds.vgtMin + 0.001 ||
    filters.vgtRange[1] < bounds.vgtMax - 0.001 ||
    filters.selectedVgtBands.length > 0;

  const toggleBand = (label: string) => {
    const exists = filters.selectedVgtBands.includes(label);
    const next = exists
      ? filters.selectedVgtBands.filter((b) => b !== label)
      : [...filters.selectedVgtBands, label];
    onChange({ ...filters, selectedVgtBands: next });
  };

  return (
    <div className="luxe-card px-4 py-3.5 md:px-5 md:py-4">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#493344]">
          <SlidersHorizontal className="w-4 h-4 text-[#BE6B91]" />
          <span>Active Filters</span>
          <span className="text-xs font-normal text-[#8D7B87] tabular-nums">
            · Showing {activeCount.toLocaleString()} of {totalCount.toLocaleString()} records
          </span>
        </div>
        {isFiltered && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#BE6B91] hover:text-[#493344] cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset filters
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-4 items-end">
        {/* Time range */}
        <div className="xl:col-span-4">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="text-[#8D7B87] font-medium">Time window (Time_s)</span>
            <span className="font-mono text-[#493344] tabular-nums">
              {filters.timeRange[0].toFixed(1)}s – {filters.timeRange[1].toFixed(1)}s
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input
              type="range"
              aria-label="Minimum time in seconds"
              className="luxe-slider w-full"
              min={bounds.timeMin}
              max={bounds.timeMax}
              step={Math.max(0.1, (bounds.timeMax - bounds.timeMin) / 200)}
              value={filters.timeRange[0]}
              onChange={(e) => {
                const v = Number(e.target.value);
                onChange({
                  ...filters,
                  timeRange: [Math.min(v, filters.timeRange[1]), filters.timeRange[1]],
                });
              }}
            />
            <input
              type="range"
              aria-label="Maximum time in seconds"
              className="luxe-slider w-full"
              min={bounds.timeMin}
              max={bounds.timeMax}
              step={Math.max(0.1, (bounds.timeMax - bounds.timeMin) / 200)}
              value={filters.timeRange[1]}
              onChange={(e) => {
                const v = Number(e.target.value);
                onChange({
                  ...filters,
                  timeRange: [filters.timeRange[0], Math.max(v, filters.timeRange[0])],
                });
              }}
            />
          </div>
        </div>

        {/* VGT range */}
        <div className="xl:col-span-3">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="text-[#8D7B87] font-medium">VGT position (%)</span>
            <span className="font-mono text-[#493344] tabular-nums">
              {filters.vgtRange[0].toFixed(0)}% – {filters.vgtRange[1].toFixed(0)}%
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input
              type="range"
              aria-label="Minimum VGT position"
              className="luxe-slider w-full"
              min={bounds.vgtMin}
              max={bounds.vgtMax}
              step={0.5}
              value={filters.vgtRange[0]}
              onChange={(e) => {
                const v = Number(e.target.value);
                onChange({
                  ...filters,
                  vgtRange: [Math.min(v, filters.vgtRange[1]), filters.vgtRange[1]],
                });
              }}
            />
            <input
              type="range"
              aria-label="Maximum VGT position"
              className="luxe-slider w-full"
              min={bounds.vgtMin}
              max={bounds.vgtMax}
              step={0.5}
              value={filters.vgtRange[1]}
              onChange={(e) => {
                const v = Number(e.target.value);
                onChange({
                  ...filters,
                  vgtRange: [filters.vgtRange[0], Math.max(v, filters.vgtRange[0])],
                });
              }}
            />
          </div>
        </div>

        {/* VGT Band segmented filters */}
        <div className="md:col-span-2 xl:col-span-5">
          <div className="text-xs text-[#8D7B87] font-medium mb-1.5">VGT operating bands</div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onChange({ ...filters, selectedVgtBands: [] })}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                filters.selectedVgtBands.length === 0
                  ? 'bg-[#FCE7F3] text-[#493344] border border-[#E879A9]/40'
                  : 'bg-[#FFF9FC] text-[#8D7B87] border border-[#F0E3EA] hover:text-[#493344]'
              }`}
            >
              All bands
            </button>
            {comparativeGroups.map((g) => {
              const active = filters.selectedVgtBands.includes(g.label);
              return (
                <button
                  key={g.key}
                  type="button"
                  onClick={() => toggleBand(g.label)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#E8DDF9] text-[#493344] border border-[#B9A3D8]'
                      : 'bg-[#FFF9FC] text-[#8D7B87] border border-[#F0E3EA] hover:text-[#493344]'
                  }`}
                >
                  {g.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

export function SkeletonDashboard() {
  return (
    <div className="space-y-6 animate-luxe-fade" aria-label="Loading analytics">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="luxe-card p-5 space-y-3">
            <div className="h-3.5 w-28 rounded luxe-skeleton" />
            <div className="h-8 w-32 rounded luxe-skeleton" />
            <div className="h-3 w-40 rounded luxe-skeleton" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 luxe-card p-6 h-80 luxe-skeleton" />
        <div className="lg:col-span-4 luxe-card p-6 h-80 luxe-skeleton" />
      </div>
    </div>
  );
}
