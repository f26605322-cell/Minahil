import * as XLSX from 'xlsx';
import type {
  DatasetMeta,
  DatasetValidation,
  MissingValuePolicy,
  RawMissingInfo,
  VGTRecord,
} from '../types/analytics';

export const REQUIRED_COLUMNS: Array<'Time_s' | 'VGT_Position_percent' | 'MAP_kPa'> = [
  'Time_s',
  'VGT_Position_percent',
  'MAP_kPa',
];

function normalizeHeader(h: string): string {
  return h.trim().toLowerCase().replace(/[\s_-]+/g, '');
}

const COLUMN_ALIASES: Record<'Time_s' | 'VGT_Position_percent' | 'MAP_kPa', string[]> = {
  Time_s: ['times', 'time', 'timesec', 'timestamp', 'ts'],
  VGT_Position_percent: [
    'vgtpositionpercent',
    'vgtposition',
    'vgtpct',
    'vgtpercent',
    'vgt',
    'vgtpos',
  ],
  MAP_kPa: ['mapkpa', 'map', 'mappressure', 'mappressurekpa', 'intakekpa'],
};

function findMatchingHeader(
  headers: string[],
  canonical: 'Time_s' | 'VGT_Position_percent' | 'MAP_kPa'
): string | null {
  // Exact match first
  const exact = headers.find((h) => h.trim() === canonical);
  if (exact) return exact;

  // Normalized exact match
  const canonicalNorm = normalizeHeader(canonical);
  const normExact = headers.find((h) => normalizeHeader(h) === canonicalNorm);
  if (normExact) return normExact;

  // Alias match
  const aliases = COLUMN_ALIASES[canonical];
  const aliasMatch = headers.find((h) => aliases.includes(normalizeHeader(h)));
  return aliasMatch ?? null;
}

function parseNumericCell(value: unknown): { num: number | null; wasNonNumeric: boolean } {
  if (value === null || value === undefined || value === '') {
    return { num: null, wasNonNumeric: false };
  }
  if (typeof value === 'number') {
    return Number.isFinite(value)
      ? { num: value, wasNonNumeric: false }
      : { num: null, wasNonNumeric: true };
  }
  const str = String(value).trim();
  if (str === '' || str.toLowerCase() === 'nan' || str.toLowerCase() === 'null' || str === '-') {
    return { num: null, wasNonNumeric: false };
  }
  const cleaned = str.replace(/,/g, '');
  const parsed = Number(cleaned);
  if (Number.isFinite(parsed)) {
    return { num: parsed, wasNonNumeric: false };
  }
  return { num: null, wasNonNumeric: true };
}

export function applyMissingValuePolicy(
  rawRecords: DatasetMeta['rawRecords'],
  policy: MissingValuePolicy
): VGTRecord[] {
  if (rawRecords.length === 0) return [];

  if (policy === 'exclude') {
    const clean: VGTRecord[] = [];
    let idCounter = 1;
    for (const r of rawRecords) {
      if (r.Time_s !== null && r.VGT_Position_percent !== null && r.MAP_kPa !== null) {
        clean.push({
          id: idCounter++,
          rowIndex: r.rowIndex,
          Time_s: r.Time_s,
          VGT_Position_percent: r.VGT_Position_percent,
          MAP_kPa: r.MAP_kPa,
          wasInterpolated: false,
        });
      }
    }
    return clean;
  }

  // Linear interpolation for VGT & MAP where Time_s is present
  const working = rawRecords.map((r) => ({ ...r, interpolated: false }));

  const interpolateField = (field: 'VGT_Position_percent' | 'MAP_kPa') => {
    const n = working.length;
    for (let i = 0; i < n; i++) {
      if (working[i][field] !== null || working[i].Time_s === null) continue;

      let prevIdx = i - 1;
      while (prevIdx >= 0 && (working[prevIdx][field] === null || working[prevIdx].Time_s === null)) {
        prevIdx--;
      }
      let nextIdx = i + 1;
      while (nextIdx < n && (working[nextIdx][field] === null || working[nextIdx].Time_s === null)) {
        nextIdx++;
      }

      if (prevIdx >= 0 && nextIdx < n) {
        const t0 = working[prevIdx].Time_s as number;
        const t1 = working[nextIdx].Time_s as number;
        const y0 = working[prevIdx][field] as number;
        const y1 = working[nextIdx][field] as number;
        const ti = working[i].Time_s as number;
        const ratio = t1 !== t0 ? (ti - t0) / (t1 - t0) : 0.5;
        working[i][field] = Number((y0 + ratio * (y1 - y0)).toFixed(3));
        working[i].interpolated = true;
      } else if (prevIdx >= 0) {
        working[i][field] = working[prevIdx][field];
        working[i].interpolated = true;
      } else if (nextIdx < n) {
        working[i][field] = working[nextIdx][field];
        working[i].interpolated = true;
      }
    }
  };

  interpolateField('VGT_Position_percent');
  interpolateField('MAP_kPa');

  const out: VGTRecord[] = [];
  let idCounter = 1;
  for (const r of working) {
    if (r.Time_s !== null && r.VGT_Position_percent !== null && r.MAP_kPa !== null) {
      out.push({
        id: idCounter++,
        rowIndex: r.rowIndex,
        Time_s: r.Time_s,
        VGT_Position_percent: r.VGT_Position_percent,
        MAP_kPa: r.MAP_kPa,
        wasInterpolated: r.interpolated,
      });
    }
  }
  return out;
}

