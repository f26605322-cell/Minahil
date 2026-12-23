import React, { useState } from 'react';
import { BookOpen, Info } from 'lucide-react';
import type {
  ComparativeGroup,
  DatasetMeta,
  FilterState,
  PageId,
  RegressionStats,
  SummaryStats,
  VarianceConvention,
  VGTRecord,
} from '../../types/analytics';
import { EmptyDatasetState, GlobalFilterBar } from '../ui/LuxePrimitives';

interface MeasureRow {
  id: string;
  group: 'Central Tendency' | 'Dispersion' | 'Quartiles & Fences' | 'Distribution Shape';
  name: string;
  value: string;
  unit: string;
  formula: string;
  explanation: string;
}

export function StatisticsPage({
  datasetMeta,
  filteredRecords,
  totalRecords,
  stats,
  regression,
  bounds,
  filters,
  comparativeGroups,
  varianceConvention,
  precision,
  onChangeVarianceConvention,
  onChangeFilters,
  onResetFilters,
  onNavigate,
  onLoadSample,
}: {
  datasetMeta: DatasetMeta | null;
  filteredRecords: VGTRecord[];
  totalRecords: number;
  stats: SummaryStats | null;
  regression: RegressionStats | null;
  bounds: { timeMin: number; timeMax: number; vgtMin: number; vgtMax: number };
  filters: FilterState;
  comparativeGroups: ComparativeGroup[];
  varianceConvention: VarianceConvention;
  precision: number;
  onChangeVarianceConvention: (v: VarianceConvention) => void;
  onChangeFilters: (next: FilterState) => void;
  onResetFilters: () => void;
  onNavigate: (page: PageId) => void;
  onLoadSample: () => void;
}) {
  const [selectedId, setSelectedId] = useState<string>('mean');

  if (!datasetMeta || !stats) {
    return (
      <EmptyDatasetState
        title="Statistical analysis requires dataset observations"
        description="Upload a CSV or Excel workbook to compute central tendency, dispersion, quartiles, skewness, and modal class intervals with full formula transparency."
        onGoToUpload={() => onNavigate('upload')}
        onLoadSample={onLoadSample}
      />
    );
  }

  const fmt = (v: number) => v.toFixed(precision);

  const rows: MeasureRow[] = [
    {
      id: 'mean',
      group: 'Central Tendency',
      name: 'Mean (x̄)',
      value: fmt(stats.mean),
      unit: 'kPa',
      formula: 'Σxᵢ / n',
      explanation:
        'Arithmetic average of all active MAP observations. Sensitive to extreme high-boost spikes or sensor drop-outs; compare with the median to assess symmetry.',
    },
    {
      id: 'median',
      group: 'Central Tendency',
      name: 'Median (Q2)',
      value: fmt(stats.median),
      unit: 'kPa',
      formula: '50th percentile (Type 7)',
      explanation:
        'Middle value when observations are sorted ascending. Robust against outliers, making it ideal for summarizing skewed turbocharger boost runs.',
    },
    {
      id: 'exact-mode',
      group: 'Central Tendency',
      name: 'Exact Mode',
      value: stats.exactMode.hasMeaningfulMode
        ? stats.exactMode.values.map(fmt).join(', ')
        : 'Not meaningful',
      unit: 'kPa',
      formula: 'Most frequent exact value',
      explanation: stats.exactMode.explanation,
    },
    {
      id: 'modal-class',
      group: 'Central Tendency',
      name: 'Modal Class (Histogram)',
      value: stats.modalClass ? stats.modalClass.label : '—',
      unit: 'kPa',
      formula: 'argmax bin frequency',
      explanation:
        'The histogram interval containing the largest number of observations. For continuous pressure signals, this reliably identifies where the run spends the most samples.',
    },
    {
      id: 'range',
      group: 'Dispersion',
      name: 'Range',
      value: fmt(stats.range),
      unit: 'kPa',
      formula: 'max(x) − min(x)',
      explanation:
        'Total span between the highest and lowest observed MAP values. Simple to interpret, though strongly driven by the two single most extreme observations.',
    },
    {
      id: 'variance',
      group: 'Dispersion',
      name: varianceConvention === 'sample' ? 'Sample Variance (s²)' : 'Population Variance (σ²)',
      value: fmt(stats.variance),
      unit: 'kPa²',
      formula:
        varianceConvention === 'sample'
          ? 'Σ(xᵢ − x̄)² / (n − 1)'
          : 'Σ(xᵢ − μ)² / n',
      explanation:
        varianceConvention === 'sample'
          ? 'Average squared deviation using Bessel correction (n − 1), providing an unbiased estimate when the uploaded run represents a sample of engine operation.'
          : 'Exact squared deviation across the entire dataset (denominator n), appropriate when the uploaded observations represent the complete population of interest.',
    },
    {
      id: 'stddev',
      group: 'Dispersion',
      name: varianceConvention === 'sample' ? 'Sample Std Dev (s)' : 'Population Std Dev (σ)',
      value: fmt(stats.stdDev),
      unit: 'kPa',
      formula: '√Variance',
      explanation:
        'Square root of variance expressed in the same unit (kPa) as MAP pressure, quantifying typical distance from the arithmetic mean.',
    },
    {
      id: 'cv',
      group: 'Dispersion',
      name: 'Coefficient of Variation',
      value: stats.cvPercent.toFixed(2),
      unit: '%',
      formula: '(SD / |Mean|) × 100',
      explanation:
        'Relative spread normalized by mean pressure. Helpful when comparing boost stability across runs with different baseline pressure levels.',
    },
    {
      id: 'min',
      group: 'Dispersion',
      name: 'Minimum MAP',
      value: fmt(stats.min),
      unit: 'kPa',
      formula: 'min(x)',
      explanation: 'Lowest recorded manifold absolute pressure within the active filter window.',
    },
    {
      id: 'max',
      group: 'Dispersion',
      name: 'Maximum MAP',
      value: fmt(stats.max),
      unit: 'kPa',
      formula: 'max(x)',
      explanation: 'Highest recorded manifold absolute pressure within the active filter window.',
    },
    {
      id: 'q1',
      group: 'Quartiles & Fences',
      name: 'First Quartile (Q1)',
      value: fmt(stats.q1),
      unit: 'kPa',
      formula: '25th percentile (Type 7)',
      explanation: '25% of observations fall at or below Q1. Forms the lower boundary of the box plot rectangle.',
    },
    {
      id: 'q3',
      group: 'Quartiles & Fences',
      name: 'Third Quartile (Q3)',
      value: fmt(stats.q3),
      unit: 'kPa',
      formula: '75th percentile (Type 7)',
      explanation: '75% of observations fall at or below Q3. Forms the upper boundary of the box plot rectangle.',
    },
    {
      id: 'iqr',
      group: 'Quartiles & Fences',
      name: 'Interquartile Range (IQR)',
      value: fmt(stats.iqr),
      unit: 'kPa',
      formula: 'Q3 − Q1',
      explanation:
        'Width of the central 50% of observations. Resistant to outliers and used to define Tukey whisker fences.',
    },
    {
      id: 'fences',
      group: 'Quartiles & Fences',
      name: 'Tukey Outlier Fences',
      value: `${fmt(stats.lowerFence)} – ${fmt(stats.upperFence)}`,
      unit: 'kPa',
      formula: 'Q1 − 1.5·IQR, Q3 + 1.5·IQR',
      explanation: `Observations outside these thresholds are flagged as potential outliers (${stats.outlierCount} currently flagged).`,
    },
    {
      id: 'skewness',
      group: 'Distribution Shape',
      name: 'Skewness',
      value: stats.skewness.toFixed(3),
      unit: '—',
      formula: 'Fisher-Pearson adjusted',
      explanation:
        'Measures asymmetry around the mean. Positive values indicate a longer high-pressure tail; negative values indicate a longer low-pressure tail.',
    },
    {
      id: 'kurtosis',
      group: 'Distribution Shape',
      name: 'Excess Kurtosis',
      value: stats.excessKurtosis.toFixed(3),
      unit: '—',
      formula: 'Sample excess kurtosis',
      explanation:
        'Compares tail weight to a normal distribution (0). Negative values often occur in multi-stepped dyno sweeps with broad plateaus.',
    },
  ];

  const selected = rows.find((r) => r.id === selectedId) ?? rows[0];

  return (
    <div className="space-y-6 animate-luxe-enter">
      {/* Header + variance convention toggle */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold text-[#493344] tracking-tight">Statistical Analysis</h2>
          <p className="mt-1 text-sm text-[#8D7B87]">
            Comprehensive central tendency, dispersion, quartile, and distribution metrics computed from{' '}
            <span className="font-mono text-[#493344] tabular-nums">{stats.count.toLocaleString()}</span> active MAP records.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-[#8D7B87] hidden sm:inline">Variance convention:</span>
          <div className="flex items-center gap-1 p-1 rounded-xl bg-white border border-[#F0E3EA]">
            <button
              type="button"
              onClick={() => onChangeVarianceConvention('sample')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                varianceConvention === 'sample'
                  ? 'bg-[#FCE7F3] text-[#493344]'
                  : 'text-[#8D7B87] hover:text-[#493344]'
              }`}
            >
              Sample (n − 1)
            </button>
            <button
              type="button"
              onClick={() => onChangeVarianceConvention('population')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                varianceConvention === 'population'
                  ? 'bg-[#E8DDF9] text-[#493344]'
                  : 'text-[#8D7B87] hover:text-[#493344]'
              }`}
            >
              Population (n)
            </button>
          </div>
        </div>
      </div>

      {/* Filters */}
      <GlobalFilterBar
        bounds={bounds}
        filters={filters}
        comparativeGroups={comparativeGroups}
        activeCount={filteredRecords.length}
        totalCount={totalRecords}
        onChange={onChangeFilters}
        onReset={onResetFilters}
      />

      {/* Highlight split: Central Tendency vs Dispersion */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="luxe-card p-5 md:p-6">
          <div className="text-xs font-medium text-[#BE6B91]">Central Tendency</div>
          <h3 className="text-base font-semibold text-[#493344] mt-0.5">Where MAP Pressure Centers</h3>
          <div className="mt-4 grid grid-cols-3 gap-3">
            <div className="rounded-xl bg-[#FFF9FC] border border-[#F0E3EA] p-3.5">
              <div className="text-[11px] text-[#8D7B87]">Mean</div>
              <div className="mt-1 text-lg font-semibold text-[#493344] font-mono tabular-nums">
                {fmt(stats.mean)}
              </div>
              <div className="text-[10.5px] text-[#BE6B91]">kPa</div>
            </div>
            <div className="rounded-xl bg-[#FFF9FC] border border-[#F0E3EA] p-3.5">
              <div className="text-[11px] text-[#8D7B87]">Median</div>
              <div className="mt-1 text-lg font-semibold text-[#493344] font-mono tabular-nums">
                {fmt(stats.median)}
              </div>
              <div className="text-[10.5px] text-[#7F62AE]">kPa</div>
            </div>
            <div className="rounded-xl bg-[#FFF9FC] border border-[#F0E3EA] p-3.5">
              <div className="text-[11px] text-[#8D7B87]">Modal Class</div>
              <div className="mt-1 text-sm font-semibold text-[#493344] font-mono tabular-nums leading-tight">
                {stats.modalClass ? stats.modalClass.label : '—'}
              </div>
              <div className="text-[10.5px] text-[#BE6B91] mt-0.5">
                {stats.modalClass ? `${stats.modalClass.percentage.toFixed(1)}% share` : 'kPa'}
              </div>
            </div>
          </div>
        </div>

        <div className="luxe-card p-5 md:p-6">
          <div className="text-xs font-medium text-[#7F62AE]">Dispersion & Spread</div>
          <h3 className="text-base font-semibold text-[#493344] mt-0.5">
            Variability ({varianceConvention === 'sample' ? 'Sample n − 1' : 'Population n'})
          </h3>
          <div className="mt-4 grid grid-cols-3 gap-3">
            <div className="rounded-xl bg-[#FFF9FC] border border-[#F0E3EA] p-3.5">
              <div className="text-[11px] text-[#8D7B87]">Std Dev</div>
              <div className="mt-1 text-lg font-semibold text-[#493344] font-mono tabular-nums">
                {fmt(stats.stdDev)}
              </div>
              <div className="text-[10.5px] text-[#7F62AE]">kPa</div>
            </div>
            <div className="rounded-xl bg-[#FFF9FC] border border-[#F0E3EA] p-3.5">
              <div className="text-[11px] text-[#8D7B87]">Variance</div>
              <div className="mt-1 text-lg font-semibold text-[#493344] font-mono tabular-nums">
                {fmt(stats.variance)}
              </div>
              <div className="text-[10.5px] text-[#BE6B91]">kPa²</div>
            </div>
            <div className="rounded-xl bg-[#FFF9FC] border border-[#F0E3EA] p-3.5">
              <div className="text-[11px] text-[#8D7B87]">IQR (Q3−Q1)</div>
              <div className="mt-1 text-lg font-semibold text-[#493344] font-mono tabular-nums">
                {fmt(stats.iqr)}
              </div>
              <div className="text-[10.5px] text-[#4C9B79]">kPa</div>
            </div>
          </div>
        </div>
      </div>

      {/* Professional table + Explanation Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 luxe-card overflow-hidden">
          <div className="px-5 py-4 border-b border-[#F0E3EA] flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-[15px] font-semibold text-[#493344]">Complete Statistical Table</h3>
            <span className="text-xs text-[#8D7B87]">Select any row to inspect its formula and interpretation</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-[#FFF9FC] border-b border-[#F0E3EA] text-xs font-semibold text-[#8D7B87]">
                  <th className="px-5 py-3 text-left">Measure</th>
                  <th className="px-5 py-3 text-left hidden sm:table-cell">Group</th>
                  <th className="px-5 py-3 text-right">Value</th>
                  <th className="px-5 py-3 text-right">Unit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F5EAF0]">
                {rows.map((r) => {
                  const active = r.id === selectedId;
                  return (
                    <tr
                      key={r.id}
                      onClick={() => setSelectedId(r.id)}
                      className={`cursor-pointer transition-colors ${
                        active ? 'bg-[#FCE7F3]/55' : 'hover:bg-[#FCE7F3]/22'
                      }`}
                    >
                      <td className="px-5 py-3 text-[13px] font-medium text-[#493344]">{r.name}</td>
                      <td className="px-5 py-3 text-xs text-[#8D7B87] hidden sm:table-cell">{r.group}</td>
                      <td className="px-5 py-3 text-[13px] font-mono font-semibold text-[#BE6B91] text-right tabular-nums whitespace-nowrap">
                        {r.value}
                      </td>
                      <td className="px-5 py-3 text-xs text-[#8D7B87] text-right whitespace-nowrap">
                        {r.unit}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Explanation Panel + Continuous Mode note */}
        <div className="lg:col-span-4 space-y-5 lg:sticky lg:top-[92px]">
          <div className="luxe-card p-5 md:p-6">
            <div className="flex items-center gap-2 text-xs font-medium text-[#BE6B91]">
              <BookOpen className="w-4 h-4" />
              <span>Measure Explanation</span>
            </div>
            <h3 className="mt-2 text-lg font-semibold text-[#493344]">{selected.name}</h3>
            <div className="mt-3 rounded-xl bg-[#FFF9FC] border border-[#F0E3EA] px-3.5 py-2.5 flex items-center justify-between gap-2">
              <span className="font-mono text-xs text-[#493344]">{selected.formula}</span>
              <span className="font-mono text-sm font-semibold text-[#BE6B91] tabular-nums">
                {selected.value} {selected.unit !== '—' ? selected.unit : ''}
              </span>
            </div>
            <p className="mt-3 text-xs text-[#8D7B87] leading-relaxed">{selected.explanation}</p>
            {regression && (
              <div className="mt-4 pt-3 border-t border-[#F5EAF0] text-xs text-[#8D7B87]">
                Linear correlation (VGT vs MAP):{' '}
                <strong className="font-mono text-[#493344]">r = {regression.pearsonR.toFixed(3)}</strong>{' '}
                (association only; does not imply causation).
              </div>
            )}
          </div>

          <div className="luxe-card p-5 bg-gradient-to-br from-white to-[#F7F2FC]">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#7F62AE]">
              <Info className="w-4 h-4 shrink-0" />
              <span>Why Exact Mode Differs for Continuous Data</span>
            </div>
            <p className="mt-2 text-xs text-[#6B5A66] leading-relaxed">
              Manifold absolute pressure is a continuous measurement sampled with decimals. Because tiny noise variations prevent exact numbers from repeating frequently, a raw exact mode can be arbitrary or absent ({stats.exactMode.uniqueCount} unique values across {stats.count} rows). Grouping observations into histogram bins reveals the{' '}
              <strong>modal class</strong>
              {stats.modalClass ? ` (${stats.modalClass.label} kPa, ${stats.modalClass.count} records)` : ''}, giving an accurate picture of true operating density.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
