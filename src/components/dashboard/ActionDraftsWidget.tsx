import React, { useMemo, useState } from 'react';
import {
  NotebookPen,
  Plus,
  ShoppingCart,
  ShoppingBag,
  CreditCard,
  FileText,
  CheckSquare,
  StickyNote,
  Check,
  Trash2,
  CalendarClock,
  AlertTriangle,
  PackageCheck,
  ArrowUpLeft,
  ChevronDown,
  ChevronUp,
  SlidersHorizontal,
  Sunrise,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import {
  ActionDraftPriority,
  ActionDraftRecord,
  ActionDraftType,
  FoundationDataResponse,
} from '../../types/foundation';
import { apiFetch } from '../../utils/apiClient';
import { addJalaliDays, diffJalaliDays, getTodayJalali } from '../../utils/jalaliDate';
import {
  displayAmountToIrr,
  formatIrrDisplay,
  getCurrencyLabel,
  getDisplayCurrencyMode,
} from '../../utils/currencyUtils';
import { PriceInput } from '../PriceInput';
import { JalaliDatePicker } from '../ui/JalaliDatePicker';
import { showToast } from '../ui/ToastProvider';

export interface ActionDraftsWidgetProps {
  foundationData: FoundationDataResponse;
  onRefresh: () => void;
  onNavigateTab: (tab: string) => void;
  onConvertDraft: (draft: ActionDraftRecord) => void;
  mode?: 'DASHBOARD' | 'MODAL';
  onCloseModal?: () => void;
}

const COMPACT_STORAGE_KEY = 'mehregan_action_drafts_compact_v1';

const TYPE_META: Record<
  ActionDraftType,
  {
    label: string;
    shortLabel: string;
    convertLabel: string;
    icon: React.ComponentType<{ className?: string }>;
    chipClass: string;
    badgeClass: string;
  }
> = {
  SALE_DRAFT: {
    label: 'فاکتور فروش معلق',
    shortLabel: 'فروش',
    convertLabel: 'تبدیل به فاکتور فروش',
    icon: ShoppingCart,
    chipClass:
      'bg-emerald-600 text-white border-emerald-600 shadow-sm dark:bg-emerald-500 dark:border-emerald-500',
    badgeClass:
      'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/70',
  },
  PURCHASE_DRAFT: {
    label: 'خرید / ورود جنس',
    shortLabel: 'خرید',
    convertLabel: 'رفتن به فاکتور خرید',
    icon: ShoppingBag,
    chipClass:
      'bg-sky-600 text-white border-sky-600 shadow-sm dark:bg-sky-500 dark:border-sky-500',
    badgeClass:
      'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800/70',
  },
  TREASURY_DRAFT: {
    label: 'دریافت / پرداخت',
    shortLabel: 'خزانه',
    convertLabel: 'ثبت دریافت/پرداخت',
    icon: CreditCard,
    chipClass:
      'bg-amber-600 text-white border-amber-600 shadow-sm dark:bg-amber-500 dark:border-amber-500',
    badgeClass:
      'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/70',
  },
  CHEQUE_DRAFT: {
    label: 'چک صیادی',
    shortLabel: 'چک',
    convertLabel: 'ثبت / بررسی چک',
    icon: FileText,
    chipClass:
      'bg-violet-600 text-white border-violet-600 shadow-sm dark:bg-violet-500 dark:border-violet-500',
    badgeClass:
      'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/60 dark:text-violet-300 dark:border-violet-800/70',
  },
  TASK: {
    label: 'پیگیری و کار روزانه',
    shortLabel: 'کار',
    convertLabel: 'تکمیل شد',
    icon: CheckSquare,
    chipClass:
      'bg-indigo-600 text-white border-indigo-600 shadow-sm dark:bg-indigo-500 dark:border-indigo-500',
    badgeClass:
      'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800/70',
  },
  NOTE: {
    label: 'یادداشت آزاد',
    shortLabel: 'یادداشت',
    convertLabel: 'بایگانی شد',
    icon: StickyNote,
    chipClass:
      'bg-slate-700 text-white border-slate-700 shadow-sm dark:bg-slate-500 dark:border-slate-500',
    badgeClass:
      'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  },
};

const DRAFT_TYPES: ActionDraftType[] = [
  'SALE_DRAFT',
  'PURCHASE_DRAFT',
  'TREASURY_DRAFT',
  'CHEQUE_DRAFT',
  'TASK',
  'NOTE',
];

const PRIORITY_RANK: Record<ActionDraftPriority, number> = {
  URGENT: 0,
  HIGH: 1,
  NORMAL: 2,
};

type FilterKey = 'OPEN' | 'HANDED_OVER' | 'ALL' | 'ARCHIVE';

export const ActionDraftsWidget: React.FC<ActionDraftsWidgetProps> = ({
  foundationData,
  onRefresh,
  onConvertDraft,
  mode = 'DASHBOARD',
  onCloseModal,
}) => {
  const displayCurrency = getDisplayCurrencyMode(foundationData.settings);
  const currencyLabel = getCurrencyLabel(displayCurrency);
  const todayJalali = getTodayJalali();
  const tomorrowJalali = useMemo(() => addJalaliDays(todayJalali, 1), [todayJalali]);

  const [compact, setCompact] = useState<boolean>(() => {
    if (mode === 'MODAL') return false;
    try {
      return localStorage.getItem(COMPACT_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });

  // Quick-add form state
  const [draftType, setDraftType] = useState<ActionDraftType>('SALE_DRAFT');
  const [textFa, setTextFa] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [partyId, setPartyId] = useState<string>('');
  const [estimatedAmountDisplay, setEstimatedAmountDisplay] = useState<number>(0);
  const [priority, setPriority] = useState<ActionDraftPriority>('NORMAL');
  const [dueDateJalali, setDueDateJalali] = useState<string>(todayJalali);
  const [goodsHandedOver, setGoodsHandedOver] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  // Filter / search / EOD modal
  const [filter, setFilter] = useState<FilterKey>('OPEN');
  const [searchTerm, setSearchTerm] = useState('');
  const [showEodModal, setShowEodModal] = useState(false);

  const toggleCompact = () => {
    setCompact((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(COMPACT_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  };

  const allDrafts: ActionDraftRecord[] = useMemo(
    () => (Array.isArray(foundationData.actionDrafts) ? foundationData.actionDrafts : []),
    [foundationData.actionDrafts]
  );

  const stats = useMemo(() => {
    let openCount = 0;
    let overdueCount = 0;
    let urgentCount = 0;
    let handedOverCount = 0;
    let handedOverTotalIrr = 0;
    let dueTodayCount = 0;

    for (const d of allDrafts) {
      if (d.status !== 'OPEN') continue;
      openCount++;
      const diff = diffJalaliDays(d.dueDateJalali, todayJalali);
      if (diff !== null && diff > 0) overdueCount++;
      if (diff !== null && diff === 0) dueTodayCount++;
      if (d.priority === 'URGENT') urgentCount++;
      if (d.goodsHandedOver) {
        handedOverCount++;
        if (d.estimatedAmountIrr && d.estimatedAmountIrr > 0) {
          handedOverTotalIrr += d.estimatedAmountIrr;
        }
      }
    }

    return {
      openCount,
      overdueCount,
      urgentCount,
      handedOverCount,
      handedOverTotalIrr,
      dueTodayCount,
    };
  }, [allDrafts, todayJalali]);

  const sortedAndFiltered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = allDrafts.filter((d) => {
      if (filter === 'OPEN' && d.status !== 'OPEN') return false;
      if (filter === 'HANDED_OVER' && !(d.status === 'OPEN' && d.goodsHandedOver)) return false;
      if (filter === 'ARCHIVE' && d.status === 'OPEN') return false;
      if (q) {
        const hay = `${d.textFa} ${d.partyNameFa || ''} ${TYPE_META[d.draftType]?.label || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return list.sort((a, b) => {
      if (a.status === 'OPEN' && b.status !== 'OPEN') return -1;
      if (a.status !== 'OPEN' && b.status === 'OPEN') return 1;
      if (a.status === 'OPEN') {
        const diffA = diffJalaliDays(a.dueDateJalali, todayJalali) ?? 0;
        const diffB = diffJalaliDays(b.dueDateJalali, todayJalali) ?? 0;
        const overA = diffA > 0 ? 0 : 1;
        const overB = diffB > 0 ? 0 : 1;
        if (overA !== overB) return overA - overB;
        const handA = a.goodsHandedOver ? 0 : 1;
        const handB = b.goodsHandedOver ? 0 : 1;
        if (handA !== handB) return handA - handB;
        const prA = PRIORITY_RANK[a.priority] ?? 2;
        const prB = PRIORITY_RANK[b.priority] ?? 2;
        if (prA !== prB) return prA - prB;
        if (diffA !== diffB) return diffB - diffA;
      }
      return String(b.updatedAt || b.createdAt).localeCompare(String(a.updatedAt || a.createdAt));
    });
  }, [allDrafts, filter, searchTerm, todayJalali]);

  const eodItems = useMemo(() => {
    return allDrafts
      .filter((d) => {
        if (d.status !== 'OPEN') return false;
        if (d.goodsHandedOver) return true;
        const diff = diffJalaliDays(d.dueDateJalali, todayJalali);
        return diff !== null && diff >= 0;
      })
      .sort((a, b) => {
        const handA = a.goodsHandedOver ? 0 : 1;
        const handB = b.goodsHandedOver ? 0 : 1;
        if (handA !== handB) return handA - handB;
        const diffA = diffJalaliDays(a.dueDateJalali, todayJalali) ?? 0;
        const diffB = diffJalaliDays(b.dueDateJalali, todayJalali) ?? 0;
        return diffB - diffA;
      });
  }, [allDrafts, todayJalali]);

  const handleCreate = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = textFa.trim();
    if (!trimmed) {
      showToast('لطفاً متن پیش‌نویس یا کار روزانه را وارد کنید.', 'warning');
      return;
    }
    setIsSaving(true);
    try {
      const estimatedAmountIrr =
        estimatedAmountDisplay > 0
          ? displayAmountToIrr(estimatedAmountDisplay, displayCurrency)
          : null;
      const res = await apiFetch('/api/action-drafts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          draftType,
          textFa: trimmed,
          partyId: partyId ? Number(partyId) : null,
          estimatedAmountIrr,
          goodsHandedOver: draftType === 'SALE_DRAFT' ? goodsHandedOver : false,
          priority,
          dueDateJalali: dueDateJalali || todayJalali,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        if (res.status === 404) {
          throw new Error(
            'نسخه قدیمی سرور هنوز در حال اجراست و مسیر دفتر پیش‌نویس را ندارد. لطفاً سرور/برنامه را یک‌بار کامل ببندید و مجدداً اجرا کنید.'
          );
        }
        throw new Error(data?.messageFa || 'خطا در ذخیره پیش‌نویس.');
      }
      setTextFa('');
      setEstimatedAmountDisplay(0);
      setGoodsHandedOver(false);
      setPriority('NORMAL');
      setPartyId('');
      showToast('در دفتر پیش‌نویس ثبت شد.', 'success');
      onRefresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در ثبت پیش‌نویس.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const patchDraft = async (
    id: number,
    patch: Record<string, unknown>,
    successMsg?: string
  ) => {
    setBusyId(id);
    try {
      const res = await apiFetch(`/api/action-drafts/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        if (res.status === 404) {
          throw new Error(
            'نسخه قدیمی سرور هنوز در حال اجراست. لطفاً سرور/برنامه را یک‌بار کامل ببندید و مجدداً اجرا کنید.'
          );
        }
        throw new Error(data?.messageFa || 'خطا در به‌روزرسانی پیش‌نویس.');
      }
      if (successMsg) showToast(successMsg, 'success');
      onRefresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در به‌روزرسانی.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: number) => {
    setBusyId(id);
    try {
      const res = await apiFetch(`/api/action-drafts/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        if (res.status === 404) {
          throw new Error(
            'نسخه قدیمی سرور هنوز در حال اجراست. لطفاً سرور/برنامه را یک‌بار کامل ببندید و مجدداً اجرا کنید.'
          );
        }
        throw new Error(data?.messageFa || 'خطا در حذف پیش‌نویس.');
      }
      setConfirmDeleteId(null);
      showToast('از دفتر پیش‌نویس حذف شد.', 'info');
      onRefresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در حذف.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleSnoozeTomorrow = (draft: ActionDraftRecord) => {
    const baseDate =
      (diffJalaliDays(draft.dueDateJalali, todayJalali) ?? 0) >= 0
        ? todayJalali
        : draft.dueDateJalali;
    const nextDate = addJalaliDays(baseDate, 1);
    void patchDraft(draft.id, { dueDateJalali: nextDate }, `به تاریخ ${nextDate} منتقل شد.`);
  };

  const handleConvertClick = (draft: ActionDraftRecord) => {
    if (draft.draftType === 'TASK' || draft.draftType === 'NOTE') {
      void patchDraft(draft.id, { status: 'DONE' }, 'انجام‌شده ثبت شد.');
      return;
    }
    if (onCloseModal) onCloseModal();
    onConvertDraft(draft);
  };

  const renderDueBadge = (draft: ActionDraftRecord) => {
    if (draft.status !== 'OPEN') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700 tabular-nums">
          {draft.status === 'CONVERTED' ? 'تبدیل‌شده' : 'انجام‌شده'}
        </span>
      );
    }
    const diff = diffJalaliDays(draft.dueDateJalali, todayJalali);
    if (diff !== null && diff > 0) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold bg-rose-50 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300 border border-rose-200 dark:border-rose-800 tabular-nums">
          <AlertTriangle className="w-3 h-3" />
          {diff.toLocaleString('fa-IR')} روز عقب‌افتاده
        </span>
      );
    }
    if (diff === 0) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold bg-amber-50 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300 border border-amber-200 dark:border-amber-800 tabular-nums">
          امروز
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700 tabular-nums">
        {draft.dueDateJalali}
      </span>
    );
  };

  const renderDraftRow = (draft: ActionDraftRecord) => {
    const meta = TYPE_META[draft.draftType] || TYPE_META.TASK;
    const Icon = meta.icon;
    const diff = diffJalaliDays(draft.dueDateJalali, todayJalali);
    const isOverdue = draft.status === 'OPEN' && diff !== null && diff > 0;
    const isBusy = busyId === draft.id;

    return (
      <div
        key={draft.id}
        className={`rounded-xl border p-3 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
          draft.status !== 'OPEN'
            ? 'bg-slate-50/70 dark:bg-slate-900/40 border-slate-200/70 dark:border-slate-800 opacity-75'
            : draft.goodsHandedOver
            ? 'bg-amber-50/70 dark:bg-amber-950/25 border-amber-300 dark:border-amber-800/80'
            : isOverdue
            ? 'bg-rose-50/60 dark:bg-rose-950/25 border-rose-300 dark:border-rose-800/80'
            : 'bg-white dark:bg-slate-900/70 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
        }`}
      >
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold border ${meta.badgeClass}`}
            >
              <Icon className="w-3 h-3" />
              {meta.shortLabel}
            </span>

            {draft.priority === 'URGENT' && draft.status === 'OPEN' && (
              <span className="px-1.5 py-0.5 rounded-md text-[10px] font-black bg-rose-600 text-white">
                فوری
              </span>
            )}
            {draft.priority === 'HIGH' && draft.status === 'OPEN' && (
              <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-orange-100 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300 border border-orange-200 dark:border-orange-800">
                مهم
              </span>
            )}

            {draft.goodsHandedOver && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-200 border border-amber-300 dark:border-amber-700">
                <PackageCheck className="w-3 h-3" />
                کالا تحویل‌شده (بی‌فاکتور)
              </span>
            )}

            {renderDueBadge(draft)}

            {draft.partyNameFa && (
              <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                • {draft.partyNameFa}
              </span>
            )}

            {draft.estimatedAmountIrr !== null &&
              draft.estimatedAmountIrr !== undefined &&
              draft.estimatedAmountIrr > 0 && (
                <span className="text-[11px] font-black text-slate-800 dark:text-slate-100 tabular-nums">
                  • {formatIrrDisplay(draft.estimatedAmountIrr, displayCurrency)}
                </span>
              )}
          </div>

          <p
            className={`text-xs sm:text-[13px] font-semibold leading-relaxed break-words ${
              draft.status !== 'OPEN'
                ? 'line-through text-slate-500 dark:text-slate-400'
                : 'text-slate-900 dark:text-slate-100'
            }`}
          >
            {draft.textFa}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {draft.status === 'OPEN' ? (
            <>
              {draft.draftType === 'SALE_DRAFT' && (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() =>
                    void patchDraft(
                      draft.id,
                      { goodsHandedOver: !draft.goodsHandedOver },
                      draft.goodsHandedOver
                        ? 'وضعیت تحویل کالا برداشته شد.'
                        : 'به‌عنوان کالای تحویل‌شده علامت‌گذاری شد.'
                    )
                  }
                  className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                    draft.goodsHandedOver
                      ? 'bg-amber-600 text-white border-amber-600'
                      : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-amber-400 hover:text-amber-700 dark:hover:text-amber-300'
                  }`}
                  title="مشخص کردن اینکه مشتری کالا را برده و هنوز فاکتور نشده"
                >
                  <PackageCheck className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">تحویل‌شده</span>
                </button>
              )}

              <button
                type="button"
                disabled={isBusy}
                onClick={() => handleConvertClick(draft)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors cursor-pointer"
                title={meta.convertLabel}
              >
                {draft.draftType === 'TASK' || draft.draftType === 'NOTE' ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <ArrowUpLeft className="w-3.5 h-3.5" />
                )}
                <span>{draft.draftType === 'TASK' || draft.draftType === 'NOTE' ? 'انجام شد' : 'تبدیل'}</span>
              </button>

              <button
                type="button"
                disabled={isBusy}
                onClick={() => handleSnoozeTomorrow(draft)}
                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-bold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
                title="انتقال یادآوری به فردا"
              >
                <CalendarClock className="w-3.5 h-3.5" />
                <span className="hidden md:inline">فردا</span>
              </button>

              {draft.draftType !== 'TASK' && draft.draftType !== 'NOTE' && (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() =>
                    void patchDraft(draft.id, { status: 'DONE' }, 'به‌عنوان انجام‌شده بایگانی شد.')
                  }
                  className="p-1.5 rounded-lg bg-slate-100 hover:bg-emerald-50 dark:bg-slate-800 dark:hover:bg-emerald-950/60 text-slate-600 hover:text-emerald-700 dark:text-slate-300 dark:hover:text-emerald-300 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
                  title="علامت انجام‌شده بدون تبدیل"
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
              )}
            </>
          ) : (
            <button
              type="button"
              disabled={isBusy}
              onClick={() =>
                void patchDraft(draft.id, { status: 'OPEN' }, 'مورد دوباره باز شد.')
              }
              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-bold bg-slate-100 hover:bg-sky-50 dark:bg-slate-800 dark:hover:bg-sky-950/60 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 cursor-pointer"
              title="بازگرداندن به لیست باز"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>بازکردن</span>
            </button>
          )}

          {confirmDeleteId === draft.id ? (
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void handleDelete(draft.id)}
                className="px-2 py-1.5 rounded-lg text-[11px] font-bold bg-rose-600 hover:bg-rose-700 text-white cursor-pointer"
              >
                حذف؟
              </button>
              <button
                type="button"
                onClick={() => setConfirmDeleteId(null)}
                className="px-2 py-1.5 rounded-lg text-[11px] font-bold bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                انصراف
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => setConfirmDeleteId(draft.id)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
              title="حذف"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    );
  };

  const parties = foundationData.parties || [];

  return (
    <div
      dir="rtl"
      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/80">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-amber-500/15 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <NotebookPen className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-black text-slate-900 dark:text-slate-100 truncate">
                دفتر پیش‌نویس و کارهای روزانه
              </h3>
              {stats.openCount > 0 && (
                <span className="px-2 py-0.5 rounded-lg text-[11px] font-black bg-sky-600 text-white tabular-nums">
                  {stats.openCount.toLocaleString('fa-IR')} باز
                </span>
              )}
              {stats.overdueCount > 0 && (
                <span className="px-2 py-0.5 rounded-lg text-[11px] font-black bg-rose-600 text-white tabular-nums">
                  {stats.overdueCount.toLocaleString('fa-IR')} عقب‌افتاده
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              ثبت سریع کالاهای تحویل‌شده، پیگیری‌ها و تبدیل یک‌کلیکی به فاکتور یا سند واقعی
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowEodModal(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/60 dark:hover:bg-amber-900/60 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-800 cursor-pointer transition-colors"
          >
            <Sunrise className="w-3.5 h-3.5" />
            <span>بررسی پایان روز</span>
            {eodItems.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-md bg-amber-600 text-white text-[10px] tabular-nums">
                {eodItems.length.toLocaleString('fa-IR')}
              </span>
            )}
          </button>

          {mode === 'DASHBOARD' && (
            <button
              type="button"
              onClick={toggleCompact}
              className="p-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
              title={compact ? 'باز کردن لیست پیش‌نویس‌ها' : 'جمع‌کردن نمایش'}
            >
              {compact ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
            </button>
          )}

          {mode === 'MODAL' && onCloseModal && (
            <button
              type="button"
              onClick={onCloseModal}
              className="p-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-800 dark:text-slate-300 cursor-pointer"
              title="بستن"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Quick Add Form (Always visible for zero-friction capture) */}
      <form
        onSubmit={handleCreate}
        className="p-3.5 space-y-2.5 border-b border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900"
      >
        <div className="flex flex-wrap items-center gap-1.5">
          {DRAFT_TYPES.map((t) => {
            const meta = TYPE_META[t];
            const Icon = meta.icon;
            const active = draftType === t;
            return (
              <button
                key={t}
                type="button"
                onClick={() => setDraftType(t)}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                  active
                    ? meta.chipClass
                    : 'bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{meta.shortLabel}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={textFa}
            onChange={(e) => setTextFa(e.target.value)}
            placeholder={
              draftType === 'SALE_DRAFT'
                ? 'مثلاً: ۲ عدد دوربین داهوا + ۲۰ متر کابل — آقای رضایی برده، هنوز فاکتور نشده... (Enter برای ثبت)'
                : draftType === 'CHEQUE_DRAFT'
                ? 'مثلاً: پیگیری چک صیادی آقای کریمی به سررسید فردا... (Enter برای ثبت)'
                : 'یادداشت سریع، خرید یا کار روزانه را بنویسید و Enter بزنید...'
            }
            className="flex-1 h-10 px-3 rounded-xl text-xs sm:text-sm font-medium bg-slate-50 dark:bg-slate-800/90 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-sky-500/40 focus:border-sky-500"
          />

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowAdvanced((prev) => !prev)}
              className={`h-10 px-3 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                showAdvanced
                  ? 'bg-sky-50 text-sky-700 border-sky-300 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-700'
                  : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
              }`}
              title="افزودن طرف حساب، مبلغ تقریبی، اولویت و تاریخ"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">جزئیات</span>
            </button>

            <button
              type="submit"
              disabled={isSaving || !textFa.trim()}
              className="h-10 px-4 rounded-xl text-xs font-black bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>{isSaving ? 'در حال ثبت...' : 'ثبت سریع'}</span>
            </button>
          </div>
        </div>

        {/* Optional details row */}
        {showAdvanced && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div>
              <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                طرف حساب (اختیاری)
              </label>
              <select
                value={partyId}
                onChange={(e) => setPartyId(e.target.value)}
                className="w-full h-9 px-2.5 rounded-xl text-xs font-medium bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700"
              >
                <option value="">انتخاب نشده</option>
                {parties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.fullName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                مبلغ تقریبی ({currencyLabel})
              </label>
              <PriceInput
                value={estimatedAmountDisplay}
                onChange={(n) => setEstimatedAmountDisplay(n)}
                placeholder="۰"
                unit={currencyLabel}
                className="h-9 text-xs tabular-nums"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                اولویت
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as ActionDraftPriority)}
                className="w-full h-9 px-2.5 rounded-xl text-xs font-bold bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700"
              >
                <option value="NORMAL">معمولی</option>
                <option value="HIGH">مهم</option>
                <option value="URGENT">فوری</option>
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                  سررسید پیگیری
                </label>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setDueDateJalali(todayJalali)}
                    className="text-[10px] font-bold text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
                  >
                    امروز
                  </button>
                  <span className="text-slate-300 dark:text-slate-600">/</span>
                  <button
                    type="button"
                    onClick={() => setDueDateJalali(tomorrowJalali)}
                    className="text-[10px] font-bold text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
                  >
                    فردا
                  </button>
                </div>
              </div>
              <JalaliDatePicker
                value={dueDateJalali}
                onChange={setDueDateJalali}
                className="w-full"
              />
            </div>

            {draftType === 'SALE_DRAFT' && (
              <div className="sm:col-span-2 lg:col-span-4 flex items-center gap-2 pt-1">
                <label className="inline-flex items-center gap-2 text-xs font-bold text-amber-800 dark:text-amber-200 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={goodsHandedOver}
                    onChange={(e) => setGoodsHandedOver(e.target.checked)}
                    className="w-4 h-4 rounded border-amber-400 text-amber-600 focus:ring-amber-500"
                  />
                  <span>کالا تحویل مشتری شده ولی هنوز فاکتور رسمی صادر نشده است</span>
                </label>
              </div>
            )}
          </div>
        )}
      </form>

      {/* Mini Summary + Filter Bar + List */}
      {!compact && (
        <div className="p-3.5 space-y-3 bg-slate-50/40 dark:bg-slate-950/30">
          {/* KPI Mini Strip */}
          {stats.handedOverCount > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/80 text-xs">
              <div className="flex items-center gap-2 font-bold text-amber-900 dark:text-amber-200">
                <PackageCheck className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <span className="tabular-nums">
                  {stats.handedOverCount.toLocaleString('fa-IR')} مورد کالای تحویل‌شده بدون فاکتور
                </span>
              </div>
              {stats.handedOverTotalIrr > 0 && (
                <span className="font-black text-amber-900 dark:text-amber-100 tabular-nums">
                  جمع تقریبی: {formatIrrDisplay(stats.handedOverTotalIrr, displayCurrency)}
                </span>
              )}
            </div>
          )}

          {/* Filters & Search */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { key: 'OPEN', label: `باز (${stats.openCount.toLocaleString('fa-IR')})` },
                  {
                    key: 'HANDED_OVER',
                    label: `بی‌فاکتور (${stats.handedOverCount.toLocaleString('fa-IR')})`,
                  },
                  { key: 'ALL', label: 'همه' },
                  { key: 'ARCHIVE', label: 'بایگانی' },
                ] as Array<{ key: FilterKey; label: string }>
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setFilter(tab.key)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer tabular-nums ${
                    filter === tab.key
                      ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                      : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-52">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="جستجو در پیش‌نویس‌ها..."
                className="w-full h-8 pr-8 pl-2.5 rounded-lg text-xs bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
              />
            </div>
          </div>

          {/* Items list */}
          {sortedAndFiltered.length === 0 ? (
            <div className="py-7 text-center rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
              {filter === 'OPEN'
                ? 'هیچ مورد بازی در دفتر پیش‌نویس ندارید. هر کار یا کالای تحویل‌شده را سریع بالا بنویسید.'
                : 'موردی با این فیلتر پیدا نشد.'}
            </div>
          ) : (
            <div className="space-y-2 max-h-[340px] overflow-y-auto pl-1">
              {sortedAndFiltered.map((draft) => renderDraftRow(draft))}
            </div>
          )}
        </div>
      )}

      {/* End-of-Day Review Modal */}
      {showEodModal && (
        <div
          dir="rtl"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4"
          onClick={() => setShowEodModal(false)}
        >
          <div
            className="w-full max-w-2xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-amber-50/70 dark:bg-amber-950/30">
              <div className="flex items-center gap-2">
                <Sunrise className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                <div>
                  <h4 className="text-sm font-black text-slate-900 dark:text-slate-100">
                    بررسی پایان روز (موارد باز و فراموش‌نشده)
                  </h4>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 tabular-nums">
                    تاریخ امروز: {todayJalali} • {eodItems.length.toLocaleString('fa-IR')} مورد نیازمند تعیین تکلیف
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowEodModal(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {stats.handedOverTotalIrr > 0 && (
              <div className="mx-4 mt-3 px-3 py-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 flex items-center justify-between text-xs font-bold text-amber-900 dark:text-amber-200">
                <span>مجموع تقریبی کالاهای تحویل‌شده بدون فاکتور:</span>
                <span className="font-black tabular-nums">
                  {formatIrrDisplay(stats.handedOverTotalIrr, displayCurrency)}
                </span>
              </div>
            )}

            <div className="p-4 space-y-2 overflow-y-auto flex-1">
              {eodItems.length === 0 ? (
                <div className="py-10 text-center text-sm font-bold text-emerald-700 dark:text-emerald-300">
                  عالی! هیچ کار عقب‌افتاده، کار امروز یا کالای بی‌فاکتوری باقی نمانده است.
                </div>
              ) : (
                eodItems.map((draft) => renderDraftRow(draft))
              )}
            </div>

            <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex justify-end bg-slate-50 dark:bg-slate-900">
              <button
                type="button"
                onClick={() => setShowEodModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 cursor-pointer"
              >
                بستن بررسی
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