export async function parseDatasetFile(
  file: File,
  onProgress?: (pct: number) => void
): Promise<DatasetMeta> {
  const lowerName = file.name.toLowerCase();
  let fileType: DatasetMeta['fileType'] = 'csv';
  if (lowerName.endsWith('.xlsx')) fileType = 'xlsx';
  else if (lowerName.endsWith('.xls')) fileType = 'xls';
  else if (!lowerName.endsWith('.csv')) {
    throw new Error('Unsupported file format. Please upload a .csv, .xlsx, or .xls file.');
  }

  onProgress?.(20);
  const buffer = await file.arrayBuffer();
  onProgress?.(52);

  let workbook: XLSX.WorkBook;
  try {
    workbook = XLSX.read(buffer, { type: 'array' });
  } catch {
    throw new Error('Could not read file contents. Ensure the file is a valid CSV or Excel workbook.');
  }

  onProgress?.(74);

  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('The uploaded workbook contains no worksheets.');
  }

  const sheet = workbook.Sheets[firstSheetName];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: null,
    raw: true,
  });

  if (rows.length === 0) {
    throw new Error('The uploaded dataset is empty. Provide a file with headers and numeric data rows.');
  }

  const headerSet = new Set<string>();
  for (const r of rows.slice(0, 50)) {
    Object.keys(r).forEach((k) => {
      if (!k.startsWith('__EMPTY')) headerSet.add(k);
    });
  }
  const foundColumns = Array.from(headerSet);

  const matchedHeaders: DatasetValidation['matchedHeaders'] = {
    Time_s: findMatchingHeader(foundColumns, 'Time_s'),
    VGT_Position_percent: findMatchingHeader(foundColumns, 'VGT_Position_percent'),
    MAP_kPa: findMatchingHeader(foundColumns, 'MAP_kPa'),
  };

  const missingColumns = REQUIRED_COLUMNS.filter((c) => !matchedHeaders[c]);
  const errors: string[] = [];
  const warnings: string[] = [];

  if (missingColumns.length > 0) {
    errors.push(
      `Missing required column${missingColumns.length > 1 ? 's' : ''}: ${missingColumns.join(', ')}. Expected headers: Time_s, VGT_Position_percent, MAP_kPa.`
    );
  }

  const rawRecords: DatasetMeta['rawRecords'] = [];
  const missingValueRows: RawMissingInfo[] = [];
  const missingFieldCounts = { Time_s: 0, VGT_Position_percent: 0, MAP_kPa: 0 };
  let nonNumericCount = 0;
  let validRows = 0;
  const seenTimes = new Set<number>();
  let duplicateTimestamps = 0;

  if (missingColumns.length === 0) {
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const tParsed = parseNumericCell(row[matchedHeaders.Time_s!]);
      const vParsed = parseNumericCell(row[matchedHeaders.VGT_Position_percent!]);
      const mParsed = parseNumericCell(row[matchedHeaders.MAP_kPa!]);

      if (tParsed.wasNonNumeric) nonNumericCount++;
      if (vParsed.wasNonNumeric) nonNumericCount++;
      if (mParsed.wasNonNumeric) nonNumericCount++;

      const missingFields: RawMissingInfo['missingFields'] = [];
      if (tParsed.num === null) {
        missingFields.push('Time_s');
        missingFieldCounts.Time_s++;
      }
      if (vParsed.num === null) {
        missingFields.push('VGT_Position_percent');
        missingFieldCounts.VGT_Position_percent++;
      }
      if (mParsed.num === null) {
        missingFields.push('MAP_kPa');
        missingFieldCounts.MAP_kPa++;
      }

      if (missingFields.length > 0) {
        missingValueRows.push({ rowIndex: i + 1, missingFields });
      } else {
        validRows++;
        if (seenTimes.has(tParsed.num!)) duplicateTimestamps++;
        seenTimes.add(tParsed.num!);
      }

      rawRecords.push({
        rowIndex: i + 1,
        Time_s: tParsed.num,
        VGT_Position_percent: vParsed.num,
        MAP_kPa: mParsed.num,
      });
    }

    if (validRows === 0) {
      errors.push('No complete numeric rows were found across Time_s, VGT_Position_percent, and MAP_kPa.');
    }
    if (missingValueRows.length > 0) {
      warnings.push(
        `Detected ${missingValueRows.length} row${missingValueRows.length === 1 ? '' : 's'} with missing or non-numeric entries.`
      );
    }
    if (duplicateTimestamps > 0) {
      warnings.push(
        `Found ${duplicateTimestamps} duplicate timestamp${duplicateTimestamps === 1 ? '' : 's'} in Time_s.`
      );
    }
  }

  onProgress?.(100);

  const validation: DatasetValidation = {
    valid: errors.length === 0,
    foundColumns,
    requiredColumns: REQUIRED_COLUMNS,
    missingColumns,
    matchedHeaders,
    totalRawRows: rows.length,
    validRows,
    missingValueRows,
    missingFieldCounts,
    duplicateTimestamps,
    nonNumericCount,
    errors,
    warnings,
  };

  return {
    fileName: file.name,
    fileSizeBytes: file.size,
    fileType,
    uploadedAt: new Date().toISOString(),
    isSample: false,
    rawRecords,
    validation,
  };
}

