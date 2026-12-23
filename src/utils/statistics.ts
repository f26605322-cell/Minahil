import type {
  BinRule,
  BoxPlotStats,
  ComparativeGroup,
  ExactModeResult,
  HistogramBin,
  RegressionStats,
  SummaryStats,
  VarianceConvention,
  VGTRecord,
} from '../types/analytics';

/**
 * Type 7 linear interpolation quantile (matches R default, Excel PERCENTILE.INC, NumPy).
 */
export function calculateQuantile(sortedValues: number[], p: number): number {
  if (sortedValues.length === 0) return 0;
  if (sortedValues.length === 1) return sortedValues[0];
  const index = (sortedValues.length - 1) * p;
  const lower = Math.floor(index);
  const upper = Math.ceil(index);
  if (lower === upper) return sortedValues[lower];
  const weight = index - lower;
  return sortedValues[lower] * (1 - weight) + sortedValues[upper] * weight;
}

export function calculateMean(values: number[]): number {
  if (values.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < values.length; i++) sum += values[i];
  return sum / values.length;
}

export function calculateVariance(
  values: number[],
  convention: VarianceConvention,
  knownMean?: number
): number {
  const n = values.length;
  if (n === 0) return 0;
  if (convention === 'sample' && n < 2) return 0;
  const mean = knownMean ?? calculateMean(values);
  let sumSq = 0;
  for (let i = 0; i < n; i++) {
    const diff = values[i] - mean;
    sumSq += diff * diff;
  }
  const denom = convention === 'sample' ? n - 1 : n;
  return sumSq / denom;
}

export function calculateSkewness(values: number[], mean: number, stdDev: number): number {
  const n = values.length;
  if (n < 3 || stdDev === 0) return 0;
  let sumCube = 0;
  for (let i = 0; i < n; i++) {
    sumCube += Math.pow((values[i] - mean) / stdDev, 3);
  }
  // Adjusted Fisher-Pearson sample skewness
  return (n / ((n - 1) * (n - 2))) * sumCube;
}

export function calculateExcessKurtosis(values: number[], mean: number, stdDev: number): number {
  const n = values.length;
  if (n < 4 || stdDev === 0) return 0;
  let sumFourth = 0;
  for (let i = 0; i < n; i++) {
    sumFourth += Math.pow((values[i] - mean) / stdDev, 4);
  }
  const term1 = (n * (n + 1)) / ((n - 1) * (n - 2) * (n - 3)) * sumFourth;
  const term2 = (3 * (n - 1) * (n - 1)) / ((n - 2) * (n - 3));
  return term1 - term2;
}

export function calculateExactMode(values: number[], precision = 2): ExactModeResult {
  const n = values.length;
  if (n === 0) {
    return {
      hasMeaningfulMode: false,
      values: [],
      maxFrequency: 0,
      frequencyShare: 0,
      uniqueCount: 0,
      explanation: 'No numeric observations are available.',
    };
  }

  const freqMap = new Map<number, number>();
  for (const v of values) {
    const rounded = Number(v.toFixed(precision));
    freqMap.set(rounded, (freqMap.get(rounded) ?? 0) + 1);
  }

  let maxFreq = 0;
  for (const count of freqMap.values()) {
    if (count > maxFreq) maxFreq = count;
  }

  const modeValues = Array.from(freqMap.entries())
    .filter(([, count]) => count === maxFreq)
    .map(([val]) => val)
    .sort((a, b) => a - b);

  const uniqueCount = freqMap.size;
  const frequencyShare = (maxFreq / n) * 100;

  if (maxFreq <= 1) {
    return {
      hasMeaningfulMode: false,
      values: [],
      maxFrequency: 1,
      frequencyShare,
      uniqueCount,
      explanation:
        'All recorded MAP measurements are unique at the selected decimal precision. For continuous sensor data, the modal class from the histogram provides a far more meaningful measure of concentration.',
    };
  }

  if (modeValues.length > 3 || frequencyShare < 3) {
    return {
      hasMeaningfulMode: false,
      values: modeValues.slice(0, 3),
      maxFrequency: maxFreq,
      frequencyShare,
      uniqueCount,
      explanation: `Multiple values tie at a low frequency (${maxFreq} occurrences, ${frequencyShare.toFixed(1)}% of data). Use the modal class histogram interval to locate the true density peak.`,
    };
  }

  return {
    hasMeaningfulMode: true,
    values: modeValues,
    maxFrequency: maxFreq,
    frequencyShare,
    uniqueCount,
    explanation: `Exact repeated value${modeValues.length > 1 ? 's occur' : ' occurs'} ${maxFreq} times (${frequencyShare.toFixed(1)}% of filtered records). Because MAP is continuous, pair this with the modal class interval for robust interpretation.`,
  };
}

