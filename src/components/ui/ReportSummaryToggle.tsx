import React, { useState } from 'react';
import { BarChart3, ChevronDown, ChevronUp } from 'lucide-react';

export interface ReportSummaryToggleProps {
  visible: boolean;
  onChange: (next: boolean) => void;
  label?: string;
  subtitleFa?: string;
  variant?: 'surface' | 'dark-banner';
  className?: string;
}

export const ReportSummaryToggle: React.FC<ReportSummaryToggleProps> = ({
  visible,
  onChange,
  label = 'خلاصه گزارش',
  subtitleFa,
  variant = 'surface',
  className = '',
}) => {
  const isDarkBanner = variant === 'dark-banner';

  return (
    <label
      className={`inline-flex items-center gap-2.5 select-none cursor-pointer rounded-xl border px-3 py-2 text-xs transition-colors duration-150 ${
        isDarkBanner
          ? visible
            ? 'border-blue-400/50 bg-slate-800/90 text-white'
            : 'border-slate-700/80 bg-slate-800/50 text-slate-200 hover:bg-slate-800'
          : visible
          ? 'border-cyan-500/40 bg-cyan-50/70 dark:bg-cyan-950/30 text-slate-900 dark:text-slate-100'
          : 'border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70'
      } ${className}`}
    >
      <input
        type="checkbox"
        checked={visible}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 rounded border-slate-300 dark:border-slate-600 text-cyan-600 focus:ring-2 focus:ring-cyan-500/40 cursor-pointer accent-cyan-600 shrink-0"
      />
      <BarChart3
        className={`h-3.5 w-3.5 shrink-0 ${
          isDarkBanner
            ? 'text-blue-400'
            : visible
            ? 'text-cyan-600 dark:text-cyan-400'
            : 'text-slate-400 dark:text-slate-500'
        }`}
      />
      <span className="font-extrabold whitespace-nowrap">{label}</span>
      {subtitleFa && (
        <span
          className={`hidden sm:inline text-[11px] font-medium truncate ${
            isDarkBanner ? 'text-slate-400' : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          · {subtitleFa}
        </span>
      )}
      <span
        className={`mr-auto text-[11px] font-bold flex items-center gap-0.5 whitespace-nowrap ${
          isDarkBanner
            ? 'text-slate-300'
            : visible
            ? 'text-cyan-700 dark:text-cyan-300'
            : 'text-slate-400 dark:text-slate-500'
        }`}
      >
        <span>{visible ? 'نمایش' : 'مخفی'}</span>
        {visible ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
      </span>
    </label>
  );
};

export interface CollapsibleReportSummaryProps {
  children: React.ReactNode;
  defaultVisible?: boolean;
  label?: string;
  subtitleFa?: string;
  variant?: 'surface' | 'dark-banner';
  className?: string;
  contentClassName?: string;
}

export const CollapsibleReportSummary: React.FC<CollapsibleReportSummaryProps> = ({
  children,
  defaultVisible = false,
  label = 'خلاصه گزارش',
  subtitleFa,
  variant = 'surface',
  className = '',
  contentClassName = 'mt-3',
}) => {
  const [visible, setVisible] = useState<boolean>(defaultVisible);

  return (
    <div className={className}>
      <div className="flex items-center justify-between gap-2">
        <ReportSummaryToggle
          visible={visible}
          onChange={setVisible}
          label={label}
          subtitleFa={subtitleFa}
          variant={variant}
        />
      </div>
      {visible && <div className={contentClassName}>{children}</div>}
    </div>
  );
};
