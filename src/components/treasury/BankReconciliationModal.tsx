import React, { useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  FileSpreadsheet,
  Upload,
  CheckCircle2,
  AlertCircle,
  X,
  Download,
  Scale,
  ArrowLeftRight,
} from 'lucide-react';
import { FoundationDataResponse } from '../../types/foundation';
import { Button, Badge } from '../ui';
import { exportToExcel } from '../../utils/exportUtils';
import {
  DisplayCurrencyMode,
  getCurrencyShortLabel,
  irrToDisplayAmount,
} from '../../utils/currencyUtils';
import { showToast } from '../ui/ToastProvider';

interface BankReconciliationModalProps {
  isOpen: boolean;
  onClose: () => void;
  foundationData: FoundationDataResponse;
  displayCurrency: DisplayCurrencyMode;
}

interface ParsedBankRow {
  rowIndex: number;
  date: string;
  description: string;
  reference: string;
  creditIrr: number; // deposit (واریز)
  debitIrr: number; // withdrawal (برداشت)
}

interface SystemReceiptCandidate {
  id: string;
  sourceType: 'TREASURY' | 'SALES';
  refNumber: string;
  dateJalali: string;
  partyName: string;
  amountIrr: number;
  description: string;
}

interface MatchedPair {
  bankRow: ParsedBankRow;
  systemRow: SystemReceiptCandidate;
  matchReason: string;
}

function normalizeDigits(val: unknown): string {
  const s = String(val ?? '').trim();
  const fa = '۰۱۲۳۴۵۶۷۸۹';
  const ar = '٠١٢٣٤٥٦٧٨٩';
  let out = s;
  for (let i = 0; i < 10; i++) {
    out = out.replace(new RegExp(fa[i], 'g'), String(i)).replace(new RegExp(ar[i], 'g'), String(i));
  }
  return out;
}

function parseAmountToNumber(val: unknown): number {
  if (typeof val === 'number') return Number.isFinite(val) ? Math.abs(val) : 0;
  const cleaned = normalizeDigits(val)
    .replace(/,/g, '')
    .replace(/٬/g, '')
    .replace(/\s+/g, '')
    .replace(/[^\d.-]/g, '');
  const n = Number(cleaned);
  return Number.isFinite(n) ? Math.abs(n) : 0;
}

function detectColumn(headers: string[], keywords: string[]): number {
  const norm = headers.map((h) => normalizeDigits(h).toLowerCase().replace(/\s+/g, ''));
  for (const kw of keywords) {
    const idx = norm.findIndex((h) => h.includes(kw));
    if (idx >= 0) return idx;
  }
  return -1;
}

