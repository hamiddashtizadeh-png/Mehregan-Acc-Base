import React, { useState, useRef, useEffect } from 'react';
import { Calendar, ChevronRight, ChevronLeft, Check } from 'lucide-react';
import { getTodayJalali, getJalaliMonthDays, normalizeJalaliDateString } from '../../utils/jalaliDate';

export interface JalaliDatePickerProps {
  value: string;
  onChange: (jalaliDate: string) => void;
  label?: string;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  required?: boolean;
}

const JALALI_MONTH_NAMES = [
  'فروردین', 'اردیبهشت', 'خرداد',
  'تیر', 'مرداد', 'شهریور',
  'مهر', 'آبان', 'آذر',
  'دی', 'بهمن', 'اسفند'
];

export const JalaliDatePicker: React.FC<JalaliDatePickerProps> = ({
  value,
  onChange,
  label,
  placeholder = '1405/01/25',
  className = '',
  disabled = false,
  required = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Normalize incoming value (handles Persian/Arabic digits, hyphens, single-digit month/day)
  const normalizedValue = value ? normalizeJalaliDateString(value) : '';
  const activeVal = normalizedValue && /^\d{4}\/\d{2}\/\d{2}$/.test(normalizedValue)
    ? normalizedValue
    : getTodayJalali();
  const parts = activeVal.split('/');
  const initY = parseInt(parts[0], 10) || 1405;
  const initM = parseInt(parts[1], 10) || 1;
  const [viewYear, setViewYear] = useState<number>(initY);
  const [viewMonth, setViewMonth] = useState<number>(initM);

  useEffect(() => {
    if (normalizedValue && /^\d{4}\/\d{2}\/\d{2}$/.test(normalizedValue)) {
      const p = normalizedValue.split('/');
      const y = parseInt(p[0], 10);
      const m = parseInt(p[1], 10);
      if (!isNaN(y) && !isNaN(m) && m >= 1 && m <= 12) {
        setViewYear(y);
        setViewMonth(m);
      }
    }
  }, [normalizedValue]);

  // Click outside to close popup
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleOutsideClick);
    }
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
    };
  }, [isOpen]);

  const handlePrevMonth = () => {
    if (viewMonth > 1) {
      setViewMonth(viewMonth - 1);
    } else {
      setViewMonth(12);
      setViewYear(viewYear - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth < 12) {
      setViewMonth(viewMonth + 1);
    } else {
      setViewMonth(1);
      setViewYear(viewYear + 1);
    }
  };

  const daysInMonth = getJalaliMonthDays(viewYear, viewMonth);

  const handleSelectDay = (dayNum: number) => {
    const mStr = String(viewMonth).padStart(2, '0');
    const dStr = String(dayNum).padStart(2, '0');
    onChange(`${viewYear}/${mStr}/${dStr}`);
    setIsOpen(false);
  };

  const handleSelectToday = () => {
    const today = getTodayJalali();
    const p = today.split('/');
    setViewYear(parseInt(p[0], 10));
    setViewMonth(parseInt(p[1], 10));
    onChange(today);
    setIsOpen(false);
  };

  return (
    <div className="relative w-full" ref={containerRef}>
      {label && (
        <label className="block text-xs font-extrabold text-slate-800 dark:text-slate-200 mb-1">
          {label} {required && <span className="text-rose-500">*</span>}
        </label>
      )}

      <div className="relative flex items-center">
        <input
          type="text"
          dir="ltr"
          value={value || ''}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          disabled={disabled}
          required={required}
          className={`w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-2 text-xs font-mono font-bold text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:bg-white dark:focus:bg-slate-800 focus:border-indigo-600 focus:outline-none transition-colors pr-9 ${className}`}
        />
        <button
          type="button"
          disabled={disabled}
          onClick={() => setIsOpen(!isOpen)}
          className="absolute right-2.5 p-1 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          title="انتخاب از تقویم شمسی"
        >
          <Calendar className="w-4 h-4" />
        </button>
      </div>

      {/* Calendar Popover */}
      {isOpen && (
        <div className="absolute top-full mt-1.5 right-0 z-[80] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-4 w-72 text-right dir-rtl animate-in fade-in zoom-in-95 duration-150">
          {/* Header Controls */}
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={handlePrevMonth}
              className="p-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
              title="ماه قبل"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            <div className="font-extrabold text-xs text-slate-900 dark:text-slate-100 font-sans">
              {JALALI_MONTH_NAMES[viewMonth - 1]} {viewYear.toLocaleString('fa-IR', { useGrouping: false })}
            </div>

            <button
              type="button"
              onClick={handleNextMonth}
              className="p-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
              title="ماه بعد"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>

          {/* Weekday Headers */}
          <div className="grid grid-cols-7 gap-1 text-center py-2 text-[10px] font-black text-slate-400">
            <span>ش</span>
            <span>ی</span>
            <span>د</span>
            <span>س</span>
            <span>چ</span>
            <span>پ</span>
            <span>ج</span>
          </div>

          {/* Days Grid */}
          <div className="grid grid-cols-7 gap-1 text-xs font-mono">
            {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((dayNum) => {
              const mStr = String(viewMonth).padStart(2, '0');
              const dStr = String(dayNum).padStart(2, '0');
              const dateStr = `${viewYear}/${mStr}/${dStr}`;
              const isSelected = normalizedValue === dateStr;
              const isToday = getTodayJalali() === dateStr;

              return (
                <button
                  key={dayNum}
                  type="button"
                  onClick={() => handleSelectDay(dayNum)}
                  className={`h-8 rounded-xl flex items-center justify-center font-bold transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-indigo-600 text-white shadow-md font-black'
                      : isToday
                      ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-300 dark:border-indigo-700'
                      : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {dayNum.toLocaleString('fa-IR')}
                </button>
              );
            })}
          </div>

          {/* Footer Today Button */}
          <div className="pt-3 mt-3 border-t border-slate-100 dark:border-slate-800 flex justify-between items-center">
            <button
              type="button"
              onClick={handleSelectToday}
              className="w-full py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 text-indigo-700 dark:text-indigo-300 text-xs font-bold transition-colors cursor-pointer text-center"
            >
              انتخاب امروز ({getTodayJalali()})
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