export function resolveBinCount(n: number, rule: BinRule): number {
  if (n <= 1) return 1;
  switch (rule) {
    case 'sqrt':
      return Math.max(5, Math.min(40, Math.ceil(Math.sqrt(n))));
    case 'rice':
      return Math.max(5, Math.min(40, Math.ceil(2 * Math.cbrt(n))));
    case 'fixed12':
      return 12;
    case 'fixed16':
      return 16;
    case 'fixed20':
      return 20;
    case 'sturges':
    default:
      return Math.max(5, Math.min(40, Math.ceil(1 + Math.log2(n))));
  }
}

export function calculateHistogram(
  values: number[],
  binCount: number,
  decimals = 1
): { bins: HistogramBin[]; modalClass: HistogramBin | null } {
  const n = values.length;
  if (n === 0) return { bins: [], modalClass: null };

  let min = values[0];
  let max = values[0];
  for (let i = 1; i < n; i++) {
    if (values[i] < min) min = values[i];
    if (values[i] > max) max = values[i];
  }

  const effectiveBins = Math.max(1, Math.min(40, Math.round(binCount)));
  const span = max - min;

  if (span === 0) {
    const single: HistogramBin = {
      index: 0,
      label: `${min.toFixed(decimals)}`,
      start: min,
      end: max,
      midpoint: min,
      count: n,
      percentage: 100,
      cumulativeCount: n,
      cumulativePercentage: 100,
      isModal: true,
    };
    return { bins: [single], modalClass: single };
  }

  const width = span / effectiveBins;
  const counts = new Array<number>(effectiveBins).fill(0);

  for (const v of values) {
    let idx = Math.floor((v - min) / width);
    if (idx >= effectiveBins) idx = effectiveBins - 1;
    if (idx < 0) idx = 0;
    counts[idx]++;
  }

  let maxCount = 0;
  for (const c of counts) {
    if (c > maxCount) maxCount = c;
  }

  let cumulative = 0;
  const bins: HistogramBin[] = counts.map((count, i) => {
    const start = min + i * width;
    const end = i === effectiveBins - 1 ? max : start + width;
    cumulative += count;
    return {
      index: i,
      label: `${start.toFixed(decimals)}–${end.toFixed(decimals)}`,
      start,
      end,
      midpoint: (start + end) / 2,
      count,
      percentage: (count / n) * 100,
      cumulativeCount: cumulative,
      cumulativePercentage: (cumulative / n) * 100,
      isModal: count === maxCount && maxCount > 0,
    };
  });

  const modalClass = bins.find((b) => b.isModal) ?? null;
  return { bins, modalClass };
}

export function calculateBoxPlot(
  records: VGTRecord[],
  label: string,
  convention: VarianceConvention = 'sample'
): BoxPlotStats {
  const n = records.length;
  if (n === 0) {
    return {
      label,
      count: 0,
      min: 0,
      q1: 0,
      median: 0,
      q3: 0,
      iqr: 0,
      max: 0,
      mean: 0,
      stdDev: 0,
      lowerFence: 0,
      upperFence: 0,
      lowerWhisker: 0,
      upperWhisker: 0,
      outliers: [],
    };
  }

  const mapValues = records.map((r) => r.MAP_kPa);
  const sorted = [...mapValues].sort((a, b) => a - b);

  const min = sorted[0];
  const max = sorted[n - 1];
  const q1 = calculateQuantile(sorted, 0.25);
  const median = calculateQuantile(sorted, 0.5);
  const q3 = calculateQuantile(sorted, 0.75);
  const iqr = q3 - q1;
  const mean = calculateMean(mapValues);
  const stdDev = Math.sqrt(calculateVariance(mapValues, convention, mean));

  const lowerFence = q1 - 1.5 * iqr;
  const upperFence = q3 + 1.5 * iqr;

  let lowerWhisker = max;
  let upperWhisker = min;
  const outliers: BoxPlotStats['outliers'] = [];

  for (const r of records) {
    if (r.MAP_kPa < lowerFence) {
      outliers.push({
        id: r.id,
        time: r.Time_s,
        vgt: r.VGT_Position_percent,
        value: r.MAP_kPa,
        side: 'low',
      });
    } else if (r.MAP_kPa > upperFence) {
      outliers.push({
        id: r.id,
        time: r.Time_s,
        vgt: r.VGT_Position_percent,
        value: r.MAP_kPa,
        side: 'high',
      });
    } else {
      if (r.MAP_kPa < lowerWhisker) lowerWhisker = r.MAP_kPa;
      if (r.MAP_kPa > upperWhisker) upperWhisker = r.MAP_kPa;
    }
  }

  if (lowerWhisker > upperWhisker) {
    lowerWhisker = min;
    upperWhisker = max;
  }

  return {
    label,
    count: n,
    min,
    q1,
    median,
    q3,
    iqr,
    max,
    mean,
    stdDev,
    lowerFence,
    upperFence,
    lowerWhisker,
    upperWhisker,
    outliers: outliers.sort((a, b) => Math.abs(b.value - median) - Math.abs(a.value - median)),
  };
}