export const BankReconciliationModal: React.FC<BankReconciliationModalProps> = ({
  isOpen,
  onClose,
  foundationData,
  displayCurrency,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState<string>('');
  const [headers, setHeaders] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<unknown[][]>([]);
  const [amountUnit, setAmountUnit] = useState<'IRR' | 'TOMAN'>('IRR');

  const [colDate, setColDate] = useState<number>(-1);
  const [colDesc, setColDesc] = useState<number>(-1);
  const [colRef, setColRef] = useState<number>(-1);
  const [colCredit, setColCredit] = useState<number>(-1);
  const [colDebit, setColDebit] = useState<number>(-1);
  const [activeTab, setActiveTab] = useState<'MATCHED' | 'BANK_ONLY' | 'SYSTEM_ONLY'>('BANK_ONLY');

  const currLabel = getCurrencyShortLabel(displayCurrency);

  const systemCandidates = useMemo<SystemReceiptCandidate[]>(() => {
    const list: SystemReceiptCandidate[] = [];
    const seenRefs = new Set<string>();

    (foundationData.treasuryTransactions || []).forEach((tx) => {
      if (tx.txType !== 'RECEIPT') return;
      const refNum = tx.txNumber || `TR-${tx.id}`;
      const key = `${refNum}_${tx.amountIrr}`;
      seenRefs.add(key);
      list.push({
        id: `tr-${tx.id}`,
        sourceType: 'TREASURY',
        refNumber: refNum,
        dateJalali: tx.dateJalali || '',
        partyName: tx.partyNameFa || '-',
        amountIrr: Number(tx.amountIrr || 0),
        description: tx.notesFa || '',
      });
    });

    (foundationData.salesReceipts || []).forEach((rc) => {
      const refNum = rc.trackingReference || rc.receiptNumber || `REC-${rc.id}`;
      const key = `${refNum}_${rc.amountIrr}`;
      if (seenRefs.has(key)) return;
      list.push({
        id: `sr-${rc.id}`,
        sourceType: 'SALES',
        refNumber: refNum,
        dateJalali: rc.paymentDateJalali || '',
        partyName: rc.customerTitleFa || '-',
        amountIrr: Number(rc.amountIrr || 0),
        description: rc.notesFa || `دریافت بابت فاکتور ${rc.invoiceNumber || ''}`,
      });
    });

    return list;
  }, [foundationData.treasuryTransactions, foundationData.salesReceipts]);

  const parsedBankDeposits = useMemo<ParsedBankRow[]>(() => {
    if (rawRows.length === 0 || colCredit < 0) return [];
    const multiplier = amountUnit === 'TOMAN' ? 10 : 1;
    const rows: ParsedBankRow[] = [];
    rawRows.forEach((row, idx) => {
      const creditRaw = parseAmountToNumber(row[colCredit]);
      const debitRaw = colDebit >= 0 ? parseAmountToNumber(row[colDebit]) : 0;
      const creditIrr = Math.round(creditRaw * multiplier);
      const debitIrr = Math.round(debitRaw * multiplier);
      if (creditIrr <= 0) return;
      rows.push({
        rowIndex: idx + 1,
        date: colDate >= 0 ? normalizeDigits(row[colDate]) : '-',
        description: colDesc >= 0 ? String(row[colDesc] ?? '').trim() : '-',
        reference: colRef >= 0 ? normalizeDigits(row[colRef]) : '',
        creditIrr,
        debitIrr,
      });
    });
    return rows;
  }, [rawRows, colDate, colDesc, colRef, colCredit, colDebit, amountUnit]);

  const reconciliation = useMemo(() => {
    const usedSystemIds = new Set<string>();
    const matched: MatchedPair[] = [];
    const bankOnly: ParsedBankRow[] = [];

    for (const b of parsedBankDeposits) {
      const bRef = b.reference.trim();
      const bDesc = normalizeDigits(b.description);

      // 1st priority: exact amount + reference match
      let candidate = systemCandidates.find((s) => {
        if (usedSystemIds.has(s.id)) return false;
        if (Math.abs(s.amountIrr - b.creditIrr) > 0) return false;
        const sRef = normalizeDigits(s.refNumber).trim();
        return Boolean(
          (bRef && sRef && (bRef.includes(sRef) || sRef.includes(bRef))) ||
            (sRef.length >= 4 && bDesc.includes(sRef))
        );
      });
      let reason = 'مبلغ و شماره پیگیری مطابق';

      // 2nd priority: exact amount + same date
      if (!candidate) {
        candidate = systemCandidates.find((s) => {
          if (usedSystemIds.has(s.id)) return false;
          if (Math.abs(s.amountIrr - b.creditIrr) > 0) return false;
          return Boolean(b.date && s.dateJalali && b.date.includes(s.dateJalali));
        });
        reason = 'مبلغ و تاریخ مطابق';
      }

      // 3rd priority: exact amount only
      if (!candidate) {
        candidate = systemCandidates.find(
          (s) => !usedSystemIds.has(s.id) && Math.abs(s.amountIrr - b.creditIrr) === 0
        );
        reason = 'مبلغ واریزی مطابق';
      }

      if (candidate) {
        usedSystemIds.add(candidate.id);
        matched.push({ bankRow: b, systemRow: candidate, matchReason: reason });
      } else {
        bankOnly.push(b);
      }
    }

    const systemOnly = systemCandidates.filter((s) => !usedSystemIds.has(s.id));

    return {
      matched,
      bankOnly,
      systemOnly,
      totalBankDepositIrr: parsedBankDeposits.reduce((acc, r) => acc + r.creditIrr, 0),
      totalMatchedIrr: matched.reduce((acc, p) => acc + p.bankRow.creditIrr, 0),
      totalBankOnlyIrr: bankOnly.reduce((acc, r) => acc + r.creditIrr, 0),
    };
  }, [parsedBankDeposits, systemCandidates]);

  if (!isOpen) return null;

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const firstSheet = wb.Sheets[wb.SheetNames[0]];
      const matrix = XLSX.utils.sheet_to_json<unknown[]>(firstSheet, { header: 1, defval: '' });
      if (matrix.length < 2) {
        showToast({ variant: 'error', title: 'فایل خالی است', message: 'ردیف داده‌ای در فایل اکسل یافت نشد.' });
        return;
      }

      const headerRowIdx = matrix.findIndex((r) => r.filter((c) => String(c ?? '').trim() !== '').length >= 2);
      const safeHeaderIdx = headerRowIdx >= 0 ? headerRowIdx : 0;
      const detectedHeaders = (matrix[safeHeaderIdx] || []).map((c, idx) => String(c ?? '').trim() || `ستون ${idx + 1}`);
      const dataRows = matrix
        .slice(safeHeaderIdx + 1)
        .filter((r) => r.some((c) => String(c ?? '').trim() !== ''));

      setFileName(file.name);
      setHeaders(detectedHeaders);
      setRawRows(dataRows);

      const dIdx = detectColumn(detectedHeaders, ['تاریخ', 'date']);
      const descIdx = detectColumn(detectedHeaders, ['شرح', 'توضیح', 'description', 'بابت']);
      const refIdx = detectColumn(detectedHeaders, ['پیگیری', 'ارجاع', 'مرجع', 'سریال', 'شماره', 'ref']);
      const crIdx = detectColumn(detectedHeaders, ['بستانکار', 'واریز', 'credit', 'ورودی', 'مبلغ']);
      const dbIdx = detectColumn(detectedHeaders, ['بدهکار', 'برداشت', 'debit', 'خروجی']);

      setColDate(dIdx);
      setColDesc(descIdx);
      setColRef(refIdx);
      setColCredit(crIdx >= 0 ? crIdx : 0);
      setColDebit(dbIdx);
      setActiveTab('MATCHED');

      showToast({
        variant: 'success',
        title: 'فایل گردش بانک خوانده شد',
        message: `${dataRows.length.toLocaleString('fa-IR')} ردیف از «${file.name}» بارگذاری گردید.`,
      });
    } catch {
      showToast({
        variant: 'error',
        title: 'خطا در خواندن فایل',
        message: 'لطفاً یک فایل معتبر Excel (.xlsx / .xls) یا CSV انتخاب کنید.',
      });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleExportReport = () => {
    const rows = [
      ...reconciliation.matched.map((p) => ({
        status: 'تطبیق‌شده',
        date: p.bankRow.date,
        ref: p.bankRow.reference || p.systemRow.refNumber,
        amount: irrToDisplayAmount(p.bankRow.creditIrr, displayCurrency),
        party: p.systemRow.partyName,
        note: `${p.matchReason} — ${p.bankRow.description}`,
      })),
      ...reconciliation.bankOnly.map((b) => ({
        status: 'فقط در بانک (ثبت‌نشده)',
        date: b.date,
        ref: b.reference || '-',
        amount: irrToDisplayAmount(b.creditIrr, displayCurrency),
        party: '-',
        note: b.description,
      })),
      ...reconciliation.systemOnly.map((s) => ({
        status: 'فقط در سیستم (نامشخص در بانک)',
        date: s.dateJalali,
        ref: s.refNumber,
        amount: irrToDisplayAmount(s.amountIrr, displayCurrency),
        party: s.partyName,
        note: s.description,
      })),
    ];

    exportToExcel(
      `مغایرت_گیری_بانکی_${Date.now()}`,
      'گزارش مغایرت بانکی',
      [
        { header: 'وضعیت', key: 'status', width: 26 },
        { header: 'تاریخ', key: 'date', width: 14 },
        { header: 'شماره مرجع/پیگیری', key: 'ref', width: 20 },
        { header: `مبلغ (${currLabel})`, key: 'amount', width: 18 },
        { header: 'طرف حساب', key: 'party', width: 24 },
        { header: 'توضیحات', key: 'note', width: 42 },
      ],
      rows
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div
        dir="rtl"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl w-full max-w-5xl overflow-hidden my-4"
      >
        {/* Header */}
        <div className="px-5 py-4 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
              <Scale className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-black text-slate-900 dark:text-slate-100">
                مغایرت‌گیری ساده بانکی (Excel / CSV)
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                تطبیق خودکار واریزی‌های صورت‌حساب بانک با دریافتی‌های ثبت‌شده در سیستم
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleFileUpload}
              className="hidden"
            />
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
              leftIcon={<Upload className="w-3.5 h-3.5" />}
            >
              بارگذاری اکسل گردش بانک
            </Button>
            {parsedBankDeposits.length > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleExportReport}
                leftIcon={<Download className="w-3.5 h-3.5" />}
              >
                خروجی گزارش
              </Button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              aria-label="بستن"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          {headers.length === 0 ? (
            <div className="py-12 px-6 border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-2xl text-center space-y-3 bg-slate-50/50 dark:bg-slate-800/30">
              <FileSpreadsheet className="w-12 h-12 text-emerald-600 dark:text-emerald-400 mx-auto" />
              <div className="text-sm font-black text-slate-800 dark:text-slate-100">
                فایل اکسل یا CSV گردش حساب بانک خود را انتخاب کنید
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
                ستون‌های تاریخ، شرح، شماره پیگیری و واریزی (بستانکار) به‌صورت خودکار تشخیص داده می‌شوند و با{' '}
                <strong className="tabular-nums">{systemCandidates.length.toLocaleString('fa-IR')}</strong> دریافتی ثبت‌شده مقایسه می‌گردند.
              </p>
              <Button
                type="button"
                variant="success"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                leftIcon={<Upload className="w-4 h-4" />}
              >
                انتخاب فایل صورت‌حساب بانک
              </Button>
            </div>
          ) : (
            <>
              {/* Column Mapper */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-slate-700 dark:text-slate-200">
                    فایل فعال: <span className="font-mono text-emerald-700 dark:text-emerald-300">{fileName}</span>
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">واحد مبالغ فایل بانک:</span>
                    <select
                      value={amountUnit}
                      onChange={(e) => setAmountUnit(e.target.value as 'IRR' | 'TOMAN')}
                      className="h-7 px-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs font-bold"
                    >
                      <option value="IRR">ریال</option>
                      <option value="TOMAN">تومان</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {[
                    { label: 'ستون تاریخ', val: colDate, set: setColDate },
                    { label: 'ستون واریزی (بستانکار)', val: colCredit, set: setColCredit },
                    { label: 'ستون برداشتی (بدهکار)', val: colDebit, set: setColDebit },
                    { label: 'ستون شماره پیگیری', val: colRef, set: setColRef },
                    { label: 'ستون شرح', val: colDesc, set: setColDesc },
                  ].map((f) => (
                    <label key={f.label} className="block">
                      <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 block mb-1">{f.label}</span>
                      <select
                        value={f.val}
                        onChange={(e) => f.set(Number(e.target.value))}
                        className="w-full h-8 px-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-[11px]"
                      >
                        <option value={-1}>— بدون ستون —</option>
                        {headers.map((h, i) => (
                          <option key={i} value={i}>{h}</option>
                        ))}
                      </select>
                    </label>
                  ))}
                </div>
              </div>

              {/* KPI Summary */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70">
                  <div className="text-emerald-700 dark:text-emerald-300 font-bold flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>تطبیق‌شده ({reconciliation.matched.length.toLocaleString('fa-IR')} مورد)</span>
                  </div>
                  <div className="text-base font-black text-emerald-900 dark:text-emerald-100 tabular-nums mt-1">
                    {irrToDisplayAmount(reconciliation.totalMatchedIrr, displayCurrency).toLocaleString('fa-IR')} {currLabel}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70">
                  <div className="text-amber-800 dark:text-amber-300 font-bold flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4" />
                    <span>فقط در بانک / ثبت‌نشده ({reconciliation.bankOnly.length.toLocaleString('fa-IR')})</span>
                  </div>
                  <div className="text-base font-black text-amber-900 dark:text-amber-100 tabular-nums mt-1">
                    {irrToDisplayAmount(reconciliation.totalBankOnlyIrr, displayCurrency).toLocaleString('fa-IR')} {currLabel}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800/70">
                  <div className="text-sky-800 dark:text-sky-300 font-bold flex items-center gap-1.5">
                    <ArrowLeftRight className="w-4 h-4" />
                    <span>فقط در سیستم ({reconciliation.systemOnly.length.toLocaleString('fa-IR')} مورد)</span>
                  </div>
                  <div className="text-base font-black text-sky-900 dark:text-sky-100 tabular-nums mt-1">
                    {parsedBankDeposits.length.toLocaleString('fa-IR')} واریزی در فایل
                  </div>
                </div>
              </div>

              {/* Tabs */}
              <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl w-fit text-xs">
                {[
                  { id: 'MATCHED' as const, label: `تطبیق‌شده (${reconciliation.matched.length.toLocaleString('fa-IR')})` },
                  { id: 'BANK_ONLY' as const, label: `فقط در بانک (${reconciliation.bankOnly.length.toLocaleString('fa-IR')})` },
                  { id: 'SYSTEM_ONLY' as const, label: `فقط در سیستم (${reconciliation.systemOnly.length.toLocaleString('fa-IR')})` },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTab(t.id)}
                    className={`px-3 py-1.5 rounded-lg font-bold transition-colors cursor-pointer tabular-nums ${
                      activeTab === t.id
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {/* Tables */}
              <div className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-x-auto">
                {activeTab === 'MATCHED' && (
                  <table className="w-full text-right text-xs">
                    <thead className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold">
                      <tr>
                        <th className="p-2.5">تاریخ بانک</th>
                        <th className="p-2.5">مبلغ ({currLabel})</th>
                        <th className="p-2.5">طرف حساب (سیستم)</th>
                        <th className="p-2.5">مرجع سیستم / بانک</th>
                        <th className="p-2.5">نوع تطبیق</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {reconciliation.matched.length === 0 ? (
                        <tr><td colSpan={5} className="p-6 text-center text-slate-400">مورد تطبیق‌شده‌ای یافت نشد.</td></tr>
                      ) : reconciliation.matched.map((p, idx) => (
                        <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="p-2.5 tabular-nums">{p.bankRow.date}</td>
                          <td className="p-2.5 font-black text-emerald-700 dark:text-emerald-400 tabular-nums">
                            {irrToDisplayAmount(p.bankRow.creditIrr, displayCurrency).toLocaleString('fa-IR')}
                          </td>
                          <td className="p-2.5 font-bold">{p.systemRow.partyName}</td>
                          <td className="p-2.5 font-mono text-[11px] tabular-nums">{p.systemRow.refNumber}{p.bankRow.reference ? ` / ${p.bankRow.reference}` : ''}</td>
                          <td className="p-2.5"><Badge variant="success" size="sm">{p.matchReason}</Badge></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}

                {activeTab === 'BANK_ONLY' && (
                  <table className="w-full text-right text-xs">
                    <thead className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold">
                      <tr>
                        <th className="p-2.5">ردیف</th>
                        <th className="p-2.5">تاریخ</th>
                        <th className="p-2.5">واریزی ({currLabel})</th>
                        <th className="p-2.5">شماره پیگیری</th>
                        <th className="p-2.5">شرح تراکنش بانک</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {reconciliation.bankOnly.length === 0 ? (
                        <tr><td colSpan={5} className="p-6 text-center text-emerald-600 font-bold">همه واریزی‌های بانک در سیستم ثبت شده‌اند!</td></tr>
                      ) : reconciliation.bankOnly.map((b) => (
                        <tr key={b.rowIndex} className="hover:bg-amber-50/40 dark:hover:bg-amber-950/20">
                          <td className="p-2.5 tabular-nums text-slate-500">{b.rowIndex}</td>
                          <td className="p-2.5 tabular-nums">{b.date}</td>
                          <td className="p-2.5 font-black text-amber-800 dark:text-amber-300 tabular-nums">
                            {irrToDisplayAmount(b.creditIrr, displayCurrency).toLocaleString('fa-IR')}
                          </td>
                          <td className="p-2.5 font-mono text-[11px] tabular-nums">{b.reference || '-'}</td>
                          <td className="p-2.5 text-slate-700 dark:text-slate-300">{b.description}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}

                {activeTab === 'SYSTEM_ONLY' && (
                  <table className="w-full text-right text-xs">
                    <thead className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold">
                      <tr>
                        <th className="p-2.5">تاریخ سیستم</th>
                        <th className="p-2.5">مبلغ ({currLabel})</th>
                        <th className="p-2.5">طرف حساب</th>
                        <th className="p-2.5">شماره مرجع</th>
                        <th className="p-2.5">شرح</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {reconciliation.systemOnly.length === 0 ? (
                        <tr><td colSpan={5} className="p-6 text-center text-emerald-600 font-bold">همه دریافتی‌های سیستم در فایل بانک تطبیق خوردند.</td></tr>
                      ) : reconciliation.systemOnly.map((s) => (
                        <tr key={s.id} className="hover:bg-sky-50/40 dark:hover:bg-sky-950/20">
                          <td className="p-2.5 tabular-nums">{s.dateJalali}</td>
                          <td className="p-2.5 font-black text-sky-800 dark:text-sky-300 tabular-nums">
                            {irrToDisplayAmount(s.amountIrr, displayCurrency).toLocaleString('fa-IR')}
                          </td>
                          <td className="p-2.5 font-bold">{s.partyName}</td>
                          <td className="p-2.5 font-mono text-[11px] tabular-nums">{s.refNumber}</td>
                          <td className="p-2.5 text-slate-600 dark:text-slate-400">{s.description || '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-slate-50 dark:bg-slate-800/70 border-t border-slate-200 dark:border-slate-700 flex justify-end">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            بستن
          </Button>
        </div>
      </div>
    </div>
  );
};