/**
 * Generates a realistic, physics-grounded VGT turbocharger test-bench demonstration dataset.
 * Always clearly labeled as a demonstration dataset in the UI and exported reports.
 */
export function createSampleDataset(): DatasetMeta {
  // Deterministic seeded pseudo-random generator for reproducible engineering demo
  let seed = 202612;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  const gaussian = () => {
    const u1 = Math.max(1e-7, rand());
    const u2 = rand();
    return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  };

  const rawRecords: DatasetMeta['rawRecords'] = [];
  const totalPoints = 180;
  const dt = 0.5; // 0 to 89.5 seconds

  // Stepped VGT test cycle: 20%, 40%, 60%, 80%, 95%, and return sweep to 50%
  const getVgtTarget = (t: number): number => {
    if (t < 15) return 20;
    if (t < 30) return 40;
    if (t < 46) return 60;
    if (t < 62) return 80;
    if (t < 75) return 95;
    return 50;
  };

  let currentVgt = 20;
  let currentMap = 114;

  // Deterministic pressure excursion indices to illustrate Tukey outlier detection
  const highOutliers = new Map<number, number>([
    [98, 252.4],
    [126, 268.8],
    [131, 261.2],
  ]);
  const lowOutliers = new Map<number, number>([
    [14, 86.2],
    [164, 91.5],
  ]);

  for (let i = 0; i < totalPoints; i++) {
    const t = Number((i * dt).toFixed(1));
    const targetVgt = getVgtTarget(t);

    // Smooth actuator response with slight measurement noise
    currentVgt = currentVgt + (targetVgt - currentVgt) * 0.32;
    const vgtMeasured = Number(
      Math.max(0, Math.min(100, currentVgt + gaussian() * 0.85)).toFixed(1)
    );

    // Realistic first-order boost build curve: closing vanes raises exhaust backpressure & MAP
    const equilibriumMap =
      102 +
      1.18 * vgtMeasured +
      0.0022 * vgtMeasured * vgtMeasured +
      Math.sin(t * 0.24) * 3.1;
    currentMap = currentMap + (equilibriumMap - currentMap) * 0.28;

    let mapMeasured = Number((currentMap + gaussian() * 3.6).toFixed(1));

    if (highOutliers.has(i)) mapMeasured = highOutliers.get(i)!;
    if (lowOutliers.has(i)) mapMeasured = lowOutliers.get(i)!;

    rawRecords.push({
      rowIndex: i + 1,
      Time_s: t,
      VGT_Position_percent: vgtMeasured,
      MAP_kPa: mapMeasured,
    });
  }

  return {
    fileName: 'VGT_Dyno_Demo_Run_04.csv',
    fileSizeBytes: 5420,
    fileType: 'sample',
    uploadedAt: new Date().toISOString(),
    isSample: true,
    rawRecords,
    validation: {
      valid: true,
      foundColumns: ['Time_s', 'VGT_Position_percent', 'MAP_kPa'],
      requiredColumns: REQUIRED_COLUMNS,
      missingColumns: [],
      matchedHeaders: {
        Time_s: 'Time_s',
        VGT_Position_percent: 'VGT_Position_percent',
        MAP_kPa: 'MAP_kPa',
      },
      totalRawRows: totalPoints,
      validRows: totalPoints,
      missingValueRows: [],
      missingFieldCounts: { Time_s: 0, VGT_Position_percent: 0, MAP_kPa: 0 },
      duplicateTimestamps: 0,
      nonNumericCount: 0,
      errors: [],
      warnings: [],
    },
  };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
