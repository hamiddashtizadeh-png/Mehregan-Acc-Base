import React, { useMemo, useRef, useState } from 'react';
import {
  FileSpreadsheet,
  Upload,
  Sparkles,
  AlertTriangle,
  Download,
  RefreshCw,
  SlidersHorizontal,
  X,
  Check,
} from 'lucide-react';
import {
  Modal,
  Button,
  Select,
  Badge,
} from '../ui';
import type { PartyPrimaryType, PartyRecord } from '../../types/foundation';
import {
  DisplayCurrencyMode,
  displayAmountToIrr,
  getCurrencyLabel,
} from '../../utils/currencyUtils';
import { normalizePersianText } from '../../utils/itemExcelUtils';
import {
  analyzePartiesExcelFile,
  buildSmartParsedParties,
  downloadSamplePartiesExcelTemplate,
  PARTY_FIELD_DEFINITIONS,
  PartyColumnMapping,
  PartyExcelFieldKey,
  SmartPartyWorkbookAnalysis,
} from '../../utils/partyExcelUtils';

interface SmartPartyExcelImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  existingParties: PartyRecord[];
  displayCurrency: DisplayCurrencyMode;
  onSuccess: (messageFa: string) => Promise<void> | void;
}

export const SmartPartyExcelImportModal: React.FC<SmartPartyExcelImportModalProps> = ({
  isOpen,
  onClose,
  existingParties,
  displayCurrency,
  onSuccess,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [analysis, setAnalysis] = useState<SmartPartyWorkbookAnalysis | null>(null);
  const [selectedSheet, setSelectedSheet] = useState<string>('');
  const [mapping, setMapping] = useState<PartyColumnMapping | null>(null);
  const [excelCurrency, setExcelCurrency] = useState<DisplayCurrencyMode>(displayCurrency);
  const [showMappingEditor, setShowMappingEditor] = useState(true);

  const [defaultPrimaryType, setDefaultPrimaryType] = useState<PartyPrimaryType>('CUSTOMER');
  const [duplicateStrategy, setDuplicateStrategy] = useState<'UPDATE' | 'SKIP'>('UPDATE');
  const [registerOpeningBalances, setRegisterOpeningBalances] = useState(true);
  const [negativeBalanceMeansCreditor, setNegativeBalanceMeansCreditor] = useState(true);
  const [deselectedRowIndices, setDeselectedRowIndices] = useState<Set<number>>(new Set());

  // Inline row overrides for primaryType, balance direction, and balance amount
  const [typeOverrides, setTypeOverrides] = useState<Record<number, PartyPrimaryType>>({});
  const [balanceDirOverrides, setBalanceDirOverrides] = useState<Record<number, 'DEBTOR' | 'CREDITOR'>>({});
  const [balanceAmountOverrides, setBalanceAmountOverrides] = useState<Record<number, number>>({});

  const activeSheet = useMemo(() => {
    if (!analysis) return null;
    const key = selectedSheet || analysis.selectedSheetName;
    return analysis.sheets[key] || null;
  }, [analysis, selectedSheet]);

  const effectiveMapping = useMemo(() => {
    return mapping || activeSheet?.columnMapping || null;
  }, [mapping, activeSheet]);

  const parsedRows = useMemo(() => {
    if (!activeSheet || !effectiveMapping) return [];
    return buildSmartParsedParties({
      sheet: activeSheet,
      mapping: effectiveMapping,
      currencyMode: excelCurrency,
      defaultPrimaryType,
      negativeBalanceMeansCreditor,
    });
  }, [
    activeSheet,
    effectiveMapping,
    excelCurrency,
    defaultPrimaryType,
    negativeBalanceMeansCreditor,
  ]);

  const existingDuplicateSet = useMemo(() => {
    const byNationalId = new Set<string>();
    const byMobile = new Set<string>();
    const byName = new Set<string>();
    for (const p of existingParties) {
      if (p.nationalId) byNationalId.add(normalizePersianText(p.nationalId).toLowerCase());
      const mDigits = (p.mobile || '').replace(/[\s\-+]/g, '');
      if (mDigits.length >= 7) byMobile.add(mDigits);
      if (p.fullName) byName.add(normalizePersianText(p.fullName).toLowerCase());
    }
    return { byNationalId, byMobile, byName };
  }, [existingParties]);

  const rowsWithStatus = useMemo(() => {
    return parsedRows.map((row) => {
      const effectiveType = typeOverrides[row.rowIndex] || row.primaryType;
      const effectiveDir = balanceDirOverrides[row.rowIndex] || row.openingBalanceType;
      const effectiveDisplayAmount =
        balanceAmountOverrides[row.rowIndex] !== undefined
          ? balanceAmountOverrides[row.rowIndex]
          : row.openingBalanceDisplay;
      const effectiveIrr = displayAmountToIrr(effectiveDisplayAmount, excelCurrency);

      const nNorm = row.nationalId ? normalizePersianText(row.nationalId).toLowerCase() : '';
      const mDigits = (row.mobile || '').replace(/[\s\-+]/g, '');
      const nameNorm = normalizePersianText(row.fullName).toLowerCase();

      const isDuplicate =
        (nNorm && existingDuplicateSet.byNationalId.has(nNorm)) ||
        (mDigits.length >= 7 && existingDuplicateSet.byMobile.has(mDigits)) ||
        existingDuplicateSet.byName.has(nameNorm);

      return {
        ...row,
        primaryType: effectiveType,
        openingBalanceType: effectiveDir,
        openingBalanceDisplay: effectiveDisplayAmount,
        openingBalanceIrr: effectiveIrr,
        isDuplicate,
        checked: row.isValid && !deselectedRowIndices.has(row.rowIndex),
      };
    });
  }, [
    parsedRows,
    typeOverrides,
    balanceDirOverrides,
    balanceAmountOverrides,
    excelCurrency,
    existingDuplicateSet,
    deselectedRowIndices,
  ]);

  const selectedRows = useMemo(() => rowsWithStatus.filter((r) => r.checked), [rowsWithStatus]);

  const openingTotals = useMemo(() => {
    let debtorIrr = 0;
    let creditorIrr = 0;
    let countWithBalance = 0;
    for (const r of selectedRows) {
      if (r.openingBalanceIrr > 0) {
        countWithBalance++;
        if (r.openingBalanceType === 'DEBTOR') debtorIrr += r.openingBalanceIrr;
        else creditorIrr += r.openingBalanceIrr;
      }
    }
    return { debtorIrr, creditorIrr, countWithBalance };
  }, [selectedRows]);

  const autoDetectedCount = useMemo(() => {
    if (!effectiveMapping) return 0;
    return Object.values(effectiveMapping).filter(Boolean).length;
  }, [effectiveMapping]);

  const resetFileState = () => {
    setAnalysis(null);
    setSelectedSheet('');
    setMapping(null);
    setDeselectedRowIndices(new Set());
    setTypeOverrides({});
    setBalanceDirOverrides({});
    setBalanceAmountOverrides({});
    setErrorMsg(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleClose = () => {
    resetFileState();
    onClose();
  };

  const handleProcessFile = async (file: File) => {
    setErrorMsg(null);
    setParsing(true);
    try {
      const result = await analyzePartiesExcelFile(file);
      const sheet = result.sheets[result.selectedSheetName];
      if (!sheet || sheet.rawRows.length === 0) {
        throw new Error('هیچ ردیف داده‌ای در فایل اکسل یافت نشد.');
      }
      setAnalysis(result);
      setSelectedSheet(result.selectedSheetName);
      setMapping({ ...sheet.columnMapping });
      setExcelCurrency(sheet.detectedCurrency);
      setDeselectedRowIndices(new Set());
      setTypeOverrides({});
      setBalanceDirOverrides({});
      setBalanceAmountOverrides({});
      setShowMappingEditor(true);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'خطا در تحلیل فایل اکسل اشخاص. لطفاً فرمت فایل را بررسی کنید.'
      );
    } finally {
      setParsing(false);
    }
  };

  const handleSheetChange = (nextSheet: string) => {
    if (!analysis) return;
    setSelectedSheet(nextSheet);
    const sh = analysis.sheets[nextSheet];
    if (sh) {
      setMapping({ ...sh.columnMapping });
      setExcelCurrency(sh.detectedCurrency);
      setDeselectedRowIndices(new Set());
      setTypeOverrides({});
      setBalanceDirOverrides({});
      setBalanceAmountOverrides({});
    }
  };

  const handleMappingChange = (field: PartyExcelFieldKey, headerName: string) => {
    if (!effectiveMapping) return;
    setMapping({
      ...effectiveMapping,
      [field]: headerName,
    });
  };

  const toggleRow = (rowIndex: number) => {
    setDeselectedRowIndices((prev) => {
      const next = new Set(prev);
      if (next.has(rowIndex)) next.delete(rowIndex);
      else next.add(rowIndex);
      return next;
    });
  };

  const toggleAllRows = () => {
    if (selectedRows.length === rowsWithStatus.filter((r) => r.isValid).length) {
      setDeselectedRowIndices(new Set(rowsWithStatus.map((r) => r.rowIndex)));
    } else {
      setDeselectedRowIndices(new Set());
    }
  };

  const handleSubmitImport = async () => {
    if (!effectiveMapping?.fullName) {
      setErrorMsg('لطفاً حداقل ستون «نام / عنوان شخص» را مشخص نمایید.');
      return;
    }
    if (selectedRows.length === 0) {
      setErrorMsg('حداقل یک شخص باید برای ورود انتخاب شده باشد.');
      return;
    }

    setErrorMsg(null);
    setSubmitting(true);
    try {
      const payload = {
        parties: selectedRows.map((r) => ({
          fullName: r.fullName,
          primaryType: r.primaryType,
          personType: r.personType,
          mobile: r.mobile || undefined,
          phone: r.phone || undefined,
          nationalId: r.nationalId || undefined,
          economicCode: r.economicCode || undefined,
          companyTitle: r.companyTitle || undefined,
          province: r.province,
          city: r.city,
          postalCode: r.postalCode || undefined,
          addressFa: r.addressFa || undefined,
          creditLimitIrr: r.creditLimitIrr,
          notes: r.notes || undefined,
          openingBalanceType: r.openingBalanceType,
          openingBalanceIrr: r.openingBalanceIrr,
        })),
        defaultPrimaryType,
        duplicateStrategy,
        registerOpeningBalances,
      };

      const res = await fetch('/api/parties/import-excel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.messageFa || 'خطا در ثبت اشخاص از فایل اکسل.');
      }

      const msg = json.messageFa || `${selectedRows.length} شخص با موفقیت وارد شد.`;
      resetFileState();
      onClose();
      await onSuccess(msg);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در ورود گروهی اشخاص.');
    } finally {
      setSubmitting(false);
    }
  };

  const currLabel = getCurrencyLabel(excelCurrency);

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      size="xl"
      title={
        <span className="flex items-center gap-2">
          <FileSpreadsheet className="w-5 h-5 text-blue-600 dark:text-blue-400" />
          ورود هوشمند اشخاص و مانده افتتاحیه از اکسل
        </span>
      }
      subtitle="فایل اکسل مشتریان، تأمین‌کنندگان یا لیست اشخاص را بارگذاری کنید تا مشخصات و مانده بدهکار/بستانکار اول دوره آن‌ها به‌صورت هوشمند استخراج و مستقیماً در سند افتتاحیه #101 ثبت شود."
    >
      <div className="space-y-4">
        {errorMsg && (
          <div className="flex items-start gap-2.5 p-3 rounded-xl border border-rose-200 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 text-xs">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
            <span className="flex-1 leading-relaxed">{errorMsg}</span>
          </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx,.xls,.csv"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleProcessFile(file);
          }}
        />

        {!analysis ? (
          <div className="space-y-4">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const file = e.dataTransfer.files?.[0];
                if (file) handleProcessFile(file);
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all ${
                isDragging
                  ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/30'
                  : 'border-slate-300 dark:border-slate-700 hover:border-blue-400 hover:bg-slate-50 dark:hover:bg-slate-800/40'
              }`}
            >
              <div className="mx-auto w-14 h-14 rounded-2xl bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 flex items-center justify-center mb-3">
                {parsing ? <RefreshCw className="w-7 h-7 animate-spin" /> : <Upload className="w-7 h-7" />}
              </div>
              <h4 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                {parsing ? 'در حال تحلیل هوشمند ستون‌ها و مانده حساب اشخاص...' : 'فایل اکسل اشخاص را اینجا بکشید یا کلیک کنید'}
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 max-w-lg mx-auto leading-relaxed">
                پشتیبانی از فرمت‌های XLSX، XLS و CSV · تشخیص خودکار نام، شماره تماس، کد ملی، نقش (مشتری/تأمین‌کننده) و مانده بدهکار/بستانکار اول دوره با انتقال مستقیم به سند افتتاحیه
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={(e) => {
                    e.stopPropagation();
                    fileInputRef.current?.click();
                  }}
                  leftIcon={<Upload className="w-4 h-4" />}
                >
                  انتخاب فایل اکسل
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={(e) => {
                    e.stopPropagation();
                    downloadSamplePartiesExcelTemplate(displayCurrency);
                  }}
                  leftIcon={<Download className="w-4 h-4" />}
                >
                  دانلود نمونه اکسل اشخاص
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* File Summary Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-2.5 text-xs">
                <span className="inline-flex items-center gap-1.5 font-extrabold text-slate-900 dark:text-slate-100">
                  <Sparkles className="w-4 h-4 text-blue-600" />
                  {analysis.fileName}
                </span>
                <span className="text-slate-400">·</span>
                <span className="text-slate-600 dark:text-slate-400">
                  {activeSheet?.hasExplicitHeader
                    ? `سرستون در سطر ${activeSheet.headerRowIndex} تشخیص داده شد`
                    : 'تشخیص محتوایی بدون سطر سرستون'}
                </span>
                <span className="text-slate-400">·</span>
                <span className="font-bold text-blue-700 dark:text-blue-400">
                  {autoDetectedCount} ستون به‌صورت هوشمند تطبیق داده شد
                </span>
              </div>

              <div className="flex items-center gap-2">
                {analysis.sheetNames.length > 1 && (
                  <select
                    value={selectedSheet}
                    onChange={(e) => handleSheetChange(e.target.value)}
                    className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100"
                    aria-label="انتخاب شیت اکسل"
                  >
                    {analysis.sheetNames.map((name) => (
                      <option key={name} value={name}>
                        شیت: {name} ({analysis.sheets[name]?.rawRows.length || 0} ردیف)
                      </option>
                    ))}
                  </select>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowMappingEditor((v) => !v)}
                  leftIcon={<SlidersHorizontal className="w-3.5 h-3.5" />}
                >
                  {showMappingEditor ? 'بستن تنظیم ستون‌ها' : 'تنظیم تطبیق ستون‌ها'}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={resetFileState}
                  leftIcon={<X className="w-3.5 h-3.5" />}
                >
                  تغییر فایل
                </Button>
              </div>
            </div>

            {/* Smart Column Mapping Grid */}
            {showMappingEditor && activeSheet && effectiveMapping && (
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
                    تطبیق هوشمند ستون‌های اکسل با مشخصات اشخاص
                  </h4>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    در صورت نیاز می‌توانید هر ستون را دستی تغییر دهید
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {PARTY_FIELD_DEFINITIONS.map((def) => {
                    const currentCol = effectiveMapping[def.key] || '';
                    const conf = activeSheet.confidenceByField[def.key];
                    return (
                      <div key={def.key} className="space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <label className="font-bold text-slate-700 dark:text-slate-300">
                            {def.labelFa}
                            {def.required && <span className="text-rose-500 mr-0.5">*</span>}
                          </label>
                          {currentCol && conf ? (
                            <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">
                              خودکار
                            </span>
                          ) : null}
                        </div>
                        <select
                          value={currentCol}
                          onChange={(e) => handleMappingChange(def.key, e.target.value)}
                          className={`w-full px-2.5 py-1.5 text-xs rounded-lg border bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500 ${
                            currentCol
                              ? 'border-emerald-300 dark:border-emerald-700'
                              : def.required
                              ? 'border-rose-300 dark:border-rose-700'
                              : 'border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          <option value="">— بدون ستون ({def.hintFa}) —</option>
                          {activeSheet.headers.map((h) => (
                            <option key={h} value={h}>
                              {h}
                            </option>
                          ))}
                        </select>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Import Configuration Controls */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                  واحد مبالغ در فایل اکسل
                </label>
                <Select
                  value={excelCurrency}
                  onChange={(e) => setExcelCurrency(e.target.value as DisplayCurrencyMode)}
                >
                  <option value="IRT">تومان (تبدیل خودکار به ریال)</option>
                  <option value="IRR">ریال (ثبت مستقیم ریالی)</option>
                </Select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                  نقش پیش‌فرض (در نبود ستون نوع شخص)
                </label>
                <Select
                  value={defaultPrimaryType}
                  onChange={(e) => setDefaultPrimaryType(e.target.value as PartyPrimaryType)}
                >
                  <option value="CUSTOMER">مشتری</option>
                  <option value="SUPPLIER">تأمین‌کننده</option>
                  <option value="INSTALLER">نصاب / تکنسین</option>
                  <option value="PARTNER_OTHER">همکار / سایر</option>
                </Select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                  تفسیر علامت منفی در ستون مانده تک‌ستونی
                </label>
                <Select
                  value={negativeBalanceMeansCreditor ? 'CREDITOR' : 'DEBTOR'}
                  onChange={(e) => setNegativeBalanceMeansCreditor(e.target.value === 'CREDITOR')}
                >
                  <option value="CREDITOR">منفی = بستانکار / مثبت = بدهکار</option>
                  <option value="DEBTOR">منفی = بدهکار / مثبت = بستانکار</option>
                </Select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                  موارد تکراری
                </label>
                <Select
                  value={duplicateStrategy}
                  onChange={(e) => setDuplicateStrategy(e.target.value as 'UPDATE' | 'SKIP')}
                >
                  <option value="UPDATE">به‌روزرسانی مشخصات و مانده</option>
                  <option value="SKIP">رد کردن افراد تکراری</option>
                </Select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
              <label className="inline-flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300 font-bold">
                <input
                  type="checkbox"
                  checked={registerOpeningBalances}
                  onChange={(e) => setRegisterOpeningBalances(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span>ثبت خودکار مانده حساب بدهکار و بستانکار هر شخص در سند افتتاحیه (#101)</span>
              </label>

              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <span className="text-slate-600 dark:text-slate-400">
                  انتخاب‌شده: <strong className="text-slate-900 dark:text-white">{selectedRows.length.toLocaleString('fa-IR')}</strong> از{' '}
                  <strong>{rowsWithStatus.length.toLocaleString('fa-IR')}</strong>
                </span>
                {registerOpeningBalances && openingTotals.countWithBalance > 0 && (
                  <>
                    <Badge variant="danger" size="sm">
                      بدهکاران: {(openingTotals.debtorIrr / (excelCurrency === 'IRR' ? 1 : 10)).toLocaleString('fa-IR')} {currLabel}
                    </Badge>
                    <Badge variant="success" size="sm">
                      بستانکاران: {(openingTotals.creditorIrr / (excelCurrency === 'IRR' ? 1 : 10)).toLocaleString('fa-IR')} {currLabel}
                    </Badge>
                  </>
                )}
              </div>
            </div>

            {/* Preview Table */}
            <div className="max-h-72 overflow-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full text-right border-collapse text-xs">
                <thead className="sticky top-0 z-10 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-b border-slate-200 dark:border-slate-700">
                  <tr>
                    <th className="p-2.5 text-center w-9">
                      <input
                        type="checkbox"
                        checked={
                          rowsWithStatus.length > 0 &&
                          selectedRows.length === rowsWithStatus.filter((r) => r.isValid).length
                        }
                        onChange={toggleAllRows}
                        className="rounded border-slate-300 text-blue-600"
                        aria-label="انتخاب همه اشخاص"
                      />
                    </th>
                    <th className="p-2.5">نام و مشخصات شخص</th>
                    <th className="p-2.5">نقش</th>
                    <th className="p-2.5">موبایل / تلفن</th>
                    <th className="p-2.5">نوع مانده</th>
                    <th className="p-2.5 text-left">مانده اول دوره ({currLabel})</th>
                    <th className="p-2.5 text-center">وضعیت</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-900">
                  {rowsWithStatus.slice(0, 200).map((row) => (
                    <tr
                      key={row.rowIndex}
                      className={`${
                        !row.checked
                          ? 'opacity-50 bg-slate-50/50 dark:bg-slate-900/40'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <td className="p-2 text-center">
                        <input
                          type="checkbox"
                          checked={row.checked}
                          onChange={() => toggleRow(row.rowIndex)}
                          className="rounded border-slate-300 text-blue-600"
                        />
                      </td>
                      <td className="p-2 min-w-[180px]">
                        <div className="font-bold text-slate-900 dark:text-slate-100">{row.fullName}</div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 flex flex-wrap gap-x-2">
                          <span>{row.personType === 'LEGAL' ? 'حقوقی' : 'حقیقی'}</span>
                          {row.nationalId && <span className="font-mono">· کد ملی: {row.nationalId}</span>}
                          {row.city && <span>· {row.city}</span>}
                        </div>
                      </td>
                      <td className="p-2">
                        <select
                          value={row.primaryType}
                          onChange={(e) =>
                            setTypeOverrides((prev) => ({
                              ...prev,
                              [row.rowIndex]: e.target.value as PartyPrimaryType,
                            }))
                          }
                          className="px-2 py-1 text-[11px] font-bold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200"
                        >
                          <option value="CUSTOMER">مشتری</option>
                          <option value="SUPPLIER">تأمین‌کننده</option>
                          <option value="INSTALLER">نصاب / تکنسین</option>
                          <option value="PARTNER_OTHER">همکار / سایر</option>
                        </select>
                      </td>
                      <td className="p-2 font-mono text-[11px] text-slate-700 dark:text-slate-300" dir="ltr">
                        {row.mobile || row.phone || '—'}
                      </td>
                      <td className="p-2">
                        <select
                          value={row.openingBalanceType}
                          onChange={(e) =>
                            setBalanceDirOverrides((prev) => ({
                              ...prev,
                              [row.rowIndex]: e.target.value as 'DEBTOR' | 'CREDITOR',
                            }))
                          }
                          className={`px-2 py-1 text-[11px] font-bold rounded-lg border ${
                            row.openingBalanceDisplay <= 0
                              ? 'border-slate-200 dark:border-slate-700 text-slate-500 bg-white dark:bg-slate-900'
                              : row.openingBalanceType === 'DEBTOR'
                              ? 'border-rose-200 bg-rose-50 text-rose-700 dark:bg-rose-950/30 dark:text-rose-300'
                              : 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300'
                          }`}
                        >
                          <option value="DEBTOR">بدهکار (به ما بدهکار است)</option>
                          <option value="CREDITOR">بستانکار (ما بدهکاریم)</option>
                        </select>
                      </td>
                      <td className="p-2 text-left">
                        <input
                          type="number"
                          min={0}
                          value={row.openingBalanceDisplay}
                          onChange={(e) =>
                            setBalanceAmountOverrides((prev) => ({
                              ...prev,
                              [row.rowIndex]: Math.max(0, Number(e.target.value) || 0),
                            }))
                          }
                          className="w-32 px-2 py-1 text-left font-mono font-bold text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                          dir="ltr"
                        />
                      </td>
                      <td className="p-2 text-center">
                        {row.isDuplicate ? (
                          <Badge variant={duplicateStrategy === 'UPDATE' ? 'warning' : 'neutral'} size="sm">
                            {duplicateStrategy === 'UPDATE' ? 'به‌روزرسانی' : 'رد می‌شود'}
                          </Badge>
                        ) : (
                          <Badge variant="success" size="sm">
                            جدید
                          </Badge>
                        )}
                      </td>
                    </tr>
                  ))}
                  {rowsWithStatus.length === 0 && (
                    <tr>
                      <td colSpan={7} className="p-8 text-center text-slate-500">
                        شخصی با ستون انتخاب‌شده یافت نشد. لطفاً ستون «نام / عنوان شخص» را در بالا انتخاب کنید.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {rowsWithStatus.length > 200 && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                نمایش ۲۰۰ ردیف اول در پیش‌نمایش؛ تمامی {selectedRows.length.toLocaleString('fa-IR')} ردیف انتخاب‌شده هنگام ثبت نهایی وارد خواهند شد.
              </p>
            )}

            {/* Footer Actions */}
            <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <Button type="button" variant="ghost" onClick={handleClose} disabled={submitting}>
                انصراف
              </Button>
              <Button
                type="button"
                variant="primary"
                onClick={handleSubmitImport}
                isLoading={submitting}
                disabled={selectedRows.length === 0 || submitting}
                leftIcon={<Check className="w-4 h-4" />}
              >
                ثبت {selectedRows.length.toLocaleString('fa-IR')} شخص و ارسال مانده به سند افتتاحیه
              </Button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};
