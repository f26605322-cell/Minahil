import { jsPDF } from 'jspdf';
import type {
  ComparativeGroup,
  DatasetMeta,
  EngineeringInsight,
  HistogramBin,
  RegressionStats,
  SummaryStats,
  VGTRecord,
} from '../types/analytics';
import { calculateBoxPlot, getVgtBandLabel } from './statistics';

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function escapeCsvCell(val: string | number): string {
  const str = String(val);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportSummaryCsv(
  stats: SummaryStats,
  regression: RegressionStats | null,
  meta: DatasetMeta,
  precision = 2
) {
  const fmt = (v: number) => v.toFixed(precision);
  const rows: Array<[string, string, string, string]> = [
    ['Metric', 'Value', 'Unit', 'Notes'],
    ['Dataset File', meta.fileName, '-', meta.isSample ? 'Demonstration dataset' : 'Uploaded dataset'],
    ['Variance Convention', stats.varianceConvention === 'sample' ? 'Sample (n - 1)' : 'Population (n)', '-', 'Applied to variance and standard deviation'],
    ['Total Filtered Records', String(stats.count), 'rows', `Time window ${stats.timeMin.toFixed(1)} to ${stats.timeMax.toFixed(1)} s`],
    ['Mean MAP Pressure', fmt(stats.mean), 'kPa', 'Arithmetic mean'],
    ['Median MAP Pressure', fmt(stats.median), 'kPa', '50th percentile (Type 7 linear interpolation)'],
    [
      'Exact Mode MAP',
      stats.exactMode.hasMeaningfulMode ? stats.exactMode.values.map(fmt).join('; ') : 'Not meaningful (continuous)',
      'kPa',
      `Max exact frequency: ${stats.exactMode.maxFrequency}`,
    ],
    [
      'Modal Class (Histogram)',
      stats.modalClass ? stats.modalClass.label : '-',
      'kPa',
      stats.modalClass ? `${stats.modalClass.count} records (${stats.modalClass.percentage.toFixed(1)}%)` : '-',
    ],
    ['Minimum MAP', fmt(stats.min), 'kPa', 'Smallest observation'],
    ['Maximum MAP', fmt(stats.max), 'kPa', 'Largest observation'],
    ['Range', fmt(stats.range), 'kPa', 'Max - Min'],
    ['Variance', fmt(stats.variance), 'kPa^2', stats.varianceConvention === 'sample' ? 'Sample divisor (n - 1)' : 'Population divisor (n)'],
    ['Standard Deviation', fmt(stats.stdDev), 'kPa', 'Square root of variance'],
    ['Coefficient of Variation', stats.cvPercent.toFixed(2), '%', 'SD / |Mean| * 100'],
    ['First Quartile (Q1)', fmt(stats.q1), 'kPa', '25th percentile'],
    ['Third Quartile (Q3)', fmt(stats.q3), 'kPa', '75th percentile'],
    ['Interquartile Range (IQR)', fmt(stats.iqr), 'kPa', 'Q3 - Q1'],
    ['Lower Tukey Fence', fmt(stats.lowerFence), 'kPa', 'Q1 - 1.5 * IQR'],
    ['Upper Tukey Fence', fmt(stats.upperFence), 'kPa', 'Q3 + 1.5 * IQR'],
    ['Tukey Outliers Detected', String(stats.outlierCount), 'rows', 'Outside 1.5 * IQR fences'],
    ['Skewness (Fisher-Pearson)', stats.skewness.toFixed(4), '-', 'Sample skewness'],
    ['Excess Kurtosis', stats.excessKurtosis.toFixed(4), '-', 'Relative to normal (0)'],
    ['Mean VGT Position', stats.vgtMean.toFixed(precision), '%', `Range ${stats.vgtMin.toFixed(1)}% to ${stats.vgtMax.toFixed(1)}%`],
    ['Latest VGT Position', stats.latestVgt.toFixed(precision), '%', `At t = ${stats.latestTime.toFixed(1)} s`],
  ];

  if (regression) {
    rows.push(['Pearson Correlation (VGT vs MAP)', regression.pearsonR.toFixed(4), '-', 'Linear association only; does not imply causation']);
    rows.push(['R-Squared', regression.rSquared.toFixed(4), '-', 'OLS linear determination']);
    rows.push(['OLS Regression Slope', regression.slope.toFixed(4), 'kPa/%', `Intercept: ${regression.intercept.toFixed(3)} kPa`]);
  }

  const csv = rows.map((row) => row.map(escapeCsvCell).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const baseName = meta.fileName.replace(/\.[^.]+$/, '');
  triggerDownload(blob, `${baseName}_statistical_summary.csv`);
}

export function exportProcessedDatasetCsv(
  records: VGTRecord[],
  stats: SummaryStats,
  comparativeGroups: ComparativeGroup[],
  meta: DatasetMeta
) {
  const header = ['Row_Index', 'Time_s', 'VGT_Position_percent', 'MAP_kPa', 'VGT_Band', 'Is_Tukey_Outlier', 'Outlier_Side', 'Interpolated'];
  const lines = [header.join(',')];

  for (const r of records) {
    const isLow = r.MAP_kPa < stats.lowerFence;
    const isHigh = r.MAP_kPa > stats.upperFence;
    const side = isLow ? 'low' : isHigh ? 'high' : 'none';
    const band = getVgtBandLabel(r.VGT_Position_percent, comparativeGroups);
    lines.push(
      [
        r.rowIndex,
        r.Time_s,
        r.VGT_Position_percent,
        r.MAP_kPa,
        escapeCsvCell(band),
        isLow || isHigh ? 'true' : 'false',
        side,
        r.wasInterpolated ? 'true' : 'false',
      ].join(',')
    );
  }

  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const baseName = meta.fileName.replace(/\.[^.]+$/, '');
  triggerDownload(blob, `${baseName}_processed.csv`);
}

/* -------------------------------------------------------------------------- */
/* High-resolution Canvas 2D chart renderers for crisp PDF embedding          */
/* (Zero dependency on DOM scraping / oklch colors!)                          */
/* -------------------------------------------------------------------------- */

function makeCanvas(w = 960, h = 420): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#F0E3EA';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, w - 2, h - 2);
  return [c, ctx];
}

function drawChartTitle(ctx: CanvasRenderingContext2D, title: string, subtitle: string) {
  ctx.fillStyle = '#493344';
  ctx.font = 'bold 20px "Plus Jakarta Sans", Helvetica, Arial, sans-serif';
  ctx.fillText(title, 34, 38);
  ctx.fillStyle = '#8D7B87';
  ctx.font = '13px "Plus Jakarta Sans", Helvetica, Arial, sans-serif';
  ctx.fillText(subtitle, 34, 58);
}

function renderHistogramPng(bins: HistogramBin[]): string {
  const [c, ctx] = makeCanvas(960, 400);
  drawChartTitle(ctx, 'MAP Pressure Histogram', 'Frequency distribution with modal class highlighted in Rose Gold / Deep Rose');

  const pad = { l: 64, r: 30, t: 82, b: 64 };
  const pw = c.width - pad.l - pad.r;
  const ph = c.height - pad.t - pad.b;
  const maxY = Math.max(1, ...bins.map((b) => b.count));

  // Gridlines
  ctx.strokeStyle = '#F5EAF0';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const y = pad.t + ph - (i / 4) * ph;
    ctx.beginPath();
    ctx.moveTo(pad.l, y);
    ctx.lineTo(pad.l + pw, y);
    ctx.stroke();
    ctx.fillStyle = '#8D7B87';
    ctx.font = '11px Helvetica, Arial, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(String(Math.round((maxY * i) / 4)), pad.l - 10, y + 4);
  }

  const gap = 4;
  const bw = Math.max(4, (pw - gap * (bins.length - 1)) / Math.max(1, bins.length));
  bins.forEach((b, i) => {
    const x = pad.l + i * (bw + gap);
    const bh = (b.count / maxY) * ph;
    const y = pad.t + ph - bh;
    ctx.fillStyle = b.isModal ? '#BE6B91' : '#F3BDD6';
    ctx.fillRect(x, y, bw, bh);
    if (b.isModal) {
      ctx.strokeStyle = '#D9A7B8';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, bw, bh);
    }
    if (bins.length <= 14 || i % Math.ceil(bins.length / 10) === 0) {
      ctx.fillStyle = '#8D7B87';
      ctx.font = '10px Helvetica, Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(b.midpoint.toFixed(0), x + bw / 2, pad.t + ph + 18);
    }
  });

  ctx.textAlign = 'center';
  ctx.fillStyle = '#493344';
  ctx.font = '12px Helvetica, Arial, sans-serif';
  ctx.fillText('MAP Pressure (kPa)', pad.l + pw / 2, c.height - 16);

  return c.toDataURL('image/png');
}

