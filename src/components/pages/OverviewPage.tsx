import React, { useMemo } from 'react';
import {
  Database,
  Activity,
  Target,
  BarChart2,
  Waves,
  ArrowDownRight,
  ArrowUpRight,
  Gauge,
  UploadCloud,
  Sparkles,
  ArrowRight,
} from 'lucide-react';
import type {
  ComparativeGroup,
  DatasetMeta,
  EngineeringInsight,
  FilterState,
  PageId,
  SummaryStats,
  VGTRecord,
  WorkspaceSettings,
} from '../../types/analytics';
import {
  AnimatedNumber,
  EmptyDatasetState,
  GlobalFilterBar,
  LuxeButton,
} from '../ui/LuxePrimitives';
import { MapTimeSeriesChart, VgtDistributionDonut } from '../charts/VgtCharts';

function MiniSparkline({
  values,
  color = '#E879A9',
}: {
  values: number[];
  color?: string;
}) {
  const pts = useMemo(() => {
    if (values.length < 2) return '';
    // Downsample cleanly to max 28 points for crisp micro-curve
    const step = Math.max(1, Math.floor(values.length / 28));
    const sampled: number[] = [];
    for (let i = 0; i < values.length; i += step) sampled.push(values[i]);
    if (sampled[sampled.length - 1] !== values[values.length - 1]) {
      sampled.push(values[values.length - 1]);
    }
    const min = Math.min(...sampled);
    const max = Math.max(...sampled);
    const span = max - min || 1;
    const w = 88;
    const h = 28;
    return sampled
      .map((v, i) => {
        const x = (i / (sampled.length - 1)) * w;
        const y = h - 3 - ((v - min) / span) * (h - 6);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [values]);

  if (!pts) return null;
  return (
    <svg width="88" height="28" viewBox="0 0 88 28" fill="none" aria-hidden="true" className="shrink-0">
      <polyline
        points={pts}
        fill="none"
        stroke={color}
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.85"
      />
    </svg>
  );
}

export function OverviewPage({
  datasetMeta,
  filteredRecords,
  totalRecords,
  stats,
  bounds,
  filters,
  comparativeGroups,
  insights,
  settings,
  onChangeFilters,
  onResetFilters,
  onNavigate,
  onLoadSample,
}: {
  datasetMeta: DatasetMeta | null;
  filteredRecords: VGTRecord[];
  totalRecords: number;
  stats: SummaryStats | null;
  bounds: { timeMin: number; timeMax: number; vgtMin: number; vgtMax: number };
  filters: FilterState;
  comparativeGroups: ComparativeGroup[];
  insights: EngineeringInsight[];
  settings: WorkspaceSettings;
  onChangeFilters: (next: FilterState) => void;
  onResetFilters: () => void;
  onNavigate: (page: PageId) => void;
  onLoadSample: () => void;
}) {
  const precision = settings.decimalPrecision;

  const mapSeries = useMemo(() => {
    return [...filteredRecords]
      .sort((a, b) => a.Time_s - b.Time_s)
      .map((r) => r.MAP_kPa);
  }, [filteredRecords]);

  const vgtSeries = useMemo(() => {
    return [...filteredRecords]
      .sort((a, b) => a.Time_s - b.Time_s)
      .map((r) => r.VGT_Position_percent);
  }, [filteredRecords]);

  if (!datasetMeta) {
    return (
      <div className="space-y-6">
        {/* Welcome banner */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl md:text-[28px] font-semibold text-[#493344] tracking-tight">
              Welcome to VGT Performance Analytics
            </h2>
            <p className="mt-1.5 text-sm text-[#8D7B87] max-w-2xl">
              Precision descriptive statistics, interactive turbocharger distributions, comparative VGT analysis, and publication-ready reports.
            </p>
          </div>
          <div className="text-xs text-[#8D7B87]">
            Awaiting dataset upload · No sample values fabricated
          </div>
        </div>

        <EmptyDatasetState
          onGoToUpload={() => onNavigate('upload')}
          onLoadSample={onLoadSample}
        />

        {/* Quiet blank KPI schema preview so structure is clear with zero fake numbers */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[
            'Total Dataset Records',
            'Mean MAP Pressure',
            'Median MAP Pressure',
            'Mode MAP Pressure',
            'Standard Deviation',
            'Minimum MAP',
            'Maximum MAP',
            'Current VGT Position',
          ].map((label) => (
            <div key={label} className="luxe-card p-5">
              <div className="text-xs font-medium text-[#8D7B87]">{label}</div>
              <div className="mt-3 text-2xl font-semibold text-[#CBB7C3] font-mono tabular-nums">
                —
              </div>
              <div className="mt-1 text-[11.5px] text-[#A6929F]">Upload CSV or Excel to compute</div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const kpiCards = [
    {
      title: 'Total Dataset Records',
      value: stats?.count ?? 0,
      decimals: 0,
      unit: 'rows',
      subtitle: `${totalRecords.toLocaleString()} total in file`,
      icon: Database,
      accentBg: 'bg-[#FCE7F3]',
      accentText: 'text-[#E879A9]',
      spark: mapSeries.slice(0, 20),
      sparkColor: '#E879A9',
    },
    {
      title: 'Mean MAP Pressure',
      value: stats?.mean ?? 0,
      decimals: precision,
      unit: 'kPa',
      subtitle: 'Arithmetic center of MAP',
      icon: Activity,
      accentBg: 'bg-[#FCE7F3]',
      accentText: 'text-[#BE6B91]',
      spark: mapSeries,
      sparkColor: '#E879A9',
    },
    {
      title: 'Median MAP Pressure',
      value: stats?.median ?? 0,
      decimals: precision,
      unit: 'kPa',
      subtitle: '50th percentile (Q2)',
      icon: Target,
      accentBg: 'bg-[#E8DDF9]',
      accentText: 'text-[#7F62AE]',
      spark: mapSeries,
      sparkColor: '#B9A3D8',
    },
    {
      title: 'Mode MAP Pressure',
      value: stats?.exactMode.hasMeaningfulMode
        ? stats.exactMode.values[0]
        : (stats?.modalClass?.midpoint ?? 0),
      decimals: stats?.exactMode.hasMeaningfulMode ? precision : 1,
      unit: 'kPa',
      subtitle: stats?.exactMode.hasMeaningfulMode
        ? `Exact repeat (${stats.exactMode.maxFrequency}×)`
        : stats?.modalClass
          ? `Modal class ${stats.modalClass.label}`
          : 'Continuous distribution',
      icon: BarChart2,
      accentBg: 'bg-[#F8EAF0]',
      accentText: 'text-[#BE6B91]',
      spark: [],
      sparkColor: '#D9A7B8',
    },
    {
      title: 'Standard Deviation',
      value: stats?.stdDev ?? 0,
      decimals: precision,
      unit: 'kPa',
      subtitle:
        settings.varianceConvention === 'sample'
          ? 'Sample convention (n − 1)'
          : 'Population convention (n)',
      icon: Waves,
      accentBg: 'bg-[#E8DDF9]',
      accentText: 'text-[#7F62AE]',
      spark: [],
      sparkColor: '#B9A3D8',
    },
    {
      title: 'Minimum MAP',
      value: stats?.min ?? 0,
      decimals: precision,
      unit: 'kPa',
      subtitle: 'Lowest recorded observation',
      icon: ArrowDownRight,
      accentBg: 'bg-[#F1F8F5]',
      accentText: 'text-[#4C9B79]',
      spark: [],
      sparkColor: '#4C9B79',
    },
    {
      title: 'Maximum MAP',
      value: stats?.max ?? 0,
      decimals: precision,
      unit: 'kPa',
      subtitle:
        stats && stats.outlierCount > 0
          ? `${stats.outlierCount} Tukey outlier${stats.outlierCount === 1 ? '' : 's'} flagged`
          : 'Within 1.5×IQR whisker range',
      icon: ArrowUpRight,
      accentBg: 'bg-[#FDF1F2]',
      accentText: 'text-[#DF6B78]',
      spark: [],
      sparkColor: '#DF6B78',
    },
    {
      title: 'Current VGT Position',
      value: stats?.latestVgt ?? 0,
      decimals: 1,
      unit: '%',
      subtitle: stats
        ? `At t = ${stats.latestTime.toFixed(1)} s · Mean ${stats.vgtMean.toFixed(1)}%`
        : 'Latest timestamp',
      icon: Gauge,
      accentBg: 'bg-[#E8DDF9]',
      accentText: 'text-[#7F62AE]',
      spark: vgtSeries,
      sparkColor: '#9B82C5',
    },
  ];

  const topInsights = insights.slice(0, 3);

  return (
    <div className="space-y-6 animate-luxe-enter">
      {/* Welcome row */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#8D7B87] mb-1.5">
            <span className="font-medium text-[#4C9B79]">
              {datasetMeta.isSample ? 'Sample dataset loaded' : 'Dataset verified'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-[#493344] truncate max-w-[260px]">
              {datasetMeta.fileName}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              Last analyzed {new Date(datasetMeta.uploadedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
          </div>
          <h2 className="text-2xl md:text-[28px] font-semibold text-[#493344] tracking-tight leading-tight">
            Performance Summary
          </h2>
          <p className="mt-1 text-sm text-[#8D7B87]">
            Live descriptive statistics and transient pressure diagnostics computed directly from active observations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <LuxeButton variant="secondary" size="md" onClick={() => onNavigate('upload')}>
            <UploadCloud className="w-4 h-4 text-[#BE6B91]" />
            Replace Dataset
          </LuxeButton>
          <LuxeButton size="md" onClick={() => onNavigate('reports')}>
            Export Report
            <ArrowRight className="w-4 h-4" />
          </LuxeButton>
        </div>
      </div>

      {/* Global Filter Bar */}
      <GlobalFilterBar
        bounds={bounds}
        filters={filters}
        comparativeGroups={comparativeGroups}
        activeCount={filteredRecords.length}
        totalCount={totalRecords}
        onChange={onChangeFilters}
        onReset={onResetFilters}
      />

      {/* 8 KPI Cards (4x2 on desktop) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.title} className="luxe-card luxe-card-hover p-5 flex flex-col justify-between">
              <div className="flex items-start justify-between gap-3">
                <span className="text-[12.5px] font-medium text-[#8D7B87] leading-snug">
                  {card.title}
                </span>
                <span
                  className={`w-9 h-9 rounded-xl ${card.accentBg} ${card.accentText} flex items-center justify-center shrink-0`}
                >
                  <Icon className="w-[17px] h-[17px]" strokeWidth={1.85} />
                </span>
              </div>

              <div className="mt-4 flex items-end justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-baseline gap-1.5 flex-wrap">
                    <span className="text-[26px] font-semibold text-[#493344] tracking-tight leading-none">
                      {stats ? (
                        <AnimatedNumber
                          value={card.value}
                          decimals={card.decimals}
                          disabled={settings.reducedMotion}
                        />
                      ) : (
                        '—'
                      )}
                    </span>
                    <span className="text-xs font-medium text-[#BE6B91]">{card.unit}</span>
                  </div>
                  <p className="mt-2 text-[11.5px] text-[#8D7B87] truncate">{card.subtitle}</p>
                </div>
                {card.spark.length > 1 && (
                  <MiniSparkline values={card.spark} color={card.sparkColor} />
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Primary Visual Duo (Moodboard Inspired: Spline Area + Donut Share) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-8 luxe-card p-5 md:p-6 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-[16px] font-semibold text-[#493344]">MAP Pressure Trend</h3>
              <p className="text-xs text-[#8D7B87] mt-0.5">
                Manifold absolute pressure across Time_s ({filteredRecords.length} observations)
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('visualizations')}
              className="text-xs font-medium text-[#BE6B91] hover:text-[#493344] inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap shrink-0"
            >
              Open chart studio
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex-1 min-h-[280px]">
            <MapTimeSeriesChart records={filteredRecords} precision={precision} height={290} />
          </div>
        </div>

        <div className="lg:col-span-4 luxe-card p-5 md:p-6 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <h3 className="text-[16px] font-semibold text-[#493344]">VGT Band Share</h3>
              <p className="text-xs text-[#8D7B87] mt-0.5">Records by operating setting</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('comparative')}
              className="text-xs font-medium text-[#BE6B91] hover:text-[#493344] cursor-pointer whitespace-nowrap shrink-0"
            >
              Compare
            </button>
          </div>
          <div className="flex-1 flex flex-col justify-center">
            <VgtDistributionDonut groups={comparativeGroups} />
          </div>
        </div>
      </div>

      {/* Bottom Duo: Smart Engineering Insights Preview + Quick Navigation */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-8 luxe-card p-5 md:p-6">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#E879A9]" />
              <h3 className="text-[16px] font-semibold text-[#493344]">Key Engineering Insights</h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('insights')}
              className="text-xs font-medium text-[#BE6B91] hover:text-[#493344] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
            >
              View all insights
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-[#F5EAF0]">
            {topInsights.map((ins) => (
              <div key={ins.id} className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[11px] font-medium text-[#BE6B91]">{ins.categoryLabel}</div>
                  <div className="text-sm font-semibold text-[#493344] mt-0.5">{ins.title}</div>
                  <p className="text-xs text-[#8D7B87] mt-1 leading-relaxed">{ins.summary}</p>
                </div>
                <div className="sm:text-right shrink-0">
                  <div className="text-[11px] text-[#8D7B87]">{ins.metricLabel}</div>
                  <div className="font-mono text-sm font-semibold text-[#493344] tabular-nums mt-0.5">
                    {ins.metricValue}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-4 luxe-card p-5 md:p-6 flex flex-col justify-between gap-4">
          <div>
            <h3 className="text-[16px] font-semibold text-[#493344]">Workspace Shortcuts</h3>
            <p className="text-xs text-[#8D7B87] mt-1">
              Jump directly to detailed statistical tables, distributions, or formatted exports.
            </p>
            <div className="mt-4 space-y-2.5">
              {[
                { label: 'Statistical Summary Table', sub: 'Central tendency, IQR & skewness', page: 'statistics' as PageId },
                { label: 'All 6 Interactive Charts', sub: 'Histogram, box plots & OLS scatter', page: 'visualizations' as PageId },
                { label: 'Comparative VGT Regimes', sub: 'Side-by-side band medians & delta', page: 'comparative' as PageId },
              ].map((item) => (
                <button
                  key={item.page}
                  type="button"
                  onClick={() => onNavigate(item.page)}
                  className="w-full text-left px-4 py-3 rounded-xl bg-[#FFF9FC] border border-[#F0E3EA] hover:border-[#D9A7B8] hover:bg-[#FCE7F3]/40 flex items-center justify-between gap-3 cursor-pointer transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#493344] truncate">{item.label}</div>
                    <div className="text-[11.5px] text-[#8D7B87] truncate">{item.sub}</div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#BE6B91] shrink-0" />
                </button>
              ))}
            </div>
          </div>

          <p className="text-[11px] text-[#8D7B87] pt-3 border-t border-[#F5EAF0]">
            Variance convention:{' '}
            <strong className="text-[#493344]">
              {settings.varianceConvention === 'sample' ? 'Sample (n − 1)' : 'Population (n)'}
            </strong>
          </p>
        </div>
      </div>
    </div>
  );
}