export function calculateSummaryStats(
  records: VGTRecord[],
  convention: VarianceConvention,
  binCount: number,
  modePrecision = 2
): SummaryStats | null {
  const n = records.length;
  if (n === 0) return null;

  const mapValues = records.map((r) => r.MAP_kPa);
  const sortedMap = [...mapValues].sort((a, b) => a - b);
  const mean = calculateMean(mapValues);
  const median = calculateQuantile(sortedMap, 0.5);
  const variance = calculateVariance(mapValues, convention, mean);
  const stdDev = Math.sqrt(variance);
  const min = sortedMap[0];
  const max = sortedMap[n - 1];
  const q1 = calculateQuantile(sortedMap, 0.25);
  const q3 = calculateQuantile(sortedMap, 0.75);
  const iqr = q3 - q1;
  const exactMode = calculateExactMode(mapValues, modePrecision);
  const { modalClass } = calculateHistogram(mapValues, binCount, 1);

  const boxPlot = calculateBoxPlot(records, 'MAP', convention);
  const skewness = calculateSkewness(mapValues, mean, Math.sqrt(calculateVariance(mapValues, 'sample', mean)));
  const excessKurtosis = calculateExcessKurtosis(
    mapValues,
    mean,
    Math.sqrt(calculateVariance(mapValues, 'sample', mean))
  );

  const times = records.map((r) => r.Time_s);
  const vgts = records.map((r) => r.VGT_Position_percent);
  const timeMin = Math.min(...times);
  const timeMax = Math.max(...times);
  const vgtMin = Math.min(...vgts);
  const vgtMax = Math.max(...vgts);
  const vgtMean = calculateMean(vgts);

  // Latest record ordered by Time_s
  let latestRecord = records[0];
  for (let i = 1; i < records.length; i++) {
    if (records[i].Time_s >= latestRecord.Time_s) {
      latestRecord = records[i];
    }
  }

  return {
    count: n,
    mean,
    median,
    exactMode,
    modalClass,
    variance,
    stdDev,
    varianceConvention: convention,
    min,
    max,
    range: max - min,
    q1,
    q3,
    iqr,
    skewness,
    excessKurtosis,
    cvPercent: mean !== 0 ? (stdDev / Math.abs(mean)) * 100 : 0,
    lowerFence: boxPlot.lowerFence,
    upperFence: boxPlot.upperFence,
    outlierCount: boxPlot.outliers.length,
    outliers: boxPlot.outliers,
    timeMin,
    timeMax,
    timeSpan: timeMax - timeMin,
    vgtMin,
    vgtMax,
    vgtMean,
    latestVgt: latestRecord.VGT_Position_percent,
    latestTime: latestRecord.Time_s,
  };
}

export function calculateRegression(records: VGTRecord[]): RegressionStats | null {
  const n = records.length;
  if (n < 2) return null;

  const xs = records.map((r) => r.VGT_Position_percent);
  const ys = records.map((r) => r.MAP_kPa);
  const meanX = calculateMean(xs);
  const meanY = calculateMean(ys);

  let sxx = 0;
  let syy = 0;
  let sxy = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - meanX;
    const dy = ys[i] - meanY;
    sxx += dx * dx;
    syy += dy * dy;
    sxy += dx * dy;
  }

  if (sxx === 0 || syy === 0) {
    return {
      pearsonR: 0,
      rSquared: 0,
      slope: 0,
      intercept: meanY,
      pDirection: 'negligible',
      strength: 'very weak',
      linePoints: [
        { x: Math.min(...xs), y: meanY },
        { x: Math.max(...xs), y: meanY },
      ],
    };
  }

  const r = Math.max(-1, Math.min(1, sxy / Math.sqrt(sxx * syy)));
  const slope = sxy / sxx;
  const intercept = meanY - slope * meanX;
  const absR = Math.abs(r);

  let strength: RegressionStats['strength'] = 'very weak';
  if (absR >= 0.8) strength = 'very strong';
  else if (absR >= 0.6) strength = 'strong';
  else if (absR >= 0.4) strength = 'moderate';
  else if (absR >= 0.2) strength = 'weak';

  const pDirection: RegressionStats['pDirection'] =
    absR < 0.08 ? 'negligible' : r > 0 ? 'positive' : 'negative';

  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);

  return {
    pearsonR: r,
    rSquared: r * r,
    slope,
    intercept,
    pDirection,
    strength,
    linePoints: [
      { x: minX, y: slope * minX + intercept },
      { x: maxX, y: slope * maxX + intercept },
    ],
  };
}

