import React, { useState, useEffect } from 'react';
import { Printer, CreditCard, RotateCcw, Check, FileText, X } from 'lucide-react';
import { Button } from '../ui';
import { showToast } from '../ui/ToastProvider';
import {
  DEFAULT_INVOICE_PRINT_TEMPLATE,
  InvoicePrintTemplateConfig,
  loadInvoicePrintTemplate,
  saveInvoicePrintTemplate,
} from '../../utils/printTemplateSettings';
import { ChequePrintModal } from '../treasury/ChequePrintModal';
import { ChequeRecord } from '../../types/foundation';

interface PrintTemplateSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  companyName?: string;
}

const SAMPLE_CHEQUE: ChequeRecord = {
  id: 0,
  chequeNumber: '1405000123456789',
  chequeType: 'OUTBOUND',
  partyId: 0,
  partyNameFa: 'نام نمونه گیرنده چک',
  bankNameFa: 'بانک ملت',
  branchNameFa: 'شعبه مرکزی',
  accountNumber: '0123456789',
  amountIrr: 150000000,
  issueDateJalali: '1405/01/20',
  dueDateJalali: '1405/02/20',
  status: 'IN_HAND',
  notesFa: 'بابت تست موقعیت چاپ روی برگ چک بانکی',
  actorUserId: 1,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

export const PrintTemplateSettingsModal: React.FC<PrintTemplateSettingsModalProps> = ({
  isOpen,
  onClose,
  companyName = 'مجموعه تجاری',
}) => {
  const [config, setConfig] = useState<InvoicePrintTemplateConfig>(() => loadInvoicePrintTemplate());
  const [showChequeCalibrator, setShowChequeCalibrator] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setConfig(loadInvoicePrintTemplate());
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSave = () => {
    saveInvoicePrintTemplate(config);
    showToast({
      variant: 'success',
      title: 'قالب چاپ ذخیره شد',
      message: 'تنظیمات چاپ فاکتور در کل برنامه اعمال گردید.',
    });
    onClose();
  };

  const handleReset = () => {
    setConfig({ ...DEFAULT_INVOICE_PRINT_TEMPLATE });
  };

  return (
    <>
      <div className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
        <div
          dir="rtl"
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl w-full max-w-4xl overflow-hidden my-4"
        >
          {/* Header */}
          <div className="px-5 py-4 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-sky-100 dark:bg-sky-900/50 text-sky-700 dark:text-sky-300 flex items-center justify-center">
                <Printer className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-black text-slate-900 dark:text-slate-100">
                  طراحی قالب چاپ فاکتور و تنظیم برگ چک
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  این تنظیمات برای همه اصناف و فاکتورهای چاپی ذخیره و اعمال می‌شود
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-700/60 transition-colors cursor-pointer"
              aria-label="بستن"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body */}
          <div className="p-5 grid grid-cols-1 lg:grid-cols-2 gap-5 max-h-[75vh] overflow-y-auto">
            {/* Controls Column */}
            <div className="space-y-4">
              <div className="space-y-2">
                <h3 className="text-xs font-extrabold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                  <span>عناصر قابل نمایش در فاکتور چاپی</span>
                </h3>

                <label className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/40 cursor-pointer hover:border-sky-300 dark:hover:border-sky-700 transition-colors">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-100">نمایش لوگو / آرم بالای فاکتور</span>
                  <input
                    type="checkbox"
                    checked={config.showLogo}
                    onChange={(e) => setConfig((c) => ({ ...c, showLogo: e.target.checked }))}
                    className="w-4 h-4 accent-sky-600"
                  />
                </label>

                <label className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/40 cursor-pointer hover:border-sky-300 dark:hover:border-sky-700 transition-colors">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-100">نمایش کادر مهر و امضای فروشنده</span>
                  <input
                    type="checkbox"
                    checked={config.showStampAndSignature}
                    onChange={(e) => setConfig((c) => ({ ...c, showStampAndSignature: e.target.checked }))}
                    className="w-4 h-4 accent-sky-600"
                  />
                </label>

                <label className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/40 cursor-pointer hover:border-sky-300 dark:hover:border-sky-700 transition-colors">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-100">نمایش کادر امضای خریدار</span>
                  <input
                    type="checkbox"
                    checked={config.showBuyerSignature}
                    onChange={(e) => setConfig((c) => ({ ...c, showBuyerSignature: e.target.checked }))}
                    className="w-4 h-4 accent-sky-600"
                  />
                </label>

                <label className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/40 cursor-pointer hover:border-sky-300 dark:hover:border-sky-700 transition-colors">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-100">نمایش شماره کارت / شبا در پایین فاکتور</span>
                  <input
                    type="checkbox"
                    checked={config.showBankInfo}
                    onChange={(e) => setConfig((c) => ({ ...c, showBankInfo: e.target.checked }))}
                    className="w-4 h-4 accent-sky-600"
                  />
                </label>
              </div>

              {config.showBankInfo && (
                <div className="p-3.5 rounded-xl border border-sky-200 dark:border-sky-800/70 bg-sky-50/50 dark:bg-sky-950/30 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">نام بانک</label>
                    <input
                      type="text"
                      value={config.bankName}
                      onChange={(e) => setConfig((c) => ({ ...c, bankName: e.target.value }))}
                      placeholder="مثلاً: بانک ملت"
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs focus:outline-none focus:ring-2 focus:ring-sky-500/40"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">نام صاحب حساب</label>
                    <input
                      type="text"
                      value={config.accountHolder}
                      onChange={(e) => setConfig((c) => ({ ...c, accountHolder: e.target.value }))}
                      placeholder="نام و نام خانوادگی / شرکت"
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs focus:outline-none focus:ring-2 focus:ring-sky-500/40"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">شماره کارت</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={config.cardNumber}
                      onChange={(e) => setConfig((c) => ({ ...c, cardNumber: e.target.value }))}
                      placeholder="6104-3377-..."
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono text-xs tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-500/40"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">شماره شبا (IBAN)</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={config.iban}
                      onChange={(e) => setConfig((c) => ({ ...c, iban: e.target.value }))}
                      placeholder="IR00 0000 ..."
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono text-xs tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-500/40"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-extrabold text-slate-800 dark:text-slate-200 mb-1.5">
                  یادداشت پایین فاکتور (پاورقی)
                </label>
                <textarea
                  rows={2}
                  value={config.footerNote}
                  onChange={(e) => setConfig((c) => ({ ...c, footerNote: e.target.value }))}
                  placeholder="متن تشکر، شرایط گارانتی یا تسویه..."
                  className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs focus:outline-none focus:ring-2 focus:ring-sky-500/40"
                />
              </div>

              {/* Cheque Print Position Calibration Launcher */}
              <div className="p-3.5 rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/60 dark:bg-amber-950/30 flex items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="text-xs font-extrabold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                    <CreditCard className="w-4 h-4" />
                    <span>تنظیم موقعیت چاپ روی برگ چک بانکی</span>
                  </div>
                  <p className="text-[11px] text-amber-800/80 dark:text-amber-300/80">
                    کالیبراسیون میلی‌متری تاریخ، مبلغ عددی/حروفی و در وجه برای بانک‌های مختلف
                  </p>
                </div>
                <Button
                  type="button"
                  variant="warning"
                  size="sm"
                  onClick={() => setShowChequeCalibrator(true)}
                  className="shrink-0 text-xs font-bold"
                >
                  تنظیم برگ چک
                </Button>
              </div>
            </div>

            {/* Live Preview Column */}
            <div className="bg-slate-100 dark:bg-slate-950/70 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 flex flex-col justify-between">
              <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-2">
                پیش‌نمایش زنده فاکتور
              </div>
              <div className="bg-white rounded-xl border border-slate-300 p-4 text-slate-900 space-y-3 shadow-xs text-[10px]">
                <div className="flex items-center justify-between border-b-2 border-slate-800 pb-2">
                  <div className="flex items-center gap-2">
                    {config.showLogo && (
                      <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center font-black text-xs">
                        لوگو
                      </div>
                    )}
                    <div>
                      <div className="font-black text-xs">{companyName}</div>
                      <div className="text-[9px] text-slate-500">فاکتور رسمی فروش</div>
                    </div>
                  </div>
                  <div className="text-left font-mono text-[9px] tabular-nums text-slate-600">
                    <div>شماره: INV-1405-1001</div>
                    <div>تاریخ: 1405/01/20</div>
                  </div>
                </div>

                <div className="border border-slate-200 rounded-md overflow-hidden">
                  <div className="grid grid-cols-4 bg-slate-100 font-bold p-1.5 text-[9px]">
                    <span className="col-span-2">شرح کالا</span>
                    <span className="text-center">تعداد</span>
                    <span className="text-left">مبلغ</span>
                  </div>
                  <div className="grid grid-cols-4 p-1.5 border-t border-slate-100 text-[9px] tabular-nums">
                    <span className="col-span-2">نمونه کالا / خدمات</span>
                    <span className="text-center">۲</span>
                    <span className="text-left font-bold">۱۵,۰۰۰,۰۰۰</span>
                  </div>
                </div>

                <div className="flex justify-end font-black text-[10px] tabular-nums text-emerald-700">
                  جمع کل: ۱۵,۰۰۰,۰۰۰ ریال
                </div>

                {config.showBankInfo && (
                  <div className="p-2 rounded-md border border-slate-200 bg-slate-50 text-[9px] text-slate-700 space-y-0.5">
                    <div className="font-bold">اطلاعات واریز وجه:</div>
                    <div className="flex flex-wrap gap-x-3 gap-y-0.5">
                      {config.bankName && <span>بانک: {config.bankName}</span>}
                      {config.accountHolder && <span>به نام: {config.accountHolder}</span>}
                      {config.cardNumber && <span dir="ltr" className="font-mono">{config.cardNumber}</span>}
                      {config.iban && <span dir="ltr" className="font-mono">{config.iban}</span>}
                      {!config.bankName && !config.accountHolder && !config.cardNumber && !config.iban && (
                        <span className="text-slate-400">شماره کارت یا شبا را وارد کنید</span>
                      )}
                    </div>
                  </div>
                )}

                {(config.showStampAndSignature || config.showBuyerSignature) && (
                  <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200 text-center text-[9px] text-slate-600">
                    <div className={config.showStampAndSignature ? '' : 'opacity-25'}>
                      <div className="h-10 border border-dashed border-slate-300 rounded flex items-center justify-center">
                        {config.showStampAndSignature ? 'مهر و امضای فروشنده' : 'مخفی'}
                      </div>
                    </div>
                    <div className={config.showBuyerSignature ? '' : 'opacity-25'}>
                      <div className="h-10 border border-dashed border-slate-300 rounded flex items-center justify-center">
                        {config.showBuyerSignature ? 'امضای خریدار' : 'مخفی'}
                      </div>
                    </div>
                  </div>
                )}

                {config.footerNote.trim() && (
                  <div className="text-center text-[9px] text-slate-500 border-t border-dashed border-slate-200 pt-1.5">
                    {config.footerNote}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-800/70 border-t border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleReset}
              leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
            >
              بازگشت به پیش‌فرض
            </Button>
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" size="sm" onClick={onClose}>
                انصراف
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={handleSave}
                leftIcon={<Check className="w-4 h-4" />}
              >
                ذخیره تنظیمات چاپ
              </Button>
            </div>
          </div>
        </div>
      </div>

      {showChequeCalibrator && (
        <ChequePrintModal
          cheque={SAMPLE_CHEQUE}
          onClose={() => setShowChequeCalibrator(false)}
          companyName={companyName}
        />
      )}
    </>
  );
};
