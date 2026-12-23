import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  AreaChart,
  Area,
  ScatterChart,
  Scatter,
  ReferenceLine,
  PieChart,
  Pie,
  ComposedChart,
  Line,
} from 'recharts';
import type {
  BoxPlotStats,
  ComparativeGroup,
  HistogramBin,
  RegressionStats,
  VGTRecord,
} from '../../types/analytics';

const TOOLTIP_STYLE =
  'rounded-xl bg-white/98 border border-[#F0E3EA] shadow-[0_12px_30px_-10px_rgba(73,51,68,0.18)] px-3.5 py-2.5 text-xs';

export function MapHistogramChart({
  bins,
  binCount,
  onBinCountChange,
  precision = 1,
  height = 300,
}: {
  bins: HistogramBin[];
  binCount: number;
  onBinCountChange?: (n: number) => void;
  precision?: number;
  height?: number;
}) {
  if (bins.length === 0) {
    return (
      <div className="flex items-center justify-center text-sm text-[#8D7B87]" style={{ height }}>
        No observations in current filter range.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {onBinCountChange && (
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-4 text-[#8D7B87]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#E879A9]" />
              Standard bin
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#BE6B91] ring-1 ring-[#D9A7B8]" />
              Modal class
            </span>
          </div>
          <label className="flex items-center gap-2.5 text-[#493344] font-medium">
            <span className="text-[#8D7B87] font-normal">Bins</span>
            <input
              type="range"
              min={5}
              max={36}
              value={binCount}
              onChange={(e) => onBinCountChange(Number(e.target.value))}
              className="luxe-slider w-28"
              aria-label="Histogram bin count"
            />
            <span className="font-mono w-6 text-right tabular-nums">{binCount}</span>
          </label>
        </div>
      )}

      <div style={{ width: '100%', height }}>
        <ResponsiveContainer>
          <BarChart data={bins} margin={{ top: 12, right: 16, left: -8, bottom: 18 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#F4E9EF" vertical={false} />
            <XAxis
              dataKey="midpoint"
              tickFormatter={(v: number) => `${v.toFixed(0)}`}
              tick={{ fill: '#8D7B87', fontSize: 11 }}
              axisLine={{ stroke: '#F0E3EA' }}
              tickLine={false}
              label={{
                value: 'MAP Pressure (kPa)',
                position: 'insideBottom',
                offset: -12,
                fill: '#8D7B87',
                fontSize: 11,
              }}
            />
            <YAxis
              allowDecimals={false}
              tick={{ fill: '#8D7B87', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              label={{
                value: 'Frequency',
                angle: -90,
                position: 'insideLeft',
                offset: 18,
                fill: '#8D7B87',
                fontSize: 11,
              }}
            />
            <Tooltip
              cursor={{ fill: 'rgba(252, 231, 243, 0.35)' }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const b = payload[0].payload as HistogramBin;
                return (
                  <div className={TOOLTIP_STYLE}>
                    <div className="font-semibold text-[#493344] mb-1">
                      {b.start.toFixed(precision)} – {b.end.toFixed(precision)} kPa
                      {b.isModal && <span className="ml-2 text-[#BE6B91] font-medium">Modal class</span>}
                    </div>
                    <div className="space-y-0.5 text-[#8D7B87] font-mono tabular-nums">
                      <div>Count: <span className="text-[#493344] font-medium">{b.count}</span></div>
                      <div>Share: <span className="text-[#493344] font-medium">{b.percentage.toFixed(1)}%</span></div>
                      <div>Cumulative: <span className="text-[#493344] font-medium">{b.cumulativePercentage.toFixed(1)}%</span></div>
                    </div>
                  </div>
                );
              }}
            />
            <Bar dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={52} animationDuration={420}>
              {bins.map((b) => (
                <Cell
                  key={b.index}
                  fill={b.isModal ? '#BE6B91' : '#F2BBD4'}
                  stroke={b.isModal ? '#D9A7B8' : '#E879A9'}
                  strokeWidth={b.isModal ? 1.8 : 0.75}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export function BoxPlotSvgChart({
  groups,
  precision = 2,
  height = 320,
  mode = 'single',
}: {
  groups: BoxPlotStats[];
  precision?: number;
  height?: number;
  mode?: 'single' | 'comparative';
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [hoveredOutlier, setHoveredOutlier] = useState<{
    groupLabel: string;
    time: number;
    vgt: number;
    value: number;
    side: 'low' | 'high';
    cx: number;
    cy: number;
  } | null>(null);

  const valid = groups.filter((g) => g.count > 0);
  if (valid.length === 0) {
    return (
      <div className="flex items-center justify-center text-sm text-[#8D7B87]" style={{ height }}>
        No observations in current filter range.
      </div>
    );
  }

  const viewW = mode === 'single' ? 680 : Math.max(680, valid.length * 124);
  const viewH = 310;
  const pad = { l: 64, r: 30, t: 28, b: 56 };
  const plotW = viewW - pad.l - pad.r;
  const plotH = viewH - pad.t - pad.b;

  const rawMin = Math.min(...valid.map((g) => Math.min(g.min, g.lowerWhisker)));
  const rawMax = Math.max(...valid.map((g) => Math.max(g.max, g.upperWhisker)));
  const yPad = Math.max(4, (rawMax - rawMin) * 0.1);
  const yMin = rawMin - yPad;
  const yMax = rawMax + yPad;
  const scaleY = (v: number) => pad.t + plotH - ((v - yMin) / (yMax - yMin || 1)) * plotH;

  const ticks = Array.from({ length: 5 }, (_, i) => yMin + ((yMax - yMin) * i) / 4);
  const slotW = plotW / valid.length;
  const boxW = mode === 'single' ? Math.min(110, slotW * 0.32) : Math.min(68, slotW * 0.54);

  const fills = mode === 'single'
    ? ['#FCE7F3']
    : ['#E8DDF9', '#FCE7F3', '#F2E5EE', '#E4D4F4', '#F8D8E8', '#EBDCEE'];
  const strokes = mode === 'single'
    ? ['#E879A9']
    : ['#B9A3D8', '#E879A9', '#BE6B91', '#9F84C8', '#D979A4', '#B284B5'];

  const activeGroup = hoveredIdx !== null ? valid[hoveredIdx] : null;

  return (
    <div className="relative space-y-2.5">
      <div className="flex flex-wrap items-center gap-4 text-xs text-[#8D7B87]">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-2 rounded-xs bg-[#FCE7F3] border border-[#E879A9]" />
          Q1–Q3 box (IQR)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-0.5 bg-[#493344]" />
          Median
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rotate-45 bg-[#D9A7B8] border border-[#493344]/40" />
          Mean
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#DF6B78]" />
          Outlier (1.5×IQR)
        </span>
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${viewW} ${viewH}`}
          className="w-full min-w-[440px] select-none"
          style={{ maxHeight: height }}
          role="img"
          aria-label={mode === 'single' ? 'MAP pressure box plot' : 'Comparative MAP box plot by VGT setting'}
        >
          {/* Y grid & ticks */}
          {ticks.map((t, i) => {
            const y = scaleY(t);
            return (
              <g key={i}>
                <line x1={pad.l} x2={viewW - pad.r} y1={y} y2={y} stroke="#F4E9EF" strokeDasharray="3 3" />
                <text x={pad.l - 10} y={y + 4} textAnchor="end" fontSize="11" fill="#8D7B87" fontFamily="JetBrains Mono, monospace">
                  {t.toFixed(0)}
                </text>
              </g>
            );
          })}

          <text
            x={16}
            y={pad.t + plotH / 2}
            textAnchor="middle"
            fontSize="11"
            fill="#8D7B87"
            transform={`rotate(-90 16 ${pad.t + plotH / 2})`}
          >
            MAP (kPa)
          </text>

          {/* Box groups */}
          {valid.map((g, idx) => {
            const cx = pad.l + slotW * idx + slotW / 2;
            const yLow = scaleY(g.lowerWhisker);
            const yHigh = scaleY(g.upperWhisker);
            const yQ1 = scaleY(g.q1);
            const yQ3 = scaleY(g.q3);
            const yMed = scaleY(g.median);
            const yMean = scaleY(g.mean);
            const fill = fills[idx % fills.length];
            const stroke = strokes[idx % strokes.length];
            const isHovered = hoveredIdx === idx;

            return (
              <g
                key={g.label}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-pointer transition-opacity"
              >
                {/* Hover halo column */}
                {isHovered && (
                  <rect
                    x={cx - slotW * 0.42}
                    y={pad.t}
                    width={slotW * 0.84}
                    height={plotH}
                    rx={10}
                    fill="rgba(252, 231, 243, 0.35)"
                  />
                )}

                {/* Whisker line */}
                <line x1={cx} x2={cx} y1={yLow} y2={yHigh} stroke={stroke} strokeWidth={2} strokeDasharray="4 3" />
                {/* Whisker caps */}
                <line x1={cx - boxW * 0.32} x2={cx + boxW * 0.32} y1={yLow} y2={yLow} stroke={stroke} strokeWidth={2.2} strokeLinecap="round" />
                <line x1={cx - boxW * 0.32} x2={cx + boxW * 0.32} y1={yHigh} y2={yHigh} stroke={stroke} strokeWidth={2.2} strokeLinecap="round" />

                {/* Q1-Q3 box */}
                <rect
                  x={cx - boxW / 2}
                  y={yQ3}
                  width={boxW}
                  height={Math.max(4, yQ1 - yQ3)}
                  rx={7}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={isHovered ? 2.4 : 1.75}
                />

                {/* Median line */}
                <line
                  x1={cx - boxW / 2 + 2}
                  x2={cx + boxW / 2 - 2}
                  y1={yMed}
                  y2={yMed}
                  stroke="#493344"
                  strokeWidth={2.8}
                  strokeLinecap="round"
                />

                {/* Mean diamond */}
                <polygon
                  points={`${cx},${yMean - 5.5} ${cx + 5.5},${yMean} ${cx},${yMean + 5.5} ${cx - 5.5},${yMean}`}
                  fill="#D9A7B8"
                  stroke="#493344"
                  strokeWidth={1.1}
                />

                {/* Outliers */}
                {g.outliers.slice(0, 50).map((o, oi) => {
                  const jitter = g.outliers.length > 1 ? ((oi % 3) - 1) * 5.5 : 0;
                  const ox = cx + jitter;
                  const oy = scaleY(o.value);
                  return (
                    <circle
                      key={o.id}
                      cx={ox}
                      cy={oy}
                      r={4.2}
                      fill="#DF6B78"
                      fillOpacity={0.85}
                      stroke="#FFFFFF"
                      strokeWidth={1.2}
                      onMouseEnter={(e) => {
                        e.stopPropagation();
                        setHoveredOutlier({
                          groupLabel: g.label,
                          time: o.time,
                          vgt: o.vgt,
                          value: o.value,
                          side: o.side,
                          cx: ox,
                          cy: oy,
                        });
                      }}
                      onMouseLeave={() => setHoveredOutlier(null)}
                    />
                  );
                })}

                {/* X-axis label */}
                <text x={cx} y={viewH - 28} textAnchor="middle" fontSize="11.5" fontWeight="600" fill="#493344">
                  {g.label}
                </text>
                <text x={cx} y={viewH - 12} textAnchor="middle" fontSize="10.5" fill="#8D7B87" fontFamily="JetBrains Mono, monospace">
                  n={g.count}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Live readout bar below SVG for crisp zero-clip accessibility */}
      <div className="min-h-[38px] rounded-xl bg-[#FFF9FC] border border-[#F0E3EA] px-3.5 py-2 text-xs text-[#8D7B87] flex flex-wrap items-center gap-x-4 gap-y-1">
        {hoveredOutlier ? (
          <>
            <span className="font-semibold text-[#DF6B78]">
              Outlier ({hoveredOutlier.side}) · {hoveredOutlier.groupLabel}
            </span>
            <span className="font-mono text-[#493344] tabular-nums">
              MAP: {hoveredOutlier.value.toFixed(precision)} kPa
            </span>
            <span className="font-mono tabular-nums">Time: {hoveredOutlier.time.toFixed(1)} s</span>
            <span className="font-mono tabular-nums">VGT: {hoveredOutlier.vgt.toFixed(1)}%</span>
          </>
        ) : activeGroup ? (
          <>
            <span className="font-semibold text-[#493344]">{activeGroup.label}</span>
            <span className="font-mono tabular-nums">Med: <b className="text-[#493344]">{activeGroup.median.toFixed(precision)}</b></span>
            <span className="font-mono tabular-nums">Q1–Q3: <b className="text-[#493344]">{activeGroup.q1.toFixed(precision)}–{activeGroup.q3.toFixed(precision)}</b></span>
            <span className="font-mono tabular-nums">IQR: <b className="text-[#493344]">{activeGroup.iqr.toFixed(precision)}</b></span>
            <span className="font-mono tabular-nums">Mean: <b className="text-[#493344]">{activeGroup.mean.toFixed(precision)}</b></span>
            <span className="font-mono tabular-nums">Outliers: <b className="text-[#DF6B78]">{activeGroup.outliers.length}</b></span>
          </>
        ) : (
          <span>Hover any box or coral outlier dot to inspect quartiles, whiskers, mean, and exact timestamp.</span>
        )}
      </div>
    </div>
  );
}

export function MapTimeSeriesChart({
  records,
  precision = 2,
  height = 290,
}: {
  records: VGTRecord[];
  precision?: number;
  height?: number;
}) {
  const ordered = useMemo(() => [...records].sort((a, b) => a.Time_s - b.Time_s), [records]);
  if (ordered.length === 0) {
    return (
      <div className="flex items-center justify-center text-sm text-[#8D7B87]" style={{ height }}>
        No observations in current filter range.
      </div>
    );
  }
  const showDots = ordered.length <= 75;

  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer>
        <AreaChart data={ordered} margin={{ top: 12, right: 16, left: -6, bottom: 16 }}>
          <defs>
            <linearGradient id="mapRoseFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#E879A9" stopOpacity={0.28} />
              <stop offset="85%" stopColor="#FCE7F3" stopOpacity={0.04} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#F4E9EF" vertical={false} />
          <XAxis
            dataKey="Time_s"
            tickFormatter={(v: number) => `${v.toFixed(0)}s`}
            tick={{ fill: '#8D7B87', fontSize: 11 }}
            axisLine={{ stroke: '#F0E3EA' }}
            tickLine={false}
            label={{
              value: 'Time_s (seconds)',
              position: 'insideBottom',
              offset: -10,
              fill: '#8D7B87',
              fontSize: 11,
            }}
          />
          <YAxis
            domain={['auto', 'auto']}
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
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const r = payload[0].payload as VGTRecord;
              return (
                <div className={TOOLTIP_STYLE}>
                  <div className="text-[#8D7B87] font-mono tabular-nums mb-1">t = {r.Time_s.toFixed(1)} s</div>
                  <div className="font-mono font-semibold text-[#BE6B91] text-sm tabular-nums">
                    {r.MAP_kPa.toFixed(precision)} kPa
                  </div>
                  <div className="text-[#8D7B87] font-mono tabular-nums mt-0.5">
                    VGT: {r.VGT_Position_percent.toFixed(1)}%
                  </div>
                </div>
              );
            }}
          />
          <Area
            type="monotone"
            dataKey="MAP_kPa"
            stroke="#E879A9"
            strokeWidth={2.4}
            fill="url(#mapRoseFill)"
            dot={showDots ? { r: 2.5, fill: '#FFFFFF', stroke: '#E879A9', strokeWidth: 1.5 } : false}
            activeDot={{ r: 5, fill: '#E879A9', stroke: '#FFFFFF', strokeWidth: 2 }}
            animationDuration={450}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function VgtTimeSeriesChart({
  records,
  height = 290,
}: {
  records: VGTRecord[];
  height?: number;
}) {
  const ordered = useMemo(() => [...records].sort((a, b) => a.Time_s - b.Time_s), [records]);
  if (ordered.length === 0) {
    return (
      <div className="flex items-center justify-center text-sm text-[#8D7B87]" style={{ height }}>
        No observations in current filter range.
      </div>
    );
  }
  const showDots = ordered.length <= 75;

  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer>
        <AreaChart data={ordered} margin={{ top: 12, right: 16, left: -6, bottom: 16 }}>
          <defs>
            <linearGradient id="vgtLavenderFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#B9A3D8" stopOpacity={0.34} />
              <stop offset="90%" stopColor="#E8DDF9" stopOpacity={0.05} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#F4E9EF" vertical={false} />
          <XAxis
            dataKey="Time_s"
            tickFormatter={(v: number) => `${v.toFixed(0)}s`}
            tick={{ fill: '#8D7B87', fontSize: 11 }}
            axisLine={{ stroke: '#F0E3EA' }}
            tickLine={false}
            label={{
              value: 'Time_s (seconds)',
              position: 'insideBottom',
              offset: -10,
              fill: '#8D7B87',
              fontSize: 11,
            }}
          />
          <YAxis
            domain={[0, 100]}
            tickFormatter={(v: number) => `${v}%`}
            tick={{ fill: '#8D7B87', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            label={{
              value: 'VGT (%)',
              angle: -90,
              position: 'insideLeft',
              offset: 16,
              fill: '#8D7B87',
              fontSize: 11,
            }}
          />
          <Tooltip
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const r = payload[0].payload as VGTRecord;
              return (
                <div className={TOOLTIP_STYLE}>
                  <div className="text-[#8D7B87] font-mono tabular-nums mb-1">t = {r.Time_s.toFixed(1)} s</div>
                  <div className="font-mono font-semibold text-[#6F5499] text-sm tabular-nums">
                    {r.VGT_Position_percent.toFixed(1)}% VGT
                  </div>
                  <div className="text-[#8D7B87] font-mono tabular-nums mt-0.5">
                    MAP: {r.MAP_kPa.toFixed(1)} kPa
                  </div>
                </div>
              );
            }}
          />
          <Area
            type="monotone"
            dataKey="VGT_Position_percent"
            stroke="#9B82C5"
            strokeWidth={2.4}
            fill="url(#vgtLavenderFill)"
            dot={showDots ? { r: 2.5, fill: '#FFFFFF', stroke: '#9B82C5', strokeWidth: 1.5 } : false}
            activeDot={{ r: 5, fill: '#9B82C5', stroke: '#FFFFFF', strokeWidth: 2 }}
            animationDuration={450}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function VgtMapScatterChart({
  records,
  regression,
  showTrendLine = true,
  precision = 2,
  height = 310,
}: {
  records: VGTRecord[];
  regression: RegressionStats | null;
  showTrendLine?: boolean;
  precision?: number;
  height?: number;
}) {
  if (records.length === 0) {
    return (
      <div className="flex items-center justify-center text-sm text-[#8D7B87]" style={{ height }}>
        No observations in current filter range.
      </div>
    );
  }

  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer>
        <ComposedChart margin={{ top: 14, right: 20, left: -6, bottom: 18 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#F4E9EF" />
          <XAxis
            type="number"
            dataKey="VGT_Position_percent"
            name="VGT Position"
            domain={['dataMin - 2', 'dataMax + 2']}
            tickFormatter={(v: number) => `${v.toFixed(0)}%`}
            tick={{ fill: '#8D7B87', fontSize: 11 }}
            axisLine={{ stroke: '#F0E3EA' }}
            tickLine={false}
            label={{
              value: 'VGT Position (%)',
              position: 'insideBottom',
              offset: -12,
              fill: '#8D7B87',
              fontSize: 11,
            }}
          />
          <YAxis
            type="number"
            dataKey="MAP_kPa"
            name="MAP Pressure"
            domain={['auto', 'auto']}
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
            cursor={{ stroke: '#D9A7B8', strokeDasharray: '3 3' }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const p = payload[0].payload as Partial<VGTRecord> & { x?: number; y?: number };
              if (p.Time_s === undefined) return null;
              return (
                <div className={TOOLTIP_STYLE}>
                  <div className="text-[#8D7B87] font-mono tabular-nums mb-1">
                    Row #{p.rowIndex} · t = {p.Time_s.toFixed(1)} s
                  </div>
                  <div className="font-mono text-[#493344] tabular-nums">
                    VGT: <b>{p.VGT_Position_percent?.toFixed(1)}%</b>
                  </div>
                  <div className="font-mono text-[#BE6B91] tabular-nums">
                    MAP: <b>{p.MAP_kPa?.toFixed(precision)} kPa</b>
                  </div>
                </div>
              );
            }}
          />
          <Scatter
            name="Observations"
            data={records}
            fill="#B9A3D8"
            fillOpacity={0.68}
            stroke="#BE6B91"
            strokeWidth={0.75}
            animationDuration={400}
          />
          {showTrendLine && regression && regression.linePoints.length === 2 && (
            <Line
              type="linear"
              data={regression.linePoints.map((pt) => ({
                VGT_Position_percent: pt.x,
                trendY: pt.y,
              }))}
              dataKey="trendY"
              stroke="#E879A9"
              strokeWidth={2.5}
              dot={false}
              activeDot={false}
              isAnimationActive={false}
              name="OLS Trend"
            />
          )}
          {regression && <ReferenceLine y={regression.intercept} stroke="transparent" />}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

const DONUT_COLORS = ['#E8DDF9', '#D9A7B8', '#E879A9', '#BE6B91', '#9B82C5', '#493344'];

export function VgtDistributionDonut({ groups }: { groups: ComparativeGroup[] }) {
  const data = groups.map((g) => ({
    name: g.label,
    value: g.boxPlot.count,
  }));
  const total = data.reduce((s, d) => s + d.value, 0);

  if (data.length === 0) {
    return <div className="text-xs text-[#8D7B87] py-12 text-center">No bands available.</div>;
  }

  return (
    <div className="flex flex-col items-center">
      <div className="relative w-full h-[185px]">
        <ResponsiveContainer>
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              innerRadius={54}
              outerRadius={78}
              paddingAngle={3}
              stroke="#FFFFFF"
              strokeWidth={2}
              animationDuration={450}
            >
              {data.map((entry, idx) => (
                <Cell key={entry.name} fill={DONUT_COLORS[idx % DONUT_COLORS.length]} />
              ))}
            </Pie>
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const d = payload[0].payload as { name: string; value: number };
                return (
                  <div className={TOOLTIP_STYLE}>
                    <div className="font-semibold text-[#493344]">{d.name}</div>
                    <div className="font-mono text-[#8D7B87] tabular-nums">
                      {d.value} rows ({((d.value / total) * 100).toFixed(1)}%)
                    </div>
                  </div>
                );
              }}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span className="text-xl font-semibold text-[#493344] tabular-nums leading-none">
            {total}
          </span>
          <span className="text-[11px] text-[#8D7B87] mt-1">records</span>
        </div>
      </div>

      <div className="w-full mt-2 space-y-1.5">
        {data.map((d, idx) => (
          <div key={d.name} className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-2 text-[#493344] truncate">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: DONUT_COLORS[idx % DONUT_COLORS.length] }}
              />
              <span className="truncate">{d.name}</span>
            </span>
            <span className="font-mono text-[#8D7B87] tabular-nums">
              {((d.value / total) * 100).toFixed(1)}%
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* Re-export ScatterChart just in case callers want it directly */
export { ScatterChart };
