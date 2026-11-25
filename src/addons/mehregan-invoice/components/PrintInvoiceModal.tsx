import React, { useState, useRef } from 'react';
import { useFactora } from '../context/FactoraContext';
import { formatPrice, numberToPersianWords, toPersianDigits } from '../utils/numberToWords';
import { printHtmlContent } from '../../../utils/printUtils';
import { X, Printer, ShieldCheck, CreditCard } from 'lucide-react';
import { mehreganStoreImg, persiaWarrantyImg } from '../assets/brandingImages';

export default function PrintInvoiceModal() {
  const { isPrintModalOpen, setIsPrintModalOpen, printingInvoice, settings } = useFactora();
  const [paperSize, setPaperSize] = useState<'A4' | 'A5'>('A4');
  const sheetRef = useRef<HTMLDivElement | null>(null);

  if (!isPrintModalOpen || !printingInvoice) return null;

  const isInvoice = printingInvoice.type === 'invoice';
  const totalInWords = numberToPersianWords(printingInvoice.totalAmount);

  const handlePrint = async () => {
    const el = sheetRef.current;
    if (!el) return;
    await printHtmlContent({
      title: `${isInvoice ? 'فاکتور' : 'پیش‌فاکتور'} شماره ${printingInvoice.number} - ${settings.shopName}`,
      bodyHtml: el.outerHTML,
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex flex-col items-center justify-start p-4 sm:p-6 overflow-y-auto">
      {/* Top Floating Control Bar */}
      <div className="sticky top-2 z-50 bg-white/95 backdrop-blur-md rounded-2xl shadow-xl border border-slate-200 p-3 mb-6 flex flex-wrap items-center justify-between gap-4 w-full max-w-4xl no-print">
        <div className="flex items-center gap-3">
          <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-bold">
            <button
              type="button"
              onClick={() => setPaperSize('A4')}
              className={`px-4 py-1.5 rounded-lg transition-all cursor-pointer ${
                paperSize === 'A4'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              سایز استاندارد A4
            </button>
            <button
              type="button"
              onClick={() => setPaperSize('A5')}
              className={`px-4 py-1.5 rounded-lg transition-all cursor-pointer ${
                paperSize === 'A5'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              سایز جمع‌وجور A5
            </button>
          </div>
          <span className="text-xs text-slate-500 font-medium hidden sm:inline">
            فرمت رسمی چاپ فاکتور و پیش‌فاکتور مهرگان ({settings.accountOwner || 'حمید دشتی‌زاده'})
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handlePrint}
            className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white px-5 py-2 rounded-xl text-xs font-bold shadow-md shadow-emerald-600/25 transition-all cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>چاپ / ذخیره PDF</span>
          </button>
          <button
            type="button"
            onClick={() => setIsPrintModalOpen(false)}
            className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Printable Sheet Wrapper */}
      <div
        ref={sheetRef}
        id="printable-invoice"
        className={`bg-white shadow-2xl transition-all duration-200 border border-slate-200 text-slate-800 relative ${
          paperSize === 'A4'
            ? 'w-full max-w-[210mm] min-h-[270mm] p-[10mm] rounded-2xl'
            : 'w-full max-w-[148mm] min-h-[200mm] p-[8mm] rounded-xl text-xs'
        }`}
      >
        {/* HEADER SECTION */}
        <div className="border-b-2 border-slate-800 pb-3 mb-3">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="relative shrink-0">
                <img
                  src={settings.logoUrl || mehreganStoreImg}
                  alt="فروشگاه مهرگان"
                  className="w-16 h-16 object-cover rounded-xl border border-slate-200 p-0.5 shadow-xs"
                />
                <span className="absolute -bottom-1 -left-1 bg-blue-600 text-white text-[8px] font-black px-1.5 py-0.5 rounded-full border border-white">
                  Tiandy
                </span>
              </div>
              <div>
                <h1 className="text-base font-black text-slate-900 tracking-tight leading-snug">
                  {settings.shopName}
                </h1>
                <p className="text-[11px] font-bold text-amber-700 mt-0.5">{settings.subTitle}</p>
                <div className="flex items-center gap-2 text-[10px] text-slate-500 mt-0.5">
                  <span>گناوه: {toPersianDigits(settings.address)}</span>
                </div>
              </div>
            </div>

            <div className="text-center pt-1">
              <span
                className={`inline-block px-5 py-1.5 rounded-full font-black tracking-wide border-2 ${
                  isInvoice
                    ? 'bg-blue-50 text-blue-800 border-blue-600 text-sm'
                    : 'bg-amber-50 text-amber-800 border-amber-600 text-sm'
                }`}
              >
                {isInvoice ? 'فاکتـور فـروش' : 'پیش‌فاکتـور فـروش'}
              </span>
              {printingInvoice.isProject && (
                <span className="block text-[10px] font-bold text-blue-700 mt-1">
                  پروژه سیستم نظارت و امنیت
                </span>
              )}
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 space-y-1 text-xs text-left min-w-[155px]">
              <div className="flex items-center justify-between gap-4">
                <span className="text-slate-400 font-medium">شماره:</span>
                <span className="font-mono font-black text-slate-900 text-xs">
                  {printingInvoice.number}
                </span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-slate-400 font-medium">تاریخ:</span>
                <span className="font-bold text-slate-800" dir="ltr">
                  {toPersianDigits(printingInvoice.date)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-slate-400 font-medium">تلفن:</span>
                <span className="font-mono font-bold text-slate-800" dir="ltr">
                  {toPersianDigits(settings.mobile)}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* CUSTOMER INFO BAR */}
        <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 mb-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div>
            <span className="text-slate-400 font-medium">خریدار / کارفرما: </span>
            <span className="font-black text-slate-900">{printingInvoice.customerName}</span>
          </div>
          {printingInvoice.customerPhone && (
            <div>
              <span className="text-slate-400 font-medium">شماره تماس: </span>
              <span className="font-mono font-bold text-slate-800" dir="ltr">
                {toPersianDigits(printingInvoice.customerPhone)}
              </span>
            </div>
          )}
          {printingInvoice.customerAddress && (
            <div>
              <span className="text-slate-400 font-medium">نشانی: </span>
              <span className="font-semibold text-slate-700">{printingInvoice.customerAddress}</span>
            </div>
          )}
          <div>
            <span className="text-slate-400 font-medium">تسویه: </span>
            <span className="font-bold text-slate-800">
              {printingInvoice.paymentType === 'cash' ? 'نقدی' : 'غیرنقدی'}
            </span>
          </div>
        </div>

        {/* ITEMS TABLE */}
        <div className="border border-slate-800 rounded-xl overflow-hidden mb-3">
          <table className="w-full text-right border-collapse">
            <thead>
              <tr className="bg-slate-800 text-white text-[11px] font-bold">
                <th className="py-2 px-2.5 text-center w-10 border-l border-slate-700">ردیف</th>
                <th className="py-2 px-3 border-l border-slate-700">شرح کالا یا خدمات</th>
                <th className="py-2 px-2.5 text-center w-20 border-l border-slate-700">
                  تعداد / مقدار
                </th>
                <th className="py-2 px-3 text-center w-28 border-l border-slate-700">
                  قیمت واحد (تومان)
                </th>
                <th className="py-2 px-3 text-center w-32">قیمت کل (تومان)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-300 text-[11px]">
              {printingInvoice.items.map((item, idx) => (
                <tr key={item.id || idx} className={idx % 2 === 1 ? 'bg-slate-50' : 'bg-white'}>
                  <td className="py-1.5 px-2.5 text-center font-bold text-slate-500 border-l border-slate-200">
                    {toPersianDigits(idx + 1)}
                  </td>
                  <td className="py-1.5 px-3 font-semibold text-slate-800 border-l border-slate-200">
                    <div className="flex items-center justify-between gap-2">
                      <span>{item.name}</span>
                      {item.unit && item.unit !== 'عدد' && (
                        <span className="text-[10px] text-slate-400 font-normal">({item.unit})</span>
                      )}
                    </div>
                  </td>
                  <td
                    className="py-1.5 px-2.5 text-center font-bold text-slate-800 border-l border-slate-200"
                    dir="ltr"
                  >
                    {toPersianDigits(item.quantity)}
                  </td>
                  <td className="py-1.5 px-3 text-center font-medium text-slate-700 border-l border-slate-200">
                    {formatPrice(item.price)}
                  </td>
                  <td className="py-1.5 px-3 text-center font-extrabold text-slate-900">
                    {formatPrice(item.total)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-slate-100 border-t-2 border-slate-800 font-bold text-xs">
                <td colSpan={4} className="py-2 px-4 text-left border-l border-slate-300">
                  جمع کل قابل پرداخت:
                </td>
                <td className="py-2 px-3 text-center font-black text-slate-900 text-sm">
                  {formatPrice(printingInvoice.totalAmount)} تومان
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        {/* AMOUNT IN WORDS */}
        <div className="bg-blue-50/70 border border-blue-200 rounded-xl px-4 py-2 mb-3 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="font-bold text-blue-900">مبلغ به حروف:</span>
            <span className="font-black text-blue-700">{totalInWords}</span>
          </div>
          <div className="text-slate-500 text-[11px] font-medium">واحد پولی: تومان</div>
        </div>

        {/* BANK ACCOUNT & TERMS */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
          <div className="border border-slate-200 rounded-xl p-2.5 bg-slate-50 text-[11px] space-y-1">
            <div className="flex items-center gap-1.5 font-bold text-slate-800 border-b border-slate-200 pb-1">
              <CreditCard className="w-3.5 h-3.5 text-blue-600" />
              <span>اطلاعات حساب بانکی جهت واریز وجه</span>
            </div>
            <div>
              <span className="text-slate-400">بانک: </span>
              <span className="font-bold">{settings.bankName}</span> - به نام {settings.accountOwner}
            </div>
            <div>
              <span className="text-slate-400">شماره کارت: </span>
              <span className="font-mono font-bold text-slate-900 inline-block" dir="ltr">
                {toPersianDigits(settings.cardNumber)}
              </span>
            </div>
            {settings.shabaNumber && (
              <div>
                <span className="text-slate-400">شماره شبا: </span>
                <span className="font-mono font-medium text-slate-700 inline-block" dir="ltr">
                  {toPersianDigits(settings.shabaNumber)}
                </span>
              </div>
            )}
            <div className="text-[10px] text-slate-500 pt-0.5">
              لطفاً پس از واریز، تصویر فیش را به شماره واتساپ ارسال فرمایید.
            </div>
          </div>

          <div className="border border-slate-200 rounded-xl p-2.5 bg-slate-50 text-[10px] space-y-1 text-slate-700 leading-relaxed flex items-start justify-between gap-3">
            <div className="flex-1">
              <div className="flex items-center gap-1.5 font-bold text-slate-800 border-b border-slate-200 pb-1 mb-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>شرایط ضمانت و خدمات پس از فروش</span>
              </div>
              <p className="whitespace-pre-line text-slate-600 font-medium leading-relaxed">
                {settings.terms}
              </p>
            </div>
            <div className="shrink-0 flex flex-col items-center justify-center p-1 border border-amber-300 rounded-xl bg-amber-50/50 w-24 text-center">
              <img
                src={persiaWarrantyImg}
                alt="ضمانت طلایی پرشیا سرویس"
                className="w-14 h-14 object-contain"
              />
              <span className="text-[8px] font-black text-amber-900 mt-0.5">۲۴ ماه تعویض</span>
              <span className="text-[7px] font-bold text-amber-700">پرشیا سرویس</span>
            </div>
          </div>
        </div>

        {/* SIGNATURE & STAMP SECTION */}
        <div className="grid grid-cols-2 gap-6 pt-1 border-t border-slate-200">
          <div className="h-24 border border-dashed border-slate-300 rounded-xl p-2 flex flex-col justify-between text-center">
            <span className="text-xs font-bold text-slate-500">امضاء و تایید خریدار / کارفرما</span>
            <span className="text-[10px] text-slate-400">
              رویت، تحویل سالم و تست کامل تجهیزات مورد تایید است
            </span>
          </div>

          <div className="h-24 border border-dashed border-slate-300 rounded-xl p-2 flex flex-col justify-between items-center text-center relative overflow-hidden">
            <span className="text-xs font-bold text-slate-500">مهر و امضای فروشگاه مهرگان</span>
            {printingInvoice.hasStamp && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                {settings.stampUrl ? (
                  <img
                    src={settings.stampUrl}
                    alt="مهر"
                    className="w-24 h-24 object-contain opacity-80 -rotate-6"
                  />
                ) : (
                  <div className="w-24 h-24 border-2 border-dashed border-blue-700 rounded-full flex flex-col items-center justify-center text-blue-700 opacity-80 -rotate-8 p-1 shadow-xs bg-blue-50/20">
                    <span className="text-[9px] font-black">دوربین مهرگان</span>
                    <span className="text-[8px] font-bold text-blue-900">
                      {settings.accountOwner || 'حمید دشتی‌زاده'}
                    </span>
                    <span className="text-[7px] font-bold text-emerald-800">تایید و تسویه شد</span>
                  </div>
                )}
              </div>
            )}
            <span className="text-[10px] text-slate-400 z-10">
              امضای معتبر: {settings.accountOwner || 'حمید دشتی‌زاده'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
