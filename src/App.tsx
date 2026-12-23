/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  DatasetMeta,
  FilterState,
  PageId,
  WorkspaceNotification,
  WorkspaceSettings,
} from './types/analytics';
import {
  applyMissingValuePolicy,
  createSampleDataset,
  parseDatasetFile,
} from './utils/dataParser';
import {
  buildComparativeGroups,
  calculateHistogram,
  calculateRegression,
  calculateSummaryStats,
  getVgtBandLabel,
  resolveBinCount,
} from './utils/statistics';
import { generateEngineeringInsights } from './utils/insights';
import { Sidebar } from './components/layout/Sidebar';
import { TopHeader } from './components/layout/TopHeader';
import { SkeletonDashboard } from './components/ui/LuxePrimitives';
import { OverviewPage } from './components/pages/OverviewPage';
import { UploadPage } from './components/pages/UploadPage';
import { StatisticsPage } from './components/pages/StatisticsPage';
import { VisualizationsPage } from './components/pages/VisualizationsPage';
import { ComparativePage } from './components/pages/ComparativePage';
import { InsightsPage } from './components/pages/InsightsPage';
import { ReportsPage } from './components/pages/ReportsPage';
import { DEFAULT_SETTINGS, SettingsPage } from './components/pages/SettingsPage';

const SETTINGS_STORAGE_KEY = 'vgt_luxe_settings_v1';

