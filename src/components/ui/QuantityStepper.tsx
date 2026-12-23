import React from 'react';
import { Plus, Minus } from 'lucide-react';

export interface QuantityStepperProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  className?: string;
  onInputKeyDown?: React.KeyboardEventHandler<HTMLInputElement>;
  dataPosCell?: string;
  dataPosRow?: number;
}

export const QuantityStepper: React.FC<QuantityStepperProps> = ({
  value,
  onChange,
  min = 1,
  max,
  step = 1,
  unit,
  size = 'md',
  disabled = false,
  className = '',
  onInputKeyDown,
  dataPosCell,
  dataPosRow,
}) => {
  const handleDecrement = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (disabled) return;
    const nextVal = Math.max(min, value - step);
    onChange(nextVal);
  };

  const handleIncrement = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (disabled) return;
    const nextVal = max !== undefined ? Math.min(max, value + step) : value + step;
    onChange(nextVal);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    if (raw === '') {
      onChange(min);
      return;
    }
    const parsed = parseInt(raw, 10);
    if (!isNaN(parsed)) {
      let constrained = Math.max(min, parsed);
      if (max !== undefined) {
        constrained = Math.min(max, constrained);
      }
      onChange(constrained);
    }
  };

  const sizeClasses = {
    sm: {
      btn: 'w-7 h-7 text-xs',
      input: 'w-10 text-xs py-0.5',
      container: 'h-8',
      icon: 'w-3 h-3',
    },
    md: {
      btn: 'w-9 h-9 text-sm',
      input: 'w-12 text-sm py-1',
      container: 'h-10',
      icon: 'w-4 h-4',
    },
    lg: {
      btn: 'w-11 h-11 text-base',
      input: 'w-14 text-base py-1.5',
      container: 'h-12',
      icon: 'w-5 h-5',
    },
  }[size];

  return (
    <div
      className={`inline-flex items-center border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 rounded-xl shadow-2xs overflow-hidden select-none ${
        disabled ? 'opacity-50 cursor-not-allowed' : ''
      } ${sizeClasses.container} ${className}`}
      dir="ltr"
    >
      <button
        type="button"
        onClick={handleDecrement}
        disabled={disabled || value <= min}
        className={`${sizeClasses.btn} flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:hover:bg-transparent transition-colors cursor-pointer active:scale-95`}
        title="کاهش تعداد"
        aria-label="کاهش تعداد"
      >
        <Minus className={sizeClasses.icon} />
      </button>

      <div className="flex items-center justify-center border-x border-slate-100 dark:border-slate-800 px-1 bg-slate-50/50 dark:bg-slate-800/40">
        <input
          type="number"
          min={min}
          max={max}
          step={step}
          value={value}
          disabled={disabled}
          onChange={handleInputChange}
          onKeyDown={onInputKeyDown}
          data-pos-cell={dataPosCell}
          data-pos-row={dataPosRow}
          className={`${sizeClasses.input} text-center font-bold font-mono text-slate-900 dark:text-slate-100 bg-transparent focus:outline-hidden tabular-nums`}
        />
        {unit && (
          <span className="text-[10px] text-slate-400 font-medium px-0.5 select-none">
            {unit}
          </span>
        )}
      </div>

      <button
        type="button"
        onClick={handleIncrement}
        disabled={disabled || (max !== undefined && value >= max)}
        className={`${sizeClasses.btn} flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:hover:bg-transparent transition-colors cursor-pointer active:scale-95`}
        title="افزایش تعداد"
        aria-label="افزایش تعداد"
      >
        <Plus className={sizeClasses.icon} />
      </button>
    </div>
  );
};
