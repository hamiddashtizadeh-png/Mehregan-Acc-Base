import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Flame,
  Plus,
  X,
  RotateCcw,
  Trash2,
  ArrowRight,
  ArrowLeft,
  Check,
  SlidersHorizontal,
  ExternalLink,
  Star,
} from 'lucide-react';
import type { WorkspaceTab } from '../layout/types';
import type { ReportCategoryKey } from '../ReportsHubView';
import {
  FAVORITE_MENU_CATALOG,
  FAVORITES_CHANGED_EVENT,
  FavoriteMenuId,
  dispatchFavoriteToast,
  loadFavoriteMenus,
  reorderFavoriteMenus,
  resetFavoriteMenus,
  resolveFavoriteMeta,
  toggleFavoriteMenu,
} from '../../utils/favoriteMenus';

interface FavoriteMenusWidgetProps {
  userId?: number | null;
  onNavigateTab: (tab: WorkspaceTab) => void;
  onOpenReport?: (category: ReportCategoryKey) => void;
}

const PICKER_MENU_IDS: FavoriteMenuId[] = [
  'SALES',
  'PURCHASES',
  'TREASURY',
  'INVENTORY',
  'PARTIES',
  'EXPENSES_INCOMES',
  'BANKS_CASH_REPORT',
  'SMART_AGENT',
  'SALES_PERFORMANCE',
  'LOANS',
  'SHAREHOLDERS',
  'ACCOUNTING',
  'REPORTS_HUB',
  'INSTALLATION',
  'SERVICES_CONTRACTING',
  'GOLD_DUAL_LEDGER',
  'MEHREGAN_DEDICATED_INVOICE',
  'SETTINGS_HEALTH',
];

