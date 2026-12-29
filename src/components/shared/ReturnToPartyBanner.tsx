import React, { useEffect, useState } from 'react';
import { ArrowRight, X, UserCheck } from 'lucide-react';
import { WorkspaceTab } from '../layout/types';
import {
  PARTY_RETURN_CTX_EVENT,
  PartyDirectActionType,
  PartyReturnContext,
  clearPartyReturnContext,
  getPartyReturnContext,
  triggerReturnToParty,
} from '../../utils/partyActionBridge';

interface ReturnToPartyBannerProps {
  actions: PartyDirectActionType[];
  onNavigateTab?: (tab: WorkspaceTab) => void;
}

export const ReturnToPartyBanner: React.FC<ReturnToPartyBannerProps> = ({
  actions,
  onNavigateTab,
}) => {
  const [ctx, setCtx] = useState<PartyReturnContext | null>(() => {
    const current = getPartyReturnContext();
    return current && actions.includes(current.action) ? current : null;
  });

  useEffect(() => {
    const sync = () => {
      const current = getPartyReturnContext();
      setCtx(current && actions.includes(current.action) ? current : null);
    };
    sync();
    window.addEventListener(PARTY_RETURN_CTX_EVENT, sync);
    return () => window.removeEventListener(PARTY_RETURN_CTX_EVENT, sync);
  }, [actions.join(',')]);

  if (!ctx || !onNavigateTab) return null;

  const sourceLabel = ctx.sourceTab === 'SMART_AGENT' ? 'صورت‌حساب در ایجنت هوشمند' : 'پرونده کامل شخص';

  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-teal-200 dark:border-teal-800/70 bg-gradient-to-l from-teal-50 via-white to-sky-50/50 dark:from-[#0b2326] dark:via-[#0a1b1f] dark:to-[#0c1d24] px-3.5 py-2.5 shadow-xs">
      <div className="flex items-center gap-2 text-xs text-slate-800 dark:text-slate-100 min-w-0">
        <span className="w-7 h-7 rounded-lg bg-teal-600 text-white flex items-center justify-center shrink-0">
          <UserCheck className="w-3.5 h-3.5" />
        </span>
        <span className="truncate">
          آماده ثبت سند برای <strong className="font-black text-teal-800 dark:text-teal-300">«{ctx.partyNameFa}»</strong>
          <span className="hidden sm:inline text-slate-500 dark:text-slate-400"> — پس از ثبت می‌توانید سریع برگردید</span>
        </span>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => triggerReturnToParty(ctx, onNavigateTab)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white px-3 py-1.5 text-xs font-bold cursor-pointer transition-colors shadow-xs"
        >
          <ArrowRight className="w-3.5 h-3.5" />
          <span>بازگشت به {sourceLabel}</span>
        </button>
        <button
          type="button"
          onClick={() => clearPartyReturnContext()}
          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          title="بستن نوار بازگشت"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
