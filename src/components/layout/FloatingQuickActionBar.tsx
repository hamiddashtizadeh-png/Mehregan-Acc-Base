import React, { useState } from 'react';
import {
  Plus,
  X,
  ShoppingCart,
  ShoppingBag,
  CreditCard,
  Users,
  Search,
  Printer,
  DatabaseBackup,
  NotebookPen,
} from 'lucide-react';
import { WorkspaceTab } from './types';

interface FloatingQuickActionBarProps {
  onNavigateTab: (tab: WorkspaceTab) => void;
  onOpenGlobalSearch: () => void;
  onOpenPrintTemplates: () => void;
  onRunQuickBackup: () => void;
  onOpenActionDrafts?: () => void;
}

export const FloatingQuickActionBar: React.FC<FloatingQuickActionBarProps> = ({
  onNavigateTab,
  onOpenGlobalSearch,
  onOpenPrintTemplates,
  onRunQuickBackup,
  onOpenActionDrafts,
}) => {
  const [open, setOpen] = useState(false);

  const actions = [
    ...(onOpenActionDrafts
      ? [
          {
            label: 'دفتر پیش‌نویس سریع',
            icon: NotebookPen,
            color: 'bg-amber-500 hover:bg-amber-600 text-slate-950',
            onClick: () => {
              onOpenActionDrafts();
              setOpen(false);
            },
          },
        ]
      : []),
    {
      label: 'فاکتور فروش جدید',
      icon: ShoppingCart,
      color: 'bg-emerald-600 hover:bg-emerald-700 text-white',
      onClick: () => {
        onNavigateTab('SALES');
        setOpen(false);
      },
    },
    {
      label: 'فاکتور خرید جدید',
      icon: ShoppingBag,
      color: 'bg-sky-600 hover:bg-sky-700 text-white',
      onClick: () => {
        onNavigateTab('PURCHASES');
        setOpen(false);
      },
    },
    {
      label: 'دریافت، پرداخت و چک',
      icon: CreditCard,
      color: 'bg-amber-600 hover:bg-amber-700 text-white',
      onClick: () => {
        onNavigateTab('TREASURY');
        setOpen(false);
      },
    },
    {
      label: 'اشخاص و طرف حساب',
      icon: Users,
      color: 'bg-indigo-600 hover:bg-indigo-700 text-white',
      onClick: () => {
        onNavigateTab('PARTIES');
        setOpen(false);
      },
    },
    {
      label: 'جستجوی سریع (Ctrl+K)',
      icon: Search,
      color: 'bg-slate-800 hover:bg-slate-900 dark:bg-slate-700 dark:hover:bg-slate-600 text-white',
      onClick: () => {
        onOpenGlobalSearch();
        setOpen(false);
      },
    },
    {
      label: 'قالب چاپ فاکتور و چک',
      icon: Printer,
      color: 'bg-violet-600 hover:bg-violet-700 text-white',
      onClick: () => {
        onOpenPrintTemplates();
        setOpen(false);
      },
    },
    {
      label: 'پشتیبان‌گیری فوری',
      icon: DatabaseBackup,
      color: 'bg-teal-600 hover:bg-teal-700 text-white',
      onClick: () => {
        onRunQuickBackup();
        setOpen(false);
      },
    },
  ];

  return (
    <div
      dir="rtl"
      className="no-print hidden md:flex fixed left-5 bottom-5 z-40 flex-col items-start gap-2"
    >
      {open && (
        <div className="flex flex-col items-start gap-1.5 mb-1">
          {actions.map((act) => {
            const Icon = act.icon;
            return (
              <button
                key={act.label}
                type="button"
                onClick={act.onClick}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold shadow-lg transition-transform hover:scale-[1.03] cursor-pointer ${act.color}`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{act.label}</span>
              </button>
            );
          })}
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={`inline-flex items-center gap-2 h-11 px-4 rounded-2xl text-xs font-black shadow-xl transition-all cursor-pointer border ${
          open
            ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-700'
            : 'bg-sky-600 hover:bg-sky-700 text-white border-sky-500'
        }`}
        title="نوار دسترسی سریع ثبت جدید"
      >
        {open ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
        <span>{open ? 'بستن' : 'ثبت جدید'}</span>
      </button>
    </div>
  );
};