export const FavoriteMenusWidget: React.FC<FavoriteMenusWidgetProps> = ({
  userId,
  onNavigateTab,
  onOpenReport,
}) => {
  const [favoriteIds, setFavoriteIds] = useState<FavoriteMenuId[]>(() => loadFavoriteMenus(userId));
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);
  const [toast, setToast] = useState<{ messageFa: string; added: boolean } | null>(null);
  const [ctxMenu, setCtxMenu] = useState<{
    x: number;
    y: number;
    id: FavoriteMenuId;
    index: number;
  } | null>(null);

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Sync favorites whenever sidebar or another tab changes them
  useEffect(() => {
    setFavoriteIds(loadFavoriteMenus(userId));
    const onFavChange = () => setFavoriteIds(loadFavoriteMenus(userId));
    const onToast = (e: Event) => {
      const detail = (e as CustomEvent<{ messageFa: string; added: boolean }>).detail;
      if (!detail?.messageFa) return;
      setToast(detail);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      toastTimerRef.current = setTimeout(() => setToast(null), 2600);
    };
    window.addEventListener(FAVORITES_CHANGED_EVENT, onFavChange);
    window.addEventListener('mehregan_favorite_toast', onToast);
    return () => {
      window.removeEventListener(FAVORITES_CHANGED_EVENT, onFavChange);
      window.removeEventListener('mehregan_favorite_toast', onToast);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, [userId]);

  // Close context menu on outside click / Escape
  useEffect(() => {
    if (!ctxMenu) return;
    const close = () => setCtxMenu(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setCtxMenu(null);
    };
    window.addEventListener('click', close);
    window.addEventListener('scroll', close, true);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('click', close);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('keydown', onKey);
    };
  }, [ctxMenu]);

  const items = useMemo(
    () => favoriteIds.map((id) => resolveFavoriteMeta(id)),
    [favoriteIds]
  );

  const handleOpenItem = (id: FavoriteMenuId) => {
    if (id.startsWith('REPORT:')) {
      const cat = id.replace('REPORT:', '') as ReportCategoryKey;
      if (onOpenReport) {
        onOpenReport(cat);
      } else {
        onNavigateTab('REPORTS_HUB');
      }
      return;
    }
    onNavigateTab(id as WorkspaceTab);
  };

  const handleRemove = (id: FavoriteMenuId, titleFa: string) => {
    toggleFavoriteMenu(id, userId);
    dispatchFavoriteToast(`«${titleFa}» از کارهای پرتکرار حذف شد.`, false);
    setCtxMenu(null);
  };

  const handleTileContextMenu = (
    e: React.MouseEvent,
    id: FavoriteMenuId,
    index: number
  ) => {
    e.preventDefault();
    e.stopPropagation();
    const menuW = 216;
    const menuH = 180;
    const x = Math.min(Math.max(12, e.clientX), window.innerWidth - menuW - 12);
    const y = Math.min(Math.max(12, e.clientY), window.innerHeight - menuH - 12);
    setCtxMenu({ x, y, id, index });
  };

  return (
    <section
      aria-label="کارهای پرتکرار روزمره"
      className="relative overflow-hidden rounded-3xl border border-amber-200/80 dark:border-amber-900/50 bg-gradient-to-l from-amber-50/95 via-orange-50/55 to-rose-50/55 dark:from-[#221712] dark:via-[#1b1412] dark:to-[#1d1316] p-4 sm:p-5 shadow-sm shadow-amber-900/5 dark:shadow-black/30 transition-colors"
    >
      {/* Subtle warm ambient corner glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-16 -right-12 w-56 h-56 rounded-full blur-3xl opacity-45 dark:opacity-25 bg-gradient-to-br from-amber-300 via-orange-300 to-rose-300 dark:from-amber-600 dark:via-orange-700 dark:to-rose-700"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-20 -left-12 w-60 h-60 rounded-full blur-3xl opacity-35 dark:opacity-20 bg-gradient-to-tr from-rose-300 via-amber-200 to-orange-200 dark:from-rose-700 dark:via-amber-800 dark:to-orange-700"
      />

      <div className="relative z-10 space-y-4">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-500 via-orange-500 to-rose-500 text-white shadow-md shadow-orange-500/30 flex items-center justify-center shrink-0">
              <Flame className="w-5 h-5 stroke-[2.2]" />
            </div>
            <div className="min-w-0">
              <h2 className="font-heading text-sm sm:text-base font-black text-stone-900 dark:text-amber-50 truncate">
                کارهای پرتکرار روزمره
              </h2>
              <p className="text-[11px] text-stone-600 dark:text-amber-200/70 truncate">
                با راست‌کلیک روی هر منو در نوار کناری، آن را اینجا سنجاق کنید یا جابه‌جا نمایید
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            {toast && (
              <span
                className={`text-[11px] font-bold px-3 py-1.5 rounded-xl fav-menu-in ${
                  toast.added
                    ? 'bg-emerald-100/90 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-200'
                    : 'bg-amber-100/90 dark:bg-amber-950/80 text-amber-900 dark:text-amber-200'
                }`}
              >
                {toast.messageFa}
              </span>
            )}

            <button
              type="button"
              onClick={() => setIsEditMode((v) => !v)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer flex items-center gap-1.5 min-h-[38px] ${
                isEditMode
                  ? 'bg-amber-600 border-amber-600 text-white shadow-sm'
                  : 'bg-white/85 dark:bg-stone-900/70 border-amber-200/90 dark:border-amber-800/60 text-stone-800 dark:text-amber-100 hover:bg-white dark:hover:bg-stone-800'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>{isEditMode ? 'پایان ویرایش' : 'چیدمان'}</span>
            </button>

            <button
              type="button"
              onClick={() => setIsPickerOpen((v) => !v)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 min-h-[38px] ${
                isPickerOpen
                  ? 'bg-stone-800 dark:bg-amber-500 text-white dark:text-stone-950'
                  : 'bg-gradient-to-l from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white shadow-sm shadow-orange-500/25'
              }`}
            >
              {isPickerOpen ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              <span>{isPickerOpen ? 'بستن' : 'افزودن منو'}</span>
            </button>
          </div>
        </div>

        {/* Shortcut Grid */}
        {items.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-8 gap-2.5 sm:gap-3">
            {items.map((item, idx) => {
              const Icon = item.icon;
              const isDragging = dragIdx === idx;
              const isDropTarget = dragOverIdx === idx && dragIdx !== null && dragIdx !== idx;

              return (
                <div
                  key={item.id}
                  draggable
                  onDragStart={() => setDragIdx(idx)}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (dragOverIdx !== idx) setDragOverIdx(idx);
                  }}
                  onDragLeave={() => {
                    if (dragOverIdx === idx) setDragOverIdx(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (dragIdx !== null && dragIdx !== idx) {
                      setFavoriteIds(reorderFavoriteMenus(dragIdx, idx, userId));
                    }
                    setDragIdx(null);
                    setDragOverIdx(null);
                  }}
                  onDragEnd={() => {
                    setDragIdx(null);
                    setDragOverIdx(null);
                  }}
                  onContextMenu={(e) => handleTileContextMenu(e, item.id, idx)}
                  style={{ animationDelay: `${Math.min(idx * 42, 320)}ms` }}
                  className={`fav-tile-in group relative rounded-2xl border bg-white/90 dark:bg-stone-900/75 backdrop-blur-xs transition-all duration-200 ${
                    isDropTarget
                      ? 'border-orange-500 ring-2 ring-orange-400/40 scale-[1.03]'
                      : isDragging
                      ? 'opacity-45 scale-95 border-amber-300 dark:border-amber-700'
                      : `border-amber-200/70 dark:border-amber-900/45 shadow-xs hover:shadow-md hover:shadow-orange-500/10 dark:hover:shadow-black/40 hover:-translate-y-1 ${item.tileHoverBorder} ${item.tileHoverTint}`
                  }`}
                >
                  {/* Quick unpin button (visible in Edit Mode or on hover) */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleRemove(item.id, item.titleFa);
                    }}
                    title="حذف از کارهای پرتکرار"
                    className={`absolute top-1.5 left-1.5 z-20 w-6 h-6 rounded-full bg-rose-500/90 hover:bg-rose-600 text-white flex items-center justify-center shadow-xs transition-all cursor-pointer ${
                      isEditMode
                        ? 'opacity-100 scale-100'
                        : 'opacity-0 scale-75 group-hover:opacity-100 group-hover:scale-100'
                    }`}
                  >
                    <X className="w-3.5 h-3.5 stroke-[2.5]" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleOpenItem(item.id)}
                    className="fav-shimmer-track relative overflow-hidden w-full h-full flex flex-col items-center text-center gap-2.5 p-3 sm:p-3.5 rounded-2xl cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
                  >
                    {/* Warm Gradient Icon Emblem */}
                    <div
                      className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${item.iconGradient} text-white shadow-lg ${item.iconGlowShadow} flex items-center justify-center ring-1 ring-white/35 transition-transform duration-300 ease-out group-hover:scale-110 group-hover:-rotate-3`}
                    >
                      <Icon className="w-6 h-6 stroke-[2]" />
                    </div>

                    <div className="space-y-0.5 min-w-0 w-full">
                      <span className="block text-xs font-black text-stone-900 dark:text-amber-50 truncate leading-snug">
                        {item.titleFa}
                      </span>
                      <span className="block text-[10px] text-stone-500 dark:text-stone-400 truncate">
                        {item.subtitleFa}
                      </span>
                    </div>
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-amber-300 dark:border-amber-800 bg-white/60 dark:bg-stone-900/40 p-6 text-center space-y-2">
            <Star className="w-6 h-6 text-amber-500 mx-auto" />
            <p className="text-xs font-bold text-stone-700 dark:text-amber-100">
              هنوز منویی به کارهای پرتکرار اضافه نکرده‌اید.
            </p>
            <p className="text-[11px] text-stone-500 dark:text-stone-400">
              روی هر آیتم در منوی کناری راست‌کلیک کنید یا از دکمه «افزودن منو» استفاده نمایید.
            </p>
          </div>
        )}

        {/* Quick Toggle Picker Drawer */}
        {isPickerOpen && (
          <div className="fav-menu-in rounded-2xl border border-amber-200/90 dark:border-amber-800/60 bg-white/95 dark:bg-stone-900/95 p-3.5 sm:p-4 space-y-3 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-amber-100 dark:border-stone-800">
              <span className="text-xs font-extrabold text-stone-800 dark:text-amber-100">
                انتخاب منوهای مورد علاقه برای نمایش در داشبورد
              </span>
              <button
                type="button"
                onClick={() => {
                  setFavoriteIds(resetFavoriteMenus(userId));
                  dispatchFavoriteToast('لیست کارهای پرتکرار به حالت پیشنهادی بازگردانده شد.', true);
                }}
                className="text-[11px] font-bold text-amber-700 dark:text-amber-300 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>بازنشانی پیش‌فرض</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
              {PICKER_MENU_IDS.map((pid) => {
                const meta = FAVORITE_MENU_CATALOG[pid];
                if (!meta) return null;
                const Icon = meta.icon;
                const pinned = favoriteIds.includes(pid);
                return (
                  <button
                    key={pid}
                    type="button"
                    onClick={() => {
                      const res = toggleFavoriteMenu(pid, userId);
                      dispatchFavoriteToast(
                        res.added
                          ? `«${meta.titleFa}» به کارهای پرتکرار اضافه شد.`
                          : `«${meta.titleFa}» از کارهای پرتکرار حذف شد.`,
                        res.added
                      );
                    }}
                    className={`flex items-center gap-2 p-2 rounded-xl border text-right transition-all cursor-pointer min-h-[44px] ${
                      pinned
                        ? 'border-orange-400 dark:border-orange-600 bg-orange-50/90 dark:bg-orange-950/40 text-stone-900 dark:text-amber-50'
                        : 'border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-950/50 text-stone-600 dark:text-stone-400 hover:border-amber-300 dark:hover:border-amber-700'
                    }`}
                  >
                    <span
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                        pinned
                          ? `bg-gradient-to-br ${meta.iconGradient} text-white shadow-xs`
                          : 'bg-stone-200/80 dark:bg-stone-800 text-stone-500 dark:text-stone-400'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </span>
                    <span className="text-[11px] font-bold truncate flex-1">{meta.titleFa}</span>
                    {pinned && <Check className="w-3.5 h-3.5 text-orange-600 dark:text-orange-400 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Right-Click Context Menu on Favorite Tiles */}
      {ctxMenu && (
        <div
          dir="rtl"
          role="menu"
          style={{ left: ctxMenu.x, top: ctxMenu.y }}
          onClick={(e) => e.stopPropagation()}
          className="fav-menu-in fixed z-[120] w-52 rounded-2xl border border-amber-200/90 dark:border-amber-800/70 bg-white/95 dark:bg-stone-900/95 backdrop-blur-md shadow-xl shadow-stone-900/15 dark:shadow-black/50 p-1.5 text-xs space-y-0.5"
        >
          <button
            type="button"
            onClick={() => {
              handleOpenItem(ctxMenu.id);
              setCtxMenu(null);
            }}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-stone-800 dark:text-stone-100 hover:bg-amber-50 dark:hover:bg-stone-800 font-bold cursor-pointer text-right"
          >
            <ExternalLink className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
            <span>باز کردن</span>
          </button>

          {ctxMenu.index > 0 && (
            <button
              type="button"
              onClick={() => {
                setFavoriteIds(reorderFavoriteMenus(ctxMenu.index, ctxMenu.index - 1, userId));
                setCtxMenu(null);
              }}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-stone-700 dark:text-stone-200 hover:bg-amber-50 dark:hover:bg-stone-800 font-semibold cursor-pointer text-right"
            >
              <ArrowRight className="w-3.5 h-3.5 text-orange-500" />
              <span>انتقال به راست</span>
            </button>
          )}

          {ctxMenu.index < favoriteIds.length - 1 && (
            <button
              type="button"
              onClick={() => {
                setFavoriteIds(reorderFavoriteMenus(ctxMenu.index, ctxMenu.index + 1, userId));
                setCtxMenu(null);
              }}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-stone-700 dark:text-stone-200 hover:bg-amber-50 dark:hover:bg-stone-800 font-semibold cursor-pointer text-right"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-orange-500" />
              <span>انتقال به چپ</span>
            </button>
          )}

          <div className="my-1 border-t border-stone-200/80 dark:border-stone-800" />

          <button
            type="button"
            onClick={() =>
              handleRemove(ctxMenu.id, resolveFavoriteMeta(ctxMenu.id).titleFa)
            }
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 font-bold cursor-pointer text-right"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>حذف از کارهای پرتکرار</span>
          </button>
        </div>
      )}
    </section>
  );
};
