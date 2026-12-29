import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Send,
  BarChart3,
  TrendingUp,
  Users,
  AlertCircle,
  Sparkles,
  Wallet,
  CheckCircle2,
  Loader2,
  ArrowLeft,
  SlidersHorizontal,
  Receipt,
  CreditCard,
  Scale,
  DollarSign,
  RotateCcw,
  Square,
  PackageX,
  FileWarning,
  Landmark,
  WifiOff,
  Activity,
  GitCompareArrows,
  CalendarClock,
  ClipboardList,
  Star,
} from 'lucide-react';
import { FoundationDataResponse, PartyRecord, PartyTransactionRecord } from '../types/foundation';
import { WorkspaceTab } from './layout/types';
import {
  AnalyticsPeriodKey,
  AgentHubResultKind,
  BusinessAnalyticsSnapshot,
  PartyStatementSnapshot,
  buildPartyDetailedStatement,
  buildSmartAdviceForResult,
  computeBusinessAnalytics,
  computeCashflowForecast,
  computeDebtorsCreditorsReport,
  computeFinancialHealth,
  computeInventoryReport,
  computePendingChequesReport,
  computePeriodComparison,
  computeProfitLossReport,
  detectAnalyticsIntentFromQuery,
  detectPeriodFromQuery,
  extractJalaliDateRange,
  formatAnalyticsSpokenSummary,
  getPeriodLabelFa,
  hasExplicitPeriodKeyword,
  matchItemsFuzzy,
} from '../utils/agentAnalytics';
import {
  AgentMessage,
  ExpensePreviewPayload,
  InvoicePreviewPayload,
  JournalVoucherPreviewPayload,
  PaymentReceiptPreviewPayload,
  processAgentCommand,
  processAgentCommandOnline,
  matchPartiesStrict,
  format3Digit,
} from '../utils/agentEngine';
import {
  getCurrencyLabel,
  irrToDisplayAmount,
} from '../utils/currencyUtils';
import { getTodayJalali } from '../utils/jalaliDate';
import { PartyStatementPanel } from './agent/PartyStatementPanel';
import {
  DebtorsCreditorsPanel,
  InventoryReportPanel,
  ItemPartyPricesPanel,
  ItemProfitPanel,
  ItemPurchasePricesPanel,
  ItemKardexPanel,
  MonthlyTrendPanel,
  PendingChequesPanel,
  ProfitLossPanel,
} from './agent/ExecutiveReportsPanels';
import {
  dispatchPartyAction,
  OPEN_PARTY_PROFILE_EVENT,
  PARTY_UPDATED_EVENT,
} from '../utils/partyActionBridge';
import {
  CashflowForecastCard,
  FinancialHealthCard,
  OfflineVoiceGuidePanel,
  PeriodComparisonCard,
  SmartAdviceRibbon,
} from './agent/ExecutiveAgentInsights';
import { appDialog } from '../contexts/NotificationDialogContext';

interface SmartAgentHubViewProps {
  foundationData: FoundationDataResponse | null;
  onRefresh: () => Promise<void>;
  onNavigateTab: (tab: WorkspaceTab) => void;
}

interface TraceStep {
  id: string;
  labelFa: string;
  detailFa?: string;
  status: 'PENDING' | 'RUNNING' | 'DONE' | 'ERROR';
  timeStr?: string;
}

interface HubResultEntry {
  id: string;
  query: string;
  kind: AgentHubResultKind;
  periodKey: AnalyticsPeriodKey;
  summaryText: string;
  timestamp: string;
  durationMs: number;
  steps: TraceStep[];
  snapshot: BusinessAnalyticsSnapshot;
  agentMessage?: AgentMessage;
  actionCompletedText?: string;
  partyStatement?: PartyStatementSnapshot;
  partyCandidates?: PartyRecord[];
  partyNotFoundQuery?: string;
  dateFromJalali?: string | null;
  dateToJalali?: string | null;
  dateLabelFa?: string;
  initialItemId?: number | null;
  initialPartyId?: number | null;
  initialItemQuery?: string;
  initialPartyFilter?: 'ALL' | 'DEBTOR' | 'CREDITOR' | 'SETTLED';
}

const nowTimeFa = () =>
  new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

const QUICK_PROMPTS = [
  'سود و زیان سال مالی',
  'لیست بدهکاران و بستانکاران',
  'موجودی کلی کالاها',
  'گزارش چک‌های در جریان',
  'کاردکس کالا',
  'سود یک کالا',
  'قیمت‌های خرید یک کالا',
  'قیمت‌های فروخته‌شده کالا به شخص',
  'روند ماهانه فروش و سود',
  'چکاب و سلامت مالی کسب‌وکار من چطوره؟',
  'پیش‌بینی جریان نقدینگی تا ۳۰ روز آینده چطوره؟',
  'کدام کالاها موجودی کم دارند؟',
  'وضعیت نقدینگی بانک‌ها و صندوق‌ها چطور است؟',
];

const AGENT_PROMPT_USAGE_KEY = 'mehregan_agent_usage_v1';