function loadSavedSettings(): WorkspaceSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<WorkspaceSettings>;
    return { ...DEFAULT_SETTINGS, ...parsed };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export default function App() {
  const [activePage, setActivePage] = useState<PageId>('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [settings, setSettings] = useState<WorkspaceSettings>(loadSavedSettings);
  const [datasetMeta, setDatasetMeta] = useState<DatasetMeta | null>(null);

  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isTransitioningData, setIsTransitioningData] = useState(false);

  const [customBinCount, setCustomBinCount] = useState<number | null>(null);
  const [notifications, setNotifications] = useState<WorkspaceNotification[]>([]);

  const pushNotification = useCallback(
    (title: string, message: string, type: WorkspaceNotification['type'] = 'info') => {
      setNotifications((prev) => [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          title,
          message,
          timestamp: new Date().toISOString(),
          type,
          read: false,
        },
        ...prev.slice(0, 19),
      ]);
    },
    []
  );

  // Persist workspace settings in localStorage
  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota issues
    }
  }, [settings]);

  // Process records according to missing-value policy
  const processedRecords = useMemo(() => {
    if (!datasetMeta) return [];
    return applyMissingValuePolicy(datasetMeta.rawRecords, settings.missingValuePolicy);
  }, [datasetMeta, settings.missingValuePolicy]);

  // Dataset global bounds for filter sliders
  const bounds = useMemo(() => {
    if (processedRecords.length === 0) {
      return { timeMin: 0, timeMax: 100, vgtMin: 0, vgtMax: 100 };
    }
    let timeMin = processedRecords[0].Time_s;
    let timeMax = processedRecords[0].Time_s;
    let vgtMin = processedRecords[0].VGT_Position_percent;
    let vgtMax = processedRecords[0].VGT_Position_percent;
    for (let i = 1; i < processedRecords.length; i++) {
      const r = processedRecords[i];
      if (r.Time_s < timeMin) timeMin = r.Time_s;
      if (r.Time_s > timeMax) timeMax = r.Time_s;
      if (r.VGT_Position_percent < vgtMin) vgtMin = r.VGT_Position_percent;
      if (r.VGT_Position_percent > vgtMax) vgtMax = r.VGT_Position_percent;
    }
    return { timeMin, timeMax, vgtMin, vgtMax };
  }, [processedRecords]);

  const [filters, setFilters] = useState<FilterState>({
    timeRange: [0, 100],
    vgtRange: [0, 100],
    selectedVgtBands: [],
  });

  // Reset filters whenever dataset bounds change
  useEffect(() => {
    setFilters({
      timeRange: [bounds.timeMin, bounds.timeMax],
      vgtRange: [bounds.vgtMin, bounds.vgtMax],
      selectedVgtBands: [],
    });
  }, [bounds.timeMin, bounds.timeMax, bounds.vgtMin, bounds.vgtMax, datasetMeta?.uploadedAt]);

  // All comparative groups (from full processed dataset for stable band chip labels)
  const allComparativeGroups = useMemo(
    () => buildComparativeGroups(processedRecords, settings.varianceConvention),
    [processedRecords, settings.varianceConvention]
  );

  // Filtered records
  const filteredRecords = useMemo(() => {
    if (processedRecords.length === 0) return [];
    return processedRecords.filter((r) => {
      if (r.Time_s < filters.timeRange[0] - 1e-6 || r.Time_s > filters.timeRange[1] + 1e-6) {
        return false;
      }
      if (
        r.VGT_Position_percent < filters.vgtRange[0] - 1e-6 ||
        r.VGT_Position_percent > filters.vgtRange[1] + 1e-6
      ) {
        return false;
      }
      if (filters.selectedVgtBands.length > 0) {
        const band = getVgtBandLabel(r.VGT_Position_percent, allComparativeGroups);
        if (!filters.selectedVgtBands.includes(band)) return false;
      }
      return true;
    });
  }, [processedRecords, filters, allComparativeGroups]);

  // Active comparative groups from filtered data
  const activeComparativeGroups = useMemo(
    () => buildComparativeGroups(filteredRecords, settings.varianceConvention),
    [filteredRecords, settings.varianceConvention]
  );

  // Effective histogram bin count
  const effectiveBinCount = useMemo(() => {
    if (customBinCount !== null) return customBinCount;
    return resolveBinCount(filteredRecords.length, settings.binRule);
  }, [customBinCount, filteredRecords.length, settings.binRule]);

  // Reset custom bin count when binning rule changes
  useEffect(() => {
    setCustomBinCount(null);
  }, [settings.binRule, datasetMeta?.uploadedAt]);

  const histogramResult = useMemo(() => {
    const mapVals = filteredRecords.map((r) => r.MAP_kPa);
    return calculateHistogram(mapVals, effectiveBinCount, 1);
  }, [filteredRecords, effectiveBinCount]);

  const summaryStats = useMemo(
    () =>
      calculateSummaryStats(
        filteredRecords,
        settings.varianceConvention,
        effectiveBinCount,
        settings.decimalPrecision
      ),
    [filteredRecords, settings.varianceConvention, effectiveBinCount, settings.decimalPrecision]
  );

  const regression = useMemo(() => calculateRegression(filteredRecords), [filteredRecords]);

  const insights = useMemo(
    () =>
      generateEngineeringInsights(
        filteredRecords,
        summaryStats,
        histogramResult.bins,
        regression,
        activeComparativeGroups,
        settings.decimalPrecision
      ),
    [
      filteredRecords,
      summaryStats,
      histogramResult.bins,
      regression,
      activeComparativeGroups,
      settings.decimalPrecision,
    ]
  );

  const resetFilters = useCallback(() => {
    setFilters({
      timeRange: [bounds.timeMin, bounds.timeMax],
      vgtRange: [bounds.vgtMin, bounds.vgtMax],
      selectedVgtBands: [],
    });
  }, [bounds]);

  const handleFileSelected = useCallback(
    async (file: File) => {
      setUploadError(null);
      setIsUploading(true);
      setUploadProgress(10);
      try {
        const parsed = await parseDatasetFile(file, (pct) => setUploadProgress(pct));
        if (!parsed.validation.valid) {
          setUploadError(parsed.validation.errors.join(' '));
          pushNotification(
            'Validation failed',
            `${file.name}: ${parsed.validation.errors[0]}`,
            'warning'
          );
          setIsUploading(false);
          setUploadProgress(0);
          return;
        }
        setDatasetMeta(parsed);
        setIsTransitioningData(true);
        setTimeout(() => setIsTransitioningData(false), 240);
        pushNotification(
          'Dataset loaded',
          `${parsed.fileName} validated with ${parsed.validation.validRows} complete rows${
            parsed.validation.missingValueRows.length > 0
              ? ` (${parsed.validation.missingValueRows.length} rows with missing values)`
              : ''
          }.`,
          'success'
        );
        if (parsed.validation.warnings.length > 0) {
          pushNotification('Data quality notice', parsed.validation.warnings[0], 'warning');
        }
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Unable to parse the selected file.';
        setUploadError(msg);
        pushNotification('Upload error', msg, 'warning');
      } finally {
        setIsUploading(false);
        setTimeout(() => setUploadProgress(0), 500);
      }
    },
    [pushNotification]
  );

  const handleLoadSample = useCallback(() => {
    setUploadError(null);
    const sample = createSampleDataset();
    setIsTransitioningData(true);
    setDatasetMeta(sample);
    setTimeout(() => setIsTransitioningData(false), 260);
    pushNotification(
      'Sample dataset loaded',
      `Loaded demonstration run ${sample.fileName} (${sample.validation.totalRawRows} rows) across stepped VGT settings.`,
      'info'
    );
  }, [pushNotification]);

  const handleClearDataset = useCallback(() => {
    setDatasetMeta(null);
    setUploadError(null);
    pushNotification('Dataset cleared', 'Workspace reset to awaiting dataset state.', 'info');
  }, [pushNotification]);

  const handleUpdateSettings = useCallback((patch: Partial<WorkspaceSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleResetSettings = useCallback(() => {
    setSettings(DEFAULT_SETTINGS);
    pushNotification('Settings reset', 'Restored default statistical and display preferences.', 'info');
  }, [pushNotification]);

  const handleSelectPage = useCallback((page: PageId) => {
    setActivePage(page);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const renderPage = () => {
    if (isTransitioningData) {
      return <SkeletonDashboard />;
    }

    switch (activePage) {
      case 'overview':
        return (
          <OverviewPage
            datasetMeta={datasetMeta}
            filteredRecords={filteredRecords}
            totalRecords={processedRecords.length}
            stats={summaryStats}
            bounds={bounds}
            filters={filters}
            comparativeGroups={allComparativeGroups}
            insights={insights}
            settings={settings}
            onChangeFilters={setFilters}
            onResetFilters={resetFilters}
            onNavigate={handleSelectPage}
            onLoadSample={handleLoadSample}
          />
        );
      case 'upload':
        return (
          <UploadPage
            datasetMeta={datasetMeta}
            processedRecords={processedRecords}
            stats={summaryStats}
            missingValuePolicy={settings.missingValuePolicy}
            onChangeMissingPolicy={(p) => handleUpdateSettings({ missingValuePolicy: p })}
            onFileSelected={handleFileSelected}
            onLoadSample={handleLoadSample}
            onClearDataset={handleClearDataset}
            onNavigate={handleSelectPage}
            uploadProgress={uploadProgress}
            uploadError={uploadError}
            isUploading={isUploading}
            globalSearch={searchQuery}
            precision={settings.decimalPrecision}
          />
        );
      case 'statistics':
        return (
          <StatisticsPage
            datasetMeta={datasetMeta}
            filteredRecords={filteredRecords}
            totalRecords={processedRecords.length}
            stats={summaryStats}
            regression={regression}
            bounds={bounds}
            filters={filters}
            comparativeGroups={allComparativeGroups}
            varianceConvention={settings.varianceConvention}
            precision={settings.decimalPrecision}
            onChangeVarianceConvention={(v) => handleUpdateSettings({ varianceConvention: v })}
            onChangeFilters={setFilters}
            onResetFilters={resetFilters}
            onNavigate={handleSelectPage}
            onLoadSample={handleLoadSample}
          />
        );
      case 'visualizations':
        return (
          <VisualizationsPage
            datasetMeta={datasetMeta}
            filteredRecords={filteredRecords}
            totalRecords={processedRecords.length}
            bins={histogramResult.bins}
            binCount={effectiveBinCount}
            onBinCountChange={setCustomBinCount}
            regression={regression}
            comparativeGroups={activeComparativeGroups}
            bounds={bounds}
            filters={filters}
            varianceConvention={settings.varianceConvention}
            precision={settings.decimalPrecision}
            onChangeFilters={setFilters}
            onResetFilters={resetFilters}
            onNavigate={handleSelectPage}
            onLoadSample={handleLoadSample}
          />
        );
      case 'comparative':
        return (
          <ComparativePage
            datasetMeta={datasetMeta}
            filteredRecords={filteredRecords}
            totalRecords={processedRecords.length}
            comparativeGroups={activeComparativeGroups}
            bounds={bounds}
            filters={filters}
            precision={settings.decimalPrecision}
            onChangeFilters={setFilters}
            onResetFilters={resetFilters}
            onNavigate={handleSelectPage}
            onLoadSample={handleLoadSample}
          />
        );
      case 'insights':
        return (
          <InsightsPage
            datasetMeta={datasetMeta}
            filteredRecords={filteredRecords}
            totalRecords={processedRecords.length}
            insights={insights}
            comparativeGroups={allComparativeGroups}
            bounds={bounds}
            filters={filters}
            globalSearch={searchQuery}
            onChangeFilters={setFilters}
            onResetFilters={resetFilters}
            onNavigate={handleSelectPage}
            onLoadSample={handleLoadSample}
          />
        );
      case 'reports':
        return (
          <ReportsPage
            datasetMeta={datasetMeta}
            filteredRecords={filteredRecords}
            stats={summaryStats}
            bins={histogramResult.bins}
            regression={regression}
            comparativeGroups={activeComparativeGroups}
            insights={insights}
            settings={settings}
            onNavigate={handleSelectPage}
            onLoadSample={handleLoadSample}
            onNotify={pushNotification}
          />
        );
      case 'settings':
        return (
          <SettingsPage
            settings={settings}
            onUpdateSettings={handleUpdateSettings}
            onResetDefaults={handleResetSettings}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div
      className={`min-h-screen flex luxe-shell-bg text-[#493344] ${
        settings.reducedMotion ? 'reduced-motion' : ''
      }`}
    >
      <Sidebar
        activePage={activePage}
        onSelectPage={handleSelectPage}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        datasetMeta={datasetMeta}
        activeRecordCount={filteredRecords.length}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopHeader
          activePage={activePage}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          notifications={notifications}
          onMarkAllRead={() =>
            setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
          }
          onClearNotifications={() => setNotifications([])}
          onNavigate={handleSelectPage}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          settings={settings}
          hasDataset={datasetMeta !== null}
        />

        <main className="flex-1 px-4 py-6 md:px-7 md:py-7 max-w-[1440px] w-full mx-auto">
          {renderPage()}
        </main>

        <footer className="px-4 md:px-7 py-4 border-t border-[#F0E3EA]/80 text-[11.5px] text-[#8D7B87] flex flex-wrap items-center justify-between gap-2">
          <span>VGT Performance Analytics · Precision turbocharger statistics</span>
          <span>
            {datasetMeta
              ? `${datasetMeta.isSample ? 'Demonstration data' : 'Uploaded data'} · ${processedRecords.length.toLocaleString()} valid rows`
              : 'All calculations execute locally in your browser'}
          </span>
        </footer>
      </div>
    </div>
  );
}
