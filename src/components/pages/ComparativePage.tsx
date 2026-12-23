import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { ArrowRightLeft } from 'lucide-react';
import type {
  ComparativeGroup,
  DatasetMeta,
  FilterState,
  PageId,
  VGTRecord,
} from '../../types/analytics';
import { EmptyDatasetState, GlobalFilterBar } from '../ui/LuxePrimitives';
import { BoxPlotSvgChart } from '../charts/VgtCharts';

export function ComparativePage({
  datasetMeta,
  filteredRecords,
  totalRecords,
  comparativeGroups,
  bounds,
  filters,
  precision,
  onChangeFilters,
  onResetFilters,
  onNavigate,
  onLoadSample,
}: {
  datasetMeta: DatasetMeta | null;
  filteredRecords: VGTRecord[];
  totalRecords: number;
  comparativeGroups: ComparativeGroup[];
  bounds: { timeMin: number; timeMax: number; vgtMin: number; vgtMax: number };
  filters: FilterState;
  precision: number;
  onChangeFilters: (next: FilterState) => void;
  onResetFilters: () => void;
  onNavigate: (page: PageId) => void;
  onLoadSample: () => void;
}) {
  const [groupAKey, setGroupAKey] = useState<string>('');
  const [groupBKey, setGroupBKey] = useState<string>('');

  useEffect(() => {
    if (comparativeGroups.length === 0) return;
    if (!comparativeGroups.some((g) => g.key === groupAKey)) {
      setGroupAKey(comparativeGroups[0].key);
    }
    if (!comparativeGroups.some((g) => g.key === groupBKey)) {
      setGroupBKey(comparativeGroups[comparativeGroups.length - 1].key);
    }
  }, [comparativeGroups, groupAKey, groupBKey]);

  if (!datasetMeta) {
    return (
      <EmptyDatasetState
        title="Compare MAP pressure across VGT operating bands"
        description="Upload a CSV or Excel dataset to compare medians, interquartile spreads, and outlier counts across distinct VGT actuator settings."
        onGoToUpload={() => onNavigate('upload')}
        onLoadSample={onLoadSample}
      />
    );
  }

  const groupA = comparativeGroups.find((g) => g.key === groupAKey) ?? comparativeGroups[0];
  const groupB =
    comparativeGroups.find((g) => g.key === groupBKey) ??
    comparativeGroups[comparativeGroups.length - 1];

  const barData = comparativeGroups.map((g) => ({
    label: g.label,
    Mean: Number(g.boxPlot.mean.toFixed(precision)),
    Median: Number(g.boxPlot.median.toFixed(precision)),
    IQR: Number(g.boxPlot.iqr.toFixed(precision)),
  }));

  const fmt = (v: number) => v.toFixed(precision);

  return (
    <div className="space-y-6 animate-luxe-enter">
      <div>
        <h2 className="text-2xl font-semibold text-[#493344] tracking-tight">Comparative Analysis</h2>
        <p className="mt-1 text-sm text-[#8D7B87]">
          Side-by-side comparison of manifold pressure distributions across VGT position regimes.
        </p>
      </div>

      <GlobalFilterBar
        bounds={bounds}
        filters={filters}
        comparativeGroups={comparativeGroups}
        activeCount={filteredRecords.length}
        totalCount={totalRecords}
        onChange={onChangeFilters}
        onReset={onResetFilters}
      />

      {/* Comparative Box Plot */}
      <section className="luxe-card p-5 md:p-6">
        <div className="mb-3">
          <h3 className="text-[16px] font-semibold text-[#493344]">MAP Pressure by VGT Setting</h3>
          <p className="text-xs text-[#8D7B87] mt-0.5">
            Each box summarizes Q1, median, Q3, whiskers (1.5×IQR), mean marker, and outliers within the labeled VGT band.
          </p>
        </div>
        <BoxPlotSvgChart
          groups={comparativeGroups.map((g) => g.boxPlot)}
          precision={precision}
          height={320}
          mode="comparative"
        />
      </section>

      {/* Delta Comparator + Bar Chart */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        {/* Two-band selector */}
        <section className="xl:col-span-5 luxe-card p-5 md:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-[#BE6B91]">
              <ArrowRightLeft className="w-4 h-4" />
              <span>Head-to-Head Regime Delta</span>
            </div>
            <h3 className="text-[16px] font-semibold text-[#493344] mt-1">Compare Any Two VGT Bands</h3>

            {groupA && groupB && (
              <>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <label className="text-xs text-[#8D7B87]">
                    Band A
                    <select
                      value={groupA.key}
                      onChange={(e) => setGroupAKey(e.target.value)}
                      className="mt-1 w-full h-10 px-3 rounded-xl bg-[#FFF9FC] border border-[#F0E3EA] text-sm font-medium text-[#493344] focus:border-[#E879A9] focus:outline-none"
                    >
                      {comparativeGroups.map((g) => (
                        <option key={g.key} value={g.key}>
                          {g.label} (n={g.boxPlot.count})
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="text-xs text-[#8D7B87]">
                    Band B
                    <select
                      value={groupB.key}
                      onChange={(e) => setGroupBKey(e.target.value)}
                      className="mt-1 w-full h-10 px-3 rounded-xl bg-[#FFF9FC] border border-[#F0E3EA] text-sm font-medium text-[#493344] focus:border-[#E879A9] focus:outline-none"
                    >
                      {comparativeGroups.map((g) => (
                        <option key={g.key} value={g.key}>
                          {g.label} (n={g.boxPlot.count})
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="mt-5 divide-y divide-[#F5EAF0]">
                  {[
                    {
                      metric: 'Mean MAP',
                      a: groupA.boxPlot.mean,
                      b: groupB.boxPlot.mean,
                      unit: 'kPa',
                    },
                    {
                      metric: 'Median MAP',
                      a: groupA.boxPlot.median,
                      b: groupB.boxPlot.median,
                      unit: 'kPa',
                    },
                    {
                      metric: 'IQR Spread',
                      a: groupA.boxPlot.iqr,
                      b: groupB.boxPlot.iqr,
                      unit: 'kPa',
                    },
                    {
                      metric: 'Std Deviation',
                      a: groupA.boxPlot.stdDev,
                      b: groupB.boxPlot.stdDev,
                      unit: 'kPa',
                    },
                  ].map((row) => {
                    const delta = row.b - row.a;
                    return (
                      <div key={row.metric} className="py-3 flex items-center justify-between gap-2 text-xs">
                        <div>
                          <div className="font-medium text-[#493344]">{row.metric}</div>
                          <div className="text-[#8D7B87] font-mono tabular-nums mt-0.5">
                            {fmt(row.a)} → {fmt(row.b)} {row.unit}
                          </div>
                        </div>
                        <span
                          className={`font-mono font-semibold tabular-nums ${
                            delta > 0 ? 'text-[#BE6B91]' : delta < 0 ? 'text-[#7F62AE]' : 'text-[#8D7B87]'
                          }`}
                        >
                          {delta >= 0 ? '+' : ''}
                          {fmt(delta)} {row.unit}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
          <p className="mt-4 pt-3 border-t border-[#F5EAF0] text-[11px] text-[#8D7B87]">
            Deltas report observed differences (Band B − Band A) across filtered records only.
          </p>
        </section>

        {/* Mean & Median Bar Comparison */}
        <section className="xl:col-span-7 luxe-card p-5 md:p-6">
          <div className="mb-3">
            <h3 className="text-[16px] font-semibold text-[#493344]">Mean vs Median MAP by Band</h3>
            <p className="text-xs text-[#8D7B87] mt-0.5">
              Divergence between mean and median bars indicates within-band skewness.
            </p>
          </div>
          <div className="h-[280px] w-full">
            <ResponsiveContainer>
              <BarChart data={barData} margin={{ top: 10, right: 16, left: -6, bottom: 12 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F4E9EF" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#493344', fontSize: 11.5 }}
                  axisLine={{ stroke: '#F0E3EA' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#8D7B87', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  label={{
                    value: 'MAP (kPa)',
                    angle: -90,
                    position: 'insideLeft',
                    offset: 16,
                    fill: '#8D7B87',
                    fontSize: 11,
                  }}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(252,231,243,0.3)' }}
                  contentStyle={{
                    borderRadius: 12,
                    border: '1px solid #F0E3EA',
                    fontSize: 12,
                    boxShadow: '0 10px 24px -10px rgba(73,51,68,0.16)',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Mean" fill="#E879A9" radius={[6, 6, 0, 0]} maxBarSize={36} />
                <Bar dataKey="Median" fill="#B9A3D8" radius={[6, 6, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Detailed regime table */}
      <section className="luxe-card overflow-hidden">
        <div className="px-5 py-4 border-b border-[#F0E3EA]">
          <h3 className="text-[15px] font-semibold text-[#493344]">VGT Regime Statistical Matrix</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="bg-[#FFF9FC] border-b border-[#F0E3EA] text-xs font-semibold text-[#8D7B87]">
                <th className="px-5 py-3 text-left">VGT Band</th>
                <th className="px-4 py-3 text-right">n</th>
                <th className="px-4 py-3 text-right">Mean</th>
                <th className="px-4 py-3 text-right">Median</th>
                <th className="px-4 py-3 text-right">Std Dev</th>
                <th className="px-4 py-3 text-right">IQR</th>
                <th className="px-4 py-3 text-right">Min</th>
                <th className="px-4 py-3 text-right">Max</th>
                <th className="px-5 py-3 text-right">Outliers</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F5EAF0]">
              {comparativeGroups.map((g) => (
                <tr key={g.key} className="hover:bg-[#FCE7F3]/25 transition-colors">
                  <td className="px-5 py-3 text-xs font-semibold text-[#493344] whitespace-nowrap">{g.label}</td>
                  <td className="px-4 py-3 text-xs font-mono text-[#8D7B87] text-right tabular-nums">{g.boxPlot.count}</td>
                  <td className="px-4 py-3 text-xs font-mono font-semibold text-[#BE6B91] text-right tabular-nums">{fmt(g.boxPlot.mean)}</td>
                  <td className="px-4 py-3 text-xs font-mono text-[#493344] text-right tabular-nums">{fmt(g.boxPlot.median)}</td>
                  <td className="px-4 py-3 text-xs font-mono text-[#493344] text-right tabular-nums">{fmt(g.boxPlot.stdDev)}</td>
                  <td className="px-4 py-3 text-xs font-mono text-[#493344] text-right tabular-nums">{fmt(g.boxPlot.iqr)}</td>
                  <td className="px-4 py-3 text-xs font-mono text-[#8D7B87] text-right tabular-nums">{fmt(g.boxPlot.min)}</td>
                  <td className="px-4 py-3 text-xs font-mono text-[#8D7B87] text-right tabular-nums">{fmt(g.boxPlot.max)}</td>
                  <td
                    className={`px-5 py-3 text-xs font-mono font-semibold text-right tabular-nums ${
                      g.boxPlot.outliers.length > 0 ? 'text-[#DF6B78]' : 'text-[#4C9B79]'
                    }`}
                  >
                    {g.boxPlot.outliers.length}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