function loadPromptUsage(): Record<string, number> {
  try {
    const raw = localStorage.getItem(AGENT_PROMPT_USAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  );
}

/**
 * Animated Persian numeral count-up using easeOutCubic.
 * Lightweight, cancels cleanly on unmount/change, and respects reduced-motion.
 */
const AnimatedNumber: React.FC<{
  value: number;
  decimals?: number;
  suffix?: string;
  className?: string;
}> = React.memo(({ value, decimals = 0, suffix = '', className }) => {
  const [displayVal, setDisplayVal] = useState<number>(() => (prefersReducedMotion() ? value : 0));

  useEffect(() => {
    if (prefersReducedMotion() || !Number.isFinite(value)) {
      setDisplayVal(value);
      return;
    }
    let rafId = 0;
    const duration = 520;
    const startTime = performance.now();
    const startVal = 0;

    const step = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplayVal(startVal + (value - startVal) * eased);
      if (t < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        setDisplayVal(value);
      }
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [value]);

  const formatted = displayVal.toLocaleString('fa-IR', {
    minimumFractionDigits: decimals > 0 ? Math.min(decimals, 1) : 0,
    maximumFractionDigits: decimals,
  });

  return (
    <span className={className}>
      {formatted}
      {suffix ? ` ${suffix}` : ''}
    </span>
  );
});
AnimatedNumber.displayName = 'AnimatedNumber';

/**
 * Smooth fast progressive reveal for the spoken summary sentence.
 */
const AnimatedSummaryText: React.FC<{ text: string; animKey: string }> = React.memo(
  ({ text, animKey }) => {
    const [visibleCount, setVisibleCount] = useState<number>(() =>
      prefersReducedMotion() ? text.length : 0
    );

    useEffect(() => {
      if (prefersReducedMotion() || !text) {
        setVisibleCount(text.length);
        return;
      }
      setVisibleCount(0);
      const total = text.length;
      const duration = Math.min(1100, Math.max(420, total * 9));
      const startTime = performance.now();
      let rafId = 0;

      const tick = (now: number) => {
        const progress = Math.min(1, (now - startTime) / duration);
        const eased = 1 - Math.pow(1 - progress, 2);
        const next = Math.ceil(total * eased);
        setVisibleCount(next);
        if (progress < 1) {
          rafId = requestAnimationFrame(tick);
        }
      };
      rafId = requestAnimationFrame(tick);
      return () => cancelAnimationFrame(rafId);
    }, [text, animKey]);

    const displayed = visibleCount >= text.length ? text : text.slice(0, visibleCount);
    const isTyping = visibleCount < text.length;

    return (
      <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed max-w-3xl whitespace-pre-line">
        {displayed}
        {isTyping && (
          <span
            aria-hidden="true"
            className="inline-block w-1.5 h-3.5 bg-teal-500 dark:bg-teal-300 align-middle mr-1 rounded-xs animate-pulse"
          />
        )}
      </p>
    );
  }
);
AnimatedSummaryText.displayName = 'AnimatedSummaryText';

/**
 * Tiny GPU-animated speaking equalizer shown while Persian voice plays.
 */
const SpeakingEqualizer: React.FC = () => (
  <span className="inline-flex items-center gap-0.5 h-3.5 px-0.5" aria-hidden="true">
    <span className="w-0.5 h-full rounded-full bg-teal-500 dark:bg-teal-300 agent-eq-bar" style={{ animationDelay: '0ms' }} />
    <span className="w-0.5 h-full rounded-full bg-emerald-500 dark:bg-emerald-300 agent-eq-bar" style={{ animationDelay: '140ms' }} />
    <span className="w-0.5 h-full rounded-full bg-teal-500 dark:bg-teal-300 agent-eq-bar" style={{ animationDelay: '280ms' }} />
    <span className="w-0.5 h-full rounded-full bg-cyan-500 dark:bg-cyan-300 agent-eq-bar" style={{ animationDelay: '190ms' }} />
  </span>
);

/**
 * Zero-re-render SVG Waveform Orb.
 * Mutates <path> `d` attributes directly via refs inside requestAnimationFrame
 * so React NEVER re-renders at 60fps — completely eliminating UI sluggishness.
 */
const AiWaveformOrb: React.FC<{
  mode: 'IDLE' | 'LISTENING' | 'PROCESSING' | 'SPEAKING';
  isSpeakingLoading?: boolean;
}> = React.memo(({ mode, isSpeakingLoading = false }) => {
  const mainPathRef = useRef<SVGPathElement>(null);
  const secondaryPathRef = useRef<SVGPathElement>(null);
  const phaseRef = useRef<number>(0);

  useEffect(() => {
    const buildPath = (
      startX: number,
      endX: number,
      step: number,
      freq: number,
      amp: number,
      phase: number,
      secondary: boolean
    ) => {
      let d = '';
      for (let x = startX; x <= endX; x += step) {
        const norm = (x - 90) / 72;
        const env = Math.max(0, 1 - norm * norm);
        const y = secondary
          ? 90 + Math.sin(x * (freq * 1.15) - phase * 1.12) * (amp * 0.56) * env
          : 90 +
            Math.sin(x * freq + phase) * amp * env +
            Math.sin(x * 0.11 - phase * 0.8) * (amp * 0.34) * env;
        d += `${x === startX ? 'M' : 'L'}${x},${y.toFixed(1)}`;
      }
      return d;
    };

    const amp =
      mode === 'LISTENING' ? 28 : mode === 'PROCESSING' ? 23 : mode === 'SPEAKING' ? 27 : 10;
    const freq = mode === 'PROCESSING' ? 0.09 : mode === 'LISTENING' ? 0.075 : 0.056;
    const speed =
      mode === 'LISTENING' ? 0.15 : mode === 'PROCESSING' ? 0.2 : mode === 'SPEAKING' ? 0.16 : 0.04;

    const paint = () => {
      const p = phaseRef.current;
      if (mainPathRef.current) {
        mainPathRef.current.setAttribute('d', buildPath(18, 162, 5, freq, amp, p, false));
      }
      if (secondaryPathRef.current) {
        secondaryPathRef.current.setAttribute('d', buildPath(18, 162, 6, freq, amp, p, true));
      }
    };

    paint();
    if (prefersReducedMotion()) return;

    let rafId = 0;
    let lastTs = performance.now();
    const tick = (ts: number) => {
      const dt = Math.min(48, ts - lastTs) / 16.67;
      lastTs = ts;
      phaseRef.current = (phaseRef.current + speed * dt) % (Math.PI * 200);
      paint();
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [mode]);

  const isActive = mode !== 'IDLE';

  const ringClass =
    mode === 'LISTENING'
      ? 'border-emerald-400/80 dark:border-emerald-300/75'
      : mode === 'PROCESSING'
      ? 'border-cyan-500/80 dark:border-cyan-300/75'
      : mode === 'SPEAKING'
      ? 'border-teal-500/80 dark:border-teal-300/75'
      : 'border-teal-500/35 dark:border-teal-400/30';

  const statusLabel =
    mode === 'LISTENING'
      ? 'در حال شنیدن صدای شما...'
      : mode === 'PROCESSING'
      ? 'در حال تحلیل و اجرای مراحل...'
      : mode === 'SPEAKING'
      ? 'در حال صحبت به فارسی...'
      : isSpeakingLoading
      ? 'آماده‌سازی صدای طبیعی...'
      : 'آماده دریافت دستور';

  return (
    <div className="flex flex-col items-center gap-2.5 select-none">
      <div className="relative w-36 h-36 sm:w-44 sm:h-44 flex items-center justify-center">
        {/* Ambient radial glow */}
        <div
          className="absolute inset-0 rounded-full blur-2xl opacity-35 dark:opacity-50 pointer-events-none transition-opacity duration-300"
          style={{
            background:
              mode === 'LISTENING'
                ? 'radial-gradient(circle, rgba(16,185,129,0.6) 0%, rgba(20,184,166,0.14) 55%, transparent 75%)'
                : mode === 'PROCESSING'
                ? 'radial-gradient(circle, rgba(6,182,212,0.55) 0%, rgba(13,148,136,0.14) 55%, transparent 75%)'
                : mode === 'SPEAKING'
                ? 'radial-gradient(circle, rgba(20,184,166,0.6) 0%, rgba(16,185,129,0.15) 55%, transparent 75%)'
                : 'radial-gradient(circle, rgba(20,184,166,0.34) 0%, rgba(15,118,110,0.06) 55%, transparent 75%)',
          }}
        />
        {/* Animated Halo Pulse Ring while active */}
        {isActive && (
          <div
            className={`absolute inset-0 rounded-full border-2 pointer-events-none agent-halo-ring ${ringClass}`}
          />
        )}
        {/* Outer hairline orbital rings */}
        <div className={`absolute inset-1 rounded-full border ${ringClass} transition-colors duration-300`} />
        <div className="absolute inset-3.5 rounded-full border border-slate-300/60 dark:border-teal-500/20" />
        {/* Core sphere */}
        <div className="relative w-[120px] h-[120px] sm:w-[144px] sm:h-[144px] rounded-full bg-white/95 dark:bg-[#09181b]/95 border border-teal-600/25 dark:border-teal-400/35 shadow-lg shadow-teal-900/10 dark:shadow-teal-950/70 flex items-center justify-center overflow-hidden">
          <svg viewBox="0 0 180 180" className="w-full h-full">
            <defs>
              <linearGradient id="orbWaveGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="rgb(20 184 166)" stopOpacity="0.22" />
                <stop offset="50%" stopColor="rgb(45 212 191)" stopOpacity="0.98" />
                <stop offset="100%" stopColor="rgb(16 185 129)" stopOpacity="0.22" />
              </linearGradient>
            </defs>
            <circle
              cx="90"
              cy="90"
              r="68"
              fill="none"
              stroke="currentColor"
              strokeOpacity="0.08"
              className="text-teal-700 dark:text-teal-300"
            />
            <path
              ref={secondaryPathRef}
              d="M18,90 L162,90"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeOpacity="0.34"
              strokeLinecap="round"
              className="text-teal-600 dark:text-teal-300"
            />
            <path
              ref={mainPathRef}
              d="M18,90 L162,90"
              fill="none"
              stroke="url(#orbWaveGrad)"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
          </svg>
        </div>
      </div>
      <div className="flex items-center gap-1.5 text-xs font-bold text-teal-800 dark:text-teal-200 tracking-tight">
        {mode === 'SPEAKING' && <SpeakingEqualizer />}
        <span>{statusLabel}</span>
      </div>
    </div>
  );
});
AiWaveformOrb.displayName = 'AiWaveformOrb';

export const SmartAgentHubView: React.FC<SmartAgentHubViewProps> = ({
  foundationData,
  onRefresh,
  onNavigateTab,
}) => {
  // Smart Agent always displays monetary values in Toman (IRT = canonical IRR / 10)
  const displayCurrency = 'IRT' as const;
  const currencyLabel = getCurrencyLabel(displayCurrency);
  const toDisplayNum = useCallback(
    (irr: number) => Math.round(irrToDisplayAmount(irr, displayCurrency)),
    [displayCurrency]
  );
  const fmtIrr = useCallback(
    (irr: number) => toDisplayNum(irr).toLocaleString('fa-IR'),
    [toDisplayNum]
  );

  const [periodKey, setPeriodKey] = useState<AnalyticsPeriodKey>('90');
  const [inputText, setInputText] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isSpeakingLoading, setIsSpeakingLoading] = useState(false);
  const [speechEnabled, setSpeechEnabled] = useState(true);
  const [voiceGender, setVoiceGender] = useState<'FEMALE' | 'MALE'>(() => {
    try {
      return localStorage.getItem('mehregan_agent_voice_gender') === 'MALE' ? 'MALE' : 'FEMALE';
    } catch {
      return 'FEMALE';
    }
  });
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const [showOfflineVoiceGuide, setShowOfflineVoiceGuide] = useState(false);
  const [submittingAction, setSubmittingAction] = useState(false);
  const [liveSteps, setLiveSteps] = useState<TraceStep[]>([]);
  const [history, setHistory] = useState<HubResultEntry[]>([]);
  const [activeEntryId, setActiveEntryId] = useState<string | null>(null);
  const [promptUsage, setPromptUsage] = useState<Record<string, number>>(() => loadPromptUsage());

  const trackPromptUsage = useCallback((promptKey: string) => {
    const key = promptKey.trim();
    if (!key) return;
    setPromptUsage((prev) => {
      const next = { ...prev, [key]: (prev[key] || 0) + 1 };
      try {
        localStorage.setItem(AGENT_PROMPT_USAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  }, []);

  const rankedQuickPrompts = useMemo(() => {
    return QUICK_PROMPTS.map((prompt, index) => ({
      prompt,
      index,
      count: promptUsage[prompt] || 0,
    }))
      .sort((a, b) => (b.count !== a.count ? b.count - a.count : a.index - b.index));
  }, [promptUsage]);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine
  );

  const recognitionRef = useRef<any>(null);
  const resultAnchorRef = useRef<HTMLDivElement>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const ttsAbortRef = useRef<AbortController | null>(null);
  const ttsCacheRef = useRef<Map<string, string>>(new Map());
  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Preload browser speech voices so fallback knows immediately if fa-IR exists
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const loadVoices = () => {
      try {
        voicesRef.current = window.speechSynthesis.getVoices() || [];
      } catch {
        voicesRef.current = [];
      }
    };
    loadVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', loadVoices);
    };
  }, []);

  const stopSpeech = useCallback(() => {
    try {
      ttsAbortRef.current?.abort();
      ttsAbortRef.current = null;
      if (audioElRef.current) {
        audioElRef.current.pause();
        audioElRef.current.src = '';
        audioElRef.current = null;
      }
      window.speechSynthesis?.cancel();
    } catch {
      // ignore
    }
    setIsSpeakingLoading(false);
    setIsSpeaking(false);
  }, []);

  const speakWithBrowserFallback = useCallback(
    (cleanedText: string, genderOverride?: 'FEMALE' | 'MALE') => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        setVoiceNotice('مرورگر این دستگاه از خواندن صوتی آفلاین پشتیبانی نمی‌کند.');
        setIsSpeaking(false);
        return;
      }
      const targetGender = genderOverride || voiceGender;
      const voices =
        voicesRef.current.length > 0 ? voicesRef.current : window.speechSynthesis.getVoices() || [];
      const faVoices = voices.filter(
        (v) =>
          /^(fa|pes)/i.test(v.lang) ||
          /persian|farsi|فارسی/i.test(`${v.name} ${v.lang}`)
      );

      const genderHint =
        targetGender === 'MALE'
          ? /farid|male|man|boy|ali|reza|amir|david|guy|مرد/i
          : /dilara|female|woman|girl|sara|maryam|aria|zira|زن/i;
      const faVoice = faVoices.find((v) => genderHint.test(v.name)) || faVoices[0];

      if (!faVoice) {
        setVoiceNotice(
          navigator.onLine
            ? 'صدای طبیعی فارسی در دسترس نبود و صدای فارسی روی این دستگاه نصب نیست.'
            : 'در حالت آفلاین صدای فارسی روی این دستگاه نصب نیست؛ با اتصال اینترنت صدای طبیعی فعال می‌شود.'
        );
        setIsSpeaking(false);
        return;
      }

      try {
        window.speechSynthesis.cancel();
        const utt = new SpeechSynthesisUtterance(cleanedText);
        utt.voice = faVoice;
        utt.lang = faVoice.lang || 'fa-IR';
        utt.rate = 0.98;
        utt.pitch = targetGender === 'MALE' ? 0.88 : 1.05;
        utt.onstart = () => setIsSpeaking(true);
        utt.onend = () => setIsSpeaking(false);
        utt.onerror = () => setIsSpeaking(false);
        window.speechSynthesis.speak(utt);
      } catch {
        setIsSpeaking(false);
      }
    },
    [voiceGender]
  );

  const speakPersian = useCallback(
    async (text: string, force = false, genderOverride?: 'FEMALE' | 'MALE') => {
      if (!force && !speechEnabled) return;
      stopSpeech();
      setVoiceNotice(null);

      const cleaned = String(text || '')
        .replace(/[*#_`~|•«»]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 650);
      if (!cleaned) return;

      const activeGender = genderOverride || voiceGender;
      const serverVoice = activeGender === 'MALE' ? 'Charon' : 'Kore';
      const cacheKey = `${serverVoice}:${cleaned}`;

      // Offline: go straight to local browser Persian voice
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        speakWithBrowserFallback(cleaned, activeGender);
        return;
      }

      // Check client memory cache for instant replay
      const cachedDataUrl = ttsCacheRef.current.get(cacheKey);
      if (cachedDataUrl) {
        try {
          const audio = new Audio(cachedDataUrl);
          audioElRef.current = audio;
          audio.onplay = () => setIsSpeaking(true);
          audio.onended = () => setIsSpeaking(false);
          audio.onerror = () => {
            setIsSpeaking(false);
            speakWithBrowserFallback(cleaned, activeGender);
          };
          await audio.play();
          return;
        } catch {
          setIsSpeaking(false);
        }
      }

      // Fetch natural Persian WAV from server-side Gemini 3.8 Flash Lite TTS
      const controller = new AbortController();
      ttsAbortRef.current = controller;
      setIsSpeakingLoading(true);
      try {
        const res = await fetch('/api/ai/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: cleaned, voice: serverVoice }),
          signal: controller.signal,
        });
        const data = await res.json();
        if (controller.signal.aborted) return;

        if (data?.ok && data?.audioBase64) {
          const mime = data.mimeType || 'audio/wav';
          const dataUrl = `data:${mime};base64,${data.audioBase64}`;
          if (ttsCacheRef.current.size >= 30) {
            const firstKey = ttsCacheRef.current.keys().next().value;
            if (firstKey) ttsCacheRef.current.delete(firstKey);
          }
          ttsCacheRef.current.set(cacheKey, dataUrl);

          const audio = new Audio(dataUrl);
          audioElRef.current = audio;
          audio.onplay = () => {
            setIsSpeakingLoading(false);
            setIsSpeaking(true);
          };
          audio.onended = () => {
            setIsSpeaking(false);
            audioElRef.current = null;
          };
          audio.onerror = () => {
            setIsSpeakingLoading(false);
            setIsSpeaking(false);
            speakWithBrowserFallback(cleaned, activeGender);
          };
          await audio.play();
          return;
        }

        // Graceful fallback if cloud TTS unavailable or key missing
        setIsSpeakingLoading(false);
        speakWithBrowserFallback(cleaned);
      } catch (err: any) {
        if (err?.name === 'AbortError') return;
        setIsSpeakingLoading(false);
        speakWithBrowserFallback(cleaned);
      } finally {
        if (ttsAbortRef.current === controller) {
          ttsAbortRef.current = null;
        }
      }
    },
    [speechEnabled, stopSpeech, speakWithBrowserFallback]
  );

  useEffect(() => {
    return () => {
      stopSpeech();
      try {
        recognitionRef.current?.stop?.();
      } catch {
        // ignore
      }
    };
  }, [stopSpeech]);

  const activeEntry = useMemo(
    () => history.find((h) => h.id === activeEntryId) || history[0] || null,
    [history, activeEntryId]
  );

  const currentSnapshot = useMemo(
    () => computeBusinessAnalytics(foundationData, periodKey, 'SALESPERSON'),
    [foundationData, periodKey]
  );

  const currentHealth = useMemo(
    () => computeFinancialHealth(currentSnapshot),
    [currentSnapshot]
  );

  const orbMode: 'IDLE' | 'LISTENING' | 'PROCESSING' | 'SPEAKING' = isListening
    ? 'LISTENING'
    : isProcessing
    ? 'PROCESSING'
    : isSpeaking
    ? 'SPEAKING'
    : 'IDLE';

  const runCommand = async (
    rawQuery: string,
    forcedKind?: Exclude<AgentHubResultKind, 'AGENT_MESSAGE'>
  ) => {
    const query = rawQuery.trim();
    if (!query || isProcessing) return;

    stopSpeech();
    setInputText('');
    setIsProcessing(true);
    setVoiceNotice(null);

    const startTime = performance.now();
    const explicitPeriod = !forcedKind && hasExplicitPeriodKeyword(query);
    const effectivePeriod = explicitPeriod ? detectPeriodFromQuery(query) : periodKey;
    if (explicitPeriod && effectivePeriod !== periodKey) {
      setPeriodKey(effectivePeriod);
    }

    let kind = forcedKind || detectAnalyticsIntentFromQuery(query);

    if (QUICK_PROMPTS.includes(query)) {
      trackPromptUsage(query);
    } else if (kind) {
      const matchedPrompt = QUICK_PROMPTS.find((qp) => detectAnalyticsIntentFromQuery(qp) === kind);
      if (matchedPrompt) trackPromptUsage(matchedPrompt);
    }

    // If user typed a party name directly without an action verb (e.g. "علی رضایی"), open their detailed statement directly
    if (!kind && !forcedKind) {
      const hasActionVerb = /(ثبت|فاکتور|پیش‌فاکتور|پیش فاکتور|پرداخت|دریافت|هزینه|سند|واریز|کالا|موجودی|بانک|صندوق|چک|وام)/.test(query);
      if (!hasActionVerb && !/\d{4,}/.test(query)) {
        const directMatch = matchPartiesStrict(query, foundationData?.parties || []);
        if (directMatch.bestMatch) {
          kind = 'PARTY_STATEMENT';
        }
      }
    }

    const formatPartySpokenSummary = (stmt: PartyStatementSnapshot): string => {
      const bal = stmt.netBalanceIrr;
      const statusText =
        bal < 0
          ? `به مبلغ ${fmtIrr(Math.abs(bal))} ${currencyLabel} بدهکار است`
          : bal > 0
          ? `به مبلغ ${fmtIrr(bal)} ${currencyLabel} بستانکار است`
          : 'کاملاً تسویه است';
      return `حساب تفصیلی ${stmt.party.fullName} با کد ${stmt.party.partyCode} آماده شد. این شخص با ${stmt.rows.length.toLocaleString('fa-IR')} گردش ثبت‌شده، در حال حاضر ${statusText}.`;
    };

    const openSpecificPartyStatement = async (party: PartyRecord, queryLabel: string) => {
      const startTs = performance.now();
      let extraTxs: PartyTransactionRecord[] = [];
      let authoritativeParty: PartyRecord = party;

      // IMPORTANT: Fetch authoritative backend transactions BEFORE computing/speaking balance!
      if (typeof navigator !== 'undefined' && navigator.onLine) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 3500);
        try {
          const r = await fetch(`/api/parties/${party.id}/transactions`, { signal: controller.signal });
          if (r.ok) {
            const data = await r.json();
            if (Array.isArray(data?.transactions)) extraTxs = data.transactions;
            if (data?.party?.transactionsSummary) {
              authoritativeParty = {
                ...party,
                transactionsSummary: data.party.transactionsSummary,
              };
            }
          }
        } catch {
          // offline / timeout fallback uses party.transactionsSummary reconciliation
        } finally {
          clearTimeout(timer);
        }
      }

      const stmt = buildPartyDetailedStatement(authoritativeParty, foundationData, extraTxs);
      const summaryText = formatPartySpokenSummary(stmt);
      const durationMs = Math.max(8, Math.round(performance.now() - startTs));
      const tsStr = nowTimeFa();
      const entryId = `res_${Date.now()}`;

      const finalSteps: TraceStep[] = [
        { id: 's1', labelFa: 'دریافت دستور', detailFa: queryLabel.slice(0, 52), status: 'DONE', timeStr: tsStr },
        { id: 's2', labelFa: 'تطبیق دقیق طرف حساب', detailFa: `${authoritativeParty.fullName} (${authoritativeParty.partyCode})`, status: 'DONE', timeStr: tsStr },
        { id: 's3', labelFa: 'ساخت گردش تفصیلی', detailFa: `${stmt.rows.length.toLocaleString('fa-IR')} سند و گردش حساب`, status: 'DONE', timeStr: tsStr },
        { id: 's4', labelFa: 'نمایش صورتحساب', detailFa: `آماده در ${durationMs.toLocaleString('fa-IR')} میلی‌ثانیه`, status: 'DONE', timeStr: tsStr },
      ];

      setLiveSteps(finalSteps);

      const entry: HubResultEntry = {
        id: entryId,
        query: queryLabel,
        kind: 'PARTY_STATEMENT',
        periodKey: 'ALL',
        summaryText,
        timestamp: new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' }),
        durationMs,
        steps: finalSteps,
        snapshot: currentSnapshot,
        partyStatement: stmt,
      };

      setHistory((prev) => [entry, ...prev].slice(0, 12));
      setActiveEntryId(entryId);
      setIsProcessing(false);
      void speakPersian(summaryText);
      requestAnimationFrame(() =>
        resultAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      );
    };

    try {
      if (kind === 'PARTY_STATEMENT') {
        const matchRes = matchPartiesStrict(query, foundationData?.parties || []);
        const tsStr = nowTimeFa();
        if (matchRes.bestMatch) {
          await openSpecificPartyStatement(matchRes.bestMatch, query);
          return;
        }
        if (matchRes.isAmbiguous && matchRes.candidates.length > 1) {
          const summaryText = `برای «${matchRes.cleanedQuery || query}» تعداد ${matchRes.candidates.length.toLocaleString('fa-IR')} شخص نزدیک پیدا شد. لطفاً شخص مورد نظر را انتخاب کنید تا حساب تفصیلی همان شخص نمایش داده شود.`;
          const finalSteps: TraceStep[] = [
            { id: 's1', labelFa: 'دریافت دستور', detailFa: query.slice(0, 52), status: 'DONE', timeStr: tsStr },
            { id: 's2', labelFa: 'جستجوی دقیق طرف حساب', detailFa: `${matchRes.candidates.length.toLocaleString('fa-IR')} مورد مشابه یافت شد`, status: 'DONE', timeStr: tsStr },
            { id: 's3', labelFa: 'در انتظار انتخاب شما', detailFa: 'برای جلوگیری از نمایش حساب اشتباه', status: 'DONE', timeStr: tsStr },
            { id: 's4', labelFa: 'نمایش لیست انتخاب', detailFa: 'یک نفر را انتخاب کنید', status: 'DONE', timeStr: tsStr },
          ];
          setLiveSteps(finalSteps);
          const entry: HubResultEntry = {
            id: `res_${Date.now()}`,
            query,
            kind: 'PARTY_STATEMENT',
            periodKey: 'ALL',
            summaryText,
            timestamp: new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' }),
            durationMs: Math.max(8, Math.round(performance.now() - startTime)),
            steps: finalSteps,
            snapshot: currentSnapshot,
            partyCandidates: matchRes.candidates,
          };
          setHistory((prev) => [entry, ...prev].slice(0, 12));
          setActiveEntryId(entry.id);
          setIsProcessing(false);
          void speakPersian(summaryText);
          return;
        }
        // No match found
        const summaryText = matchRes.cleanedQuery
          ? `شخصی با نام یا کد «${matchRes.cleanedQuery}» در لیست اشخاص یافت نشد. لطفاً نام کامل، کد معین یا شماره موبایل شخص را بنویسید.`
          : 'لطفاً نام شخص، نام شرکت، کد معین یا شماره موبایل را هم در دستور بنویسید تا حساب تفصیلی همان شخص نمایش داده شود.';
        const finalSteps: TraceStep[] = [
          { id: 's1', labelFa: 'دریافت دستور', detailFa: query.slice(0, 52), status: 'DONE', timeStr: tsStr },
          { id: 's2', labelFa: 'جستجوی دقیق طرف حساب', detailFa: 'موردی یافت نشد', status: 'ERROR', timeStr: tsStr },
          { id: 's3', labelFa: 'توقف ایمن', detailFa: 'عدم نمایش حساب نامرتبط', status: 'DONE', timeStr: tsStr },
          { id: 's4', labelFa: 'راهنمایی کاربر', detailFa: 'نام دقیق یا کد معین را وارد کنید', status: 'DONE', timeStr: tsStr },
        ];
        setLiveSteps(finalSteps);
        const entry: HubResultEntry = {
          id: `res_${Date.now()}`,
          query,
          kind: 'PARTY_STATEMENT',
          periodKey: 'ALL',
          summaryText,
          timestamp: new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' }),
          durationMs: Math.max(8, Math.round(performance.now() - startTime)),
          steps: finalSteps,
          snapshot: currentSnapshot,
          partyNotFoundQuery: matchRes.cleanedQuery || query,
        };
        setHistory((prev) => [entry, ...prev].slice(0, 12));
        setActiveEntryId(entry.id);
        setIsProcessing(false);
        void speakPersian(summaryText);
        return;
      }

      if (kind) {
        const kindTitleMap: Record<Exclude<AgentHubResultKind, 'AGENT_MESSAGE'>, string> = {
          FINANCIAL_HEALTH: 'چکاب و تحلیل سلامت مالی کسب‌وکار',
          PERIOD_COMPARISON: 'مقایسه عملکرد با دوره قبل',
          CASHFLOW_FORECAST: 'پیش‌بینی جریان نقدینگی ۳۰ روزه',
          PROFIT_LOSS: 'صورت سود و زیان',
          INVENTORY_ALL: 'موجودی کلی کالاها و ارزش انبار',
          INVENTORY_ITEM: 'موجودی کالای خاص',
          DEBTORS_CREDITORS: 'لیست بدهکاران و بستانکاران',
          ITEM_PARTY_PRICES: 'قیمت‌های فروخته‌شده کالا به شخص',
          ITEM_PURCHASE_PRICES: 'قیمت‌های خرید یک کالا',
          ITEM_PROFIT: 'سود و حاشیه سود یک کالا',
          MONTHLY_TREND: 'روند ماهانه فروش، خرید و سود',
          PENDING_CHEQUES: 'گزارش چک‌های در جریان، نزدیک و برگشتی',
          ITEM_KARDEX: 'کاردکس حسابداری انبار کالا',
          TOP_PRODUCTS: 'تحلیل کالاهای پرفروش و کم‌فروش',
          PROFIT_MARGIN: 'محاسبه سود و حاشیه سود ناخالص',
          SALES_SUMMARY: 'گزارش خلاصه فروش و وصولی',
          TOP_SALESPERSON: 'رتبه‌بندی کارشناسان فروش',
          TOP_CUSTOMERS: 'تحلیل مشتریان برتر',
          DEBTORS: 'بررسی مشتریان و طرف حساب‌های بدهکار',
          LOW_STOCK: 'پایش کالاهای کم‌موجود و ناموجود',
          CHEQUES_SUMMARY: 'وضعیت چک‌های صندوق، نزدیک و برگشتی',
          LOANS_SUMMARY: 'گزارش وام‌ها، اقساط و دیرکردها',
          EXPENSES_SUMMARY: 'تحلیل هزینه‌ها و سود خالص عملیاتی',
          LOST_SALES: 'تحلیل پیش‌فاکتورهای تبدیل‌نشده',
          SCENARIO_SIMULATION: 'شبیه‌سازی اثر روی سودآوری و نقدینگی',
          LIQUIDITY: 'گزارش نقدینگی بانک‌ها و صندوق‌ها',
          PARTY_STATEMENT: 'حساب تفصیلی و گردش حساب شخص',
        };

        // Reuse already-computed snapshot when period matches — zero duplicate work!
        const snap =
          effectivePeriod === periodKey
            ? currentSnapshot
            : computeBusinessAnalytics(foundationData, effectivePeriod, 'SALESPERSON');

        let summaryText = formatAnalyticsSpokenSummary(kind, snap, displayCurrency);
        let extraEntryMeta: Partial<HubResultEntry> = {};

        // Rich accurate spoken summaries & initial parameters for the new executive reports
        if (kind === 'PROFIT_LOSS') {
          const rng = extractJalaliDateRange(query, foundationData);
          const pl = computeProfitLossReport(foundationData, rng.fromJalali, rng.toJalali, rng.labelFa);
          extraEntryMeta = {
            dateFromJalali: rng.fromJalali,
            dateToJalali: rng.toJalali,
            dateLabelFa: rng.labelFa,
            periodKey: 'ALL',
          };
          summaryText = `صورت سود و زیان ${rng.labelFa}: فروش خالص ${fmtIrr(pl.netSalesIrr)} ${currencyLabel}، سود ناخالص ${fmtIrr(pl.grossProfitIrr)} ${currencyLabel}، هزینه‌های عملیاتی ${fmtIrr(pl.operatingExpensesIrr)} ${currencyLabel} و ${pl.netProfitIrr >= 0 ? 'سود' : 'زیان'} خالص ${fmtIrr(Math.abs(pl.netProfitIrr))} ${currencyLabel} است.`;
        } else if (kind === 'INVENTORY_ALL' || kind === 'INVENTORY_ITEM') {
          const invQuery = kind === 'INVENTORY_ITEM' ? query : '';
          const invSnap = computeInventoryReport(foundationData, invQuery);
          extraEntryMeta = { initialItemQuery: kind === 'INVENTORY_ITEM' ? invQuery : '' };
          if (kind === 'INVENTORY_ITEM' && invSnap.rows.length > 0 && invSnap.rows.length < (foundationData?.items?.length || 0)) {
            const top = invSnap.rows[0];
            summaryText = `موجودی «${top.item.titleFa}» در انبار برابر ${top.stock.toLocaleString('fa-IR')} ${top.item.unitNameFa || 'عدد'} به ارزش خرید ${fmtIrr(top.valuationIrr)} ${currencyLabel} است.`;
          } else {
            summaryText = `مجموعاً ${invSnap.totalItemsCount.toLocaleString('fa-IR')} قلم کالا و ${invSnap.totalUnitsOnHand.toLocaleString('fa-IR')} واحد موجودی به ارزش خرید ${fmtIrr(invSnap.totalValuationIrr)} ${currencyLabel} ثبت شده است.`;
          }
        } else if (kind === 'DEBTORS_CREDITORS') {
          const dc = computeDebtorsCreditorsReport(foundationData);
          const qLow = query.toLowerCase();
          const initialPartyFilter =
            /بستانکار|طلبکار/.test(qLow) && !/بدهکار/.test(qLow)
              ? 'CREDITOR'
              : /بدهکار/.test(qLow) && !/بستانکار|طلبکار/.test(qLow)
              ? 'DEBTOR'
              : 'ALL';
          extraEntryMeta = { initialPartyFilter };
          summaryText = `در لیست اشخاص، ${dc.debtorsCount.toLocaleString('fa-IR')} بدهکار با مجموع ${fmtIrr(dc.totalReceivablesIrr)} ${currencyLabel} و ${dc.creditorsCount.toLocaleString('fa-IR')} بستانکار با مجموع ${fmtIrr(dc.totalPayablesIrr)} ${currencyLabel} ثبت شده‌اند.`;
        } else if (kind === 'ITEM_PARTY_PRICES' || kind === 'ITEM_PURCHASE_PRICES' || kind === 'ITEM_PROFIT' || kind === 'ITEM_KARDEX') {
          const matchedItems = matchItemsFuzzy(query, foundationData?.items || []);
          const matchedParty =
            kind === 'ITEM_PARTY_PRICES'
              ? matchPartiesStrict(query, foundationData?.parties || []).bestMatch
              : null;
          extraEntryMeta = {
            initialItemId: matchedItems[0]?.id || null,
            initialPartyId: matchedParty?.id || null,
          };
          if (kind === 'ITEM_KARDEX' && matchedItems[0]) {
            summaryText = `کاردکس کامل کالا «${matchedItems[0].titleFa}» آماده نمایش است.`;
          }
        } else if (kind === 'PENDING_CHEQUES') {
          const chSnap = computePendingChequesReport(foundationData);
          summaryText = `در حال حاضر ${chSnap.inboundPendingCount.toLocaleString('fa-IR')} فقره چک دریافتی در جریان به مبلغ ${fmtIrr(chSnap.inboundPendingIrr)} ${currencyLabel} و ${chSnap.outboundPendingCount.toLocaleString('fa-IR')} فقره چک پرداختی به مبلغ ${fmtIrr(chSnap.outboundPendingIrr)} ${currencyLabel} ثبت شده است.`;
        }

        const durationMs = Math.max(12, Math.round(performance.now() - startTime));
        const tsStr = nowTimeFa();

        const finalSteps: TraceStep[] = [
          {
            id: 's1',
            labelFa: 'دریافت دستور',
            detailFa: query.slice(0, 52),
            status: 'DONE',
            timeStr: tsStr,
          },
          {
            id: 's2',
            labelFa: 'تشخیص موضوع',
            detailFa: `${kindTitleMap[kind]}`,
            status: 'DONE',
            timeStr: tsStr,
          },
          {
            id: 's3',
            labelFa: 'خواندن داده‌های دقیق برنامه',
            detailFa: `${(foundationData?.salesInvoices?.length || 0).toLocaleString('fa-IR')} فاکتور فروش · ${(foundationData?.parties?.length || 0).toLocaleString('fa-IR')} شخص`,
            status: 'DONE',
            timeStr: tsStr,
          },
          {
            id: 's4',
            labelFa: 'تحلیل و نمایش نتیجه',
            detailFa: `آماده در ${durationMs.toLocaleString('fa-IR')} میلی‌ثانیه`,
            status: 'DONE',
            timeStr: tsStr,
          },
        ];

        setLiveSteps(finalSteps);

        const entry: HubResultEntry = {
          id: `res_${Date.now()}`,
          query,
          kind,
          periodKey: effectivePeriod,
          summaryText,
          timestamp: new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' }),
          durationMs,
          steps: finalSteps,
          snapshot: snap,
          ...extraEntryMeta,
        };

        setHistory((prev) => [entry, ...prev].slice(0, 12));
        setActiveEntryId(entry.id);
        setIsProcessing(false);
        void speakPersian(summaryText);
        requestAnimationFrame(() =>
          resultAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
        );
      } else {
        setLiveSteps([
          { id: 's1', labelFa: 'دریافت دستور', detailFa: query.slice(0, 52), status: 'DONE', timeStr: nowTimeFa() },
          { id: 's2', labelFa: 'تشخیص موضوع', detailFa: 'عملیات یا استعلام مالی', status: 'DONE', timeStr: nowTimeFa() },
          {
            id: 's3',
            labelFa: isOnline ? 'پردازش هوشمند' : 'پردازش محلی آفلاین',
            detailFa: isOnline ? 'در حال بررسی دستور...' : 'بدون نیاز به اینترنت',
            status: 'RUNNING',
            timeStr: nowTimeFa(),
          },
          { id: 's4', labelFa: 'آماده‌سازی خروجی', status: 'PENDING' },
        ]);

        let agentMsg: AgentMessage;
        try {
          agentMsg = await processAgentCommandOnline(query, foundationData);
        } catch {
          agentMsg = processAgentCommand(query, foundationData);
        }

        // Upgrade any QUERY_PARTY_LEDGER response directly into the full interactive detailed statement table
        if (agentMsg.intent === 'QUERY_PARTY_LEDGER' && agentMsg.cardAction?.partyId) {
          const matchedParty = (foundationData?.parties || []).find(
            (p) => p.id === agentMsg.cardAction?.partyId
          );
          if (matchedParty) {
            await openSpecificPartyStatement(matchedParty, query);
            return;
          }
        }

        const durationMs = Math.max(15, Math.round(performance.now() - startTime));
        const tsStr = nowTimeFa();
        const finalSteps: TraceStep[] = [
          { id: 's1', labelFa: 'دریافت دستور', detailFa: query.slice(0, 52), status: 'DONE', timeStr: tsStr },
          { id: 's2', labelFa: 'تشخیص موضوع', detailFa: 'عملیات یا استعلام مالی', status: 'DONE', timeStr: tsStr },
          { id: 's3', labelFa: 'پردازش و تطبیق داده', detailFa: 'متصل به داده‌های برنامه', status: 'DONE', timeStr: tsStr },
          {
            id: 's4',
            labelFa: 'آماده‌سازی خروجی',
            detailFa: agentMsg.cardAction ? 'در انتظار تأیید نهایی شما' : `تکمیل در ${(durationMs / 1000).toLocaleString('fa-IR', { maximumFractionDigits: 1 })} ثانیه`,
            status: 'DONE',
            timeStr: tsStr,
          },
        ];

        setLiveSteps(finalSteps);

        const snap =
          effectivePeriod === periodKey
            ? currentSnapshot
            : computeBusinessAnalytics(foundationData, effectivePeriod, 'SALESPERSON');

        const entry: HubResultEntry = {
          id: `res_${Date.now()}`,
          query,
          kind: 'AGENT_MESSAGE',
          periodKey: effectivePeriod,
          summaryText: agentMsg.text,
          timestamp: new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' }),
          durationMs,
          steps: finalSteps,
          snapshot: snap,
          agentMessage: agentMsg,
        };

        setHistory((prev) => [entry, ...prev].slice(0, 12));
        setActiveEntryId(entry.id);
        setIsProcessing(false);
        void speakPersian(agentMsg.text);
        requestAnimationFrame(() =>
          resultAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
        );
      }
    } catch (err: any) {
      setLiveSteps((prev) =>
        prev.map((s, i) => (i === prev.length - 1 ? { ...s, status: 'ERROR', detailFa: err?.message || 'خطا' } : s))
      );
      setIsProcessing(false);
    }
  };

  const toggleVoiceInput = () => {
    stopSpeech();
    if (isListening) {
      recognitionRef.current?.stop?.();
      setIsListening(false);
      return;
    }
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      appDialog.warning('مرورگر شما از ورودی صوتی پشتیبانی نمی‌کند؛ لطفاً دستور را بنویسید.');
      return;
    }
    try {
      const rec = new SpeechRecognition();
      rec.lang = 'fa-IR';
      rec.continuous = false;
      rec.interimResults = false;
      rec.onstart = () => setIsListening(true);
      rec.onresult = (e: any) => {
        const transcript = String(e.results?.[0]?.[0]?.transcript || '').trim();
        setIsListening(false);
        if (transcript) {
          void runCommand(transcript);
        }
      };
      rec.onerror = () => {
        setIsListening(false);
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          setVoiceNotice('تشخیص گفتار مرورگر معمولاً به اینترنت نیاز دارد؛ می‌توانید دستور را تایپ کنید.');
        }
      };
      rec.onend = () => setIsListening(false);
      recognitionRef.current = rec;
      rec.start();
    } catch {
      setIsListening(false);
    }
  };

  const handleConfirmExpense = async (payload: ExpensePreviewPayload, entryId: string) => {
    try {
      setSubmittingAction(true);
      const res = await fetch('/api/treasury/expenses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          titleFa: payload.title,
          amount: payload.amount,
          categoryFa: payload.category,
          cashBoxId: payload.cashBoxId || 1,
          dateJalali: payload.dateJalali,
          descriptionFa: `ثبت از مرکز ایجنت هوشمند - ${payload.title}`,
        }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.messageFa || 'ثبت هزینه ناموفق بود.');
      await onRefresh();
      const msg = `هزینه «${payload.title}» با مبلغ ${payload.amountFormatted} تومان ثبت شد.`;
      setHistory((prev) =>
        prev.map((h) =>
          h.id === entryId
            ? {
                ...h,
                actionCompletedText: msg,
                agentMessage: h.agentMessage ? { ...h.agentMessage, cardAction: undefined } : undefined,
              }
            : h
        )
      );
      void speakPersian(msg);
    } catch (err: any) {
      appDialog.error(err?.message || 'خطا در ثبت هزینه');
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleConfirmInvoice = async (payload: InvoicePreviewPayload, entryId: string) => {
    try {
      setSubmittingAction(true);
      const endpoint = payload.type === 'PURCHASE' ? '/api/purchases/invoices' : '/api/sales/invoices';
      const bodyPayload =
        payload.type === 'PURCHASE'
          ? {
              supplierId: payload.partyId || 1,
              invoiceNumber: `PINV-${Date.now().toString().slice(-5)}`,
              dateJalali: payload.dateJalali,
              warehouseId: payload.warehouseId || 1,
              items: payload.items.map((i) => ({
                itemId: i.itemId || 1,
                quantity: i.quantity || 1,
                unitPriceIrr: Math.round((i.unitPrice || payload.totalAmount) * 10),
              })),
            }
          : {
              customerId: payload.partyId || 1,
              sourceWarehouseId: payload.warehouseId || 1,
              dateJalali: payload.dateJalali,
              lines: payload.items.map((i) => ({
                itemId: i.itemId || 1,
                quantity: i.quantity || 1,
                unitPriceIrr: Math.round((i.unitPrice || payload.totalAmount) * 10),
              })),
              paidAmountIrr: 0,
            };
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyPayload),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.messageFa || 'ثبت فاکتور ناموفق بود.');
      await onRefresh();
      const msg = `${payload.type === 'PURCHASE' ? 'فاکتور خرید' : 'فاکتور فروش'} برای «${payload.partyName}» ثبت شد.`;
      setHistory((prev) =>
        prev.map((h) =>
          h.id === entryId
            ? {
                ...h,
                actionCompletedText: msg,
                agentMessage: h.agentMessage ? { ...h.agentMessage, cardAction: undefined } : undefined,
              }
            : h
        )
      );
      void speakPersian(msg);
    } catch (err: any) {
      appDialog.error(err?.message || 'خطا در صدور فاکتور');
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleConfirmPaymentReceipt = async (payload: PaymentReceiptPreviewPayload, entryId: string) => {
    try {
      setSubmittingAction(true);
      const res = await fetch('/api/treasury/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: payload.type === 'PAYMENT' ? 'PAYMENT' : 'RECEIPT',
          partyId: payload.partyId || 1,
          amountIrr: Math.round(payload.amount * 10),
          paymentMethod: payload.paymentMethod,
          bankAccountId: payload.bankAccountId,
          cashBoxId: payload.cashBoxId,
          dateJalali: payload.dateJalali,
          descriptionFa: `ثبت از مرکز ایجنت هوشمند - ${payload.partyName}`,
        }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.messageFa || 'ثبت قبض ناموفق بود.');
      await onRefresh();
      const msg = `قبض ${payload.type === 'PAYMENT' ? 'پرداخت' : 'دریافت'} «${payload.partyName}» ثبت شد.`;
      setHistory((prev) =>
        prev.map((h) =>
          h.id === entryId
            ? {
                ...h,
                actionCompletedText: msg,
                agentMessage: h.agentMessage ? { ...h.agentMessage, cardAction: undefined } : undefined,
              }
            : h
        )
      );
      void speakPersian(msg);
    } catch (err: any) {
      appDialog.error(err?.message || 'خطا در ثبت قبض');
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleConfirmJournal = async (payload: JournalVoucherPreviewPayload, entryId: string) => {
    try {
      setSubmittingAction(true);
      const res = await fetch('/api/accounting/documents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          docDateJalali: payload.dateJalali,
          docType: 'GENERAL',
          descriptionFa: payload.description,
          entries: payload.entries.map((e) => ({
            accountCode: e.accountCode,
            descriptionFa: payload.description,
            debitIrr: Math.round(e.debitIrr * 10),
            creditIrr: Math.round(e.creditIrr * 10),
          })),
        }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.messageFa || 'ثبت سند ناموفق بود.');
      await onRefresh();
      const msg = `سند حسابداری به مبلغ ${payload.totalAmountFormatted} تومان ثبت شد.`;
      setHistory((prev) =>
        prev.map((h) =>
          h.id === entryId
            ? {
                ...h,
                actionCompletedText: msg,
                agentMessage: h.agentMessage ? { ...h.agentMessage, cardAction: undefined } : undefined,
              }
            : h
        )
      );
      void speakPersian(msg);
    } catch (err: any) {
      appDialog.error(err?.message || 'خطا در ثبت سند');
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleCancelAction = (entryId: string) => {
    setHistory((prev) =>
      prev.map((h) =>
        h.id === entryId
          ? {
              ...h,
              actionCompletedText: 'عملیات لغو شد.',
              agentMessage: h.agentMessage ? { ...h.agentMessage, cardAction: undefined } : undefined,
            }
          : h
      )
    );
  };

  const handlePartyAction = useCallback(
    (action: 'SALE' | 'PURCHASE' | 'RECEIPT' | 'PAYMENT', party: PartyRecord) => {
      dispatchPartyAction(action, party, {
        onNavigateTab,
        sourceTab: 'SMART_AGENT',
      });
    },
    [onNavigateTab]
  );

  // Automatically refresh any open Party Statements after Receipt/Payment/Cheque is saved in Treasury
  useEffect(() => {
    const refreshOpenStatements = async (e: Event) => {
      const updatedPartyId = (e as CustomEvent<{ partyId?: number | null }>).detail?.partyId;
      const targets = history.filter(
        (h) =>
          h.kind === 'PARTY_STATEMENT' &&
          h.partyStatement &&
          (!updatedPartyId || h.partyStatement.party.id === Number(updatedPartyId))
      );
      if (targets.length === 0) return;

      for (const entry of targets) {
        const p = entry.partyStatement!.party;
        let extraTxs: PartyTransactionRecord[] = [];
        let authParty: PartyRecord = p;
        try {
          const res = await fetch(`/api/parties/${p.id}/transactions`);
          if (res.ok) {
            const data = await res.json();
            if (Array.isArray(data?.transactions)) extraTxs = data.transactions;
            if (data?.party?.transactionsSummary) {
              authParty = { ...p, transactionsSummary: data.party.transactionsSummary };
            }
          }
        } catch {
          // fallback to current foundationData
        }
        const refreshedStmt = buildPartyDetailedStatement(authParty, foundationData, extraTxs);
        setHistory((prev) =>
          prev.map((item) =>
            item.id === entry.id
              ? {
                  ...item,
                  partyStatement: refreshedStmt,
                  summaryText: `حساب تفصیلی «${authParty.fullName}» بروزرسانی شد (${refreshedStmt.rows.length.toLocaleString('fa-IR')} گردش). مانده فعلی: ${fmtIrr(Math.abs(refreshedStmt.netBalanceIrr))} ${currencyLabel} (${refreshedStmt.netBalanceIrr > 0 ? 'بستانکار' : refreshedStmt.netBalanceIrr < 0 ? 'بدهکار' : 'تسویه'}).`,
                }
              : item
          )
        );
      }
    };
    window.addEventListener(PARTY_UPDATED_EVENT, refreshOpenStatements);
    const onOpenAgentParty = (e: Event) => {
      const detail = (e as CustomEvent<{ sourceTab?: string; partyId?: number; partyNameFa?: string }>).detail;
      if (detail?.sourceTab === 'SMART_AGENT' && detail?.partyNameFa) {
        void runCommand(`حساب تفصیلی ${detail.partyNameFa}`, 'PARTY_STATEMENT');
      }
    };
    window.addEventListener(OPEN_PARTY_PROFILE_EVENT, onOpenAgentParty);
    return () => {
      window.removeEventListener(PARTY_UPDATED_EVENT, refreshOpenStatements);
      window.removeEventListener(OPEN_PARTY_PROFILE_EVENT, onOpenAgentParty);
    };
  }, [history, foundationData, fmtIrr, currencyLabel]);

  const leftShortcuts = [
    {
      label: 'سود و زیان',
      sub: 'کل سال مالی یا تاریخ دلخواه',
      icon: TrendingUp,
      onClick: () => runCommand('سود و زیان سال مالی', 'PROFIT_LOSS'),
    },
    {
      label: 'بدهکاران و بستانکاران',
      sub: 'با دکمه فروش، خرید، دریافت، پرداخت',
      icon: FileWarning,
      onClick: () => runCommand('لیست بدهکاران و بستانکاران', 'DEBTORS_CREDITORS'),
    },
    {
      label: 'موجودی کالاها',
      sub: 'کل انبار و ارزش‌گذاری',
      icon: PackageX,
      onClick: () => runCommand('موجودی کلی کالاها', 'INVENTORY_ALL'),
    },
    {
      label: 'چک‌های در جریان',
      sub: 'دریافتی، پرداختی، سررسید نزدیک',
      icon: CreditCard,
      onClick: () => runCommand('گزارش چک‌های در جریان', 'PENDING_CHEQUES'),
    },
  ];

  const rightShortcuts = [
    {
      label: 'سود یک کالا',
      sub: 'تحلیل حاشیه سود هر کالا',
      icon: BarChart3,
      onClick: () => runCommand('سود یک کالا', 'ITEM_PROFIT'),
    },
    {
      label: 'قیمت خرید کالا',
      sub: 'ارزان‌ترین تأمین‌کننده',
      icon: Landmark,
      onClick: () => runCommand('قیمت‌های خرید یک کالا', 'ITEM_PURCHASE_PRICES'),
    },
    {
      label: 'قیمت فروش به شخص',
      sub: 'تاریخچه فی فروش به مشتری',
      icon: GitCompareArrows,
      onClick: () => runCommand('قیمت‌های فروخته‌شده کالا به شخص', 'ITEM_PARTY_PRICES'),
    },
    {
      label: 'کاردکس کالا',
      sub: 'ورودی، خروجی و مانده انبار',
      icon: ClipboardList,
      onClick: () => runCommand('کاردکس کالا', 'ITEM_KARDEX'),
    },
  ];

  return (
    <div className="space-y-5 pb-8" dir="rtl">
      {/* Main Theme-Aware Stage */}
      <section className="relative overflow-hidden rounded-3xl border border-slate-200 dark:border-teal-900/50 bg-white dark:bg-[#071316] p-4 sm:p-6 shadow-sm dark:shadow-xl transition-colors">
        <div
          className="pointer-events-none absolute inset-0 opacity-55 dark:opacity-100"
          style={{
            background:
              'radial-gradient(circle at 50% 24%, rgba(20,184,166,0.12) 0%, rgba(15,118,110,0.03) 45%, transparent 72%)',
          }}
        />

        <div className="relative z-10 max-w-5xl mx-auto space-y-5">
          {/* Header Row */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-heading text-lg sm:text-xl font-black text-slate-900 dark:text-slate-50">
                  مرکز دستیار هوشمند
                </h2>
                <button
                  type="button"
                  onClick={() => setShowOfflineVoiceGuide((v) => !v)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition-colors ${
                    !isOnline
                      ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-800/70 hover:border-amber-400'
                      : 'bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-teal-400 hover:text-teal-700 dark:hover:text-teal-300'
                  }`}
                  title="راهنمای راه‌اندازی صدای فارسی آفلاین در نسخه الکترون"
                >
                  {!isOnline ? <WifiOff className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
                  <span>{!isOnline ? 'حالت آفلاین · راهنمای صدا' : 'راهنمای صدای آفلاین'}</span>
                </button>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                تحلیل فوری فروش، سود، بدهکاران، انبار، چک‌ها و اجرای دستورات مالی با صدای فارسی
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {/* Period Segmented Switch */}
              <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800">
                {(
                  [
                    { key: '7', label: '۷ روز' },
                    { key: '30', label: '۳۰ روز' },
                    { key: '90', label: '۳ ماه' },
                    { key: '365', label: '۱ سال' },
                    { key: 'ALL', label: 'همه' },
                  ] as Array<{ key: AnalyticsPeriodKey; label: string }>
                ).map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setPeriodKey(opt.key)}
                    className={`px-2.5 py-1.5 text-[11px] font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      periodKey === opt.key
                        ? 'bg-white dark:bg-teal-600 text-teal-800 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => onNavigateTab('SALES_PERFORMANCE')}
                className="px-3 py-1.5 rounded-xl text-xs font-bold border border-teal-200 dark:border-teal-800/80 bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-200 hover:bg-teal-100 dark:hover:bg-teal-900/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 min-h-[36px]"
              >
                <span>گزارش عملکرد</span>
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Central Zero-Lag Waveform Orb + Flanking Shortcuts */}
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto_1fr] items-center gap-4 py-1">
            <div className="grid grid-cols-2 lg:grid-cols-1 gap-2 order-2 lg:order-1">
              {leftShortcuts.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.label}
                    type="button"
                    onClick={item.onClick}
                    className="group flex items-center gap-2.5 p-2.5 rounded-2xl border border-slate-200/90 dark:border-teal-900/50 bg-slate-50/80 dark:bg-slate-900/55 hover:bg-white dark:hover:bg-[#0d2226] hover:border-teal-400/70 dark:hover:border-teal-500/60 text-right transition-all cursor-pointer min-h-[46px]"
                  >
                    <span className="w-8 h-8 rounded-xl bg-teal-100/80 dark:bg-teal-900/40 text-teal-700 dark:text-teal-300 flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-xs font-extrabold text-slate-900 dark:text-slate-100 truncate">
                        {item.label}
                      </span>
                      <span className="hidden sm:block text-[10px] text-slate-500 dark:text-slate-400 truncate">
                        {item.sub}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col items-center justify-center gap-1.5 order-1 lg:order-2 px-3">
              <AiWaveformOrb mode={orbMode} isSpeakingLoading={isSpeakingLoading} />
              <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums text-center">
                {getPeriodLabelFa(periodKey)} · {currentSnapshot.totalInvoicesCount.toLocaleString('fa-IR')} فاکتور ·{' '}
                {currentSnapshot.debtors.length.toLocaleString('fa-IR')} بدهکار
              </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-1 gap-2 order-3">
              {rightShortcuts.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.label}
                    type="button"
                    onClick={item.onClick}
                    className="group flex items-center gap-2.5 p-2.5 rounded-2xl border border-slate-200/90 dark:border-teal-900/50 bg-slate-50/80 dark:bg-slate-900/55 hover:bg-white dark:hover:bg-[#0d2226] hover:border-teal-400/70 dark:hover:border-teal-500/60 text-right transition-all cursor-pointer min-h-[46px]"
                  >
                    <span className="w-8 h-8 rounded-xl bg-emerald-100/80 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-xs font-extrabold text-slate-900 dark:text-slate-100 truncate">
                        {item.label}
                      </span>
                      <span className="hidden sm:block text-[10px] text-slate-500 dark:text-slate-400 truncate">
                        {item.sub}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Unified Voice + Text Command Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runCommand(inputText);
            }}
            className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 p-2 rounded-2xl border border-slate-300/90 dark:border-teal-800/70 bg-slate-50 dark:bg-[#0c1d21] focus-within:border-teal-500 transition-colors"
          >
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="مثال: مشتریان بدهکار کیان؟ یا مجموع فروش این ماه چقدره؟ یا ۵۰۰ هزار هزینه پیک ثبت کن..."
              className="flex-1 min-w-0 bg-transparent px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none"
            />
            <div className="flex items-center justify-end gap-1.5 shrink-0 px-1 sm:px-0 flex-wrap">
              {/* Female / Male Voice Toggle */}
              <div
                className="flex items-center p-0.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 min-h-[44px]"
                role="group"
                aria-label="انتخاب جنسیت صدا"
              >
                <button
                  type="button"
                  onClick={() => {
                    setVoiceGender('FEMALE');
                    try {
                      localStorage.setItem('mehregan_agent_voice_gender', 'FEMALE');
                    } catch {
                      // ignore
                    }
                    if (isSpeaking || isSpeakingLoading) stopSpeech();
                  }}
                  className={`px-2.5 h-[36px] rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    voiceGender === 'FEMALE'
                      ? 'bg-teal-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  صدای زن
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setVoiceGender('MALE');
                    try {
                      localStorage.setItem('mehregan_agent_voice_gender', 'MALE');
                    } catch {
                      // ignore
                    }
                    if (isSpeaking || isSpeakingLoading) stopSpeech();
                  }}
                  className={`px-2.5 h-[36px] rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    voiceGender === 'MALE'
                      ? 'bg-teal-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  صدای مرد
                </button>
              </div>

              {isSpeaking || isSpeakingLoading ? (
                <button
                  type="button"
                  onClick={stopSpeech}
                  title="توقف پخش صوتی"
                  className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center border border-rose-300 dark:border-rose-700 bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 cursor-pointer transition-colors"
                >
                  <Square className="w-4 h-4 fill-current" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    const next = !speechEnabled;
                    setSpeechEnabled(next);
                    if (!next) stopSpeech();
                  }}
                  title={speechEnabled ? 'قطع پخش خودکار صوتی' : 'فعال کردن پخش خودکار صوتی'}
                  className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors"
                >
                  {speechEnabled ? (
                    <Volume2 className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                  ) : (
                    <VolumeX className="w-4 h-4 text-slate-400" />
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={toggleVoiceInput}
                title={isListening ? 'توقف ضبط صدا' : 'دستور صوتی'}
                className={`min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center border cursor-pointer transition-colors ${
                  isListening
                    ? 'bg-rose-600 border-rose-600 text-white'
                    : 'border-teal-300 dark:border-teal-700 bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 hover:bg-teal-100 dark:hover:bg-teal-900/60'
                }`}
              >
                {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>

              <button
                type="submit"
                disabled={isProcessing || !inputText.trim()}
                className="min-h-[44px] px-4 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-45 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
              >
                {isProcessing ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4 rotate-180" />
                )}
                <span>اجرا</span>
              </button>
            </div>
          </form>

          {voiceNotice && (
            <div className="rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/80 dark:bg-amber-950/30 px-3 py-2 text-[11px] font-medium text-amber-800 dark:text-amber-200 flex flex-wrap items-center justify-between gap-2 agent-anim-card">
              <span>{voiceNotice}</span>
              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowOfflineVoiceGuide((v) => !v)}
                  className="text-teal-700 dark:text-teal-300 font-black underline underline-offset-2 cursor-pointer"
                >
                  راهنمای صدای آفلاین
                </button>
                <button
                  type="button"
                  onClick={() => setVoiceNotice(null)}
                  className="text-amber-700 dark:text-amber-300 font-bold cursor-pointer"
                >
                  بستن
                </button>
              </div>
            </div>
          )}

          {showOfflineVoiceGuide && (
            <OfflineVoiceGuidePanel onClose={() => setShowOfflineVoiceGuide(false)} />
          )}

          {/* Suggested Prompts (Auto-ranked by usage) */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
            {rankedQuickPrompts.map(({ prompt, count }) => (
              <button
                key={prompt}
                type="button"
                onClick={() => void runCommand(prompt)}
                className={`shrink-0 px-3 py-2 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer whitespace-nowrap min-h-[36px] inline-flex items-center gap-1.5 ${
                  count > 0
                    ? 'border-teal-300 dark:border-teal-700/80 bg-teal-50/70 dark:bg-teal-950/40 text-teal-800 dark:text-teal-200 hover:border-teal-500'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 text-slate-700 dark:text-slate-300 hover:border-teal-400 dark:hover:border-teal-600 hover:text-teal-700 dark:hover:text-teal-300'
                }`}
                title={count > 0 ? `پرمصرف (${count.toLocaleString('fa-IR')} بار اجرا شده)` : undefined}
              >
                {count > 0 && <Star className="w-3 h-3 text-amber-500 fill-amber-400 shrink-0" />}
                <span>{prompt}</span>
              </button>
            ))}
          </div>

          {/* Staggered Animated Step Trace */}
          {(isProcessing || liveSteps.length > 0) && (
            <div className="rounded-2xl border border-slate-200 dark:border-teal-900/60 bg-slate-50/90 dark:bg-[#0b1b1f] p-3 sm:p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs font-extrabold text-slate-800 dark:text-teal-200">
                <span className="flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                  <span>مراحل اجرای دستور</span>
                </span>
                {liveSteps.length > 0 && !isProcessing && (
                  <button
                    type="button"
                    onClick={() => setLiveSteps([])}
                    className="text-[11px] font-bold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white cursor-pointer"
                  >
                    بستن
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                {liveSteps.map((step, i) => (
                  <div
                    key={`${activeEntry?.id || 'live'}_${step.id}`}
                    className={`rounded-xl p-2.5 border text-right agent-anim-card ${
                      step.status === 'DONE'
                        ? 'border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/70 dark:bg-emerald-950/30'
                        : step.status === 'RUNNING'
                        ? 'border-teal-400 dark:border-teal-500 bg-white dark:bg-slate-900'
                        : step.status === 'ERROR'
                        ? 'border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30'
                        : 'border-slate-200/80 dark:border-slate-800 bg-white/60 dark:bg-slate-900/30 opacity-65'
                    }`}
                    style={{ animationDelay: `${i * 55}ms` }}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[11px] font-extrabold text-slate-800 dark:text-slate-100 truncate">
                        {i + 1}. {step.labelFa}
                      </span>
                      {step.status === 'RUNNING' ? (
                        <Loader2 className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 animate-spin shrink-0" />
                      ) : step.status === 'DONE' ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      ) : step.status === 'ERROR' ? (
                        <AlertCircle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
                      ) : null}
                    </div>
                    {step.detailFa && (
                      <div className="text-[10px] text-slate-600 dark:text-slate-400 mt-1 truncate">
                        {step.detailFa}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Dynamic Animated Result Stage Beneath the Command Hub */}
      <div ref={resultAnchorRef} className="scroll-mt-4">
        {activeEntry ? (
          <section
            key={activeEntry.id}
            className="agent-anim-card rounded-3xl border border-slate-200 dark:border-teal-900/50 bg-white dark:bg-[#071316] p-4 sm:p-5 shadow-sm space-y-4 overflow-hidden"
          >
            {/* Result Header */}
            <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="space-y-1 min-w-0 flex-1">
                <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums flex-wrap">
                  <span>{activeEntry.timestamp}</span>
                  <span>·</span>
                  <span>{getPeriodLabelFa(activeEntry.periodKey)}</span>
                  <span>·</span>
                  <span className="font-bold text-teal-700 dark:text-teal-300">واحد: تومان</span>
                  {isSpeaking && <SpeakingEqualizer />}
                </div>
                <h3 className="font-heading text-base font-black text-slate-900 dark:text-white">
                  {activeEntry.query}
                </h3>
                {!(activeEntry.kind === 'PARTY_STATEMENT' && activeEntry.partyStatement) && (
                  <AnimatedSummaryText text={activeEntry.summaryText} animKey={activeEntry.id} />
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    isSpeaking || isSpeakingLoading
                      ? stopSpeech()
                      : void speakPersian(activeEntry.summaryText, true)
                  }
                  className="px-3.5 py-2 rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50/70 dark:bg-teal-950/50 text-xs font-bold text-teal-800 dark:text-teal-200 hover:bg-teal-100 dark:hover:bg-teal-900/60 cursor-pointer flex items-center gap-1.5 min-h-[40px]"
                >
                  {isSpeakingLoading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : isSpeaking ? (
                    <Square className="w-3 h-3 fill-current text-rose-500" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                  )}
                  <span>{isSpeaking ? 'توقف صدا' : isSpeakingLoading ? 'در حال تولید صدا' : 'پخش صوتی'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    stopSpeech();
                    setHistory([]);
                    setActiveEntryId(null);
                    setLiveSteps([]);
                  }}
                  className="min-w-[40px] min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer flex items-center justify-center"
                  title="پاک کردن نتایج"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* 0. EXECUTIVE REPORTS SUITE */}
            {activeEntry.kind === 'PROFIT_LOSS' && (
              <ProfitLossPanel
                foundationData={foundationData}
                currencyLabel={currencyLabel}
                toDisplayNum={toDisplayNum}
                fmtIrr={fmtIrr}
                initialFromJalali={activeEntry.dateFromJalali}
                initialToJalali={activeEntry.dateToJalali}
                initialLabelFa={activeEntry.dateLabelFa}
                renderAnimatedNumber={(val, opts) => (
                  <AnimatedNumber value={val} decimals={opts?.decimals} suffix={opts?.suffix} className={opts?.className} />
                )}
              />
            )}

            {(activeEntry.kind === 'INVENTORY_ALL' || activeEntry.kind === 'INVENTORY_ITEM') && (
              <InventoryReportPanel
                foundationData={foundationData}
                currencyLabel={currencyLabel}
                toDisplayNum={toDisplayNum}
                fmtIrr={fmtIrr}
                initialQuery={activeEntry.initialItemQuery}
                onInspectItemProfit={(id) => {
                  const it = foundationData?.items?.find((x) => x.id === id);
                  void runCommand(`سود کالا ${it?.titleFa || ''}`, 'ITEM_PROFIT');
                }}
                onInspectItemPurchases={(id) => {
                  const it = foundationData?.items?.find((x) => x.id === id);
                  void runCommand(`قیمت خرید ${it?.titleFa || ''}`, 'ITEM_PURCHASE_PRICES');
                }}
                renderAnimatedNumber={(val, opts) => (
                  <AnimatedNumber value={val} decimals={opts?.decimals} suffix={opts?.suffix} className={opts?.className} />
                )}
              />
            )}

            {activeEntry.kind === 'DEBTORS_CREDITORS' && (
              <DebtorsCreditorsPanel
                foundationData={foundationData}
                currencyLabel={currencyLabel}
                toDisplayNum={toDisplayNum}
                fmtIrr={fmtIrr}
                initialFilter={activeEntry.initialPartyFilter || 'ALL'}
                onOpenStatement={(p) => void runCommand(`حساب تفصیلی ${p.fullName}`, 'PARTY_STATEMENT')}
                onPartyAction={handlePartyAction}
                renderAnimatedNumber={(val, opts) => (
                  <AnimatedNumber value={val} decimals={opts?.decimals} suffix={opts?.suffix} className={opts?.className} />
                )}
              />
            )}

            {activeEntry.kind === 'ITEM_PARTY_PRICES' && (
              <ItemPartyPricesPanel
                foundationData={foundationData}
                currencyLabel={currencyLabel}
                toDisplayNum={toDisplayNum}
                fmtIrr={fmtIrr}
                initialItemId={activeEntry.initialItemId}
                initialPartyId={activeEntry.initialPartyId}
                renderAnimatedNumber={(val, opts) => (
                  <AnimatedNumber value={val} decimals={opts?.decimals} suffix={opts?.suffix} className={opts?.className} />
                )}
              />
            )}

            {activeEntry.kind === 'ITEM_PURCHASE_PRICES' && (
              <ItemPurchasePricesPanel
                foundationData={foundationData}
                currencyLabel={currencyLabel}
                toDisplayNum={toDisplayNum}
                fmtIrr={fmtIrr}
                initialItemId={activeEntry.initialItemId}
                renderAnimatedNumber={(val, opts) => (
                  <AnimatedNumber value={val} decimals={opts?.decimals} suffix={opts?.suffix} className={opts?.className} />
                )}
              />
            )}

            {activeEntry.kind === 'ITEM_PROFIT' && (
              <ItemProfitPanel
                foundationData={foundationData}
                currencyLabel={currencyLabel}
                toDisplayNum={toDisplayNum}
                fmtIrr={fmtIrr}
                initialItemId={activeEntry.initialItemId}
                renderAnimatedNumber={(val, opts) => (
                  <AnimatedNumber value={val} decimals={opts?.decimals} suffix={opts?.suffix} className={opts?.className} />
                )}
              />
            )}

            {activeEntry.kind === 'PENDING_CHEQUES' && (
              <PendingChequesPanel
                foundationData={foundationData}
                currencyLabel={currencyLabel}
                toDisplayNum={toDisplayNum}
                fmtIrr={fmtIrr}
                onOpenStatement={(p) => void runCommand(`حساب تفصیلی ${p.fullName}`, 'PARTY_STATEMENT')}
                onNavigateTreasury={() => onNavigateTab('TREASURY')}
                renderAnimatedNumber={(val, opts) => (
                  <AnimatedNumber value={val} decimals={opts?.decimals} suffix={opts?.suffix} className={opts?.className} />
                )}
              />
            )}

            {activeEntry.kind === 'ITEM_KARDEX' && (
              <ItemKardexPanel
                foundationData={foundationData}
                currencyLabel={currencyLabel}
                toDisplayNum={toDisplayNum}
                fmtIrr={fmtIrr}
                initialItemId={activeEntry.initialItemId}
                renderAnimatedNumber={(val, opts) => (
                  <AnimatedNumber value={val} decimals={opts?.decimals} suffix={opts?.suffix} className={opts?.className} />
                )}
              />
            )}

            {activeEntry.kind === 'MONTHLY_TREND' && (
              <MonthlyTrendPanel
                foundationData={foundationData}
                currencyLabel={currencyLabel}
                toDisplayNum={toDisplayNum}
                fmtIrr={fmtIrr}
                renderAnimatedNumber={(val, opts) => (
                  <AnimatedNumber value={val} decimals={opts?.decimals} suffix={opts?.suffix} className={opts?.className} />
                )}
              />
            )}

            {/* 0b. EXECUTIVE ADVISOR VIEWS */}
            {activeEntry.kind === 'FINANCIAL_HEALTH' && (
              <FinancialHealthCard
                health={computeFinancialHealth(activeEntry.snapshot)}
                onRunQuery={(q) => void runCommand(q)}
                onNavigateTab={onNavigateTab}
              />
            )}

            {activeEntry.kind === 'PERIOD_COMPARISON' && (() => {
              const cmp = computePeriodComparison(foundationData, activeEntry.periodKey);
              return (
                <PeriodComparisonCard
                  currentLabelFa={cmp.currentLabelFa}
                  previousLabelFa={cmp.previousLabelFa}
                  rows={cmp.rows}
                  currencyLabel={currencyLabel}
                  fmtIrr={fmtIrr}
                />
              );
            })()}

            {activeEntry.kind === 'CASHFLOW_FORECAST' && (
              <CashflowForecastCard
                forecast={computeCashflowForecast(foundationData)}
                currencyLabel={currencyLabel}
                toDisplayNum={toDisplayNum}
                fmtIrr={fmtIrr}
                renderAnimatedNumber={(val, opts) => (
                  <AnimatedNumber value={val} suffix={opts?.suffix} className={opts?.className} />
                )}
              />
            )}

            {/* 1. TOP PRODUCTS */}
            {activeEntry.kind === 'TOP_PRODUCTS' && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="agent-anim-card rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-4" style={{ animationDelay: '60ms' }}>
                    <div className="text-xs text-slate-500 dark:text-slate-400">تعداد کل واحدهای فروخته‌شده</div>
                    <div className="font-heading text-2xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
                      <AnimatedNumber value={activeEntry.snapshot.totalUnitsSold} />
                    </div>
                  </div>
                  <div className="agent-anim-card rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-4" style={{ animationDelay: '120ms' }}>
                    <div className="text-xs text-slate-500 dark:text-slate-400">تعداد فاکتورهای ثبت‌شده</div>
                    <div className="font-heading text-2xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
                      <AnimatedNumber value={activeEntry.snapshot.totalInvoicesCount} />
                    </div>
                  </div>
                  <div className="agent-anim-card rounded-2xl border border-teal-200 dark:border-teal-800/60 bg-teal-50/70 dark:bg-teal-950/35 p-4" style={{ animationDelay: '180ms' }}>
                    <div className="text-xs text-teal-800 dark:text-teal-300">پرفروش‌ترین کالا</div>
                    <div className="font-heading text-lg font-black text-teal-950 dark:text-teal-100 mt-1 truncate">
                      {activeEntry.snapshot.topProducts[0]?.titleFa || '—'}
                    </div>
                    {activeEntry.snapshot.topProducts[0] && (
                      <div className="text-[11px] text-teal-700 dark:text-teal-300/80 mt-0.5 tabular-nums">
                        <AnimatedNumber value={activeEntry.snapshot.topProducts[0].quantitySold} suffix={activeEntry.snapshot.topProducts[0].unitNameFa} />
                      </div>
                    )}
                  </div>
                </div>

                {activeEntry.snapshot.topProducts.length > 0 ? (
                  <div className="agent-anim-card rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 p-4 space-y-3" style={{ animationDelay: '220ms' }}>
                    <div className="text-xs font-extrabold text-slate-800 dark:text-slate-200">
                      مقایسه ۶ کالای پرفروش (بر اساس تعداد)
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 items-end min-h-[190px] pt-4">
                      {(() => {
                        const maxQty = Math.max(
                          1,
                          ...activeEntry.snapshot.topProducts.map((p) => p.quantitySold)
                        );
                        return activeEntry.snapshot.topProducts.map((p, idx) => {
                          const hPct = Math.max(14, Math.round((p.quantitySold / maxQty) * 100));
                          return (
                            <div key={p.itemId + p.titleFa} className="flex flex-col items-center gap-2">
                              <div className="text-xs font-black text-teal-700 dark:text-teal-300 tabular-nums">
                                <AnimatedNumber value={p.quantitySold} />
                              </div>
                              <div className="w-full h-32 rounded-xl bg-slate-200/70 dark:bg-slate-800/70 flex items-end overflow-hidden p-1">
                                <div
                                  className="w-full rounded-lg bg-gradient-to-t from-teal-600 to-emerald-400 dark:from-teal-600 dark:to-teal-300 agent-anim-bar-y"
                                  style={{ height: `${hPct}%`, animationDelay: `${160 + idx * 80}ms` }}
                                />
                              </div>
                              <div className="text-[11px] font-bold text-slate-700 dark:text-slate-300 text-center line-clamp-2 min-h-[30px]">
                                {p.titleFa}
                              </div>
                            </div>
                          );
                        });
                      })()}
                    </div>
                  </div>
                ) : (
                  <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400 border border-dashed border-slate-300 dark:border-slate-700 rounded-2xl">
                    در بازه انتخاب‌شده فاکتور فروشی ثبت نشده است.
                  </div>
                )}
              </div>
            )}

            {/* 2. PROFIT & MARGIN TABLE */}
            {activeEntry.kind === 'PROFIT_MARGIN' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="agent-anim-card rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-4" style={{ animationDelay: '60ms' }}>
                    <div className="text-xs text-slate-500 dark:text-slate-400">درآمد کل فروش</div>
                    <div className="font-heading text-xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
                      <AnimatedNumber value={toDisplayNum(activeEntry.snapshot.totalRevenueIrr)} suffix={currencyLabel} />
                    </div>
                  </div>
                  <div className="agent-anim-card rounded-2xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/70 dark:bg-emerald-950/30 p-4" style={{ animationDelay: '120ms' }}>
                    <div className="text-xs text-emerald-800 dark:text-emerald-300">سود ناخالص کل</div>
                    <div className="font-heading text-xl font-black text-emerald-800 dark:text-emerald-200 mt-1 tabular-nums">
                      <AnimatedNumber value={toDisplayNum(activeEntry.snapshot.totalGrossProfitIrr)} suffix={currencyLabel} />
                    </div>
                  </div>
                  <div className="agent-anim-card rounded-2xl border border-teal-200 dark:border-teal-800/60 bg-teal-50/70 dark:bg-teal-950/30 p-4" style={{ animationDelay: '180ms' }}>
                    <div className="text-xs text-teal-800 dark:text-teal-300">حاشیه سود ناخالص</div>
                    <div className="font-heading text-xl font-black text-teal-800 dark:text-teal-200 mt-1 tabular-nums">
                      <AnimatedNumber value={activeEntry.snapshot.overallGrossMarginPct} decimals={1} suffix="٪" />
                    </div>
                  </div>
                </div>

                <div className="agent-anim-card overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800" style={{ animationDelay: '220ms' }}>
                  <table className="w-full text-xs text-right tabular-nums">
                    <thead className="bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        <th className="p-3 font-extrabold">کالا</th>
                        <th className="p-3 font-extrabold text-center">تعداد</th>
                        <th className="p-3 font-extrabold">فروش ({currencyLabel})</th>
                        <th className="p-3 font-extrabold">بهای تمام‌شده</th>
                        <th className="p-3 font-extrabold">سود ناخالص</th>
                        <th className="p-3 font-extrabold text-center">حاشیه سود</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                      {activeEntry.snapshot.topProducts.map((p) => (
                        <tr key={p.itemId + p.titleFa} className="hover:bg-slate-50 dark:hover:bg-slate-900/40">
                          <td className="p-3 font-bold text-slate-900 dark:text-slate-100">{p.titleFa}</td>
                          <td className="p-3 text-center text-slate-600 dark:text-slate-400">
                            {p.quantitySold.toLocaleString('fa-IR')} {p.unitNameFa}
                          </td>
                          <td className="p-3 font-bold text-slate-800 dark:text-slate-200">{fmtIrr(p.revenueIrr)}</td>
                          <td className="p-3 text-slate-600 dark:text-slate-400">{fmtIrr(p.cogsIrr)}</td>
                          <td className="p-3 font-black text-emerald-700 dark:text-emerald-400">
                            {fmtIrr(p.grossProfitIrr)}
                          </td>
                          <td className="p-3 text-center font-bold text-teal-700 dark:text-teal-300">
                            {p.grossMarginPct.toLocaleString('fa-IR', { maximumFractionDigits: 1 })}٪
                          </td>
                        </tr>
                      ))}
                      {activeEntry.snapshot.topProducts.length === 0 && (
                        <tr>
                          <td colSpan={6} className="p-6 text-center text-slate-500">
                            داده فروشی برای نمایش سود در این بازه وجود ندارد.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* 3. SALES SUMMARY */}
            {activeEntry.kind === 'SALES_SUMMARY' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="agent-anim-card rounded-2xl border border-teal-200 dark:border-teal-800/60 bg-teal-50/70 dark:bg-teal-950/35 p-4" style={{ animationDelay: '50ms' }}>
                    <div className="text-[11px] text-teal-800 dark:text-teal-300">فروش کل</div>
                    <div className="font-heading text-lg font-black text-teal-950 dark:text-teal-100 mt-1 tabular-nums">
                      <AnimatedNumber value={toDisplayNum(activeEntry.snapshot.totalRevenueIrr)} suffix={currencyLabel} />
                    </div>
                  </div>
                  <div className="agent-anim-card rounded-2xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/70 dark:bg-emerald-950/30 p-4" style={{ animationDelay: '100ms' }}>
                    <div className="text-[11px] text-emerald-800 dark:text-emerald-300">مبلغ وصول‌شده</div>
                    <div className="font-heading text-lg font-black text-emerald-800 dark:text-emerald-200 mt-1 tabular-nums">
                      <AnimatedNumber value={toDisplayNum(activeEntry.snapshot.totalCollectedIrr)} suffix={currencyLabel} />
                    </div>
                  </div>
                  <div className="agent-anim-card rounded-2xl border border-rose-200 dark:border-rose-800/60 bg-rose-50/70 dark:bg-rose-950/30 p-4" style={{ animationDelay: '150ms' }}>
                    <div className="text-[11px] text-rose-800 dark:text-rose-300">مانده نسیه</div>
                    <div className="font-heading text-lg font-black text-rose-800 dark:text-rose-200 mt-1 tabular-nums">
                      <AnimatedNumber value={toDisplayNum(activeEntry.snapshot.totalRemainingCreditIrr)} suffix={currencyLabel} />
                    </div>
                  </div>
                  <div className="agent-anim-card rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-4" style={{ animationDelay: '200ms' }}>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">میانگین هر فاکتور</div>
                    <div className="font-heading text-lg font-black text-slate-900 dark:text-white mt-1 tabular-nums">
                      <AnimatedNumber value={toDisplayNum(activeEntry.snapshot.averageInvoiceValueIrr)} suffix={currencyLabel} />
                    </div>
                  </div>
                </div>

                {/* Animated Collection Progress Bar */}
                <div className="agent-anim-card rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 p-4 space-y-2" style={{ animationDelay: '240ms' }}>
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-slate-700 dark:text-slate-300">نرخ وصول نقدی فروش دوره</span>
                    <span className="text-teal-700 dark:text-teal-300 tabular-nums">
                      <AnimatedNumber value={activeEntry.snapshot.overallCollectionRatePct} decimals={1} suffix="٪" />
                    </span>
                  </div>
                  <div className="w-full h-3 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-l from-teal-500 to-emerald-400 agent-anim-bar-x"
                      style={{
                        width: `${Math.min(100, Math.max(2, activeEntry.snapshot.overallCollectionRatePct))}%`,
                      }}
                    />
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    تعداد کل فاکتور: {activeEntry.snapshot.totalInvoicesCount.toLocaleString('fa-IR')} · مجموع تخفیف‌ها:{' '}
                    {fmtIrr(activeEntry.snapshot.totalDiscountIrr)} {currencyLabel}
                  </div>
                </div>
              </div>
            )}

            {/* 4. TOP SALESPERSON */}
            {activeEntry.kind === 'TOP_SALESPERSON' && (
              <div className="space-y-4">
                {activeEntry.snapshot.topSalesperson && (
                  <div className="agent-anim-card rounded-2xl border border-teal-200 dark:border-teal-800/70 bg-teal-50/70 dark:bg-teal-950/35 p-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-bold text-teal-700 dark:text-teal-300">
                        برترین کارشناس / فروشنده در {activeEntry.snapshot.periodLabelFa}
                      </div>
                      <div className="font-heading text-xl font-black text-slate-900 dark:text-white mt-1">
                        {activeEntry.snapshot.topSalesperson.fullName}
                      </div>
                      <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 tabular-nums">
                        {activeEntry.snapshot.topSalesperson.invoiceCount.toLocaleString('fa-IR')} فاکتور · نرخ وصولی{' '}
                        {activeEntry.snapshot.topSalesperson.collectionRatePct.toLocaleString('fa-IR', {
                          maximumFractionDigits: 0,
                        })}٪
                      </div>
                    </div>
                    <div className="text-left">
                      <div className="text-xs text-slate-500 dark:text-slate-400">جمع فروش</div>
                      <div className="font-heading text-2xl font-black text-teal-800 dark:text-teal-200 tabular-nums">
                        <AnimatedNumber value={toDisplayNum(activeEntry.snapshot.topSalesperson.totalSalesIrr)} suffix={currencyLabel} />
                      </div>
                    </div>
                  </div>
                )}

                <div className="agent-anim-card space-y-2.5" style={{ animationDelay: '120ms' }}>
                  {(() => {
                    const maxSales = Math.max(
                      1,
                      ...activeEntry.snapshot.salespeople.map((s) => s.totalSalesIrr)
                    );
                    return activeEntry.snapshot.salespeople.map((sp, idx) => (
                      <div
                        key={sp.userId}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/45 p-3 space-y-1.5"
                      >
                        <div className="flex items-center justify-between text-xs gap-2">
                          <span className="font-extrabold text-slate-900 dark:text-slate-100">
                            {idx + 1}. {sp.fullName}{' '}
                            <span className="font-normal text-slate-500 dark:text-slate-400">
                              ({sp.invoiceCount.toLocaleString('fa-IR')} فاکتور)
                            </span>
                          </span>
                          <span className="font-black text-teal-700 dark:text-teal-300 tabular-nums">
                            {fmtIrr(sp.totalSalesIrr)} {currencyLabel}
                          </span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-l from-teal-600 to-emerald-400 agent-anim-bar-x"
                            style={{
                              width: `${Math.max(4, Math.round((sp.totalSalesIrr / maxSales) * 100))}%`,
                              animationDelay: `${120 + idx * 70}ms`,
                            }}
                          />
                        </div>
                      </div>
                    ));
                  })()}
                </div>
              </div>
            )}

            {/* 5. TOP CUSTOMERS */}
            {activeEntry.kind === 'TOP_CUSTOMERS' && (
              <div className="space-y-3">
                {activeEntry.snapshot.topCustomers.length > 0 ? (
                  <div className="space-y-2.5">
                    {(() => {
                      const maxVal = Math.max(
                        1,
                        ...activeEntry.snapshot.topCustomers.map((c) => c.totalSalesIrr)
                      );
                      return activeEntry.snapshot.topCustomers.map((cust, idx) => (
                        <button
                          key={cust.customerId + cust.customerTitleFa}
                          type="button"
                          onClick={() => void runCommand(`حساب تفصیلی ${cust.customerTitleFa}`, 'PARTY_STATEMENT')}
                          className="w-full text-right agent-anim-card rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/45 hover:border-teal-400 dark:hover:border-teal-600 p-3 space-y-1.5 transition-colors cursor-pointer"
                          style={{ animationDelay: `${idx * 55}ms` }}
                          title="کلیک برای مشاهده حساب تفصیلی کامل"
                        >
                          <div className="flex items-center justify-between text-xs gap-2">
                            <span className="font-bold text-slate-900 dark:text-slate-100">
                              {idx + 1}. {cust.customerTitleFa}{' '}
                              <span className="font-normal text-slate-500">
                                ({cust.invoiceCount.toLocaleString('fa-IR')} فاکتور)
                              </span>
                            </span>
                            <span className="font-black text-emerald-700 dark:text-emerald-400 tabular-nums">
                              {fmtIrr(cust.totalSalesIrr)} {currencyLabel}
                            </span>
                          </div>
                          <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-gradient-to-l from-emerald-500 to-teal-400 agent-anim-bar-x"
                              style={{
                                width: `${Math.max(4, Math.round((cust.totalSalesIrr / maxVal) * 100))}%`,
                                animationDelay: `${100 + idx * 60}ms`,
                              }}
                            />
                          </div>
                        </button>
                      ));
                    })()}
                  </div>
                ) : (
                  <div className="p-6 text-center text-xs text-slate-500 border border-dashed border-slate-300 dark:border-slate-700 rounded-2xl">
                    در این بازه فاکتور فروشی ثبت نشده است.
                  </div>
                )}
              </div>
            )}

            {/* 6. DEBTORS */}
            {activeEntry.kind === 'DEBTORS' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="agent-anim-card rounded-2xl border border-rose-200 dark:border-rose-800/60 bg-rose-50/70 dark:bg-rose-950/30 p-4">
                    <div className="text-xs text-rose-800 dark:text-rose-300">جمع مطالبات از بدهکاران</div>
                    <div className="font-heading text-2xl font-black text-rose-800 dark:text-rose-200 mt-1 tabular-nums">
                      <AnimatedNumber value={toDisplayNum(activeEntry.snapshot.totalReceivablesFromPartiesIrr)} suffix={currencyLabel} />
                    </div>
                  </div>
                  <div className="agent-anim-card rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-4" style={{ animationDelay: '70ms' }}>
                    <div className="text-xs text-slate-500 dark:text-slate-400">تعداد طرف حساب بدهکار</div>
                    <div className="font-heading text-2xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
                      <AnimatedNumber value={activeEntry.snapshot.debtors.length} suffix="نفر" />
                    </div>
                  </div>
                </div>

                {activeEntry.snapshot.debtors.length > 0 ? (
                  <div className="agent-anim-card overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800" style={{ animationDelay: '130ms' }}>
                    <table className="w-full text-xs text-right tabular-nums">
                      <thead className="bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                        <tr>
                          <th className="p-3 font-extrabold">نام طرف حساب</th>
                          <th className="p-3 font-extrabold">شماره تماس</th>
                          <th className="p-3 font-extrabold">آخرین تراکنش</th>
                          <th className="p-3 font-extrabold">مبلغ بدهی ({currencyLabel})</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                        {activeEntry.snapshot.debtors.slice(0, 12).map((d) => (
                          <tr
                            key={d.partyId}
                            onClick={() => void runCommand(`حساب تفصیلی ${d.fullName}`, 'PARTY_STATEMENT')}
                            className="hover:bg-teal-50/70 dark:hover:bg-teal-950/35 cursor-pointer transition-colors"
                            title="کلیک برای باز کردن حساب تفصیلی کامل"
                          >
                            <td className="p-3 font-bold text-teal-800 dark:text-teal-300 underline decoration-teal-400/50 underline-offset-4">
                              {d.fullName}
                            </td>
                            <td className="p-3 text-slate-600 dark:text-slate-400" dir="ltr">{d.mobile || '—'}</td>
                            <td className="p-3 text-slate-600 dark:text-slate-400">{d.lastTransactionDateJalali || '—'}</td>
                            <td className="p-3 font-black text-rose-700 dark:text-rose-400">{fmtIrr(d.debtAmountIrr)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="p-6 text-center text-xs text-emerald-700 dark:text-emerald-300 border border-dashed border-emerald-300 dark:border-emerald-800 rounded-2xl">
                    هیچ طرف حساب بدهکاری ثبت نشده است.
                  </div>
                )}
              </div>
            )}

            {/* 7. LOW STOCK */}
            {activeEntry.kind === 'LOW_STOCK' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="agent-anim-card rounded-2xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-950/30 p-4">
                    <div className="text-xs text-amber-800 dark:text-amber-300">کالاهای در نقطه هشدار</div>
                    <div className="font-heading text-2xl font-black text-amber-900 dark:text-amber-200 mt-1 tabular-nums">
                      <AnimatedNumber value={activeEntry.snapshot.lowStockItems.length} suffix="کالا" />
                    </div>
                  </div>
                  <div className="agent-anim-card rounded-2xl border border-rose-200 dark:border-rose-800/60 bg-rose-50/70 dark:bg-rose-950/30 p-4" style={{ animationDelay: '70ms' }}>
                    <div className="text-xs text-rose-800 dark:text-rose-300">کالاهای کاملاً ناموجود</div>
                    <div className="font-heading text-2xl font-black text-rose-800 dark:text-rose-200 mt-1 tabular-nums">
                      <AnimatedNumber value={activeEntry.snapshot.outOfStockCount} suffix="کالا" />
                    </div>
                  </div>
                </div>
                {activeEntry.snapshot.lowStockItems.length > 0 ? (
                  <div className="agent-anim-card overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800" style={{ animationDelay: '130ms' }}>
                    <table className="w-full text-xs text-right tabular-nums">
                      <thead className="bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                        <tr>
                          <th className="p-3 font-extrabold">کالا</th>
                          <th className="p-3 font-extrabold text-center">موجودی فعلی</th>
                          <th className="p-3 font-extrabold text-center">حداقل مجاز</th>
                          <th className="p-3 font-extrabold text-center">وضعیت</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                        {activeEntry.snapshot.lowStockItems.slice(0, 12).map((item) => (
                          <tr key={item.itemId}>
                            <td className="p-3 font-bold text-slate-900 dark:text-slate-100">{item.titleFa}</td>
                            <td className="p-3 text-center font-black">
                              {item.currentStock.toLocaleString('fa-IR')} {item.unitNameFa}
                            </td>
                            <td className="p-3 text-center text-slate-500">
                              {item.minStockAlert.toLocaleString('fa-IR')}
                            </td>
                            <td className="p-3 text-center">
                              <span
                                className={`inline-block px-2 py-0.5 rounded-lg text-[10px] font-bold ${
                                  item.isOutOfStock
                                    ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                                    : 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                                }`}
                              >
                                {item.isOutOfStock ? 'ناموجود' : 'موجودی کم'}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="p-6 text-center text-xs text-emerald-700 dark:text-emerald-300 border border-dashed border-emerald-300 dark:border-emerald-800 rounded-2xl">
                    موجودی تمام کالاها در وضعیت مناسب قرار دارد.
                  </div>
                )}
              </div>
            )}

            {/* 8. CHEQUES SUMMARY */}
            {activeEntry.kind === 'CHEQUES_SUMMARY' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="agent-anim-card rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-3.5">
                    <div className="text-[11px] text-slate-500">چک در صندوق ({activeEntry.snapshot.chequeSummary.inHandCount.toLocaleString('fa-IR')})</div>
                    <div className="font-heading text-base font-black text-slate-900 dark:text-white mt-1 tabular-nums">
                      <AnimatedNumber value={toDisplayNum(activeEntry.snapshot.chequeSummary.inHandValueIrr)} suffix={currencyLabel} />
                    </div>
                  </div>
                  <div className="agent-anim-card rounded-2xl border border-sky-200 dark:border-sky-800/60 bg-sky-50/70 dark:bg-sky-950/30 p-3.5" style={{ animationDelay: '60ms' }}>
                    <div className="text-[11px] text-sky-800 dark:text-sky-300">سررسید ۳۰ روز آینده ({activeEntry.snapshot.chequeSummary.upcomingDueCount.toLocaleString('fa-IR')})</div>
                    <div className="font-heading text-base font-black text-sky-900 dark:text-sky-200 mt-1 tabular-nums">
                      <AnimatedNumber value={toDisplayNum(activeEntry.snapshot.chequeSummary.upcomingDueValueIrr)} suffix={currencyLabel} />
                    </div>
                  </div>
                  <div className="agent-anim-card rounded-2xl border border-rose-200 dark:border-rose-800/60 bg-rose-50/70 dark:bg-rose-950/30 p-3.5" style={{ animationDelay: '120ms' }}>
                    <div className="text-[11px] text-rose-800 dark:text-rose-300">چک برگشتی ({activeEntry.snapshot.chequeSummary.bouncedCount.toLocaleString('fa-IR')})</div>
                    <div className="font-heading text-base font-black text-rose-800 dark:text-rose-200 mt-1 tabular-nums">
                      <AnimatedNumber value={toDisplayNum(activeEntry.snapshot.chequeSummary.bouncedValueIrr)} suffix={currencyLabel} />
                    </div>
                  </div>
                  <div className="agent-anim-card rounded-2xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/70 dark:bg-emerald-950/30 p-3.5" style={{ animationDelay: '180ms' }}>
                    <div className="text-[11px] text-emerald-800 dark:text-emerald-300">پاس‌شده</div>
                    <div className="font-heading text-base font-black text-emerald-800 dark:text-emerald-200 mt-1 tabular-nums">
                      <AnimatedNumber value={activeEntry.snapshot.chequeSummary.clearedCount} suffix="فقره" />
                    </div>
                  </div>
                </div>

                {activeEntry.snapshot.chequeSummary.upcomingItems.length > 0 && (
                  <div className="agent-anim-card overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800" style={{ animationDelay: '220ms' }}>
                    <table className="w-full text-xs text-right tabular-nums">
                      <thead className="bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                        <tr>
                          <th className="p-3 font-extrabold">شماره چک</th>
                          <th className="p-3 font-extrabold">طرف حساب</th>
                          <th className="p-3 font-extrabold text-center">سررسید</th>
                          <th className="p-3 font-extrabold">مبلغ ({currencyLabel})</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                        {activeEntry.snapshot.chequeSummary.upcomingItems.map((c) => (
                          <tr
                            key={c.id}
                            onClick={() =>
                              c.partyNameFa &&
                              void runCommand(`حساب تفصیلی ${c.partyNameFa}`, 'PARTY_STATEMENT')
                            }
                            className="hover:bg-teal-50/70 dark:hover:bg-teal-950/35 cursor-pointer transition-colors"
                            title="کلیک برای مشاهده حساب تفصیلی طرف حساب"
                          >
                            <td className="p-3 font-mono font-bold">{c.chequeNumber}</td>
                            <td className="p-3 font-bold text-teal-800 dark:text-teal-300 underline decoration-teal-400/50 underline-offset-4">
                              {c.partyNameFa}
                            </td>
                            <td className="p-3 text-center">{c.dueDateJalali}</td>
                            <td className="p-3 font-black text-teal-700 dark:text-teal-300">{fmtIrr(c.amountIrr)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* 9. LOANS SUMMARY */}
            {activeEntry.kind === 'LOANS_SUMMARY' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="agent-anim-card rounded-2xl border border-teal-200 dark:border-teal-800/60 bg-teal-50/70 dark:bg-teal-950/35 p-4">
                    <div className="text-xs text-teal-800 dark:text-teal-300">مانده بازپرداخت وام‌ها</div>
                    <div className="font-heading text-xl font-black text-teal-950 dark:text-teal-100 mt-1 tabular-nums">
                      <AnimatedNumber value={toDisplayNum(activeEntry.snapshot.loanSummary.totalRemainingRepaymentIrr)} suffix={currencyLabel} />
                    </div>
                  </div>
                  <div className="agent-anim-card rounded-2xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-950/30 p-4" style={{ animationDelay: '70ms' }}>
                    <div className="text-xs text-amber-800 dark:text-amber-300">اقساط معوق / سررسیدگذشته</div>
                    <div className="font-heading text-xl font-black text-amber-900 dark:text-amber-200 mt-1 tabular-nums">
                      <AnimatedNumber value={activeEntry.snapshot.loanSummary.overdueInstallmentsCount} suffix="قسط" />
                    </div>
                  </div>
                  <div className="agent-anim-card rounded-2xl border border-rose-200 dark:border-rose-800/60 bg-rose-50/70 dark:bg-rose-950/30 p-4" style={{ animationDelay: '140ms' }}>
                    <div className="text-xs text-rose-800 dark:text-rose-300">جمع جریمه دیرکرد پرداختی</div>
                    <div className="font-heading text-xl font-black text-rose-800 dark:text-rose-200 mt-1 tabular-nums">
                      <AnimatedNumber value={toDisplayNum(activeEntry.snapshot.loanSummary.totalPenaltyPaidIrr)} suffix={currencyLabel} />
                    </div>
                  </div>
                </div>
                {activeEntry.snapshot.loanSummary.loans.length > 0 && (
                  <div className="agent-anim-card overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800" style={{ animationDelay: '190ms' }}>
                    <table className="w-full text-xs text-right tabular-nums">
                      <thead className="bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                        <tr>
                          <th className="p-3 font-extrabold">عنوان وام</th>
                          <th className="p-3 font-extrabold">بانک / وام‌دهنده</th>
                          <th className="p-3 font-extrabold text-center">سررسید بعدی</th>
                          <th className="p-3 font-extrabold">مانده ({currencyLabel})</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                        {activeEntry.snapshot.loanSummary.loans.map((l) => (
                          <tr key={l.id}>
                            <td className="p-3 font-bold text-slate-900 dark:text-slate-100">{l.titleFa}</td>
                            <td className="p-3 text-slate-600 dark:text-slate-400">{l.lenderNameFa}</td>
                            <td className="p-3 text-center">{l.nextDueDateJalali || '—'}</td>
                            <td className="p-3 font-black text-teal-700 dark:text-teal-300">{fmtIrr(l.remainingIrr)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* 10. EXPENSES & NET OPERATING PROFIT */}
            {activeEntry.kind === 'EXPENSES_SUMMARY' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="agent-anim-card rounded-2xl border border-rose-200 dark:border-rose-800/60 bg-rose-50/70 dark:bg-rose-950/30 p-4">
                    <div className="text-xs text-rose-800 dark:text-rose-300">جمع هزینه‌ها</div>
                    <div className="font-heading text-xl font-black text-rose-800 dark:text-rose-200 mt-1 tabular-nums">
                      <AnimatedNumber value={toDisplayNum(activeEntry.snapshot.expenseSummary.totalExpensesIrr)} suffix={currencyLabel} />
                    </div>
                  </div>
                  <div className="agent-anim-card rounded-2xl border border-sky-200 dark:border-sky-800/60 bg-sky-50/70 dark:bg-sky-950/30 p-4" style={{ animationDelay: '70ms' }}>
                    <div className="text-xs text-sky-800 dark:text-sky-300">سایر درآمدها</div>
                    <div className="font-heading text-xl font-black text-sky-900 dark:text-sky-200 mt-1 tabular-nums">
                      <AnimatedNumber value={toDisplayNum(activeEntry.snapshot.expenseSummary.totalOtherIncomesIrr)} suffix={currencyLabel} />
                    </div>
                  </div>
                  <div className="agent-anim-card rounded-2xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/70 dark:bg-emerald-950/30 p-4" style={{ animationDelay: '140ms' }}>
                    <div className="text-xs text-emerald-800 dark:text-emerald-300">سود خالص عملیاتی دوره</div>
                    <div className="font-heading text-xl font-black text-emerald-800 dark:text-emerald-200 mt-1 tabular-nums">
                      <AnimatedNumber value={toDisplayNum(activeEntry.snapshot.expenseSummary.netOperatingProfitIrr)} suffix={currencyLabel} />
                    </div>
                  </div>
                </div>
                {activeEntry.snapshot.expenseSummary.topCategories.length > 0 && (
                  <div className="agent-anim-card rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 p-4 space-y-2.5" style={{ animationDelay: '180ms' }}>
                    <div className="text-xs font-extrabold text-slate-800 dark:text-slate-200">
                      پرهزینه‌ترین سرفصل‌های دوره
                    </div>
                    {(() => {
                      const maxAmt = Math.max(
                        1,
                        ...activeEntry.snapshot.expenseSummary.topCategories.map((c) => c.amountIrr)
                      );
                      return activeEntry.snapshot.expenseSummary.topCategories.map((cat, idx) => (
                        <div key={cat.categoryFa} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-bold text-slate-800 dark:text-slate-200">{cat.categoryFa}</span>
                            <span className="font-black text-rose-700 dark:text-rose-400 tabular-nums">
                              {fmtIrr(cat.amountIrr)} {currencyLabel}
                            </span>
                          </div>
                          <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-gradient-to-l from-rose-500 to-amber-400 agent-anim-bar-x"
                              style={{
                                width: `${Math.max(4, Math.round((cat.amountIrr / maxAmt) * 100))}%`,
                                animationDelay: `${160 + idx * 65}ms`,
                              }}
                            />
                          </div>
                        </div>
                      ));
                    })()}
                  </div>
                )}
              </div>
            )}

            {/* 11. LOST SALES / UNCONVERTED PROFORMAS */}
            {activeEntry.kind === 'LOST_SALES' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="agent-anim-card rounded-2xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-950/30 p-4">
                    <div className="text-xs text-amber-800 dark:text-amber-300">بیشترین فروش از دست‌رفته (پیش‌فاکتور باز)</div>
                    <div className="font-heading text-xl font-black text-slate-900 dark:text-white mt-1">
                      {activeEntry.snapshot.topMissedSalesperson?.fullName || 'موردی ثبت نشده'}
                    </div>
                  </div>
                  <div className="agent-anim-card rounded-2xl border border-rose-200 dark:border-rose-800/60 bg-rose-50/70 dark:bg-rose-950/30 p-4" style={{ animationDelay: '70ms' }}>
                    <div className="text-xs text-rose-800 dark:text-rose-300">ارزش کل فرصت‌های از دست‌رفته</div>
                    <div className="font-heading text-xl font-black text-rose-800 dark:text-rose-200 mt-1 tabular-nums">
                      <AnimatedNumber value={toDisplayNum(activeEntry.snapshot.unconvertedProformasValueIrr)} suffix={currencyLabel} /> ·{' '}
                      {activeEntry.snapshot.unconvertedProformasCount.toLocaleString('fa-IR')} مورد
                    </div>
                  </div>
                </div>
                <div className="agent-anim-card overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800" style={{ animationDelay: '130ms' }}>
                  <table className="w-full text-xs text-right tabular-nums">
                    <thead className="bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        <th className="p-3 font-extrabold">کارشناس / کاربر</th>
                        <th className="p-3 font-extrabold text-center">پیش‌فاکتور تبدیل‌نشده</th>
                        <th className="p-3 font-extrabold">ارزش ({currencyLabel})</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                      {activeEntry.snapshot.salespeople
                        .filter((s) => s.unconvertedProformaCount > 0)
                        .sort((a, b) => b.unconvertedProformaValueIrr - a.unconvertedProformaValueIrr)
                        .map((sp) => (
                          <tr key={sp.userId}>
                            <td className="p-3 font-bold text-slate-900 dark:text-slate-100">{sp.fullName}</td>
                            <td className="p-3 text-center font-bold">{sp.unconvertedProformaCount.toLocaleString('fa-IR')}</td>
                            <td className="p-3 font-black text-rose-700 dark:text-rose-400">
                              {fmtIrr(sp.unconvertedProformaValueIrr)}
                            </td>
                          </tr>
                        ))}
                      {activeEntry.snapshot.unconvertedProformasCount === 0 && (
                        <tr>
                          <td colSpan={3} className="p-6 text-center text-slate-500">
                            در این بازه پیش‌فاکتور تبدیل‌نشده‌ای وجود ندارد.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* 12. SCENARIO SIMULATION */}
            {activeEntry.kind === 'SCENARIO_SIMULATION' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="agent-anim-card rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-3.5">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">فروش بالقوه</div>
                    <div className="font-heading text-lg font-black text-slate-900 dark:text-white mt-1 tabular-nums">
                      <AnimatedNumber value={toDisplayNum(activeEntry.snapshot.scenario.potentialRevenueIrr)} suffix={currencyLabel} />
                    </div>
                  </div>
                  <div className="agent-anim-card rounded-2xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/70 dark:bg-emerald-950/30 p-3.5" style={{ animationDelay: '60ms' }}>
                    <div className="text-[11px] text-emerald-800 dark:text-emerald-300">سود ناخالص برآوردی</div>
                    <div className="font-heading text-lg font-black text-emerald-800 dark:text-emerald-200 mt-1 tabular-nums">
                      <AnimatedNumber value={toDisplayNum(activeEntry.snapshot.scenario.projectedGrossProfitIrr)} suffix={currencyLabel} />
                    </div>
                  </div>
                  <div className="agent-anim-card rounded-2xl border border-teal-200 dark:border-teal-800/60 bg-teal-50/70 dark:bg-teal-950/30 p-3.5" style={{ animationDelay: '120ms' }}>
                    <div className="text-[11px] text-teal-800 dark:text-teal-300">ورودی نقد برآوردی</div>
                    <div className="font-heading text-lg font-black text-teal-800 dark:text-teal-200 mt-1 tabular-nums">
                      <AnimatedNumber value={toDisplayNum(activeEntry.snapshot.scenario.projectedCashInflowIrr)} suffix={currencyLabel} />
                    </div>
                  </div>
                  <div className="agent-anim-card rounded-2xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-950/30 p-3.5" style={{ animationDelay: '180ms' }}>
                    <div className="text-[11px] text-amber-800 dark:text-amber-300">مطالبات احتمالی</div>
                    <div className="font-heading text-lg font-black text-amber-800 dark:text-amber-200 mt-1 tabular-nums">
                      <AnimatedNumber value={toDisplayNum(activeEntry.snapshot.scenario.projectedReceivablesIrr)} suffix={currencyLabel} />
                    </div>
                  </div>
                </div>

                {activeEntry.snapshot.scenario.rows.length > 0 && (
                  <div className="agent-anim-card overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800" style={{ animationDelay: '210ms' }}>
                    <table className="w-full text-xs text-right tabular-nums">
                      <thead className="bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                        <tr>
                          <th className="p-3 font-extrabold">کالا</th>
                          <th className="p-3 font-extrabold text-center">تعداد فرصت</th>
                          <th className="p-3 font-extrabold">فروش بالقوه ({currencyLabel})</th>
                          <th className="p-3 font-extrabold text-center">نرخ وصول واقعی</th>
                          <th className="p-3 font-extrabold text-center">حاشیه سود</th>
                          <th className="p-3 font-extrabold">سود برآوردی</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                        {activeEntry.snapshot.scenario.rows.map((r) => (
                          <tr key={r.titleFa}>
                            <td className="p-3 font-bold text-slate-900 dark:text-slate-100">{r.titleFa}</td>
                            <td className="p-3 text-center">{r.missedCount.toLocaleString('fa-IR')}</td>
                            <td className="p-3 font-bold">{fmtIrr(r.potentialSalesIrr)}</td>
                            <td className="p-3 text-center">
                              {r.actualCollectionRatePct.toLocaleString('fa-IR', { maximumFractionDigits: 0 })}٪
                            </td>
                            <td className="p-3 text-center">
                              {r.grossMarginPct.toLocaleString('fa-IR', { maximumFractionDigits: 1 })}٪
                            </td>
                            <td className="p-3 font-black text-emerald-700 dark:text-emerald-400">
                              {fmtIrr(r.projectedProfitIrr)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 p-3 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {activeEntry.snapshot.scenario.caveatFa}
                </div>
              </div>
            )}

            {/* 13. LIQUIDITY */}
            {activeEntry.kind === 'LIQUIDITY' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="agent-anim-card rounded-2xl border border-teal-200 dark:border-teal-800/60 bg-teal-50/70 dark:bg-teal-950/35 p-4">
                    <div className="text-xs text-teal-800 dark:text-teal-300">جمع کل نقدینگی</div>
                    <div className="font-heading text-2xl font-black text-teal-950 dark:text-teal-100 mt-1 tabular-nums">
                      <AnimatedNumber value={toDisplayNum(activeEntry.snapshot.totalLiquidityIrr)} suffix={currencyLabel} />
                    </div>
                  </div>
                  <div className="agent-anim-card rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-4" style={{ animationDelay: '70ms' }}>
                    <div className="text-xs text-slate-500 dark:text-slate-400">موجودی بانک‌ها</div>
                    <div className="font-heading text-xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
                      <AnimatedNumber value={toDisplayNum(activeEntry.snapshot.totalBankIrr)} suffix={currencyLabel} />
                    </div>
                  </div>
                  <div className="agent-anim-card rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-4" style={{ animationDelay: '140ms' }}>
                    <div className="text-xs text-slate-500 dark:text-slate-400">موجودی صندوق‌ها</div>
                    <div className="font-heading text-xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
                      <AnimatedNumber value={toDisplayNum(activeEntry.snapshot.totalCashIrr)} suffix={currencyLabel} />
                    </div>
                  </div>
                </div>
                {activeEntry.snapshot.totalLiquidityIrr > 0 && (
                  <div className="agent-anim-card rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 p-4 space-y-2" style={{ animationDelay: '180ms' }}>
                    <div className="flex justify-between text-xs font-bold">
                      <span className="text-teal-700 dark:text-teal-300">
                        سهم بانک‌ها:{' '}
                        {((activeEntry.snapshot.totalBankIrr / activeEntry.snapshot.totalLiquidityIrr) * 100).toLocaleString('fa-IR', { maximumFractionDigits: 0 })}٪
                      </span>
                      <span className="text-emerald-700 dark:text-emerald-300">
                        سهم صندوق‌ها:{' '}
                        {((activeEntry.snapshot.totalCashIrr / activeEntry.snapshot.totalLiquidityIrr) * 100).toLocaleString('fa-IR', { maximumFractionDigits: 0 })}٪
                      </span>
                    </div>
                    <div className="w-full h-3 rounded-full bg-emerald-200/70 dark:bg-emerald-950 overflow-hidden flex">
                      <div
                        className="h-full bg-gradient-to-l from-teal-600 to-cyan-400 agent-anim-bar-x"
                        style={{
                          width: `${Math.max(0, Math.min(100, (activeEntry.snapshot.totalBankIrr / activeEntry.snapshot.totalLiquidityIrr) * 100))}%`,
                        }}
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 13b. SPECIFIC PARTY DETAILED STATEMENT (حساب تفصیلی شخص) */}
            {activeEntry.kind === 'PARTY_STATEMENT' && (
              <div className="space-y-4">
                {activeEntry.partyStatement ? (
                  <PartyStatementPanel
                    statement={activeEntry.partyStatement}
                    currencyLabel={currencyLabel}
                    displayCurrency={displayCurrency}
                    companyName={foundationData?.settings?.companyName || undefined}
                    toDisplayNum={toDisplayNum}
                    fmtIrr={fmtIrr}
                    onNavigateParties={() => onNavigateTab('PARTIES')}
                    onRunQuickCommand={(prompt) => void runCommand(prompt)}
                    onPartyAction={handlePartyAction}
                    renderAnimatedNumber={(val, opts) => (
                      <AnimatedNumber
                        value={val}
                        decimals={opts?.decimals}
                        suffix={opts?.suffix}
                        className={opts?.className}
                      />
                    )}
                  />
                ) : activeEntry.partyCandidates && activeEntry.partyCandidates.length > 0 ? (
                  <div className="space-y-2.5">
                    <div className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      چند شخص هم‌نام پیدا شد؛ روی شخص مورد نظر بزنید تا حساب تفصیلی کامل همان شخص باز شود:
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {activeEntry.partyCandidates.map((cand) => {
                        const bal = Number(cand.transactionsSummary?.netBalanceIrr || 0);
                        return (
                          <button
                            key={cand.id}
                            type="button"
                            onClick={async () => {
                              let extraTxs: PartyTransactionRecord[] = [];
                              let authCand: PartyRecord = cand;
                              if (typeof navigator !== 'undefined' && navigator.onLine) {
                                try {
                                  const r = await fetch(`/api/parties/${cand.id}/transactions`);
                                  if (r.ok) {
                                    const data = await r.json();
                                    if (Array.isArray(data?.transactions)) extraTxs = data.transactions;
                                    if (data?.party?.transactionsSummary) {
                                      authCand = { ...cand, transactionsSummary: data.party.transactionsSummary };
                                    }
                                  }
                                } catch {
                                  // fallback
                                }
                              }
                              const stmt = buildPartyDetailedStatement(authCand, foundationData, extraTxs);
                              const statusTxt =
                                stmt.netBalanceIrr < 0
                                  ? `به مبلغ ${fmtIrr(Math.abs(stmt.netBalanceIrr))} ${currencyLabel} بدهکار است`
                                  : stmt.netBalanceIrr > 0
                                  ? `به مبلغ ${fmtIrr(stmt.netBalanceIrr)} ${currencyLabel} بستانکار است`
                                  : 'کاملاً تسویه است';
                              const summaryText = `حساب تفصیلی ${authCand.fullName} با کد ${authCand.partyCode} آماده شد. این شخص با ${stmt.rows.length.toLocaleString('fa-IR')} گردش ثبت‌شده، ${statusTxt}.`;
                              const newId = `res_${Date.now()}`;
                              const tsStr = nowTimeFa();
                              const newEntry: HubResultEntry = {
                                id: newId,
                                query: `حساب تفصیلی ${authCand.fullName}`,
                                kind: 'PARTY_STATEMENT',
                                periodKey: 'ALL',
                                summaryText,
                                timestamp: new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' }),
                                durationMs: 10,
                                steps: [
                                  { id: 's1', labelFa: 'انتخاب شخص', detailFa: authCand.fullName, status: 'DONE', timeStr: tsStr },
                                  { id: 's2', labelFa: 'ساخت گردش تفصیلی', detailFa: `${stmt.rows.length.toLocaleString('fa-IR')} گردش`, status: 'DONE', timeStr: tsStr },
                                ],
                                snapshot: currentSnapshot,
                                partyStatement: stmt,
                              };
                              setHistory((prev) => [newEntry, ...prev].slice(0, 12));
                              setActiveEntryId(newId);
                              void speakPersian(summaryText);
                            }}
                            className="agent-anim-card flex items-center justify-between gap-3 p-3.5 rounded-2xl border border-slate-200 dark:border-teal-800/70 bg-slate-50 dark:bg-slate-900/60 hover:border-teal-500 hover:bg-teal-50/50 dark:hover:bg-teal-950/40 text-right transition-all cursor-pointer min-h-[56px]"
                          >
                            <div className="min-w-0">
                              <div className="text-sm font-black text-slate-900 dark:text-white truncate">
                                {cand.fullName}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                کد: {cand.partyCode}
                                {cand.mobile ? ` · ${cand.mobile}` : ''}
                              </div>
                            </div>
                            <span
                              className={`text-xs font-bold shrink-0 tabular-nums ${
                                bal < 0
                                  ? 'text-rose-700 dark:text-rose-400'
                                  : bal > 0
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-slate-500'
                              }`}
                            >
                              {bal === 0 ? 'تسویه' : `${fmtIrr(Math.abs(bal))} ${bal < 0 ? 'بد' : 'بس'}`}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="p-5 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-400 text-center">
                    برای دریافت حساب تفصیلی دقیق، لطفاً نام کامل، کد معین یا شماره همراه شخص را وارد کنید.
                  </div>
                )}
              </div>
            )}

            {/* 14. OPERATIONAL AGENT MESSAGE & ACTION CONFIRMATIONS */}
            {activeEntry.kind === 'AGENT_MESSAGE' && activeEntry.agentMessage && (
              <div className="space-y-3">
                {activeEntry.actionCompletedText && (
                  <div className="agent-anim-card rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 p-3 text-xs font-bold text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{activeEntry.actionCompletedText}</span>
                  </div>
                )}

                {activeEntry.agentMessage.reportData && (
                  <div className="agent-anim-card rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 divide-y divide-slate-200/70 dark:divide-slate-800">
                    {activeEntry.agentMessage.reportData.items.map((it, idx) => (
                      <div key={idx} className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs">
                        <span className="text-slate-600 dark:text-slate-400">{it.label}</span>
                        <span className="font-bold text-slate-900 dark:text-slate-100 tabular-nums">{it.value}</span>
                      </div>
                    ))}
                  </div>
                )}

                {activeEntry.agentMessage.cardAction?.type === 'EXPENSE_CONFIRMATION' &&
                  activeEntry.agentMessage.cardAction.expensePayload && (
                    <div className="agent-anim-card rounded-2xl border border-emerald-300 dark:border-emerald-700 bg-emerald-50/70 dark:bg-emerald-950/30 p-4 space-y-3">
                      <div className="flex items-center gap-2 text-xs font-black text-emerald-900 dark:text-emerald-200">
                        <DollarSign className="w-4 h-4" />
                        <span>پیش‌نمایش ثبت هزینه: {activeEntry.agentMessage.cardAction.expensePayload.title}</span>
                      </div>
                      <div className="text-xs text-slate-700 dark:text-slate-300 tabular-nums">
                        مبلغ: <strong>{activeEntry.agentMessage.cardAction.expensePayload.amountFormatted} تومان</strong> ·
                        تاریخ: {activeEntry.agentMessage.cardAction.expensePayload.dateJalali}
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={submittingAction}
                          onClick={() =>
                            void handleConfirmExpense(
                              activeEntry.agentMessage!.cardAction!.expensePayload!,
                              activeEntry.id
                            )
                          }
                          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50 min-h-[40px]"
                        >
                          تأیید و ثبت نهایی
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCancelAction(activeEntry.id)}
                          className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer min-h-[40px]"
                        >
                          لغو
                        </button>
                      </div>
                    </div>
                  )}

                {activeEntry.agentMessage.cardAction?.type === 'INVOICE_CONFIRMATION' &&
                  activeEntry.agentMessage.cardAction.invoicePayload && (
                    <div className="agent-anim-card rounded-2xl border border-sky-300 dark:border-sky-700 bg-sky-50/70 dark:bg-sky-950/30 p-4 space-y-3">
                      <div className="flex items-center gap-2 text-xs font-black text-sky-900 dark:text-sky-200">
                        <Receipt className="w-4 h-4" />
                        <span>پیش‌نمایش فاکتور برای {activeEntry.agentMessage.cardAction.invoicePayload.partyName}</span>
                      </div>
                      <div className="text-xs text-slate-700 dark:text-slate-300 tabular-nums">
                        مبلغ کل:{' '}
                        <strong>{format3Digit(activeEntry.agentMessage.cardAction.invoicePayload.totalAmount)} تومان</strong>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={submittingAction}
                          onClick={() =>
                            void handleConfirmInvoice(
                              activeEntry.agentMessage!.cardAction!.invoicePayload!,
                              activeEntry.id
                            )
                          }
                          className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50 min-h-[40px]"
                        >
                          تأیید و صدور فاکتور
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCancelAction(activeEntry.id)}
                          className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer min-h-[40px]"
                        >
                          لغو
                        </button>
                      </div>
                    </div>
                  )}

                {activeEntry.agentMessage.cardAction?.type === 'PAYMENT_RECEIPT_CONFIRMATION' &&
                  activeEntry.agentMessage.cardAction.paymentReceiptPayload && (
                    <div className="agent-anim-card rounded-2xl border border-teal-300 dark:border-teal-700 bg-teal-50/70 dark:bg-teal-950/30 p-4 space-y-3">
                      <div className="flex items-center gap-2 text-xs font-black text-teal-900 dark:text-teal-200">
                        <CreditCard className="w-4 h-4" />
                        <span>
                          پیش‌نمایش قبض{' '}
                          {activeEntry.agentMessage.cardAction.paymentReceiptPayload.type === 'PAYMENT'
                            ? 'پرداخت'
                            : 'دریافت'}
                        </span>
                      </div>
                      <div className="text-xs text-slate-700 dark:text-slate-300 tabular-nums">
                        طرف حساب: <strong>{activeEntry.agentMessage.cardAction.paymentReceiptPayload.partyName}</strong> · مبلغ:{' '}
                        <strong>{activeEntry.agentMessage.cardAction.paymentReceiptPayload.amountFormatted} تومان</strong>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={submittingAction}
                          onClick={() =>
                            void handleConfirmPaymentReceipt(
                              activeEntry.agentMessage!.cardAction!.paymentReceiptPayload!,
                              activeEntry.id
                            )
                          }
                          className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50 min-h-[40px]"
                        >
                          تأیید و ثبت قبض
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCancelAction(activeEntry.id)}
                          className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer min-h-[40px]"
                        >
                          لغو
                        </button>
                      </div>
                    </div>
                  )}

                {activeEntry.agentMessage.cardAction?.type === 'JOURNAL_VOUCHER_CONFIRMATION' &&
                  activeEntry.agentMessage.cardAction.journalVoucherPayload && (
                    <div className="agent-anim-card rounded-2xl border border-indigo-300 dark:border-indigo-700 bg-indigo-50/70 dark:bg-indigo-950/30 p-4 space-y-3">
                      <div className="flex items-center gap-2 text-xs font-black text-indigo-900 dark:text-indigo-200">
                        <Scale className="w-4 h-4" />
                        <span>پیش‌نمایش سند حسابداری دوطرفه</span>
                      </div>
                      <div className="text-xs text-slate-700 dark:text-slate-300 tabular-nums">
                        مبلغ تراز: <strong>{activeEntry.agentMessage.cardAction.journalVoucherPayload.totalAmountFormatted} تومان</strong>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={submittingAction}
                          onClick={() =>
                            void handleConfirmJournal(
                              activeEntry.agentMessage!.cardAction!.journalVoucherPayload!,
                              activeEntry.id
                            )
                          }
                          className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50 min-h-[40px]"
                        >
                          تأیید و ثبت سند
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCancelAction(activeEntry.id)}
                          className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer min-h-[40px]"
                        >
                          لغو
                        </button>
                      </div>
                    </div>
                  )}

                {activeEntry.agentMessage.cardAction?.navigateTab && (
                  <button
                    type="button"
                    onClick={() => onNavigateTab(activeEntry.agentMessage!.cardAction!.navigateTab as WorkspaceTab)}
                    className="px-3.5 py-2 rounded-xl border border-teal-300 dark:border-teal-700 text-xs font-bold text-teal-800 dark:text-teal-200 hover:bg-teal-50 dark:hover:bg-teal-950/40 cursor-pointer inline-flex items-center gap-1.5 min-h-[40px]"
                  >
                    <span>باز کردن بخش مرتبط</span>
                    <ArrowLeft className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}
            {/* Proactive Accountant Smart Advice Ribbon */}
            {activeEntry.kind !== 'AGENT_MESSAGE' && (() => {
              const tip = buildSmartAdviceForResult(activeEntry.kind, activeEntry.snapshot);
              if (!tip) return null;
              return (
                <SmartAdviceRibbon
                  advice={tip}
                  onRunQuery={(q) => void runCommand(q)}
                  onNavigateTab={onNavigateTab}
                />
              );
            })()}
          </section>
        ) : (
          <section className="rounded-3xl border border-slate-200 dark:border-teal-900/40 bg-white dark:bg-[#071316] p-5 sm:p-6 space-y-4">
            {/* Executive Daily Pulse Banner */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-teal-200/80 dark:border-teal-800/60 bg-gradient-to-l from-teal-50/90 via-white to-emerald-50/60 dark:from-teal-950/40 dark:via-[#0b1b1f] dark:to-emerald-950/25 p-4">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-12 h-12 rounded-2xl flex flex-col items-center justify-center shrink-0 font-heading font-black tabular-nums border ${
                    currentHealth.gradeTone === 'emerald'
                      ? 'bg-emerald-100/80 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700'
                      : currentHealth.gradeTone === 'teal'
                      ? 'bg-teal-100/80 dark:bg-teal-950/70 text-teal-700 dark:text-teal-300 border-teal-300 dark:border-teal-700'
                      : currentHealth.gradeTone === 'amber'
                      ? 'bg-amber-100/80 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-700'
                      : 'bg-rose-100/80 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 border-rose-300 dark:border-rose-700'
                  }`}
                >
                  <span className="text-lg leading-none">{currentHealth.totalScore.toLocaleString('fa-IR')}</span>
                  <span className="text-[9px] font-bold opacity-80">از ۱۰۰</span>
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-black text-slate-900 dark:text-white flex items-center gap-1.5 flex-wrap">
                    <span>نبض مالی روزانه:</span>
                    <span className="text-teal-700 dark:text-teal-300">{currentHealth.gradeLabelFa}</span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 line-clamp-2">
                    {currentHealth.alerts[0]?.titleFa || currentHealth.executiveSummaryFa}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                {currentHealth.alerts[0]?.actionQuery && (
                  <button
                    type="button"
                    onClick={() => void runCommand(currentHealth.alerts[0].actionQuery!)}
                    className="px-3.5 py-2 rounded-xl border border-teal-300 dark:border-teal-700 bg-white dark:bg-slate-900 text-xs font-bold text-teal-800 dark:text-teal-200 hover:bg-teal-50 dark:hover:bg-teal-950/60 cursor-pointer min-h-[38px]"
                  >
                    {currentHealth.alerts[0].actionLabelFa}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void runCommand('چکاب و سلامت مالی کسب‌وکار من چطوره؟', 'FINANCIAL_HEALTH')}
                  className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 min-h-[38px]"
                >
                  <span>چکاب کامل</span>
                  <ArrowLeft className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-right">
              <div className="agent-anim-card rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-3.5">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">فروش {getPeriodLabelFa(periodKey)}</div>
                <div className="font-heading text-lg font-black text-slate-900 dark:text-white mt-1 tabular-nums">
                  <AnimatedNumber value={toDisplayNum(currentSnapshot.totalRevenueIrr)} suffix={currencyLabel} />
                </div>
              </div>
              <div className="agent-anim-card rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-3.5" style={{ animationDelay: '60ms' }}>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">سود ناخالص</div>
                <div className="font-heading text-lg font-black text-emerald-700 dark:text-emerald-400 mt-1 tabular-nums">
                  <AnimatedNumber value={toDisplayNum(currentSnapshot.totalGrossProfitIrr)} suffix={currencyLabel} />
                </div>
              </div>
              <div className="agent-anim-card rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-3.5" style={{ animationDelay: '120ms' }}>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">نقدینگی فعلی</div>
                <div className="font-heading text-lg font-black text-teal-700 dark:text-teal-300 mt-1 tabular-nums">
                  <AnimatedNumber value={toDisplayNum(currentSnapshot.totalLiquidityIrr)} suffix={currencyLabel} />
                </div>
              </div>
              <div className="agent-anim-card rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-3.5" style={{ animationDelay: '180ms' }}>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">پیش‌فاکتور تبدیل‌نشده</div>
                <div className="font-heading text-lg font-black text-amber-700 dark:text-amber-300 mt-1 tabular-nums">
                  <AnimatedNumber value={currentSnapshot.unconvertedProformasCount} suffix="مورد" />
                </div>
              </div>
            </div>
          </section>
        )}
      </div>

      {/* Recent Analyses Switcher */}
      {history.length > 1 && (
        <section className="space-y-2">
          <div className="text-xs font-bold text-slate-500 dark:text-slate-400 px-1">
            پرسش‌های اخیر
          </div>
          <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
            {history.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveEntryId(item.id)}
                className={`shrink-0 px-3 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap min-h-[38px] ${
                  activeEntry?.id === item.id
                    ? 'border-teal-500 bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-200'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400'
                }`}
              >
                {item.query.slice(0, 32)}{item.query.length > 32 ? '…' : ''}
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
