import React from 'react';
import { TrendingUp, TrendingDown, ArrowUpRight, ChevronLeft } from 'lucide-react';

export type StatCardColor = 'emerald' | 'blue' | 'amber' | 'rose' | 'purple' | 'cyan' | 'slate';

export interface StatCardProps {
  title: string;
  value: string | number;
  unit?: string;
  subtitle?: string;
  description?: string;
  icon?: React.ReactNode;
  color?: StatCardColor;
  variant?: 'default' | 'primary' | 'emerald' | 'warning' | 'danger' | 'purple' | string;
  trend?: {
    value: string;
    isPositive?: boolean;
    label?: string;
  };
  secondaryStats?: Array<{
    label: string;
    value: string | number;
    unit?: string;
  }>;
  onClick?: () => void;
  actionLabel?: string;
  className?: string;
  valueClassName?: string;
}

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  unit = 'تومان',
  subtitle,
  description,
  icon,
  color,
  variant,
  trend,
  secondaryStats,
  onClick,
  actionLabel,
  className = '',
  valueClassName,
}) => {
  const resolvedSubtitle = subtitle || description;

  const resolvedColor: StatCardColor = (() => {
    if (color) return color;
    if (variant === 'emerald') return 'emerald';
    if (variant === 'warning') return 'amber';
    if (variant === 'danger') return 'rose';
    if (variant === 'purple') return 'purple';
    if (variant === 'default') return 'slate';
    if (variant === 'primary') return 'blue';
    return 'blue';
  })();
  const colorMap: Record<StatCardColor, { iconBg: string; iconColor: string; accentBorder: string }> = {
    emerald: {
      iconBg: 'bg-emerald-50 dark:bg-emerald-950/40',
      iconColor: 'text-emerald-600 dark:text-emerald-400',
      accentBorder: 'hover:border-emerald-300 dark:hover:border-emerald-700',
    },
    blue: {
      iconBg: 'bg-blue-50 dark:bg-blue-950/40',
      iconColor: 'text-blue-600 dark:text-blue-400',
      accentBorder: 'hover:border-blue-300 dark:hover:border-blue-700',
    },
    amber: {
      iconBg: 'bg-amber-50 dark:bg-amber-950/40',
      iconColor: 'text-amber-600 dark:text-amber-400',
      accentBorder: 'hover:border-amber-300 dark:hover:border-amber-700',
    },
    rose: {
      iconBg: 'bg-rose-50 dark:bg-rose-950/40',
      iconColor: 'text-rose-600 dark:text-rose-400',
      accentBorder: 'hover:border-rose-300 dark:hover:border-rose-700',
    },
    purple: {
      iconBg: 'bg-purple-50 dark:bg-purple-950/40',
      iconColor: 'text-purple-600 dark:text-purple-400',
      accentBorder: 'hover:border-purple-300 dark:hover:border-purple-700',
    },
    cyan: {
      iconBg: 'bg-cyan-50 dark:bg-cyan-950/40',
      iconColor: 'text-cyan-600 dark:text-cyan-400',
      accentBorder: 'hover:border-cyan-300 dark:hover:border-cyan-700',
    },
    slate: {
      iconBg: 'bg-slate-100 dark:bg-slate-800',
      iconColor: 'text-slate-700 dark:text-slate-300',
      accentBorder: 'hover:border-slate-300 dark:hover:border-slate-600',
    },
  };

  const scheme = colorMap[resolvedColor] || colorMap.blue;

  const formattedValue = typeof value === 'number' ? value.toLocaleString('fa-IR') : String(value);
  const autoValueSizeClass =
    formattedValue.length >= 13
      ? 'text-lg sm:text-xl'
      : formattedValue.length >= 9
      ? 'text-xl sm:text-2xl'
      : 'text-2xl sm:text-3xl';

  return (
    <div
      onClick={onClick}
      className={`min-w-0 overflow-hidden bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 sm:p-5 transition-all duration-200 flex flex-col justify-between ${
        onClick
          ? `cursor-pointer active:scale-[0.99] hover:shadow-md ${scheme.accentBorder}`
          : 'shadow-2xs'
      } ${className}`}
    >
      <div className="min-w-0">
        {/* Top Header Row */}
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-slate-500 dark:text-slate-400 truncate">
            {title}
          </span>
          {icon && (
            <div className={`p-2 rounded-xl ${scheme.iconBg} ${scheme.iconColor} shrink-0`}>
              {icon}
            </div>
          )}
        </div>

        {/* Primary Metric Number */}
        <div className="mt-3 flex items-baseline gap-1.5 flex-wrap min-w-0">
          <span
            className={
              valueClassName
                ? `${valueClassName} max-w-full break-words text-slate-900 dark:text-slate-100 tracking-tight tabular-nums`
                : `font-mono font-black ${autoValueSizeClass} max-w-full break-words leading-tight text-slate-900 dark:text-slate-100 tracking-tight tabular-nums`
            }
          >
            {formattedValue}
          </span>
          {unit && (
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 shrink-0">{unit}</span>
          )}
        </div>

        {/* Subtitle / Context description */}
        {resolvedSubtitle && (
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 line-clamp-1 leading-relaxed">
            {resolvedSubtitle}
          </p>
        )}
      </div>

      {/* Trend or Secondary Breakdown or Footer Action */}
      {(trend || secondaryStats || actionLabel) && (
        <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs">
          {trend && (
            <div className="flex items-center gap-1 font-bold">
              {trend.isPositive !== false ? (
                <span className="inline-flex items-center gap-0.5 text-emerald-600 dark:text-emerald-400">
                  <TrendingUp className="w-3.5 h-3.5" />
                  <span className="font-mono tabular-nums">{trend.value}</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-0.5 text-rose-600 dark:text-rose-400">
                  <TrendingDown className="w-3.5 h-3.5" />
                  <span className="font-mono tabular-nums">{trend.value}</span>
                </span>
              )}
              {trend.label && (
                <span className="text-[11px] text-slate-400 font-normal mr-1">{trend.label}</span>
              )}
            </div>
          )}

          {secondaryStats && secondaryStats.length > 0 && (
            <div className="flex items-center gap-3 text-[11px] text-slate-500">
              {secondaryStats.map((sec, idx) => (
                <span key={idx}>
                  <span className="text-slate-400">{sec.label}: </span>
                  <strong className="font-mono font-bold text-slate-800 dark:text-slate-200 tabular-nums">
                    {typeof sec.value === 'number' ? sec.value.toLocaleString('fa-IR') : sec.value}
                  </strong>
                  {sec.unit && <span className="text-[10px] mr-0.5">{sec.unit}</span>}
                </span>
              ))}
            </div>
          )}

          {actionLabel && (
            <span className="text-blue-600 dark:text-blue-400 font-bold flex items-center gap-0.5 hover:underline mr-auto">
              <span>{actionLabel}</span>
              <ChevronLeft className="w-3.5 h-3.5" />
            </span>
          )}
        </div>
      )}
    </div>
  );
};
