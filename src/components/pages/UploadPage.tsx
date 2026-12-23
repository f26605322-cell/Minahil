import React, { useRef, useState } from 'react';
import {
  UploadCloud,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Sparkles,
  Trash2,
  ArrowRight,
} from 'lucide-react';
import type {
  DatasetMeta,
  MissingValuePolicy,
  PageId,
  SummaryStats,
  VGTRecord,
} from '../../types/analytics';
import { formatBytes, REQUIRED_COLUMNS } from '../../utils/dataParser';
import { LuxeButton } from '../ui/LuxePrimitives';
import { DataTable } from '../ui/DataTable';

export function UploadPage({
  datasetMeta,
  processedRecords,
  stats,
  missingValuePolicy,
  onChangeMissingPolicy,
  onFileSelected,
  onLoadSample,
  onClearDataset,
  onNavigate,
  uploadProgress,
  uploadError,
  isUploading,
  globalSearch,
  precision,
}: {
  datasetMeta: DatasetMeta | null;
  processedRecords: VGTRecord[];
  stats: SummaryStats | null;
  missingValuePolicy: MissingValuePolicy;
  onChangeMissingPolicy: (policy: MissingValuePolicy) => void;
  onFileSelected: (file: File) => void;
  onLoadSample: () => void;
  onClearDataset: () => void;
  onNavigate: (page: PageId) => void;
  uploadProgress: number;
  uploadError: string | null;
  isUploading: boolean;
  globalSearch: string;
  precision: number;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onFileSelected(file);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onFileSelected(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6 animate-luxe-enter">
      {/* Intro */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold text-[#493344] tracking-tight">Dataset Upload & Validation</h2>
          <p className="mt-1 text-sm text-[#8D7B87] max-w-2xl">
            Import CSV or Excel workbooks (.csv, .xlsx, .xls). Required columns are validated automatically before statistical computation begins.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <LuxeButton variant="lavender" size="md" onClick={onLoadSample} disabled={isUploading}>
            <Sparkles className="w-4 h-4 text-[#7F62AE]" />
            Load Sample Dataset
          </LuxeButton>
          {datasetMeta && (
            <LuxeButton variant="secondary" size="md" onClick={() => onNavigate('overview')}>
              Go to Overview
              <ArrowRight className="w-4 h-4" />
            </LuxeButton>
          )}
        </div>
      </div>

      {/* Drag and drop zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`luxe-card p-8 md:p-11 text-center border-2 border-dashed transition-all duration-200 ${
          dragging
            ? 'border-[#E879A9] bg-[#FCE7F3]/50 scale-[1.005]'
            : 'border-[#E5C9D9] bg-gradient-to-br from-white via-[#FFF9FC] to-[#F6F0FD]/55'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".csv,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
          onChange={handleInputChange}
          className="hidden"
          aria-label="Upload CSV or Excel dataset"
        />

        <div className="mx-auto w-14 h-14 rounded-2xl bg-[#FCE7F3] border border-[#F0D5E4] flex items-center justify-center text-[#E879A9]">
          <UploadCloud className="w-7 h-7" strokeWidth={1.75} />
        </div>

        <h3 className="mt-4 text-lg font-semibold text-[#493344]">
          {dragging ? 'Release file to validate dataset' : 'Drag and drop your VGT test dataset here'}
        </h3>
        <p className="mt-1.5 text-sm text-[#8D7B87]">
          Supports CSV and Excel files with required columns{' '}
          <span className="font-mono text-[#493344]">Time_s</span>,{' '}
          <span className="font-mono text-[#493344]">VGT_Position_percent</span>, and{' '}
          <span className="font-mono text-[#493344]">MAP_kPa</span>.
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <LuxeButton onClick={() => inputRef.current?.click()} disabled={isUploading} size="lg">
            <FileSpreadsheet className="w-4 h-4" />
            {datasetMeta ? 'Select Replacement File' : 'Select CSV or Excel File'}
          </LuxeButton>
        </div>

        {/* Upload progress */}
        {isUploading && (
          <div className="mt-6 max-w-md mx-auto text-left">
            <div className="flex items-center justify-between text-xs text-[#8D7B87] mb-1.5">
              <span>Parsing and validating dataset...</span>
              <span className="font-mono tabular-nums text-[#BE6B91]">{uploadProgress}%</span>
            </div>
            <div className="h-2 rounded-full bg-[#F0E3EA] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#E879A9] to-[#B9A3D8] transition-all duration-200"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          </div>
        )}

        {/* Error alert */}
        {uploadError && (
          <div
            role="alert"
            className="mt-6 max-w-2xl mx-auto rounded-xl bg-[#FDF2F3] border border-[#F2C5CB] px-4 py-3.5 text-left flex items-start gap-3"
          >
            <AlertCircle className="w-5 h-5 text-[#DF6B78] shrink-0 mt-0.5" />
            <div className="text-sm text-[#493344]">
              <div className="font-semibold text-[#C94D5D]">Dataset validation failed</div>
              <p className="mt-0.5 text-xs text-[#705361] leading-relaxed">{uploadError}</p>
            </div>
          </div>
        )}
      </div>

      {/* Active dataset validation & metadata */}
      {datasetMeta && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* File info */}
          <div className="lg:col-span-5 luxe-card p-5 md:p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[11.5px] font-medium text-[#BE6B91]">
                    {datasetMeta.isSample ? 'Demonstration Sample File' : 'Uploaded Source File'}
                  </div>
                  <h3 className="text-base font-semibold text-[#493344] mt-0.5 break-all">
                    {datasetMeta.fileName}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={onClearDataset}
                  title="Remove active dataset"
                  aria-label="Remove active dataset"
                  className="p-2 rounded-lg text-[#8D7B87] hover:bg-[#FDF2F3] hover:text-[#DF6B78] cursor-pointer transition-colors shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <dl className="mt-5 space-y-2.5 text-xs">
                <div className="flex items-center justify-between py-1.5 border-b border-[#F5EAF0]">
                  <dt className="text-[#8D7B87]">Format</dt>
                  <dd className="font-mono text-[#493344] uppercase">{datasetMeta.fileType}</dd>
                </div>
                <div className="flex items-center justify-between py-1.5 border-b border-[#F5EAF0]">
                  <dt className="text-[#8D7B87]">File size</dt>
                  <dd className="font-mono text-[#493344] tabular-nums">{formatBytes(datasetMeta.fileSizeBytes)}</dd>
                </div>
                <div className="flex items-center justify-between py-1.5 border-b border-[#F5EAF0]">
                  <dt className="text-[#8D7B87]">Total raw rows</dt>
                  <dd className="font-mono text-[#493344] tabular-nums">{datasetMeta.validation.totalRawRows.toLocaleString()}</dd>
                </div>
                <div className="flex items-center justify-between py-1.5 border-b border-[#F5EAF0]">
                  <dt className="text-[#8D7B87]">Complete rows</dt>
                  <dd className="font-mono text-[#4C9B79] font-semibold tabular-nums">
                    {datasetMeta.validation.validRows.toLocaleString()}
                  </dd>
                </div>
                <div className="flex items-center justify-between py-1.5">
                  <dt className="text-[#8D7B87]">Analyzed rows (active policy)</dt>
                  <dd className="font-mono text-[#BE6B91] font-semibold tabular-nums">
                    {processedRecords.length.toLocaleString()}
                  </dd>
                </div>
              </dl>
            </div>

            {datasetMeta.isSample && (
              <p className="mt-4 pt-3 border-t border-[#F5EAF0] text-[11.5px] text-[#8D7B87]">
                Note: This is a built-in demonstration test run for exploring VGT analytics. Upload your own CSV or Excel file at any time to replace it.
              </p>
            )}
          </div>

          {/* Column validation & missing values */}
          <div className="lg:col-span-7 luxe-card p-5 md:p-6 space-y-5">
            <div>
              <h3 className="text-base font-semibold text-[#493344]">Column & Quality Validation</h3>
              <p className="text-xs text-[#8D7B87] mt-0.5">
                Verification of required engineering channels and missing-value detection
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {REQUIRED_COLUMNS.map((col) => {
                const matched = datasetMeta.validation.matchedHeaders[col];
                const missingCount = datasetMeta.validation.missingFieldCounts[col];
                return (
                  <div
                    key={col}
                    className="rounded-xl bg-[#FFF9FC] border border-[#F0E3EA] p-3.5"
                  >
                    <div className="flex items-center gap-1.5 text-xs font-medium text-[#4C9B79]">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>Matched</span>
                    </div>
                    <div className="mt-1.5 font-mono text-xs font-semibold text-[#493344] truncate">
                      {col}
                    </div>
                    <div className="mt-1 text-[11px] text-[#8D7B87] truncate">
                      Source: {matched ?? '—'}
                    </div>
                    <div className="mt-1 text-[11px] text-[#8D7B87] tabular-nums">
                      Missing: <span className={missingCount > 0 ? 'text-[#E9A23B] font-medium' : 'text-[#4C9B79]'}>{missingCount}</span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Warnings */}
            {datasetMeta.validation.warnings.length > 0 && (
              <div className="rounded-xl bg-[#FEF8EE] border border-[#F6DFB5] px-4 py-3 flex items-start gap-2.5 text-xs text-[#6B4E1E]">
                <AlertTriangle className="w-4 h-4 text-[#E9A23B] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  {datasetMeta.validation.warnings.map((w, i) => (
                    <div key={i}>{w}</div>
                  ))}
                  {datasetMeta.validation.missingValueRows.length > 0 && (
                    <div className="text-[#8A672B] font-mono">
                      Affected rows:{' '}
                      {datasetMeta.validation.missingValueRows
                        .slice(0, 8)
                        .map((m) => `#${m.rowIndex}`)
                        .join(', ')}
                      {datasetMeta.validation.missingValueRows.length > 8
                        ? ` +${datasetMeta.validation.missingValueRows.length - 8} more`
                        : ''}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Missing value handling toggle */}
            <div className="pt-3 border-t border-[#F5EAF0] flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-[#493344]">Missing-value handling policy</div>
                <div className="text-[11.5px] text-[#8D7B87]">
                  Choose whether incomplete rows are excluded or linearly interpolated along Time_s.
                </div>
              </div>
              <div className="flex items-center gap-1 p-1 rounded-xl bg-[#FFF9FC] border border-[#F0E3EA]">
                <button
                  type="button"
                  onClick={() => onChangeMissingPolicy('exclude')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                    missingValuePolicy === 'exclude'
                      ? 'bg-[#FCE7F3] text-[#493344]'
                      : 'text-[#8D7B87] hover:text-[#493344]'
                  }`}
                >
                  Exclude rows
                </button>
                <button
                  type="button"
                  onClick={() => onChangeMissingPolicy('interpolate')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                    missingValuePolicy === 'interpolate'
                      ? 'bg-[#E8DDF9] text-[#493344]'
                      : 'text-[#8D7B87] hover:text-[#493344]'
                  }`}
                >
                  Linear interpolate
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Preview Table */}
      {datasetMeta && (
        <DataTable
          records={processedRecords}
          stats={stats}
          globalSearch={globalSearch}
          precision={precision}
          pageSize={10}
          title="Dataset Preview"
        />
      )}
    </div>
  );
}