/**
 * Group VGT records into clean comparative bands.
 * If dataset has <= 7 distinct VGT settings, group by exact rounded setting;
 * otherwise bucket into crisp 20% operating bands (0–20%, 20–40%, etc.).
 */
export function buildComparativeGroups(
  records: VGTRecord[],
  convention: VarianceConvention = 'sample'
): ComparativeGroup[] {
  if (records.length === 0) return [];

  const uniqueRounded = Array.from(
    new Set(records.map((r) => Math.round(r.VGT_Position_percent)))
  ).sort((a, b) => a - b);

  if (uniqueRounded.length <= 7 && uniqueRounded.length >= 2) {
    return uniqueRounded
      .map((val) => {
        const groupRecords = records.filter((r) => Math.round(r.VGT_Position_percent) === val);
        return {
          key: `vgt-${val}`,
          label: `${val}% VGT`,
          bandMin: val - 0.5,
          bandMax: val + 0.5,
          boxPlot: calculateBoxPlot(groupRecords, `${val}% VGT`, convention),
        };
      })
      .filter((g) => g.boxPlot.count > 0);
  }

  const minVgt = Math.min(...records.map((r) => r.VGT_Position_percent));
  const maxVgt = Math.max(...records.map((r) => r.VGT_Position_percent));

  if (maxVgt === minVgt) {
    const rounded = Math.round(minVgt);
    return [
      {
        key: `vgt-${rounded}`,
        label: `${rounded}% VGT`,
        bandMin: minVgt,
        bandMax: maxVgt,
        boxPlot: calculateBoxPlot(records, `${rounded}% VGT`, convention),
      },
    ];
  }

  // Standard 20% engineering bands clipped to dataset range
  const bandDefs = [
    { key: 'band-0-20', label: '0–20%', min: 0, max: 20, inclusiveMax: false },
    { key: 'band-20-40', label: '20–40%', min: 20, max: 40, inclusiveMax: false },
    { key: 'band-40-60', label: '40–60%', min: 40, max: 60, inclusiveMax: false },
    { key: 'band-60-80', label: '60–80%', min: 60, max: 80, inclusiveMax: false },
    { key: 'band-80-100', label: '80–100%', min: 80, max: 100, inclusiveMax: true },
  ];

  // If values sit outside 0–100%, fall back to 5 equal-width bins
  if (minVgt < 0 || maxVgt > 100) {
    const width = (maxVgt - minVgt) / 5;
    const dynamic: ComparativeGroup[] = [];
    for (let i = 0; i < 5; i++) {
      const bMin = minVgt + i * width;
      const bMax = i === 4 ? maxVgt : bMin + width;
      const groupRecords = records.filter((r) =>
        i === 4
          ? r.VGT_Position_percent >= bMin && r.VGT_Position_percent <= bMax
          : r.VGT_Position_percent >= bMin && r.VGT_Position_percent < bMax
      );
      if (groupRecords.length > 0) {
        const label = `${bMin.toFixed(0)}–${bMax.toFixed(0)}%`;
        dynamic.push({
          key: `band-${i}`,
          label,
          bandMin: bMin,
          bandMax: bMax,
          boxPlot: calculateBoxPlot(groupRecords, label, convention),
        });
      }
    }
    return dynamic;
  }

  return bandDefs
    .map((band) => {
      const groupRecords = records.filter((r) =>
        band.inclusiveMax
          ? r.VGT_Position_percent >= band.min && r.VGT_Position_percent <= band.max
          : r.VGT_Position_percent >= band.min && r.VGT_Position_percent < band.max
      );
      return {
        key: band.key,
        label: band.label,
        bandMin: band.min,
        bandMax: band.max,
        boxPlot: calculateBoxPlot(groupRecords, band.label, convention),
      };
    })
    .filter((g) => g.boxPlot.count > 0);
}

export function getVgtBandLabel(vgt: number, groups: ComparativeGroup[]): string {
  for (const g of groups) {
    if (vgt >= g.bandMin && vgt <= g.bandMax) return g.label;
  }
  return `${Math.round(vgt)}% VGT`;
}
