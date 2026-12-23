import type {
  ComparativeGroup,
  EngineeringInsight,
  HistogramBin,
  RegressionStats,
  SummaryStats,
  VGTRecord,
} from '../types/analytics';

export function generateEngineeringInsights(
  records: VGTRecord[],
  stats: SummaryStats | null,
  histogramBins: HistogramBin[],
  regression: RegressionStats | null,
  comparativeGroups: ComparativeGroup[],
  precision = 2
): EngineeringInsight[] {
  if (!stats || records.length === 0) return [];

  const fmt = (v: number) => v.toFixed(precision);
  const insights: EngineeringInsight[] = [];

  // 1. Overall MAP pressure behavior
  const ordered = [...records].sort((a, b) => a.Time_s - b.Time_s);
  const firstHalf = ordered.slice(0, Math.max(1, Math.floor(ordered.length / 2)));
  const secondHalf = ordered.slice(Math.max(1, Math.floor(ordered.length / 2)));
  const avgFirst = firstHalf.reduce((s, r) => s + r.MAP_kPa, 0) / firstHalf.length;
  const avgSecond = secondHalf.reduce((s, r) => s + r.MAP_kPa, 0) / secondHalf.length;
  const halfDelta = avgSecond - avgFirst;

  insights.push({
    id: 'overview-map-behavior',
    category: 'overview',
    categoryLabel: 'Overall MAP Behavior',
    title: `Manifold absolute pressure spans ${fmt(stats.min)} to ${fmt(stats.max)} kPa`,
    summary: `Across ${stats.count.toLocaleString()} active observations over ${stats.timeSpan.toFixed(1)} s, MAP averaged ${fmt(stats.mean)} kPa with an operating span of ${fmt(stats.range)} kPa.`,
    detail: `VGT vane positions ranged from ${stats.vgtMin.toFixed(1)}% to ${stats.vgtMax.toFixed(1)}% (mean ${stats.vgtMean.toFixed(1)}%). Observed figures describe the active filtered window strictly and should be evaluated alongside engine speed, fueling, and ambient pressure if available.`,
    metricLabel: 'Operating Range',
    metricValue: `${fmt(stats.range)} kPa`,
    tone: 'highlight',
  });

  // 2. Central tendency & skewness
  const meanMedianGap = stats.mean - stats.median;
  const gapRatio = stats.stdDev > 0 ? Math.abs(meanMedianGap) / stats.stdDev : 0;
  let skewDesc = 'closely aligned with';
  if (Math.abs(stats.skewness) >= 0.5) {
    skewDesc = stats.skewness > 0 ? 'shifted above (right-skewed relative to)' : 'shifted below (left-skewed relative to)';
  } else if (gapRatio > 0.15) {
    skewDesc = meanMedianGap > 0 ? 'slightly above' : 'slightly below';
  }

  insights.push({
    id: 'central-tendency',
    category: 'central',
    categoryLabel: 'Central Tendency',
    title:
      Math.abs(stats.skewness) < 0.35
        ? 'Mean and median MAP indicate a balanced center'
        : stats.skewness > 0
          ? 'Right-skewed pressure profile raises mean above median'
          : 'Left-skewed pressure profile pulls mean below median',
    summary: `The sample mean (${fmt(stats.mean)} kPa) sits ${skewDesc} the median (${fmt(stats.median)} kPa), with skewness of ${stats.skewness.toFixed(2)}.`,
    detail: `Difference (Mean − Median) is ${meanMedianGap >= 0 ? '+' : ''}${fmt(meanMedianGap)} kPa. ${
      stats.exactMode.hasMeaningfulMode
        ? `An exact repeated value appears at ${stats.exactMode.values.map((v) => fmt(v)).join(', ')} kPa (${stats.exactMode.maxFrequency} times), though continuous telemetry is best summarized using the modal class.`
        : `No dominant exact repeated value exists because MAP is continuous; the histogram modal class${stats.modalClass ? ` (${stats.modalClass.label} kPa)` : ''} represents the primary concentration interval.`
    }`,
    metricLabel: 'Skewness',
    metricValue: stats.skewness.toFixed(2),
    tone: Math.abs(stats.skewness) >= 0.75 ? 'warning' : 'neutral',
  });

  // 3. Pressure variability
  const cvLevel =
    stats.cvPercent < 10 ? 'low' : stats.cvPercent < 22 ? 'moderate' : 'high';
  insights.push({
    id: 'pressure-variability',
    category: 'variability',
    categoryLabel: 'Pressure Variability',
    title: `${cvLevel.charAt(0).toUpperCase() + cvLevel.slice(1)} relative dispersion (CV ${stats.cvPercent.toFixed(1)}%)`,
    summary: `Standard deviation is ${fmt(stats.stdDev)} kPa (${stats.varianceConvention} variance: ${fmt(stats.variance)} kPa²), while the middle 50% of MAP values fall within ${fmt(stats.q1)}–${fmt(stats.q3)} kPa (IQR: ${fmt(stats.iqr)} kPa).`,
    detail: `The coefficient of variation compares standard deviation against the mean to quantify spread relative to boost magnitude. Elevated spread may reflect intentional multi-point sweep testing rather than instability—verify against the VGT Position vs Time trace.`,
    metricLabel: 'IQR Spread',
    metricValue: `${fmt(stats.iqr)} kPa`,
    tone: cvLevel === 'high' ? 'warning' : 'positive',
  });

  // 4. Histogram distribution
  if (stats.modalClass && histogramBins.length > 0) {
    const peakCount = histogramBins.filter((b) => b.count >= stats.modalClass!.count * 0.7).length;
    const shapeLabel =
      Math.abs(stats.excessKurtosis) < 0.8
        ? 'mesokurtic (moderate tails)'
        : stats.excessKurtosis > 0
          ? 'leptokurtic (sharper peak / heavier tails)'
          : 'platykurtic (flatter spread across bins)';
    insights.push({
      id: 'histogram-distribution',
      category: 'distribution',
      categoryLabel: 'Histogram Distribution',
      title: `Primary modal class sits at ${stats.modalClass.label} kPa`,
      summary: `The modal interval contains ${stats.modalClass.count} records (${stats.modalClass.percentage.toFixed(1)}% of active data). Overall distribution appears ${shapeLabel}.`,
      detail: `Excess kurtosis is ${stats.excessKurtosis.toFixed(2)}. ${
        peakCount > 1
          ? `${peakCount} histogram bins reach at least 70% of the peak count, consistent with stepped or multi-regime operating holds.`
          : 'Density concentrates primarily around a single dominant pressure band.'
      }`,
      metricLabel: 'Modal Share',
      metricValue: `${stats.modalClass.percentage.toFixed(1)}%`,
      tone: 'neutral',
    });
  }

  // 5. Outlier detection
  if (stats.outlierCount > 0) {
    const sampleOutliers = stats.outliers
      .slice(0, 3)
      .map((o) => `${fmt(o.value)} kPa at ${o.time.toFixed(1)} s (${o.side})`)
      .join('; ');
    insights.push({
      id: 'outlier-detection',
      category: 'outliers',
      categoryLabel: 'Outlier Detection',
      title: `${stats.outlierCount} potential Tukey outlier${stats.outlierCount === 1 ? '' : 's'} flagged`,
      summary: `${((stats.outlierCount / stats.count) * 100).toFixed(1)}% of records fall outside the 1.5×IQR fences (${fmt(stats.lowerFence)} to ${fmt(stats.upperFence)} kPa).`,
      detail: `Most extreme observations: ${sampleOutliers}. Outliers represent statistical departures from the bulk distribution and may indicate brief transient spikes, sensor artifacts, or legitimate peak-load points. Inspect raw rows before excluding them.`,
      metricLabel: 'Flagged Points',
      metricValue: String(stats.outlierCount),
      tone: 'warning',
    });
  } else {
    insights.push({
      id: 'outlier-detection',
      category: 'outliers',
      categoryLabel: 'Outlier Detection',
      title: 'No Tukey outliers detected in filtered window',
      summary: `Every observation lies within the 1.5×IQR fences of ${fmt(stats.lowerFence)} to ${fmt(stats.upperFence)} kPa.`,
      detail: 'No extreme low or high MAP excursions exceed standard interquartile whisker thresholds for the currently selected time and VGT bounds.',
      metricLabel: 'Flagged Points',
      metricValue: '0',
      tone: 'positive',
    });
  }

  // 6. Temporal behavior
  const timeTrendText =
    Math.abs(halfDelta) < stats.stdDev * 0.18
      ? 'remained broadly balanced between the first and second halves of the run'
      : halfDelta > 0
        ? `averaged ${fmt(Math.abs(halfDelta))} kPa higher during the second half of the run`
        : `averaged ${fmt(Math.abs(halfDelta))} kPa lower during the second half of the run`;

  const peakRecord = ordered.reduce((best, r) => (r.MAP_kPa > best.MAP_kPa ? r : best), ordered[0]);
  const troughRecord = ordered.reduce((best, r) => (r.MAP_kPa < best.MAP_kPa ? r : best), ordered[0]);

  insights.push({
    id: 'temporal-behavior',
    category: 'temporal',
    categoryLabel: 'Changes Over Time',
    title: `MAP ${Math.abs(halfDelta) < stats.stdDev * 0.18 ? 'shows steady average across time' : halfDelta > 0 ? 'steps upward across run progression' : 'steps downward across run progression'}`,
    summary: `Across ${stats.timeMin.toFixed(1)}–${stats.timeMax.toFixed(1)} s, MAP ${timeTrendText} (${fmt(avgFirst)} → ${fmt(avgSecond)} kPa).`,
    detail: `Peak recorded pressure occurred at t = ${peakRecord.Time_s.toFixed(1)} s (${fmt(peakRecord.MAP_kPa)} kPa, VGT ${peakRecord.VGT_Position_percent.toFixed(1)}%), and minimum pressure occurred at t = ${troughRecord.Time_s.toFixed(1)} s (${fmt(troughRecord.MAP_kPa)} kPa, VGT ${troughRecord.VGT_Position_percent.toFixed(1)}%).`,
    metricLabel: 'Half-Run Shift',
    metricValue: `${halfDelta >= 0 ? '+' : ''}${fmt(halfDelta)} kPa`,
    tone: 'neutral',
  });

  // 7. VGT vs MAP relationship (strictly non-causal language!)
  if (regression) {
    const groupNote =
      comparativeGroups.length >= 2
        ? ` Comparing the lowest (${comparativeGroups[0].label}, median ${fmt(comparativeGroups[0].boxPlot.median)} kPa) and highest (${comparativeGroups[comparativeGroups.length - 1].label}, median ${fmt(comparativeGroups[comparativeGroups.length - 1].boxPlot.median)} kPa) VGT groups highlights a ${fmt(comparativeGroups[comparativeGroups.length - 1].boxPlot.median - comparativeGroups[0].boxPlot.median)} kPa median difference.`
        : '';

    insights.push({
      id: 'vgt-map-relationship',
      category: 'relationship',
      categoryLabel: 'VGT & MAP Association',
      title: `${regression.strength.charAt(0).toUpperCase() + regression.strength.slice(1)} ${regression.pDirection} linear association (r = ${regression.pearsonR.toFixed(3)})`,
      summary: `Ordinary least-squares fit yields R² = ${regression.rSquared.toFixed(3)} with slope ${regression.slope.toFixed(3)} kPa per % VGT. Correlation does not imply causation.${groupNote}`,
      detail: `Linear equation: MAP ≈ ${regression.slope.toFixed(3)} × VGT + ${regression.intercept.toFixed(2)}. Because engine speed, throttle demand, exhaust enthalpy, and turbine lag can simultaneously influence both variables, linear correlation quantifies statistical co-movement only—not standalone causal effect.`,
      metricLabel: 'Pearson r',
      metricValue: regression.pearsonR.toFixed(3),
      tone: 'highlight',
    });
  }

  return insights;
}
