import React, { useMemo, useState } from 'react';
import type {
  ComparativeGroup,
  DatasetMeta,
  FilterState,
  HistogramBin,
  PageId,
  RegressionStats,
  VGTRecord,
} from '../../types/analytics';
import { calculateBoxPlot } from '../../utils/statistics';
import { EmptyDatasetState, GlobalFilterBar } from '../ui/LuxePrimitives';
import {
  BoxPlotSvgChart,
  MapHistogramChart,
  MapTimeSeriesChart,
  VgtMapScatterChart,
  VgtTimeSeriesChart,
} from '../charts/VgtCharts';

export function VisualizationsPage({
  datasetMeta,
  filteredRecords,
  totalRecords,
  bins,
  binCount,
  onBinCountChange,
  regression,
  comparativeGroups,
  bounds,
  filters,
  varianceConvention,
  precision,
  onChangeFilters,
  onResetFilters,
  onNavigate,
  onLoadSample,
}: {
  datasetMeta: DatasetMeta | null;
  filteredRecords: VGTRecord[];
  totalRecords: number;
  bins: HistogramBin[];
  binCount: number;
  onBinCountChange: (n: number) => void;
  regression: RegressionStats | null;
  comparativeGroups: ComparativeGroup[];
  bounds: { timeMin: number; timeMax: number; vgtMin: number; vgtMax: number };
  filters: FilterState;
  varianceConvention: 'sample' | 'population';
  precision: number;
  onChangeFilters: (next: FilterState) => void;
  onResetFilters: () => void;
  onNavigate: (page: PageId) => void;
  onLoadSample: () => void;
}) {
  const [showTrendLine, setShowTrendLine] = useState(true);

  const singleBoxPlot = useMemo(
    () => calculateBoxPlot(filteredRecords, 'All Filtered MAP', varianceConvention),
    [filteredRecords, varianceConvention]
  );

  if (!datasetMeta) {
    return (
      <EmptyDatasetState
        title="Interactive charts illuminate after data upload"
        description="Upload a CSV or Excel dataset to unlock all six synchronized visualizations: MAP histogram, MAP box plot, comparative box plot, VGT & MAP time traces, and correlation scatter."
        onGoToUpload={() => onNavigate('upload')}
        onLoadSample={onLoadSample}
      />
    );
  }

  return (
    <div className="space-y-6 animate-luxe-enter">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-semibold text-[#493344] tracking-tight">Data Visualizations</h2>
        <p className="mt-1 text-sm text-[#8D7B87]">
          Six synchronized, interactive charts styled across Rose Pink (MAP), Lavender (VGT), Mauve (comparative), Rose Gold (highlights), and Coral (outliers).
        </p>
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

      {/* Row 1: Histogram + Single MAP Box Plot */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        <section className="xl:col-span-7 luxe-card p-5 md:p-6 flex flex-col">
          <div className="mb-3">
            <div className="text-[11px] font-medium text-[#BE6B91]">Chart 1 · Distribution</div>
            <h3 className="text-[16px] font-semibold text-[#493344]">MAP Pressure Histogram</h3>
            <p className="text-xs text-[#8D7B87] mt-0.5">
              Adjust bin resolution to explore pressure density and modal class placement.
            </p>
          </div>
          <div className="flex-1">
            <MapHistogramChart
              bins={bins}
              binCount={binCount}
              onBinCountChange={onBinCountChange}
              precision={1}
              height={295}
            />
          </div>
        </section>

        <section className="xl:col-span-5 luxe-card p-5 md:p-6 flex flex-col">
          <div className="mb-3">
            <div className="text-[11px] font-medium text-[#BE6B91]">Chart 2 · Quartiles</div>
            <h3 className="text-[16px] font-semibold text-[#493344]">MAP Pressure Box Plot</h3>
            <p className="text-xs text-[#8D7B87] mt-0.5">
              Median, Q1–Q3 box, 1.5×IQR whiskers, mean diamond, and coral outliers.
            </p>
          </div>
          <div className="flex-1 flex flex-col justify-center">
            <BoxPlotSvgChart groups={[singleBoxPlot]} precision={precision} height={280} mode="single" />
          </div>
        </section>
      </div>

      {/* Row 2: Comparative Box Plot (full width) */}
      <section className="luxe-card p-5 md:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3 mb-3">
          <div>
            <div className="text-[11px] font-medium text-[#7F62AE]">Chart 3 · Comparative Regimes</div>
            <h3 className="text-[16px] font-semibold text-[#493344]">
              Comparative MAP Box Plot Across VGT Positions
            </h3>
            <p className="text-xs text-[#8D7B87] mt-0.5">
              Side-by-side manifold pressure distributions grouped by VGT vane position setting.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('comparative')}
            className="text-xs font-medium text-[#BE6B91] hover:text-[#493344] cursor-pointer whitespace-nowrap"
          >
            Open comparative breakdown →
          </button>
        </div>
        <BoxPlotSvgChart
          groups={comparativeGroups.map((g) => g.boxPlot)}
          precision={precision}
          height={310}
          mode="comparative"
        />
      </section>

      {/* Row 3: VGT vs Time + MAP vs Time */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-stretch">
        <section className="luxe-card p-5 md:p-6">
          <div className="mb-3">
            <div className="text-[11px] font-medium text-[#7F62AE]">Chart 4 · Actuator Trace</div>
            <h3 className="text-[16px] font-semibold text-[#493344]">VGT Position vs Time</h3>
            <p className="text-xs text-[#8D7B87] mt-0.5">
              Variable geometry vane opening (%) over Time_s
            </p>
          </div>
          <VgtTimeSeriesChart records={filteredRecords} height={285} />
        </section>

        <section className="luxe-card p-5 md:p-6">
          <div className="mb-3">
            <div className="text-[11px] font-medium text-[#BE6B91]">Chart 5 · Pressure Trace</div>
            <h3 className="text-[16px] font-semibold text-[#493344]">MAP Pressure vs Time</h3>
            <p className="text-xs text-[#8D7B87] mt-0.5">
              Manifold absolute pressure (kPa) response over Time_s
            </p>
          </div>
          <MapTimeSeriesChart records={filteredRecords} precision={precision} height={285} />
        </section>
      </div>

      {/* Row 4: VGT vs MAP Scatter Plot + Correlation stats */}
      <section className="luxe-card p-5 md:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
          <div>
            <div className="text-[11px] font-medium text-[#BE6B91]">Chart 6 · Bivariate Association</div>
            <h3 className="text-[16px] font-semibold text-[#493344]">VGT Position vs MAP Relationship</h3>
            <p className="text-xs text-[#8D7B87] mt-0.5">
              Scatter plot with optional ordinary least-squares (OLS) trend line. Correlation reflects statistical association only, not standalone causation.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {regression && (
              <div className="flex items-center gap-4 text-xs font-mono bg-[#FFF9FC] border border-[#F0E3EA] rounded-xl px-3.5 py-2 tabular-nums">
                <span>
                  r = <strong className="text-[#BE6B91]">{regression.pearsonR.toFixed(3)}</strong>
                </span>
                <span className="text-[#D9A7B8]">·</span>
                <span>
                  R² = <strong className="text-[#493344]">{regression.rSquared.toFixed(3)}</strong>
                </span>
                <span className="text-[#D9A7B8] hidden sm:inline">·</span>
                <span className="hidden sm:inline text-[#8D7B87]">
                  MAP ≈ {regression.slope.toFixed(2)}·VGT + {regression.intercept.toFixed(1)}
                </span>
              </div>
            )}
            <button
              type="button"
              onClick={() => setShowTrendLine((v) => !v)}
              className={`px-3 py-2 rounded-xl text-xs font-medium cursor-pointer border transition-colors whitespace-nowrap ${
                showTrendLine
                  ? 'bg-[#FCE7F3] text-[#493344] border-[#E879A9]/40'
                  : 'bg-white text-[#8D7B87] border-[#F0E3EA] hover:text-[#493344]'
              }`}
            >
              {showTrendLine ? 'Hide trend line' : 'Show trend line'}
            </button>
          </div>
        </div>

        <VgtMapScatterChart
          records={filteredRecords}
          regression={regression}
          showTrendLine={showTrendLine}
          precision={precision}
          height={330}
        />
      </section>
    </div>
  );
}
