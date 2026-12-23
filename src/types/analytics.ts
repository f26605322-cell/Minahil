export type PageId =
  | 'overview'
  | 'upload'
  | 'statistics'
  | 'visualizations'
  | 'comparative'
  | 'insights'
  | 'reports'
  | 'settings';

export type VarianceConvention = 'sample' | 'population';
export type BinRule = 'sturges' | 'sqrt' | 'rice' | 'fixed12' | 'fixed16' | 'fixed20';
export type MissingValuePolicy = 'exclude' | 'interpolate';

export interface VGTRecord {
  id: number;
  rowIndex: number; // 1-based source row (excluding header)
  Time_s: number;
  VGT_Position_percent: number;
  MAP_kPa: number;
  wasInterpolated?: boolean;
}

export interface RawMissingInfo {
  rowIndex: number;
  missingFields: Array<'Time_s' | 'VGT_Position_percent' | 'MAP_kPa'>;
}

export interface DatasetValidation {
  valid: boolean;
  foundColumns: string[];
  requiredColumns: Array<'Time_s' | 'VGT_Position_percent' | 'MAP_kPa'>;
  missingColumns: string[];
  matchedHeaders: Record<'Time_s' | 'VGT_Position_percent' | 'MAP_kPa', string | null>;
  totalRawRows: number;
  validRows: number;
  missingValueRows: RawMissingInfo[];
  missingFieldCounts: Record<'Time_s' | 'VGT_Position_percent' | 'MAP_kPa', number>;
  duplicateTimestamps: number;
  nonNumericCount: number;
  errors: string[];
  warnings: string[];
}

export interface DatasetMeta {
  fileName: string;
  fileSizeBytes: number;
  fileType: 'csv' | 'xlsx' | 'xls' | 'sample';
  uploadedAt: string; // ISO string
  isSample: boolean;
  rawRecords: Array<{
    rowIndex: number;
    Time_s: number | null;
    VGT_Position_percent: number | null;
    MAP_kPa: number | null;
  }>;
  validation: DatasetValidation;
}

export interface ExactModeResult {
  hasMeaningfulMode: boolean;
  values: number[];
  maxFrequency: number;
  frequencyShare: number;
  uniqueCount: number;
  explanation: string;
}

export interface HistogramBin {
  index: number;
  label: string;
  start: number;
  end: number;
  midpoint: number;
  count: number;
  percentage: number;
  cumulativeCount: number;
  cumulativePercentage: number;
  isModal: boolean;
}

export interface BoxPlotStats {
  label: string;
  count: number;
  min: number;
  q1: number;
  median: number;
  q3: number;
  iqr: number;
  max: number;
  mean: number;
  stdDev: number;
  lowerFence: number;
  upperFence: number;
  lowerWhisker: number;
  upperWhisker: number;
  outliers: Array<{ id: number; time: number; vgt: number; value: number; side: 'low' | 'high' }>;
}

export interface RegressionStats {
  pearsonR: number;
  rSquared: number;
  slope: number;
  intercept: number;
  pDirection: 'positive' | 'negative' | 'negligible';
  strength: 'very weak' | 'weak' | 'moderate' | 'strong' | 'very strong';
  linePoints: Array<{ x: number; y: number }>;
}

export interface SummaryStats {
  count: number;
  mean: number;
  median: number;
  exactMode: ExactModeResult;
  modalClass: HistogramBin | null;
  variance: number;
  stdDev: number;
  varianceConvention: VarianceConvention;
  min: number;
  max: number;
  range: number;
  q1: number;
  q3: number;
  iqr: number;
  skewness: number;
  excessKurtosis: number;
  cvPercent: number;
  lowerFence: number;
  upperFence: number;
  outlierCount: number;
  outliers: Array<{ id: number; time: number; vgt: number; value: number; side: 'low' | 'high' }>;
  timeMin: number;
  timeMax: number;
  timeSpan: number;
  vgtMin: number;
  vgtMax: number;
  vgtMean: number;
  latestVgt: number;
  latestTime: number;
}

export interface ComparativeGroup {
  key: string;
  label: string;
  bandMin: number;
  bandMax: number;
  boxPlot: BoxPlotStats;
}

export type InsightCategory =
  | 'overview'
  | 'central'
  | 'variability'
  | 'distribution'
  | 'outliers'
  | 'temporal'
  | 'relationship';

export type InsightTone = 'neutral' | 'positive' | 'warning' | 'highlight';

export interface EngineeringInsight {
  id: string;
  category: InsightCategory;
  categoryLabel: string;
  title: string;
  summary: string;
  detail: string;
  metricLabel: string;
  metricValue: string;
  tone: InsightTone;
}

export interface WorkspaceNotification {
  id: string;
  title: string;
  message: string;
  timestamp: string;
  type: 'success' | 'info' | 'warning';
  read: boolean;
}

export interface WorkspaceSettings {
  varianceConvention: VarianceConvention;
  binRule: BinRule;
  decimalPrecision: number;
  missingValuePolicy: MissingValuePolicy;
  reducedMotion: boolean;
  analystName: string;
  labName: string;
}

export interface FilterState {
  timeRange: [number, number];
  vgtRange: [number, number];
  selectedVgtBands: string[]; // empty means all
}
