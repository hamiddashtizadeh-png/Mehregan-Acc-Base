import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Copy,
  Check,
  Info,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Volume2,
  X,
  WifiOff,
} from 'lucide-react';
import {
  CashflowProjectionSnapshot,
  FinancialHealthSnapshot,
  PeriodComparisonRow,
  SmartAdviceTip,
} from '../../utils/agentAnalytics';
import type { WorkspaceTab } from '../layout/types';

export const FinancialHealthCard: React.FC<{
  health: FinancialHealthSnapshot;
  onRunQuery: (q: string) => void;
  onNavigateTab: (tab: WorkspaceTab) => void;
}> = ({ health, onRunQuery, onNavigateTab }) => {
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (health.totalScore / 100) * circumference;

  const strokeColor =
    health.gradeTone === 'emerald'
      ? '#10b981'
      : health.gradeTone === 'teal'
      ? '#14b8a6'
      : health.gradeTone === 'amber'
      ? '#f59e0b'
      : '#f43f5e';

  const toneText =
    health.gradeTone === 'emerald'
      ? 'text-emerald-700 dark:text-emerald-300'
      : health.gradeTone === 'teal'
      ? 'text-teal-700 dark:text-teal-300'
      : health.gradeTone === 'amber'
      ? 'text-amber-700 dark:text-amber-300'
      : 'text-rose-700 dark:text-rose-300';

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Radial Animated Score */}
        <div className="agent-anim-card lg:col-span-4 rounded-3xl border border-slate-200 dark:border-teal-900/60 bg-gradient-to-b from-slate-50 to-white dark:from-[#0b1c20] dark:to-[#071316] p-5 flex flex-col items-center justify-center text-center">
          <div className="relative w-36 h-36 flex items-center justify-center">
            <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90">
              <circle
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                stroke="currentColor"
                strokeWidth="12"
                className="text-slate-200/80 dark:text-slate-800"
              />
              <circle
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                stroke={strokeColor}
                strokeWidth="12"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={offset}
                className="agent-gauge-arc"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-heading text-4xl font-black text-slate-900 dark:text-white tabular-nums">
                {health.totalScore.toLocaleString('fa-IR')}
              </span>
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">از ۱۰۰</span>
            </div>
          </div>
          <div className={`mt-2 font-heading text-base font-black ${toneText}`}>
            {health.gradeLabelFa}
          </div>
          <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
            {health.executiveSummaryFa}
          </p>
        </div>

        {/* 5 Pillar Score Bars */}
        <div
          className="agent-anim-card lg:col-span-8 rounded-3xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/45 p-5 space-y-3"
          style={{ animationDelay: '90ms' }}
        >
          <div className="flex items-center gap-2 text-xs font-black text-slate-800 dark:text-slate-100">
            <Activity className="w-4 h-4 text-teal-600 dark:text-teal-400" />
            <span>تحلیل ۵ ستون سلامت مالی کسب‌وکار</span>
          </div>
          <div className="space-y-3">
            {health.pillars.map((p, idx) => {
              const barColor =
                p.score >= 80
                  ? 'from-emerald-500 to-teal-400'
                  : p.score >= 60
                  ? 'from-teal-500 to-cyan-400'
                  : p.score >= 40
                  ? 'from-amber-500 to-orange-400'
                  : 'from-rose-500 to-red-400';
              return (
                <div key={p.key} className="space-y-1">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="font-bold text-slate-900 dark:text-slate-100">{p.labelFa}</span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate hidden sm:inline">
                      {p.noteFa}
                    </span>
                    <span className="font-black tabular-nums text-slate-900 dark:text-white shrink-0">
                      {p.score.toLocaleString('fa-IR')}٪
                    </span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full bg-gradient-to-l ${barColor} agent-anim-bar-x`}
                      style={{ width: `${Math.max(4, p.score)}%`, animationDelay: `${140 + idx * 70}ms` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Prioritized Alerts & 1-Click Actions */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {health.alerts.map((al, idx) => {
          const cls =
            al.severity === 'danger'
              ? 'border-rose-200 dark:border-rose-800/70 bg-rose-50/75 dark:bg-rose-950/35'
              : al.severity === 'warning'
              ? 'border-amber-200 dark:border-amber-800/70 bg-amber-50/75 dark:bg-amber-950/35'
              : al.severity === 'success'
              ? 'border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/75 dark:bg-emerald-950/35'
              : 'border-sky-200 dark:border-sky-800/70 bg-sky-50/75 dark:bg-sky-950/35';
          const Icon =
            al.severity === 'danger' || al.severity === 'warning'
              ? AlertTriangle
              : al.severity === 'success'
              ? CheckCircle2
              : Info;
          return (
            <div
              key={idx}
              className={`agent-anim-card rounded-2xl border p-3.5 flex flex-col justify-between gap-2.5 ${cls}`}
              style={{ animationDelay: `${180 + idx * 60}ms` }}
            >
              <div className="flex items-start gap-2.5">
                <Icon
                  className={`w-4 h-4 shrink-0 mt-0.5 ${
                    al.severity === 'danger'
                      ? 'text-rose-600 dark:text-rose-400'
                      : al.severity === 'warning'
                      ? 'text-amber-600 dark:text-amber-400'
                      : al.severity === 'success'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-sky-600 dark:text-sky-400'
                  }`}
                />
                <div className="min-w-0">
                  <div className="text-xs font-black text-slate-900 dark:text-white">{al.titleFa}</div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                    {al.detailFa}
                  </div>
                </div>
              </div>
              {(al.actionQuery || al.navigateTab) && al.actionLabelFa && (
                <button
                  type="button"
                  onClick={() =>
                    al.actionQuery
                      ? onRunQuery(al.actionQuery)
                      : al.navigateTab && onNavigateTab(al.navigateTab as WorkspaceTab)
                  }
                  className="self-end px-3 py-1.5 rounded-xl bg-white/90 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 text-[11px] font-bold text-teal-700 dark:text-teal-300 hover:border-teal-400 inline-flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <span>{al.actionLabelFa}</span>
                  <ArrowLeft className="w-3 h-3" />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const PeriodComparisonCard: React.FC<{
  currentLabelFa: string;
  previousLabelFa: string;
  rows: PeriodComparisonRow[];
  currencyLabel: string;
  fmtIrr: (irr: number) => string;
}> = ({ currentLabelFa, previousLabelFa, rows, currencyLabel, fmtIrr }) => (
  <div className="space-y-3">
    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 px-1">
      <span>
        مقایسه <strong className="text-slate-800 dark:text-slate-100">{currentLabelFa}</strong> در برابر{' '}
        <strong className="text-slate-700 dark:text-slate-300">{previousLabelFa}</strong>
      </span>
    </div>
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
      {rows.map((r, idx) => {
        const formatV = (v: number) =>
          r.isCurrency
            ? `${fmtIrr(v)} ${currencyLabel}`
            : r.isPercent
            ? `${v.toLocaleString('fa-IR', { maximumFractionDigits: 1 })}٪`
            : v.toLocaleString('fa-IR');
        const maxV = Math.max(1, r.currentVal, r.previousVal);
        const curW = Math.round((Math.max(0, r.currentVal) / maxV) * 100);
        const prevW = Math.round((Math.max(0, r.previousVal) / maxV) * 100);
        const isUp = (r.deltaPct ?? 0) >= 0;
        const isGood = r.positiveIsGood ? isUp : !isUp;

        return (
          <div
            key={r.labelFa}
            className="agent-anim-card rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-4 space-y-2.5"
            style={{ animationDelay: `${idx * 60}ms` }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black text-slate-900 dark:text-white">{r.labelFa}</span>
              {r.deltaPct !== null && (
                <span
                  className={`inline-flex items-center gap-0.5 text-[11px] font-black tabular-nums ${
                    isGood ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {isUp ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
                  {Math.abs(r.deltaPct).toLocaleString('fa-IR', { maximumFractionDigits: 1 })}٪
                </span>
              )}
            </div>

            <div className="space-y-1.5 text-[11px] tabular-nums">
              <div className="space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-600 dark:text-slate-300">{currentLabelFa}</span>
                  <span className="font-black text-teal-700 dark:text-teal-300">{formatV(r.currentVal)}</span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-l from-teal-500 to-emerald-400 agent-anim-bar-x"
                    style={{ width: `${Math.max(3, curW)}%`, animationDelay: `${100 + idx * 50}ms` }}
                  />
                </div>
              </div>
              <div className="space-y-1">
                <div className="flex justify-between text-slate-500 dark:text-slate-400">
                  <span>{previousLabelFa}</span>
                  <span className="font-bold">{formatV(r.previousVal)}</span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-slate-400 dark:bg-slate-600 agent-anim-bar-x"
                    style={{ width: `${Math.max(3, prevW)}%`, animationDelay: `${140 + idx * 50}ms` }}
                  />
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  </div>
);

export const CashflowForecastCard: React.FC<{
  forecast: CashflowProjectionSnapshot;
  currencyLabel: string;
  toDisplayNum: (irr: number) => number;
  fmtIrr: (irr: number) => string;
  renderAnimatedNumber: (val: number, opts?: { suffix?: string; className?: string }) => React.ReactNode;
}> = ({ forecast, currencyLabel, toDisplayNum, fmtIrr, renderAnimatedNumber }) => {
  const isNegative = forecast.projectedNetIrr < 0;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="agent-anim-card rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-3.5">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">نقدینگی فعلی</div>
          <div className="font-heading text-lg font-black text-slate-900 dark:text-white mt-1 tabular-nums">
            {renderAnimatedNumber(toDisplayNum(forecast.currentLiquidityIrr), { suffix: currencyLabel })}
          </div>
        </div>
        <div className="agent-anim-card rounded-2xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/70 dark:bg-emerald-950/30 p-3.5" style={{ animationDelay: '60ms' }}>
          <div className="text-[11px] text-emerald-800 dark:text-emerald-300">
            ورودی چک ({forecast.inflowCount.toLocaleString('fa-IR')})
          </div>
          <div className="font-heading text-lg font-black text-emerald-700 dark:text-emerald-300 mt-1 tabular-nums">
            + {renderAnimatedNumber(toDisplayNum(forecast.incomingChequesIrr), { suffix: currencyLabel })}
          </div>
        </div>
        <div className="agent-anim-card rounded-2xl border border-rose-200 dark:border-rose-800/70 bg-rose-50/70 dark:bg-rose-950/30 p-3.5" style={{ animationDelay: '120ms' }}>
          <div className="text-[11px] text-rose-800 dark:text-rose-300">خروجی چک و قسط</div>
          <div className="font-heading text-lg font-black text-rose-700 dark:text-rose-300 mt-1 tabular-nums">
            - {renderAnimatedNumber(toDisplayNum(forecast.outgoingChequesIrr + forecast.upcomingLoansIrr), { suffix: currencyLabel })}
          </div>
        </div>
        <div
          className={`agent-anim-card rounded-2xl border p-3.5 ${
            isNegative
              ? 'border-rose-300 dark:border-rose-700 bg-rose-100/70 dark:bg-rose-950/50'
              : 'border-teal-300 dark:border-teal-700 bg-teal-50/80 dark:bg-teal-950/40'
          }`}
          style={{ animationDelay: '180ms' }}
        >
          <div className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
            پیش‌بینی مانده ۳۰ روزه
          </div>
          <div
            className={`font-heading text-lg font-black mt-1 tabular-nums ${
              isNegative ? 'text-rose-700 dark:text-rose-300' : 'text-teal-800 dark:text-teal-200'
            }`}
          >
            {renderAnimatedNumber(toDisplayNum(Math.abs(forecast.projectedNetIrr)), { suffix: currencyLabel })}
            {isNegative ? ' کسری' : ''}
          </div>
        </div>
      </div>

      {forecast.events.length > 0 ? (
        <div className="agent-anim-card rounded-2xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden" style={{ animationDelay: '220ms' }}>
          {forecast.events.map((ev, idx) => (
            <div key={idx} className="agent-row-in flex items-center justify-between gap-3 px-4 py-3 text-xs" style={{ animationDelay: `${idx * 35}ms` }}>
              <div className="flex items-center gap-2.5 min-w-0">
                {ev.direction === 'IN' ? (
                  <ArrowDownLeft className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                ) : (
                  <ArrowUpRight className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                )}
                <div className="min-w-0">
                  <div className="font-bold text-slate-900 dark:text-white truncate">{ev.titleFa}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {ev.dateJalali} ·{' '}
                    {ev.daysLeft < 0
                      ? `${Math.abs(ev.daysLeft).toLocaleString('fa-IR')} روز گذشته`
                      : ev.daysLeft === 0
                      ? 'امروز'
                      : `${ev.daysLeft.toLocaleString('fa-IR')} روز دیگر`}
                  </div>
                </div>
              </div>
              <span
                className={`font-black tabular-nums shrink-0 ${
                  ev.direction === 'IN'
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-rose-700 dark:text-rose-400'
                }`}
              >
                {ev.direction === 'IN' ? '+' : '-'} {fmtIrr(ev.amountIrr)} {currencyLabel}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <div className="p-5 text-center text-xs text-slate-500 dark:text-slate-400 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700">
          چک یا قسطی در بازه ۳۰ روز آینده ثبت نشده است.
        </div>
      )}
    </div>
  );
};

export const SmartAdviceRibbon: React.FC<{
  advice: SmartAdviceTip;
  onRunQuery: (q: string) => void;
  onNavigateTab: (tab: WorkspaceTab) => void;
}> = ({ advice, onRunQuery, onNavigateTab }) => (
  <div className="agent-anim-card rounded-2xl border border-teal-200/80 dark:border-teal-800/70 bg-gradient-to-l from-teal-50/80 via-white to-emerald-50/60 dark:from-teal-950/35 dark:via-[#0b191d] dark:to-emerald-950/25 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
    <div className="flex items-start gap-2 text-xs text-teal-950 dark:text-teal-100 min-w-0 flex-1">
      <Sparkles className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
      <span className="leading-relaxed font-medium">{advice.textFa}</span>
    </div>
    {(advice.actionQuery || advice.navigateTab) && advice.actionLabelFa && (
      <button
        type="button"
        onClick={() =>
          advice.actionQuery
            ? onRunQuery(advice.actionQuery)
            : advice.navigateTab && onNavigateTab(advice.navigateTab as WorkspaceTab)
        }
        className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0 min-h-[38px] transition-colors"
      >
        <span>{advice.actionLabelFa}</span>
        <ArrowLeft className="w-3.5 h-3.5" />
      </button>
    )}
  </div>
);

export const OfflineVoiceGuidePanel: React.FC<{
  onClose: () => void;
}> = ({ onClose }) => {
  const [copied, setCopied] = useState(false);
  const [faVoicesCount, setFaVoicesCount] = useState<number | null>(null);
  const [testStatus, setTestStatus] = useState<string | null>(null);
  const piperCmd = 'piper --model fa_IR-amir-medium.onnx --output_file reply.wav';

  const checkAndTestVoice = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setFaVoicesCount(0);
      setTestStatus('این سیستم از SpeechSynthesis پشتیبانی نمی‌کند.');
      return;
    }
    const voices = window.speechSynthesis.getVoices() || [];
    const faVoices = voices.filter((v) => /fa|persian|farsi|iran/i.test(`${v.lang} ${v.name}`));
    setFaVoicesCount(faVoices.length);
    if (faVoices.length > 0) {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance('صدای فارسی آفلاین روی سیستم شما شناسایی شد.');
      u.lang = faVoices[0].lang || 'fa-IR';
      u.voice = faVoices[0];
      window.speechSynthesis.speak(u);
      setTestStatus(`شناسایی شد: ${faVoices[0].name} (${faVoices[0].lang})`);
    } else {
      setTestStatus('هیچ صدای فارسی آفلاینی روی ویندوز/الکترون شما نصب نیست.');
    }
  };

  return (
    <div className="agent-expand-in rounded-2xl border border-amber-300/90 dark:border-amber-700/80 bg-amber-50/90 dark:bg-[#1a160c] p-4 space-y-3 text-xs">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 font-black text-amber-950 dark:text-amber-100">
          <WifiOff className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
          <span>چرا در حالت آفلاین الکترون صدای فارسی پخش نمی‌شود؟</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-lg text-amber-800/70 hover:text-amber-950 dark:text-amber-200/70 dark:hover:text-white cursor-pointer"
          aria-label="بستن راهنما"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
        نسخه دسکتاپ (Electron) در حالت آفلاین فقط به صداهای نصب‌شده روی خود سیستم‌عامل دسترسی دارد.
        به‌طور پیش‌فرض ویندوز صدای فارسی آفلاین ندارد و صدای طبیعی برنامه با اینترنت تولید می‌شود.
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={checkAndTestVoice}
          className="px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Volume2 className="w-3.5 h-3.5" />
          <span>بررسی و تست صدای فارسی این سیستم</span>
        </button>
        {testStatus && (
          <span
            className={`text-[11px] font-bold px-2.5 py-1 rounded-lg ${
              faVoicesCount && faVoicesCount > 0
                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                : 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
            }`}
          >
            {testStatus}
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="rounded-xl border border-amber-200/80 dark:border-amber-800/60 bg-white/80 dark:bg-slate-900/60 p-3 space-y-1.5">
          <div className="font-black text-slate-900 dark:text-white flex items-center gap-1.5">
            <Volume2 className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
            <span>روش ۱: بسته زبان گفتار ویندوز (رایگان)</span>
          </div>
          <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
            در ویندوز ۱۰/۱۱ به مسیر{' '}
            <strong dir="ltr" className="font-mono text-[10px]">
              Settings → Time &amp; Language → Speech
            </strong>{' '}
            بروید و اگر برای نسخه ویندوز شما فعال بود، بسته زبان <strong>Persian (Iran)</strong> را دانلود کنید
            (حدود ۵۰ تا ۱۵۰ مگابایت). سپس برنامه را یک بار ببندید و باز کنید.
          </p>
        </div>

        <div className="rounded-xl border border-teal-200/80 dark:border-teal-800/60 bg-white/80 dark:bg-slate-900/60 p-3 space-y-1.5">
          <div className="font-black text-slate-900 dark:text-white flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
            <span>روش ۲: موتور صدای عصبی کاملاً آفلاین (Piper TTS)</span>
          </div>
          <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
            اگر ویندوز شما صدای فارسی ندارد، بهترین راه دانلود رایگان <strong>Piper TTS</strong> به همراه مدل فارسی{' '}
            <span className="font-mono text-[10px]" dir="ltr">fa_IR-amir-medium.onnx</span> (حدود ۶۰ مگابایت) است که با کیفیت طبیعی و کاملاً بدون اینترنت روی کامپیوتر شما اجرا می‌شود.
          </p>
          <div className="flex items-center justify-between gap-2 bg-slate-100 dark:bg-slate-950 rounded-lg px-2.5 py-1.5 border border-slate-200 dark:border-slate-800">
            <code className="text-[10px] font-mono text-slate-700 dark:text-teal-300 truncate" dir="ltr">
              {piperCmd}
            </code>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(piperCmd).catch(() => {});
                setCopied(true);
                setTimeout(() => setCopied(false), 1800);
              }}
              className="text-slate-500 hover:text-teal-600 shrink-0 cursor-pointer"
              title="کپی دستور"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
