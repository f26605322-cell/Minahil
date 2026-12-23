import React, { useMemo, useState } from 'react';
import { ArrowUpDown, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import type { SummaryStats, VGTRecord } from '../../types/analytics';

type SortKey = 'rowIndex' | 'Time_s' | 'VGT_Position_percent' | 'MAP_kPa';

export function DataTable({
  records,
  stats,
  globalSearch = '',
  precision = 2,
  pageSize = 10,
  title = 'Dataset Records',
}: {
  records: VGTRecord[];
  stats: SummaryStats | null;
  globalSearch?: string;
  precision?: number;
  pageSize?: number;
  title?: string;
}) {
  const [localSearch, setLocalSearch] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('Time_s');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);

  const effectiveSearch = (localSearch || globalSearch).trim().toLowerCase();

  const filteredAndSorted = useMemo(() => {
    const out = records.filter((r) => {
      if (!effectiveSearch) return true;
      const isOutlier =
        stats !== null && (r.MAP_kPa < stats.lowerFence || r.MAP_kPa > stats.upperFence);
      const haystack = `${r.rowIndex} ${r.Time_s} ${r.VGT_Position_percent} ${r.MAP_kPa} ${
        isOutlier ? 'outlier' : 'nominal'
      } ${r.wasInterpolated ? 'interpolated' : ''}`.toLowerCase();
      return haystack.includes(effectiveSearch);
    });

    out.sort((a, b) => {
      const diff = a[sortKey] - b[sortKey];
      return sortDir === 'asc' ? diff : -diff;
    });
    return out;
  }, [records, effectiveSearch, sortKey, sortDir, stats]);

  const totalPages = Math.max(1, Math.ceil(filteredAndSorted.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const slice = filteredAndSorted.slice((safePage - 1) * pageSize, safePage * pageSize);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
    setPage(1);
  };

  const columns: Array<{ key: SortKey; label: string; align: 'left' | 'right' }> = [
    { key: 'rowIndex', label: 'Row', align: 'left' },
    { key: 'Time_s', label: 'Time_s (s)', align: 'right' },
    { key: 'VGT_Position_percent', label: 'VGT Position (%)', align: 'right' },
    { key: 'MAP_kPa', label: 'MAP (kPa)', align: 'right' },
  ];

  return (
    <div className="luxe-card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-[#F0E3EA]">
        <div>
          <h3 className="text-[15px] font-semibold text-[#493344]">{title}</h3>
          <p className="text-xs text-[#8D7B87] mt-0.5 tabular-nums">
            {filteredAndSorted.length.toLocaleString()} matching row{filteredAndSorted.length === 1 ? '' : 's'}
            {effectiveSearch ? ` · filtered by “${effectiveSearch}”` : ''}
          </p>
        </div>

        <div className="relative w-full sm:w-56">
          <Search className="w-3.5 h-3.5 text-[#A6929F] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={localSearch}
            onChange={(e) => {
              setLocalSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Filter table..."
            aria-label="Filter dataset rows"
            className="w-full h-9 pl-8 pr-3 rounded-lg bg-[#FFF9FC] border border-[#F0E3EA] text-xs text-[#493344] placeholder:text-[#A6929F] focus:border-[#E879A9] focus:outline-none"
          />
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="bg-[#FFF9FC] border-b border-[#F0E3EA]">
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={`px-5 py-3 text-xs font-semibold text-[#8D7B87] whitespace-nowrap ${
                    col.align === 'right' ? 'text-right' : 'text-left'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleSort(col.key)}
                    className={`inline-flex items-center gap-1 hover:text-[#493344] cursor-pointer transition-colors ${
                      col.align === 'right' ? 'flex-row-reverse' : ''
                    }`}
                  >
                    <span>{col.label}</span>
                    <ArrowUpDown
                      className={`w-3 h-3 ${
                        sortKey === col.key ? 'text-[#E879A9]' : 'text-[#C8B5C1]'
                      }`}
                    />
                  </button>
                </th>
              ))}
              <th className="px-5 py-3 text-xs font-semibold text-[#8D7B87] text-right whitespace-nowrap">
                Flag
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F5EAF0]">
            {slice.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-10 text-center text-xs text-[#8D7B87]">
                  No rows match your current filter or search term.
                </td>
              </tr>
            ) : (
              slice.map((r) => {
                const isLow = stats !== null && r.MAP_kPa < stats.lowerFence;
                const isHigh = stats !== null && r.MAP_kPa > stats.upperFence;
                const flag = isHigh
                  ? { label: 'High outlier', color: 'text-[#DF6B78]' }
                  : isLow
                    ? { label: 'Low outlier', color: 'text-[#DF6B78]' }
                    : r.wasInterpolated
                      ? { label: 'Interpolated', color: 'text-[#E9A23B]' }
                      : { label: 'Nominal', color: 'text-[#4C9B79]' };

                return (
                  <tr
                    key={r.id}
                    className="h-[42px] hover:bg-[#FCE7F3]/28 transition-colors"
                  >
                    <td className="px-5 py-2.5 text-xs font-mono text-[#8D7B87] tabular-nums">
                      #{r.rowIndex}
                    </td>
                    <td className="px-5 py-2.5 text-xs font-mono text-[#493344] text-right tabular-nums">
                      {r.Time_s.toFixed(1)}
                    </td>
                    <td className="px-5 py-2.5 text-xs font-mono text-[#493344] text-right tabular-nums">
                      {r.VGT_Position_percent.toFixed(1)}
                    </td>
                    <td className="px-5 py-2.5 text-xs font-mono font-semibold text-[#BE6B91] text-right tabular-nums">
                      {r.MAP_kPa.toFixed(precision)}
                    </td>
                    <td className={`px-5 py-2.5 text-xs font-medium text-right whitespace-nowrap ${flag.color}`}>
                      {flag.label}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 border-t border-[#F0E3EA] bg-[#FFF9FC]/60 text-xs text-[#8D7B87]">
        <span className="tabular-nums">
          Page <strong className="text-[#493344]">{safePage}</strong> of{' '}
          <strong className="text-[#493344]">{totalPages}</strong>
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            aria-label="Previous page"
            className="w-8 h-8 rounded-lg bg-white border border-[#F0E3EA] flex items-center justify-center text-[#493344] hover:bg-[#FCE7F3]/60 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            aria-label="Next page"
            className="w-8 h-8 rounded-lg bg-white border border-[#F0E3EA] flex items-center justify-center text-[#493344] hover:bg-[#FCE7F3]/60 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
