import {
  LayoutDashboard,
  UploadCloud,
  Sigma,
  BarChart3,
  GitCompare,
  Lightbulb,
  FileDown,
  Settings,
  X,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import type { DatasetMeta, PageId } from '../../types/analytics';
import { VgtLogoMark } from '../ui/LuxePrimitives';

export interface NavItemDef {
  id: PageId;
  label: string;
  shortLabel: string;
  icon: typeof LayoutDashboard;
}

export const NAV_ITEMS: NavItemDef[] = [
  { id: 'overview', label: 'Dashboard Overview', shortLabel: 'Overview', icon: LayoutDashboard },
  { id: 'upload', label: 'Dataset Upload', shortLabel: 'Upload', icon: UploadCloud },
  { id: 'statistics', label: 'Statistical Analysis', shortLabel: 'Statistics', icon: Sigma },
  { id: 'visualizations', label: 'Data Visualizations', shortLabel: 'Charts', icon: BarChart3 },
  { id: 'comparative', label: 'Comparative Analysis', shortLabel: 'Compare', icon: GitCompare },
  { id: 'insights', label: 'Engineering Insights', shortLabel: 'Insights', icon: Lightbulb },
  { id: 'reports', label: 'Reports & Export', shortLabel: 'Reports', icon: FileDown },
  { id: 'settings', label: 'Settings', shortLabel: 'Settings', icon: Settings },
];

export function Sidebar({
  activePage,
  onSelectPage,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  datasetMeta,
  activeRecordCount,
}: {
  activePage: PageId;
  onSelectPage: (page: PageId) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  datasetMeta: DatasetMeta | null;
  activeRecordCount: number;
}) {
  const handlePick = (page: PageId) => {
    onSelectPage(page);
    onCloseMobile();
  };

  const renderContent = (isMobileDrawer = false) => {
    const isNarrow = collapsed && !isMobileDrawer;
    return (
      <div className="flex flex-col h-full bg-white border-r border-[#F0E3EA]">
        {/* Brand */}
        <div
          className={`flex items-center ${isNarrow ? 'justify-center px-2' : 'justify-between px-5'} h-[72px] border-b border-[#F0E3EA]/80 shrink-0`}
        >
          <button
            type="button"
            onClick={() => handlePick('overview')}
            className="flex items-center gap-3 text-left cursor-pointer min-w-0"
            title="VGT Performance Analytics"
          >
            <VgtLogoMark size={36} />
            {!isNarrow && (
              <div className="min-w-0">
                <div className="text-[15px] font-semibold text-[#493344] leading-tight tracking-tight truncate">
                  VGT Performance
                </div>
                <div className="text-[11px] font-medium text-[#BE6B91] tracking-wide truncate">
                  Analytics Suite
                </div>
              </div>
            )}
          </button>

          {isMobileDrawer ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="p-2 rounded-lg text-[#8D7B87] hover:bg-[#FCE7F3] hover:text-[#493344] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          ) : !isNarrow ? (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              className="p-1.5 rounded-lg text-[#8D7B87] hover:bg-[#FCE7F3]/70 hover:text-[#493344] cursor-pointer transition-colors hidden lg:inline-flex"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          ) : null}
        </div>

        {/* Navigation */}
        <nav className={`flex-1 overflow-y-auto py-5 ${isNarrow ? 'px-2.5' : 'px-3.5'} space-y-1`} aria-label="Primary navigation">
          {!isNarrow && (
            <div className="px-3 pb-2 text-[11px] font-medium text-[#8D7B87]">
              Workspace
            </div>
          )}
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handlePick(item.id)}
                title={isNarrow ? item.label : undefined}
                aria-current={active ? 'page' : undefined}
                className={`group relative w-full flex items-center ${isNarrow ? 'justify-center px-0' : 'px-3.5'} py-2.5 rounded-xl text-[13.5px] font-medium cursor-pointer transition-all duration-150 whitespace-nowrap ${
                  active
                    ? 'bg-[#FCE7F3] text-[#493344] shadow-[inset_0_0_0_1px_rgba(232,121,169,0.22)]'
                    : 'text-[#8D7B87] hover:bg-[#FCE7F3]/50 hover:text-[#493344]'
                }`}
              >
                <Icon
                  className={`w-[18px] h-[18px] shrink-0 transition-colors ${
                    active ? 'text-[#E879A9]' : 'text-[#A6929F] group-hover:text-[#BE6B91]'
                  }`}
                  strokeWidth={active ? 2 : 1.75}
                />
                {!isNarrow && <span className="ml-3 truncate">{item.label}</span>}
                {!isNarrow && active && (
                  <span
                    aria-hidden="true"
                    className="ml-auto w-1.5 h-4 rounded-full bg-[#E879A9]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom dataset card or expand control */}
        <div className={`p-3.5 border-t border-[#F0E3EA]/80 shrink-0`}>
          {isNarrow ? (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Expand sidebar"
              title="Expand sidebar"
              className="w-full flex items-center justify-center p-2.5 rounded-xl text-[#8D7B87] hover:bg-[#FCE7F3] hover:text-[#493344] cursor-pointer transition-colors"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handlePick('upload')}
              className="w-full text-left rounded-xl bg-gradient-to-br from-[#FFF5FA] to-[#F4EFFC] border border-[#F0E3EA] p-3.5 hover:border-[#D9A7B8] transition-colors cursor-pointer"
            >
              <div className="text-[11px] font-medium text-[#BE6B91]">
                {datasetMeta ? (datasetMeta.isSample ? 'Sample dataset active' : 'Active dataset') : 'No dataset loaded'}
              </div>
              <div className="mt-1 text-xs font-semibold text-[#493344] truncate">
                {datasetMeta ? datasetMeta.fileName : 'Import CSV or Excel'}
              </div>
              <div className="mt-0.5 text-[11px] text-[#8D7B87] tabular-nums">
                {datasetMeta
                  ? `${activeRecordCount.toLocaleString()} records ready`
                  : 'Required: Time, VGT, MAP'}
              </div>
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop / Tablet permanent sidebar */}
      <aside
        className={`hidden md:block shrink-0 transition-[width] duration-200 ease-out sticky top-0 h-screen z-30 ${
          collapsed ? 'w-[76px]' : 'w-[258px]'
        }`}
      >
        {renderContent(false)}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-[#493344]/30 backdrop-blur-[2px] animate-luxe-fade"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative w-[276px] max-w-[85vw] h-full shadow-2xl z-10 animate-luxe-fade">
            {renderContent(true)}
          </aside>
        </div>
      )}
    </>
  );
}
