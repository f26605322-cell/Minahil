import React, { useState } from 'react';
import { ChevronDown, ChevronUp, ShieldCheck } from 'lucide-react';
import type {
  ComparativeGroup,
  DatasetMeta,
  EngineeringInsight,
  FilterState,
  InsightCategory,
  PageId,
  VGTRecord,
} from '../../types/analytics';
import { EmptyDatasetState, GlobalFilterBar } from '../ui/LuxePrimitives';

const CATEGORY_TABS: Array<{ id: 'all' | InsightCategory; label: string }> = [
  { id: 'all', label: 'All Insights' },
  { id: 'overview', label: 'Behavior' },
  { id: 'central', label: 'Center' },
  { id: 'variability', label: 'Variability' },
  { id: 'distribution', label: 'Distribution' },
  { id: 'outliers', label: 'Outliers' },
  { id: 'temporal', label: 'Over Time' },
  { id: 'relationship', label: 'VGT & MAP' },
];

export function InsightsPage({
  datasetMeta,
  filteredRecords,
  totalRecords,
  insights,
  comparativeGroups,
  bounds,
  filters,
  globalSearch,
  onChangeFilters,
  onResetFilters,
  onNavigate,
  onLoadSample,
}: {
  datasetMeta: DatasetMeta | null;
  filteredRecords: VGTRecord[];
  totalRecords: number;
  insights: EngineeringInsight[];
  comparativeGroups: ComparativeGroup[];
  bounds: { timeMin: number; timeMax: number; vgtMin: number; vgtMax: number };
  filters: FilterState;
  globalSearch: string;
  onChangeFilters: (next: FilterState) => void;
  onResetFilters: () => void;
  onNavigate: (page: PageId) => void;
  onLoadSample: () => void;
}) {
  const [category, setCategory] = useState<'all' | InsightCategory>('all');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  if (!datasetMeta) {
    return (
      <EmptyDatasetState
        title="Automated engineering interpretations"
        description="Once a CSV or Excel dataset is loaded, deterministic statistical rules interpret MAP behavior, variability, skewness, Tukey outliers, temporal trends, and non-causal VGT association."
        onGoToUpload={() => onNavigate('upload')}
        onLoadSample={onLoadSample}
      />
    );
  }

  const query = globalSearch.trim().toLowerCase();
  const visible = insights.filter((ins) => {
    if (category !== 'all' && ins.category !== category) return false;
    if (!query) return true;
    return `${ins.categoryLabel} ${ins.title} ${ins.summary} ${ins.detail} ${ins.metricLabel} ${ins.metricValue}`
      .toLowerCase()
      .includes(query);
  });

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toneAccent = {
    highlight: 'text-[#BE6B91]',
    positive: 'text-[#4C9B79]',
    warning: 'text-[#C98520]',
    neutral: 'text-[#7F62AE]',
  };

  return (
    <div className="space-y-6 animate-luxe-enter">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold text-[#493344] tracking-tight">Engineering Insights</h2>
          <p className="mt-1 text-sm text-[#8D7B87] max-w-2xl">
            Plain-language statistical interpretations derived strictly from your active filtered records. Correlation findings are reported strictly as associations—never causal claims.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 text-xs text-[#4C9B79] font-medium">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>Deterministic & non-causal</span>
        </div>
      </div>

      {/* Filters */}
      <GlobalFilterBar
        bounds={bounds}
        filters={filters}
        comparativeGroups={comparativeGroups}
        activeCount={filteredRecords.length}
        totalCount={totalRecords}
        onChange={onChangeFilters}
        onReset={onResetFilters}
      />

      {/* Category tabs */}
      <div className="flex flex-wrap items-center gap-1.5">
        {CATEGORY_TABS.map((tab) => {
          const active = category === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCategory(tab.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-medium cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-[#FCE7F3] text-[#493344] border border-[#E879A9]/40'
                  : 'bg-white text-[#8D7B87] border border-[#F0E3EA] hover:text-[#493344]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Insights grid */}
      {visible.length === 0 ? (
        <div className="luxe-card p-8 text-center text-sm text-[#8D7B87]">
          No insights match the selected category or search query.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {visible.map((ins) => {
            const expanded = !!expandedIds[ins.id];
            return (
              <article key={ins.id} className="luxe-card p-5 md:p-6 flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-4">
                    <span className={`text-xs font-medium ${toneAccent[ins.tone]}`}>
                      {ins.categoryLabel}
                    </span>
                    <div className="text-right shrink-0">
                      <div className="text-[10.5px] text-[#8D7B87]">{ins.metricLabel}</div>
                      <div className="font-mono text-sm font-semibold text-[#493344] tabular-nums">
                        {ins.metricValue}
                      </div>
                    </div>
                  </div>

                  <h3 className="mt-2 text-[16px] font-semibold text-[#493344] leading-snug">
                    {ins.title}
                  </h3>
                  <p className="mt-2 text-sm text-[#6E5B68] leading-relaxed">{ins.summary}</p>

                  {expanded && (
                    <div className="mt-3 pt-3 border-t border-[#F5EAF0] text-xs text-[#8D7B87] leading-relaxed animate-luxe-fade">
                      {ins.detail}
                    </div>
                  )}
                </div>

                <div className="mt-4 pt-3 border-t border-[#F5EAF0] flex items-center justify-between">
                  <span className="text-[11px] text-[#A6929F]">Computed from {filteredRecords.length} active rows</span>
                  <button
                    type="button"
                    onClick={() => toggleExpand(ins.id)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#BE6B91] hover:text-[#493344] cursor-pointer transition-colors"
                  >
                    {expanded ? (
                      <>
                        Hide technical detail
                        <ChevronUp className="w-3.5 h-3.5" />
                      </>
                    ) : (
                      <>
                        Show technical detail
                        <ChevronDown className="w-3.5 h-3.5" />
                      </>
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
