import React, { useState } from 'react';
import { RotateCcw, CheckCircle2 } from 'lucide-react';
import type { BinRule, MissingValuePolicy, VarianceConvention, WorkspaceSettings } from '../../types/analytics';
import { LuxeButton } from '../ui/LuxePrimitives';

export const DEFAULT_SETTINGS: WorkspaceSettings = {
  varianceConvention: 'sample',
  binRule: 'sturges',
  decimalPrecision: 2,
  missingValuePolicy: 'exclude',
  reducedMotion: false,
  analystName: 'A. Hassan',
  labName: 'Powertrain Analytics Lab',
};

export function SettingsPage({
  settings,
  onUpdateSettings,
  onResetDefaults,
}: {
  settings: WorkspaceSettings;
  onUpdateSettings: (patch: Partial<WorkspaceSettings>) => void;
  onResetDefaults: () => void;
}) {
  const [savedToast, setSavedToast] = useState(false);

  const flashSaved = () => {
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 1800);
  };

  const update = (patch: Partial<WorkspaceSettings>) => {
    onUpdateSettings(patch);
    flashSaved();
  };

  return (
    <div className="space-y-6 animate-luxe-enter max-w-4xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold text-[#493344] tracking-tight">Workspace Settings</h2>
          <p className="mt-1 text-sm text-[#8D7B87]">
            Configure statistical conventions, chart defaults, and report attribution. Preferences persist locally in your browser.
          </p>
        </div>
        {savedToast && (
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4C9B79] animate-luxe-fade">
            <CheckCircle2 className="w-4 h-4" />
            <span>Preferences saved</span>
          </div>
        )}
      </div>

      {/* Statistical defaults */}
      <section className="luxe-card p-6 space-y-5">
        <div>
          <h3 className="text-base font-semibold text-[#493344]">Statistical Conventions</h3>
          <p className="text-xs text-[#8D7B87] mt-0.5">Applied immediately across KPIs, tables, insights, and exports.</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <label className="block text-xs font-medium text-[#493344]">
            Variance & Standard Deviation Convention
            <select
              value={settings.varianceConvention}
              onChange={(e) => update({ varianceConvention: e.target.value as VarianceConvention })}
              className="mt-1.5 w-full h-10 px-3 rounded-xl bg-[#FFF9FC] border border-[#F0E3EA] text-sm text-[#493344] focus:border-[#E879A9] focus:outline-none"
            >
              <option value="sample">Sample variance (denominator n − 1)</option>
              <option value="population">Population variance (denominator n)</option>
            </select>
          </label>

          <label className="block text-xs font-medium text-[#493344]">
            Default Histogram Binning Rule
            <select
              value={settings.binRule}
              onChange={(e) => update({ binRule: e.target.value as BinRule })}
              className="mt-1.5 w-full h-10 px-3 rounded-xl bg-[#FFF9FC] border border-[#F0E3EA] text-sm text-[#493344] focus:border-[#E879A9] focus:outline-none"
            >
              <option value="sturges">Sturges’ rule (⌈1 + log₂(n)⌉)</option>
              <option value="sqrt">Square-root rule (⌈√n⌉)</option>
              <option value="rice">Rice rule (⌈2·n^(1/3)⌉)</option>
              <option value="fixed12">Fixed 12 bins</option>
              <option value="fixed16">Fixed 16 bins</option>
              <option value="fixed20">Fixed 20 bins</option>
            </select>
          </label>

          <label className="block text-xs font-medium text-[#493344]">
            Decimal Precision
            <select
              value={settings.decimalPrecision}
              onChange={(e) => update({ decimalPrecision: Number(e.target.value) })}
              className="mt-1.5 w-full h-10 px-3 rounded-xl bg-[#FFF9FC] border border-[#F0E3EA] text-sm text-[#493344] focus:border-[#E879A9] focus:outline-none"
            >
              <option value={1}>1 decimal (e.g., 162.4)</option>
              <option value={2}>2 decimals (e.g., 162.43)</option>
              <option value={3}>3 decimals (e.g., 162.431)</option>
              <option value={4}>4 decimals (e.g., 162.4312)</option>
            </select>
          </label>

          <label className="block text-xs font-medium text-[#493344]">
            Missing-Value Policy
            <select
              value={settings.missingValuePolicy}
              onChange={(e) => update({ missingValuePolicy: e.target.value as MissingValuePolicy })}
              className="mt-1.5 w-full h-10 px-3 rounded-xl bg-[#FFF9FC] border border-[#F0E3EA] text-sm text-[#493344] focus:border-[#E879A9] focus:outline-none"
            >
              <option value="exclude">Exclude incomplete rows</option>
              <option value="interpolate">Linear interpolation along Time_s</option>
            </select>
          </label>
        </div>
      </section>

      {/* Profile & Report Attribution */}
      <section className="luxe-card p-6 space-y-5">
        <div>
          <h3 className="text-base font-semibold text-[#493344]">Profile & Report Attribution</h3>
          <p className="text-xs text-[#8D7B87] mt-0.5">Displayed in the top header and printed on exported PDF reports.</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <label className="block text-xs font-medium text-[#493344]">
            Analyst Display Name
            <input
              type="text"
              value={settings.analystName}
              onChange={(e) => update({ analystName: e.target.value })}
              maxLength={48}
              className="mt-1.5 w-full h-10 px-3.5 rounded-xl bg-[#FFF9FC] border border-[#F0E3EA] text-sm text-[#493344] focus:border-[#E879A9] focus:outline-none"
            />
          </label>

          <label className="block text-xs font-medium text-[#493344]">
            Team / Laboratory Name
            <input
              type="text"
              value={settings.labName}
              onChange={(e) => update({ labName: e.target.value })}
              maxLength={64}
              className="mt-1.5 w-full h-10 px-3.5 rounded-xl bg-[#FFF9FC] border border-[#F0E3EA] text-sm text-[#493344] focus:border-[#E879A9] focus:outline-none"
            />
          </label>
        </div>
      </section>

      {/* Motion & Reset */}
      <section className="luxe-card p-6 flex flex-wrap items-center justify-between gap-4">
        <label className="flex items-start gap-3 cursor-pointer max-w-md">
          <input
            type="checkbox"
            checked={settings.reducedMotion}
            onChange={(e) => update({ reducedMotion: e.target.checked })}
            className="mt-0.5 accent-[#E879A9] w-4 h-4 rounded"
          />
          <div>
            <div className="text-sm font-medium text-[#493344]">Reduce interface animations</div>
            <div className="text-xs text-[#8D7B87] mt-0.5">
              Disables KPI count-up transitions and gentle hover motion across the dashboard.
            </div>
          </div>
        </label>

        <LuxeButton
          variant="secondary"
          onClick={() => {
            onResetDefaults();
            flashSaved();
          }}
        >
          <RotateCcw className="w-4 h-4 text-[#BE6B91]" />
          Reset defaults
        </LuxeButton>
      </section>
    </div>
  );
}