function renderTimeSeriesPng(
  records: VGTRecord[],
  field: 'MAP_kPa' | 'VGT_Position_percent',
  title: string,
  subtitle: string,
  yLabel: string,
  strokeColor: string,
  fillRgba: string
): string {
  const [c, ctx] = makeCanvas(960, 390);
  drawChartTitle(ctx, title, subtitle);

  const ordered = [...records].sort((a, b) => a.Time_s - b.Time_s);
  const pad = { l: 68, r: 30, t: 82, b: 58 };
  const pw = c.width - pad.l - pad.r;
  const ph = c.height - pad.t - pad.b;

  const xs = ordered.map((r) => r.Time_s);
  const ys = ordered.map((r) => r[field]);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const rawMinY = Math.min(...ys);
  const rawMaxY = Math.max(...ys);
  const yPad = (rawMaxY - rawMinY || 10) * 0.1;
  const minY = rawMinY - yPad;
  const maxY = rawMaxY + yPad;

  const mapX = (x: number) => pad.l + ((x - minX) / (maxX - minX || 1)) * pw;
  const mapY = (y: number) => pad.t + ph - ((y - minY) / (maxY - minY || 1)) * ph;

  ctx.strokeStyle = '#F5EAF0';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const val = minY + ((maxY - minY) * i) / 4;
    const y = mapY(val);
    ctx.beginPath();
    ctx.moveTo(pad.l, y);
    ctx.lineTo(pad.l + pw, y);
    ctx.stroke();
    ctx.fillStyle = '#8D7B87';
    ctx.font = '11px Helvetica, Arial, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(val.toFixed(0), pad.l - 10, y + 4);
  }

  for (let i = 0; i <= 5; i++) {
    const val = minX + ((maxX - minX) * i) / 5;
    const x = mapX(val);
    ctx.fillStyle = '#8D7B87';
    ctx.font = '11px Helvetica, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${val.toFixed(0)}s`, x, pad.t + ph + 20);
  }

  // Area fill
  ctx.beginPath();
  ordered.forEach((r, idx) => {
    const x = mapX(r.Time_s);
    const y = mapY(r[field]);
    if (idx === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.lineTo(mapX(ordered[ordered.length - 1].Time_s), pad.t + ph);
  ctx.lineTo(mapX(ordered[0].Time_s), pad.t + ph);
  ctx.closePath();
  ctx.fillStyle = fillRgba;
  ctx.fill();

  // Line
  ctx.beginPath();
  ordered.forEach((r, idx) => {
    const x = mapX(r.Time_s);
    const y = mapY(r[field]);
    if (idx === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 2.6;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#493344';
  ctx.font = '12px Helvetica, Arial, sans-serif';
  ctx.fillText(`Time_s (s) — ${yLabel}`, pad.l + pw / 2, c.height - 14);

  return c.toDataURL('image/png');
}

function renderComparativeBoxPng(groups: ComparativeGroup[], overallRecords: VGTRecord[]): string {
  const [c, ctx] = makeCanvas(960, 410);
  const drawGroups = groups.length > 0 ? groups.map((g) => g.boxPlot) : [calculateBoxPlot(overallRecords, 'All MAP')];
  drawChartTitle(
    ctx,
    groups.length > 1 ? 'Comparative MAP Box Plot by VGT Setting' : 'MAP Pressure Box Plot',
    'Median line, Q1–Q3 box, 1.5×IQR Tukey whiskers, mean marker, and coral outliers'
  );

  const pad = { l: 68, r: 30, t: 84, b: 60 };
  const pw = c.width - pad.l - pad.r;
  const ph = c.height - pad.t - pad.b;

  const minY = Math.min(...drawGroups.map((g) => g.min)) - 6;
  const maxY = Math.max(...drawGroups.map((g) => g.max)) + 6;
  const mapY = (v: number) => pad.t + ph - ((v - minY) / (maxY - minY || 1)) * ph;

  ctx.strokeStyle = '#F5EAF0';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const val = minY + ((maxY - minY) * i) / 4;
    const y = mapY(val);
    ctx.beginPath();
    ctx.moveTo(pad.l, y);
    ctx.lineTo(pad.l + pw, y);
    ctx.stroke();
    ctx.fillStyle = '#8D7B87';
    ctx.font = '11px Helvetica, Arial, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`${val.toFixed(0)}`, pad.l - 10, y + 4);
  }

  const slotW = pw / Math.max(1, drawGroups.length);
  const boxW = Math.min(82, slotW * 0.48);

  drawGroups.forEach((g, idx) => {
    const cx = pad.l + slotW * idx + slotW / 2;
    const yLow = mapY(g.lowerWhisker);
    const yHigh = mapY(g.upperWhisker);
    const yQ1 = mapY(g.q1);
    const yQ3 = mapY(g.q3);
    const yMed = mapY(g.median);

    // Whisker stem
    ctx.strokeStyle = '#BE6B91';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, yLow);
    ctx.lineTo(cx, yHigh);
    ctx.stroke();

    // Caps
    ctx.beginPath();
    ctx.moveTo(cx - boxW * 0.32, yLow);
    ctx.lineTo(cx + boxW * 0.32, yLow);
    ctx.moveTo(cx - boxW * 0.32, yHigh);
    ctx.lineTo(cx + boxW * 0.32, yHigh);
    ctx.stroke();

    // Box
    ctx.fillStyle = idx % 2 === 0 ? '#FCE7F3' : '#E8DDF9';
    ctx.fillRect(cx - boxW / 2, yQ3, boxW, Math.max(2, yQ1 - yQ3));
    ctx.strokeStyle = idx % 2 === 0 ? '#E879A9' : '#B9A3D8';
    ctx.lineWidth = 2;
    ctx.strokeRect(cx - boxW / 2, yQ3, boxW, Math.max(2, yQ1 - yQ3));

    // Median line
    ctx.strokeStyle = '#493344';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - boxW / 2, yMed);
    ctx.lineTo(cx + boxW / 2, yMed);
    ctx.stroke();

    // Outliers
    g.outliers.slice(0, 40).forEach((o) => {
      ctx.beginPath();
      ctx.arc(cx, mapY(o.value), 4, 0, Math.PI * 2);
      ctx.fillStyle = '#DF6B78';
      ctx.fill();
    });

    ctx.fillStyle = '#493344';
    ctx.font = 'bold 12px Helvetica, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(g.label, cx, pad.t + ph + 22);
    ctx.fillStyle = '#8D7B87';
    ctx.font = '10px Helvetica, Arial, sans-serif';
    ctx.fillText(`n=${g.count}`, cx, pad.t + ph + 38);
  });

  return c.toDataURL('image/png');
}

function renderScatterPng(records: VGTRecord[], regression: RegressionStats | null): string {
  const [c, ctx] = makeCanvas(960, 410);
  drawChartTitle(
    ctx,
    'VGT Position vs MAP Pressure Relationship',
    regression
      ? `Pearson r = ${regression.pearsonR.toFixed(3)} · R² = ${regression.rSquared.toFixed(3)} · Correlation does not imply causation`
      : 'Scatter plot of recorded VGT and MAP pairs'
  );

  const pad = { l: 68, r: 30, t: 84, b: 58 };
  const pw = c.width - pad.l - pad.r;
  const ph = c.height - pad.t - pad.b;

  const xs = records.map((r) => r.VGT_Position_percent);
  const ys = records.map((r) => r.MAP_kPa);
  const minX = Math.min(...xs) - 2;
  const maxX = Math.max(...xs) + 2;
  const minY = Math.min(...ys) - 8;
  const maxY = Math.max(...ys) + 8;

  const mapX = (x: number) => pad.l + ((x - minX) / (maxX - minX || 1)) * pw;
  const mapY = (y: number) => pad.t + ph - ((y - minY) / (maxY - minY || 1)) * ph;

  ctx.strokeStyle = '#F5EAF0';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const val = minY + ((maxY - minY) * i) / 4;
    const y = mapY(val);
    ctx.beginPath();
    ctx.moveTo(pad.l, y);
    ctx.lineTo(pad.l + pw, y);
    ctx.stroke();
    ctx.fillStyle = '#8D7B87';
    ctx.font = '11px Helvetica, Arial, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(val.toFixed(0), pad.l - 10, y + 4);
  }
  for (let i = 0; i <= 5; i++) {
    const val = minX + ((maxX - minX) * i) / 5;
    const x = mapX(val);
    ctx.fillStyle = '#8D7B87';
    ctx.font = '11px Helvetica, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${val.toFixed(0)}%`, x, pad.t + ph + 20);
  }

  // Points
  records.forEach((r) => {
    ctx.beginPath();
    ctx.arc(mapX(r.VGT_Position_percent), mapY(r.MAP_kPa), 3.6, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(185, 163, 216, 0.72)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(190, 107, 145, 0.45)';
    ctx.lineWidth = 1;
    ctx.stroke();
  });

  // OLS line
  if (regression && regression.linePoints.length === 2) {
    ctx.beginPath();
    ctx.moveTo(mapX(regression.linePoints[0].x), mapY(regression.linePoints[0].y));
    ctx.lineTo(mapX(regression.linePoints[1].x), mapY(regression.linePoints[1].y));
    ctx.strokeStyle = '#E879A9';
    ctx.lineWidth = 2.8;
    ctx.stroke();
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = '#493344';
  ctx.font = '12px Helvetica, Arial, sans-serif';
  ctx.fillText('VGT_Position_percent (%)', pad.l + pw / 2, c.height - 14);

  return c.toDataURL('image/png');
}

export async function exportAnalysisPdf(params: {
  meta: DatasetMeta;
  records: VGTRecord[];
  stats: SummaryStats;
  bins: HistogramBin[];
  regression: RegressionStats | null;
  comparativeGroups: ComparativeGroup[];
  insights: EngineeringInsight[];
  analystName: string;
  labName: string;
  precision: number;
  includeCharts: boolean;
  includeMethodology: boolean;
}) {
  const {
    meta,
    records,
    stats,
    bins,
    regression,
    comparativeGroups,
    insights,
    analystName,
    labName,
    precision,
    includeCharts,
    includeMethodology,
  } = params;

  const fmt = (v: number) => v.toFixed(precision);
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = 210;
  const margin = 16;
  const contentW = pageW - margin * 2;
  let y = 18;

  const addPageHeader = (sectionTitle: string) => {
    doc.addPage();
    doc.setFillColor(255, 249, 252);
    doc.rect(0, 0, pageW, 297, 'F');
    doc.setDrawColor(240, 227, 234);
    doc.line(margin, 14, pageW - margin, 14);
    doc.setFontSize(8.5);
    doc.setTextColor(141, 123, 135);
    doc.text(`VGT Performance Analytics  ·  ${meta.fileName}`, margin, 11);
    doc.text(sectionTitle, pageW - margin, 11, { align: 'right' });
    y = 24;
  };

  // Page 1 cover backdrop
  doc.setFillColor(255, 249, 252);
  doc.rect(0, 0, pageW, 297, 'F');

  // Top rose-gold accent rule
  doc.setFillColor(232, 121, 169);
  doc.rect(0, 0, pageW, 4, 'F');

  // Header Card
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(240, 227, 234);
  doc.roundedRect(margin, y, contentW, 42, 4, 4, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.setTextColor(73, 51, 68);
  doc.text('VGT Performance Analytics Report', margin + 8, y + 15);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(141, 123, 135);
  doc.text(`${labName}  ·  Prepared by ${analystName}`, margin + 8, y + 23);

  doc.setFontSize(9);
  doc.setTextColor(190, 107, 145);
  const tag = meta.isSample ? 'Demonstration Sample Dataset' : 'Uploaded Engineering Dataset';
  doc.text(`${meta.fileName}  ·  ${tag}  ·  Generated ${new Date().toLocaleString()}`, margin + 8, y + 32);

  y += 52;

  // KPI Grid (4x2)
  const kpis = [
    ['Filtered Records', String(stats.count), `${stats.timeMin.toFixed(1)}–${stats.timeMax.toFixed(1)} s`],
    ['Mean MAP', `${fmt(stats.mean)} kPa`, 'Arithmetic average'],
    ['Median MAP', `${fmt(stats.median)} kPa`, '50th percentile'],
    ['Modal Class', stats.modalClass ? `${stats.modalClass.label}` : '—', stats.modalClass ? `${stats.modalClass.percentage.toFixed(1)}% of data` : 'kPa'],
    ['Std Deviation', `${fmt(stats.stdDev)} kPa`, stats.varianceConvention === 'sample' ? 'Sample (n − 1)' : 'Population (n)'],
    ['Minimum MAP', `${fmt(stats.min)} kPa`, 'Observed floor'],
    ['Maximum MAP', `${fmt(stats.max)} kPa`, 'Observed peak'],
    ['Tukey Outliers', String(stats.outlierCount), '1.5 × IQR threshold'],
  ];

  const cardW = (contentW - 9) / 4;
  kpis.forEach((k, i) => {
    const col = i % 4;
    const row = Math.floor(i / 4);
    const cx = margin + col * (cardW + 3);
    const cy = y + row * 24;
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(240, 227, 234);
    doc.roundedRect(cx, cy, cardW, 21, 2.5, 2.5, 'FD');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(141, 123, 135);
    doc.text(k[0], cx + 4, cy + 6.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(73, 51, 68);
    doc.text(k[1], cx + 4, cy + 13.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    doc.setTextColor(190, 107, 145);
    doc.text(k[2], cx + 4, cy + 18.2);
  });

  y += 56;

  // Statistical Summary Table
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(73, 51, 68);
  doc.text('Descriptive Statistical Summary', margin, y);
  y += 5;

  const tableRows: Array<[string, string, string]> = [
    ['Mean MAP Pressure', `${fmt(stats.mean)} kPa`, 'Central Tendency'],
    ['Median MAP Pressure', `${fmt(stats.median)} kPa`, 'Central Tendency (Q2)'],
    ['Exact Mode', stats.exactMode.hasMeaningfulMode ? `${stats.exactMode.values.map(fmt).join(', ')} kPa` : 'Not meaningful (continuous)', 'Central Tendency'],
    ['Modal Class Interval', stats.modalClass ? `${stats.modalClass.label} kPa (${stats.modalClass.count} rows)` : '—', 'Histogram Peak'],
    ['Minimum / Maximum', `${fmt(stats.min)} / ${fmt(stats.max)} kPa`, 'Extremes'],
    ['Range', `${fmt(stats.range)} kPa`, 'Dispersion'],
    ['Variance', `${fmt(stats.variance)} kPa²`, stats.varianceConvention === 'sample' ? 'Sample (n − 1)' : 'Population (n)'],
    ['Standard Deviation', `${fmt(stats.stdDev)} kPa`, stats.varianceConvention === 'sample' ? 'Sample (n − 1)' : 'Population (n)'],
    ['First Quartile (Q1) / Third Quartile (Q3)', `${fmt(stats.q1)} / ${fmt(stats.q3)} kPa`, 'Quartiles (Type 7)'],
    ['Interquartile Range (IQR)', `${fmt(stats.iqr)} kPa`, 'Q3 − Q1'],
    ['Tukey Fences (Lower / Upper)', `${fmt(stats.lowerFence)} / ${fmt(stats.upperFence)} kPa`, '1.5 × IQR rule'],
    ['Skewness / Excess Kurtosis', `${stats.skewness.toFixed(3)} / ${stats.excessKurtosis.toFixed(3)}`, 'Shape'],
    ['Coefficient of Variation', `${stats.cvPercent.toFixed(2)}%`, 'Relative Spread'],
    ['Pearson r / R² (VGT vs MAP)', regression ? `${regression.pearsonR.toFixed(3)} / ${regression.rSquared.toFixed(3)}` : '—', 'Non-causal Association'],
  ];

  doc.setFillColor(252, 231, 243);
  doc.rect(margin, y, contentW, 8, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(73, 51, 68);
  doc.text('Measure', margin + 3, y + 5.5);
  doc.text('Calculated Value', margin + 88, y + 5.5);
  doc.text('Category / Convention', margin + 138, y + 5.5);
  y += 8;

  tableRows.forEach((row, i) => {
    if (i % 2 === 0) {
      doc.setFillColor(255, 255, 255);
    } else {
      doc.setFillColor(253, 247, 250);
    }
    doc.rect(margin, y, contentW, 7.2, 'F');
    doc.setDrawColor(240, 227, 234);
    doc.line(margin, y + 7.2, pageW - margin, y + 7.2);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(73, 51, 68);
    doc.text(row[0], margin + 3, y + 4.9);
    doc.setFont('helvetica', 'bold');
    doc.text(row[1], margin + 88, y + 4.9);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(141, 123, 135);
    doc.text(row[2], margin + 138, y + 4.9);
    y += 7.2;
  });

  if (includeCharts) {
    // Page 2: Distribution Charts
    addPageHeader('Distribution Visualizations');
    const histImg = renderHistogramPng(bins);
    const boxImg = renderComparativeBoxPng(comparativeGroups, records);
    doc.addImage(histImg, 'PNG', margin, y, contentW, contentW * (400 / 960));
    y += contentW * (400 / 960) + 10;
    doc.addImage(boxImg, 'PNG', margin, y, contentW, contentW * (410 / 960));
    y += contentW * (410 / 960) + 8;

    // Page 3: Time Series & Relationship
    addPageHeader('Temporal & Relationship Visualizations');
    const mapTimeImg = renderTimeSeriesPng(
      records,
      'MAP_kPa',
      'MAP Pressure vs Time',
      'Rose Pink time-series trajectory across filtered run window',
      'MAP (kPa)',
      '#E879A9',
      'rgba(232, 121, 169, 0.16)'
    );
    const vgtTimeImg = renderTimeSeriesPng(
      records,
      'VGT_Position_percent',
      'VGT Position vs Time',
      'Lavender actuator position profile across filtered run window',
      'VGT (%)',
      '#9B82C5',
      'rgba(185, 163, 216, 0.22)'
    );
    const scatterImg = renderScatterPng(records, regression);

    const chartH = contentW * (390 / 960);
    doc.addImage(mapTimeImg, 'PNG', margin, y, contentW, chartH);
    y += chartH + 8;
    doc.addImage(vgtTimeImg, 'PNG', margin, y, contentW, chartH);
    y += chartH + 8;
    if (y + chartH > 282) {
      addPageHeader('VGT vs MAP Relationship');
    }
    doc.addImage(scatterImg, 'PNG', margin, y, contentW, contentW * (410 / 960));
  }

  // Insights & Methodology Page
  addPageHeader('Engineering Insights & Methodology');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(73, 51, 68);
  doc.text('Automated Engineering Interpretations', margin, y);
  y += 6;

  insights.forEach((ins) => {
    const lines = doc.splitTextToSize(`${ins.summary} ${ins.detail}`, contentW - 10);
    const boxH = 14 + lines.length * 4.2;
    if (y + boxH > 276) {
      addPageHeader('Engineering Insights (Continued)');
    }
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(240, 227, 234);
    doc.roundedRect(margin, y, contentW, boxH, 2.5, 2.5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(190, 107, 145);
    doc.text(`${ins.categoryLabel}  ·  ${ins.metricLabel}: ${ins.metricValue}`, margin + 5, y + 6);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(73, 51, 68);
    doc.text(ins.title, margin + 5, y + 11.2);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(102, 84, 96);
    doc.text(lines, margin + 5, y + 16);
    y += boxH + 4;
  });

  if (includeMethodology) {
    if (y > 235) addPageHeader('Methodology');
    y += 4;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(73, 51, 68);
    doc.text('Statistical Methodology & Conventions', margin, y);
    y += 6;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(102, 84, 96);
    const methodText = [
      `• Quantiles & IQR: Computed using Type 7 linear interpolation (equivalent to Excel PERCENTILE.INC, R default, and NumPy linear). IQR = Q3 − Q1.`,
      `• Variance & Standard Deviation: Active convention is ${stats.varianceConvention === 'sample' ? 'Sample Variance with Bessel correction (denominator n − 1)' : 'Population Variance (denominator n)'}.`,
      `• Mode for Continuous Data: Exact mode checks repeated rounded values, while the modal class identifies the highest-frequency histogram interval (${bins.length} bins).`,
      `• Outliers: Identified via Tukey 1.5 × IQR fences (Lower = Q1 − 1.5×IQR, Upper = Q3 + 1.5×IQR). Flagged values are diagnostic indicators and are not automatically removed.`,
      `• Correlation: Pearson r and ordinary least-squares (OLS) trend lines describe linear co-movement only and do not establish engineering causation.`,
    ];
    methodText.forEach((m) => {
      const mLines = doc.splitTextToSize(m, contentW);
      doc.text(mLines, margin, y);
      y += mLines.length * 4 + 2;
    });
  }

  const baseName = meta.fileName.replace(/\.[^.]+$/, '');
  doc.save(`${baseName}_VGT_Analysis_Report.pdf`);
}
