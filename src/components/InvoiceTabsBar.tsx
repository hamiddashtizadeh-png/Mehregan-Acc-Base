import React, { useState } from 'react';
import { Plus, X, FileText, Pencil } from 'lucide-react';

export interface InvoiceTabChip {
  id: string;
  label: string;
  subLabel?: string;
  itemCount: number;
  isDirty: boolean;
  isEditing?: boolean;
  totalIrr?: number;
}

interface InvoiceTabsBarProps {
  tabs: InvoiceTabChip[];
  activeTabId: string;
  onSelectTab: (tabId: string) => void;
  onCreateTab: () => void;
  onCloseTab: (tabId: string) => void;
  accent?: 'emerald' | 'blue';
  newTabLabel?: string;
  maxTabs?: number;
}

export function InvoiceTabsBar({
  tabs,
  activeTabId,
  onSelectTab,
  onCreateTab,
  onCloseTab,
  accent = 'emerald',
  newTabLabel = 'فاکتور جدید',
  maxTabs = 12,
}: InvoiceTabsBarProps) {
  const [confirmCloseTab, setConfirmCloseTab] = useState<InvoiceTabChip | null>(null);

  const activeStyles =
    accent === 'emerald'
      ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
      : 'bg-blue-600 text-white border-blue-600 shadow-xs';
  const idleStyles =
    'bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800';
  const addStyles =
    accent === 'emerald'
      ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/50'
      : 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800 hover:bg-blue-100 dark:hover:bg-blue-900/50';

  const handleCloseClick = (e: React.MouseEvent, tab: InvoiceTabChip) => {
    e.stopPropagation();
    if (tab.isDirty) {
      setConfirmCloseTab(tab);
      return;
    }
    onCloseTab(tab.id);
  };

  return (
    <>
      <div
        dir="rtl"
        className="flex items-center gap-1.5 p-1.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs overflow-x-auto"
      >
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          {tabs.map((tab) => {
            const isActive = tab.id === activeTabId;
            return (
              <div
                key={tab.id}
                role="tab"
                tabIndex={0}
                aria-selected={isActive}
                onClick={() => {
                  if (!isActive) onSelectTab(tab.id);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    if (!isActive) onSelectTab(tab.id);
                  }
                }}
                className={`group inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-[11px] font-bold transition-all cursor-pointer shrink-0 max-w-[230px] ${
                  isActive ? activeStyles : idleStyles
                }`}
              >
                {tab.isEditing ? (
                  <Pencil className="w-3.5 h-3.5 shrink-0 opacity-90" />
                ) : (
                  <FileText className="w-3.5 h-3.5 shrink-0 opacity-80" />
                )}
                <div className="min-w-0 text-right leading-tight">
                  <div className="flex items-center gap-1">
                    <span className="truncate">{tab.label}</span>
                    {tab.isDirty && (
                      <span
                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                          isActive ? 'bg-amber-300' : 'bg-amber-500'
                        }`}
                        title="دارای تغییرات ثبت‌نشده"
                      />
                    )}
                  </div>
                  {(tab.subLabel || tab.itemCount > 0) && (
                    <div
                      className={`text-[10px] font-normal truncate ${
                        isActive ? 'text-white/80' : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {tab.subLabel ? `${tab.subLabel}` : ''}
                      {tab.subLabel && tab.itemCount > 0 ? ' • ' : ''}
                      {tab.itemCount > 0
                        ? `${tab.itemCount.toLocaleString('fa-IR')} قلم`
                        : ''}
                    </div>
                  )}
                </div>
                {tabs.length > 1 && (
                  <button
                    type="button"
                    onClick={(e) => handleCloseClick(e, tab)}
                    title="بستن این فاکتور"
                    aria-label={`بستن ${tab.label}`}
                    className={`p-0.5 rounded-md transition-colors cursor-pointer shrink-0 ${
                      isActive
                        ? 'hover:bg-white/20 text-white/80 hover:text-white'
                        : 'hover:bg-rose-100 dark:hover:bg-rose-950/60 text-slate-400 hover:text-rose-600'
                    }`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onCreateTab}
          disabled={tabs.length >= maxTabs}
          title={
            tabs.length >= maxTabs
              ? `حداکثر ${maxTabs} فاکتور هم‌زمان مجاز است`
              : `باز کردن ${newTabLabel} در تب جدید`
          }
          className={`inline-flex items-center gap-1 px-3 py-2 rounded-xl border text-[11px] font-bold transition-colors cursor-pointer shrink-0 disabled:opacity-40 disabled:cursor-not-allowed ${addStyles}`}
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{newTabLabel}</span>
        </button>
      </div>

      {/* Inline Close Dirty Tab Confirmation Modal */}
      {confirmCloseTab && (
        <div
          dir="rtl"
          className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center p-3"
        >
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 w-full max-w-sm p-5 shadow-2xl space-y-3">
            <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
              بستن «{confirmCloseTab.label}»
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              این فاکتور دارای اقلام یا تغییرات ثبت‌نشده است. آیا مطمئن هستید که می‌خواهید آن را ببندید؟
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmCloseTab(null)}
                className="px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 cursor-pointer"
              >
                انصراف
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = confirmCloseTab.id;
                  setConfirmCloseTab(null);
                  onCloseTab(id);
                }}
                className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
              >
                بستن بدون ذخیره
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
