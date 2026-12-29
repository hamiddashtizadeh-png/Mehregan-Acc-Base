import React, { useEffect, useState } from 'react';
import { MessageCircle, Smartphone, Copy, Check, X, Send } from 'lucide-react';
import { PartyRecord } from '../../types/foundation';
import { DisplayCurrencyMode } from '../../utils/currencyUtils';
import {
  buildPartyShareMessage,
  buildSmsUrl,
  buildWhatsAppUrl,
} from '../../utils/partyMessaging';

interface PartyShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  companyName?: string;
  party: Pick<PartyRecord, 'fullName' | 'partyCode' | 'mobile' | 'phone'>;
  netBalanceIrr: number;
  displayCurrency: DisplayCurrencyMode;
  openInvoicesCount?: number;
  pendingChequesCount?: number;
  pendingChequesIrr?: number;
  recentLines?: Array<{ dateJalali?: string; titleFa: string; debitIrr: number; creditIrr: number }>;
  dateJalali?: string;
}

export const PartyShareModal: React.FC<PartyShareModalProps> = ({
  isOpen,
  onClose,
  companyName,
  party,
  netBalanceIrr,
  displayCurrency,
  openInvoicesCount,
  pendingChequesCount,
  pendingChequesIrr,
  recentLines,
  dateJalali,
}) => {
  const [phone, setPhone] = useState(party.mobile || party.phone || '');
  const [includeDetails, setIncludeDetails] = useState(true);
  const [message, setMessage] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setPhone(party.mobile || party.phone || '');
    setMessage(
      buildPartyShareMessage({
        companyName,
        party,
        netBalanceIrr,
        displayCurrency,
        openInvoicesCount,
        pendingChequesCount,
        pendingChequesIrr,
        recentLines,
        dateJalali,
        includeDetails,
      })
    );
  }, [isOpen, party.fullName, netBalanceIrr, displayCurrency, includeDetails]);

  if (!isOpen) return null;

  const waUrl = buildWhatsAppUrl(phone, message);
  const smsUrl = buildSmsUrl(phone, message);

  const handleCopy = () => {
    navigator.clipboard?.writeText(message).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-70 flex items-center justify-center bg-slate-900/60 dark:bg-slate-950/75 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#09161a] shadow-2xl p-5 space-y-4 text-slate-900 dark:text-slate-100"
        onClick={(e) => e.stopPropagation()}
        dir="rtl"
      >
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <span className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
              <Send className="w-4 h-4" />
            </span>
            <div>
              <h3 className="text-sm font-black">ارسال صورت‌حساب و یادآوری</h3>
              <p className="text-[11px] text-slate-500">{party.fullName}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3 text-xs">
          <div className="flex flex-wrap items-end justify-between gap-2.5">
            <div className="flex-1 min-w-[200px]">
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                شماره همراه مخاطب:
              </label>
              <input
                type="text"
                dir="ltr"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="09123456789"
                className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono text-sm font-bold text-slate-900 dark:text-white outline-hidden focus:border-emerald-500"
              />
            </div>

            {recentLines && recentLines.length > 0 && (
              <label className="inline-flex items-center gap-2 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 cursor-pointer font-bold text-slate-700 dark:text-slate-300 shrink-0">
                <input
                  type="checkbox"
                  checked={includeDetails}
                  onChange={(e) => setIncludeDetails(e.target.checked)}
                  className="accent-emerald-600 w-4 h-4"
                />
                <span>افزودن ۵ گردش آخر</span>
              </label>
            )}
          </div>

          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              متن پیام (قابل ویرایش):
            </label>
            <textarea
              rows={7}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-3 text-xs leading-relaxed text-slate-900 dark:text-slate-100 outline-hidden focus:border-emerald-500 resize-y"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white py-2.5 px-3 text-xs font-bold transition-colors cursor-pointer"
          >
            <MessageCircle className="w-4 h-4" />
            <span>ارسال در واتساپ</span>
          </a>
          <a
            href={smsUrl}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white py-2.5 px-3 text-xs font-bold transition-colors cursor-pointer"
          >
            <Smartphone className="w-4 h-4" />
            <span>ارسال پیامک</span>
          </a>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 py-2.5 px-3 text-xs font-bold transition-colors cursor-pointer"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
            <span>{copied ? 'کپی شد!' : 'کپی متن'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
