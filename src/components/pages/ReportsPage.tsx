import React, { useState } from 'react';
import { FileDown, FileSpreadsheet, FileText, CheckCircle2, Loader2 } from 'lucide-react';
import type {
  ComparativeGroup,
  DatasetMeta,
  EngineeringInsight,
  HistogramBin,
  PageId,
  RegressionStats,
  SummaryStats,
  VGTRecord,
  WorkspaceSettings,
} from '../../types/analytics';
import {
  exportAnalysisPdf,
  exportProcessedDatasetCsv,
  exportSummaryCsv,
} from '../../utils/exporters';
import { EmptyDatasetState, LuxeButton } from '../ui/LuxePrimitives';

export function ReportsPage({
  datasetMeta,
  filteredRecords,
  stats,
  bins,
  regression,
  comparativeGroups,
  insights,
  settings,
  onNavigate,
  onLoadSample,
  onNotify,
}: {
  datasetMeta: DatasetMeta | null;
  filteredRecords: VGTRecord[];
  stats: SummaryStats | null;
  bins: HistogramBin[];
  regression: RegressionStats | null;
  comparativeGroups: ComparativeGroup[];
  insights: EngineeringInsight[];
  settings: WorkspaceSettings;
  onNavigate: (page: PageId) => void;
  onLoadSample: () => void;
  onNotify: (title: string, message: string, type?: 'success' | 'info' | 'warning') => void;
}) {
  const [includeCharts, setIncludeCharts] = useState(true);
  const [includeMethodology, setIncludeMethodology] = useState(true);
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const [lastExportMessage, setLastExportMessage] = useState<string | null>(null);

  if (!datasetMeta || !stats) {
    return (
      <EmptyDatasetState
        title="Reports & exports unlock with your dataset"
        description="Upload a CSV or Excel dataset to export statistical summaries as CSV, download outlier-flagged processed data, or generate a formatted PDF engineering report with embedded charts."
        onGoToUpload={() => onNavigate('upload')}
        onLoadSample={onLoadSample}
      />
    );
  }

  const handleSummaryCsv = () => {
    exportSummaryCsv(stats, regression, datasetMeta, settings.decimalPrecision);
    const msg = 'Statistical summary CSV downloaded.';
    setLastExportMessage(msg);
    onNotify('Export complete', msg, 'success');
  };

  const handleProcessedCsv = () => {
    exportProcessedDatasetCsv(filteredRecords, stats, comparativeGroups, datasetMeta);
    const msg = `Processed dataset CSV downloaded (${filteredRecords.length} filtered rows).`;
    setLastExportMessage(msg);
    onNotify('Export complete', msg, 'success');
  };

  const handlePdf = async () => {
    setGeneratingPdf(true);
    try {
      await exportAnalysisPdf({
        meta: datasetMeta,
        records: filteredRecords,
        stats,
        bins,
        regression,
        comparativeGroups,
        insights,
        analystName: settings.analystName,
        labName: settings.labName,
        precision: settings.decimalPrecision,
        includeCharts,
        includeMethodology,
      });
      const msg = 'PDF analysis report generated with formatted tables and charts.';
      setLastExportMessage(msg);
      onNotify('PDF report ready', msg, 'success');
    } catch {
      onNotify('Export failed', 'Unable to generate PDF report. Try again.', 'warning');
    } finally {
      setGeneratingPdf(false);
    }
  };

  return (
    <div className="space-y-6 animate-luxe-enter">
      <div>
        <h2 className="text-2xl font-semibold text-[#493344] tracking-tight">Reports & Export</h2>
        <p className="mt-1 text-sm text-[#8D7B87]">
          Export publication-ready CSV datasets, statistical summaries, and formatted PDF engineering reports reflecting your active filters ({filteredRecords.length.toLocaleString()} rows).
        </p>
      </div>

      {lastExportMessage && (
        <div className="rounded-xl bg-[#F1F8F5] border border-[#CFE6DB] px-4 py-3 flex items-center gap-2.5 text-sm text-[#357359] animate-luxe-fade">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{lastExportMessage}</span>
        </div>
      )}

      {/* 3 Export Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
        {/* Summary CSV */}
        <div className="luxe-card p-6 flex flex-col justify-between">
          <div>
            <div className="w-11 h-11 rounded-xl bg-[#FCE7F3] text-[#E879A9] flex items-center justify-center">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <h3 className="mt-4 text-base font-semibold text-[#493344]">Statistical Summary CSV</h3>
            <p className="mt-1.5 text-xs text-[#8D7B87] leading-relaxed">
              Structured metric-value-unit sheet covering central tendency, dispersion, quartiles, Tukey fences, skewness, modal class, and OLS regression statistics.
            </p>
            <div className="mt-4 text-[11.5px] text-[#8D7B87] space-y-1">
              <div>· Variance convention: {stats.varianceConvention === 'sample' ? 'Sample (n − 1)' : 'Population (n)'}</div>
              <div>· Precision: {settings.decimalPrecision} decimal places</div>
            </div>
          </div>
          <LuxeButton variant="secondary" className="mt-6 w-full" onClick={handleSummaryCsv}>
            <FileDown className="w-4 h-4 text-[#BE6B91]" />
            Export Summary CSV
          </LuxeButton>
        </div>

        {/* Processed Dataset CSV */}
        <div className="luxe-card p-6 flex flex-col justify-between">
          <div>
            <div className="w-11 h-11 rounded-xl bg-[#E8DDF9] text-[#7F62AE] flex items-center justify-center">
              <FileText className="w-5 h-5" />
            </div>
            <h3 className="mt-4 text-base font-semibold text-[#493344]">Processed Dataset CSV</h3>
            <p className="mt-1.5 text-xs text-[#8D7B87] leading-relaxed">
              Clean filtered observations enriched with assigned VGT operating bands, Tukey outlier flags, side labels (low/high), and interpolation markers.
            </p>
            <div className="mt-4 text-[11.5px] text-[#8D7B87] space-y-1">
              <div>· Rows included: {filteredRecords.length.toLocaleString()}</div>
              <div>· Outliers flagged: {stats.outlierCount}</div>
            </div>
          </div>
          <LuxeButton variant="lavender" className="mt-6 w-full" onClick={handleProcessedCsv}>
            <FileDown className="w-4 h-4 text-[#7F62AE]" />
            Download Processed CSV
          </LuxeButton>
        </div>

        {/* Executive PDF Report */}
        <div className="luxe-card p-6 flex flex-col justify-between border-[#E5C6D8]">
          <div>
            <div className="w-11 h-11 rounded-xl bg-[#BE6B91] text-white flex items-center justify-center">
              <FileDown className="w-5 h-5" />
            </div>
            <h3 className="mt-4 text-base font-semibold text-[#493344]">PDF Analysis Report</h3>
            <p className="mt-1.5 text-xs text-[#8D7B87] leading-relaxed">
              Multi-page Pink Luxe executive PDF with KPI overview, complete descriptive statistics table, high-resolution charts, engineering insights, and methodology notes.
            </p>
            <div className="mt-4 space-y-2 text-xs text-[#493344]">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeCharts}
                  onChange={(e) => setIncludeCharts(e.target.checked)}
                  className="accent-[#E879A9] w-4 h-4 rounded"
                />
                <span>Embed high-resolution charts (5 plots)</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeMethodology}
                  onChange={(e) => setIncludeMethodology(e.target.checked)}
                  className="accent-[#E879A9] w-4 h-4 rounded"
                />
                <span>Include statistical methodology notes</span>
              </label>
            </div>
          </div>
          <LuxeButton className="mt-6 w-full" onClick={handlePdf} disabled={generatingPdf}>
            {generatingPdf ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Generating PDF...
              </>
            ) : (
              <>
                <FileDown className="w-4 h-4" />
                Generate PDF Report
              </>
            )}
          </LuxeButton>
        </div>
      </div>

      {/* Report Metadata Preview */}
      <section className="luxe-card p-5 md:p-6">
        <h3 className="text-[15px] font-semibold text-[#493344]">Active Report Snapshot</h3>
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div className="rounded-xl bg-[#FFF9FC] border border-[#F0E3EA] p-3.5">
            <div className="text-[#8D7B87]">Source File</div>
            <div className="mt-1 font-mono font-semibold text-[#493344] truncate">{datasetMeta.fileName}</div>
            <div className="mt-0.5 text-[11px] text-[#BE6B91]">
              {datasetMeta.isSample ? 'Demonstration sample' : 'User uploaded'}
            </div>
          </div>
          <div className="rounded-xl bg-[#FFF9FC] border border-[#F0E3EA] p-3.5">
            <div className="text-[#8D7B87]">Author & Lab</div>
            <div className="mt-1 font-semibold text-[#493344] truncate">{settings.analystName}</div>
            <div className="mt-0.5 text-[11px] text-[#8D7B87] truncate">{settings.labName}</div>
          </div>
          <div className="rounded-xl bg-[#FFF9FC] border border-[#F0E3EA] p-3.5">
            <div className="text-[#8D7B87]">Active Time Window</div>
            <div className="mt-1 font-mono font-semibold text-[#493344] tabular-nums">
              {stats.timeMin.toFixed(1)}s – {stats.timeMax.toFixed(1)}s
            </div>
            <div className="mt-0.5 text-[11px] text-[#8D7B87] tabular-nums">
              {filteredRecords.length.toLocaleString()} observations
            </div>
          </div>
          <div className="rounded-xl bg-[#FFF9FC] border border-[#F0E3EA] p-3.5">
            <div className="text-[#8D7B87]">Interpretations Included</div>
            <div className="mt-1 font-mono font-semibold text-[#493344] tabular-nums">
              {insights.length} insights
            </div>
            <div className="mt-0.5 text-[11px] text-[#8D7B87]">
              Strict non-causal wording
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
