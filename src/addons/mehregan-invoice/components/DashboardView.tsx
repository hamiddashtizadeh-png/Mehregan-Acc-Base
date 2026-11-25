import React from 'react';
import { useFactora } from '../context/FactoraContext';
import { formatPrice, toPersianDigits } from '../utils/numberToWords';
import {
  TrendingUp,
  Users,
  Package,
  Plus,
  Printer,
  Clock,
  ArrowUpRight,
  ShieldCheck,
  Camera,
  Layers,
  Sparkles,
  PhoneCall,
} from 'lucide-react';
import {
  mehreganStoreImg,
  hamidDashtizadehImg,
  tiandyCameraImg,
  persiaWarrantyImg,
} from '../assets/brandingImages';

export default function DashboardView() {
  const { invoices, products, customers, openNewInvoice, openPrintInvoice, setCurrentTab, settings } =
    useFactora();

  const invoicesOnly = invoices.filter((i) => i.type === 'invoice');
  const proformasOnly = invoices.filter((i) => i.type === 'proforma');

  const totalSalesAmount = invoicesOnly.reduce((sum, i) => sum + (i.totalAmount || 0), 0);
  const totalProformaAmount = proformasOnly.reduce((sum, i) => sum + (i.totalAmount || 0), 0);

  const recentInvoices = invoices.slice(0, 5);

  return (
    <div className="space-y-6">
      {/* Mehregan & Tiandy Branded Welcome Banner */}
      <div className="bg-gradient-to-r from-slate-950 via-blue-950 to-indigo-950 rounded-3xl p-6 md:p-8 text-white shadow-2xl shadow-blue-950/30 flex flex-wrap items-center justify-between gap-6 relative overflow-hidden border border-blue-900/40">
        <div className="absolute -left-16 -bottom-16 w-80 h-80 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute right-1/3 -top-16 w-60 h-60 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="flex items-center gap-5 z-10">
          <div className="relative group shrink-0">
            <div className="w-20 h-20 rounded-2xl bg-gradient-to-tr from-amber-400 via-yellow-500 to-amber-600 p-0.5 shadow-xl shadow-amber-500/20 overflow-hidden">
              <img
                src={settings.logoUrl || mehreganStoreImg}
                alt="فروشگاه دوربین مداربسته مهرگان"
                className="w-full h-full object-cover rounded-[14px]"
              />
            </div>
            <span className="absolute -bottom-2 -left-1 bg-blue-600 text-white text-[9px] font-black px-2 py-0.5 rounded-full border-2 border-slate-900 shadow-md">
              Tiandy
            </span>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="bg-blue-500/30 text-blue-200 border border-blue-400/30 px-3 py-0.5 rounded-full text-xs font-bold backdrop-blur-xs flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-amber-300" />
                <span>سیستم هوشمند صدور پیش‌فاکتور و فاکتور پروژه</span>
              </span>
              <span className="bg-amber-500/20 text-amber-300 border border-amber-400/30 px-2.5 py-0.5 rounded-full text-[11px] font-bold">
                {settings.accountOwner || 'حمید دشتی‌زاده'}
              </span>
            </div>
            <h2 className="text-xl md:text-2xl font-black tracking-tight text-white flex items-center gap-2">
              <span>{settings.shopName || 'فروشگاه دوربین مداربسته مهرگان'}</span>
            </h2>
            <p className="text-slate-300 text-xs font-medium max-w-xl leading-relaxed">
              مرکز تخصصی فروش و اجرای دوربین‌های مداربسته تحت شبکه{' '}
              <span className="text-amber-400 font-bold">تیاندی (Tiandy)</span> و دزدگیر اماکن با{' '}
              <span className="text-emerald-400 font-bold">گارانتی ۲۴ ماهه طلایی پرشیا سرویس</span> در بندر گناوه.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 z-10">
          <button
            type="button"
            onClick={() => setCurrentTab('templates')}
            className="flex items-center gap-2 bg-slate-800/80 hover:bg-slate-800 text-slate-200 border border-slate-700 active:scale-[0.98] px-5 py-3 rounded-2xl font-bold text-xs shadow-md transition-all cursor-pointer"
          >
            <Layers className="w-4 h-4 text-amber-400" />
            <span>الگوهای پروژه</span>
          </button>

          <button
            type="button"
            onClick={openNewInvoice}
            className="flex items-center gap-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white active:scale-[0.98] px-6 py-3 rounded-2xl font-black text-sm shadow-xl shadow-blue-600/30 transition-all cursor-pointer"
          >
            <Plus className="w-5 h-5 stroke-[3]" />
            <span>صدور ویزارد فاکتور جدید</span>
          </button>
        </div>
      </div>

      {/* Tiandy & Mehregan Showcase Highlights Banner */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-gradient-to-br from-white to-slate-50 border border-slate-200/90 rounded-2xl p-4 shadow-xs flex items-center gap-4">
          <div className="w-16 h-16 rounded-xl overflow-hidden shrink-0 border border-slate-200 bg-slate-100 p-0.5">
            <img
              src={tiandyCameraImg}
              alt="دوربین تیاندی"
              className="w-full h-full object-cover rounded-lg"
            />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <Camera className="w-4 h-4 text-blue-600" />
              <span className="text-xs font-black text-slate-800">تجهیزات و دوربین‌های Tiandy</span>
            </div>
            <p className="text-[11px] text-slate-500 mt-1 leading-snug">
              تکنولوژی استارلایت دید در شب رنگی و پردازش هوش مصنوعی با پروژه‌های استاندارد.
            </p>
          </div>
        </div>

        <div className="bg-gradient-to-br from-white to-amber-50/40 border border-amber-200/70 rounded-2xl p-4 shadow-xs flex items-center gap-4">
          <div className="w-16 h-16 rounded-xl overflow-hidden shrink-0 border border-amber-200 bg-white p-1 flex items-center justify-center">
            <img
              src={persiaWarrantyImg}
              alt="گارانتی ۲۴ ماهه پرشیا سرویس"
              className="w-full h-full object-contain"
            />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-amber-600" />
              <span className="text-xs font-black text-amber-900">۲۴ ماه گارانتی تعویض طلایی</span>
            </div>
            <p className="text-[11px] text-amber-800/80 mt-1 leading-snug">
              تضمین اصالت کالا و گارانتی بی‌قید و شرط تعویض پرشیا سرویس در بندر گناوه.
            </p>
          </div>
        </div>

        <div className="bg-gradient-to-br from-white to-emerald-50/30 border border-emerald-200/70 rounded-2xl p-4 shadow-xs flex items-center gap-4">
          <div className="w-16 h-16 rounded-xl overflow-hidden shrink-0 border border-emerald-200 bg-white p-0.5">
            <img
              src={hamidDashtizadehImg}
              alt="حمید دشتی‌زاده"
              className="w-full h-full object-cover rounded-lg"
            />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <PhoneCall className="w-4 h-4 text-emerald-600" />
              <span className="text-xs font-black text-slate-800">
                مدیریت: {settings.accountOwner || 'حمید دشتی‌زاده'}
              </span>
            </div>
            <p className="text-[11px] text-slate-600 font-mono mt-1 font-bold" dir="ltr">
              09171791315 • 09307771315
            </p>
            <span className="text-[10px] text-slate-400 block">بندر گناوه • نبش سه‌راه شیلات</span>
          </div>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-xs space-y-3">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-bold text-slate-500">فروش قطعی فاکتورها</span>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>
          <div className="space-y-0.5">
            <div className="text-xl font-black text-slate-900 tracking-tight">
              {formatPrice(totalSalesAmount)}{' '}
              <span className="text-xs font-normal text-slate-400">تومان</span>
            </div>
            <div className="text-[11px] text-emerald-600 font-bold flex items-center gap-1">
              <span>{toPersianDigits(invoicesOnly.length)} فاکتور رسمی تایید شده</span>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-xs space-y-3">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-bold text-slate-500">پیش‌فاکتورهای صادر شده</span>
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Clock className="w-5 h-5" />
            </div>
          </div>
          <div className="space-y-0.5">
            <div className="text-xl font-black text-slate-900 tracking-tight">
              {formatPrice(totalProformaAmount)}{' '}
              <span className="text-xs font-normal text-slate-400">تومان</span>
            </div>
            <div className="text-[11px] text-amber-600 font-bold">
              <span>{toPersianDigits(proformasOnly.length)} پیش‌فاکتور در انتظار تسویه</span>
            </div>
          </div>
        </div>

        <div
          onClick={() => setCurrentTab('customers')}
          className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-xs space-y-3 cursor-pointer hover:border-blue-300 transition-all group"
        >
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-bold text-slate-500">مشتریان ثبت‌شده</span>
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center group-hover:scale-105 transition-transform">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <div className="space-y-0.5">
            <div className="text-xl font-black text-slate-900">
              {toPersianDigits(customers.length)}{' '}
              <span className="text-xs font-normal text-slate-400">مشتری</span>
            </div>
            <div className="text-[11px] text-blue-600 font-bold flex items-center gap-0.5">
              <span>مشاهده و ویرایش لیست اشخاص</span>
              <ArrowUpRight className="w-3 h-3" />
            </div>
          </div>
        </div>

        <div
          onClick={() => setCurrentTab('products')}
          className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-xs space-y-3 cursor-pointer hover:border-blue-300 transition-all group"
        >
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-bold text-slate-500">کالاها و خدمات</span>
            <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center group-hover:scale-105 transition-transform">
              <Package className="w-5 h-5" />
            </div>
          </div>
          <div className="space-y-0.5">
            <div className="text-xl font-black text-slate-900">
              {toPersianDigits(products.length)}{' '}
              <span className="text-xs font-normal text-slate-400">آیتم</span>
            </div>
            <div className="text-[11px] text-purple-600 font-bold flex items-center gap-0.5">
              <span>مشاهده لیست قیمت و اقلام</span>
              <ArrowUpRight className="w-3 h-3" />
            </div>
          </div>
        </div>
      </div>

      {/* Recent Invoices Table */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 md:p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-black text-slate-800">آخرین فاکتورهای صادر شده</h3>
            <p className="text-xs text-slate-400 mt-0.5">۵ مورد اخیر ثبت شده در افزونه اختصاصی مهرگان</p>
          </div>
          <button
            type="button"
            onClick={() => setCurrentTab('invoices')}
            className="text-xs font-bold text-blue-600 hover:text-blue-700 cursor-pointer"
          >
            مشاهده همه فاکتورها ←
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse">
            <thead>
              <tr className="bg-slate-50 text-slate-500 text-xs font-bold border-b border-slate-100">
                <th className="py-2.5 px-3 text-center w-20">نوع</th>
                <th className="py-2.5 px-3 text-center w-24">شماره</th>
                <th className="py-2.5 px-4">خریدار</th>
                <th className="py-2.5 px-3 text-center w-28">تاریخ</th>
                <th className="py-2.5 px-4 text-left w-36">مبلغ (تومان)</th>
                <th className="py-2.5 px-3 text-center w-20">چاپ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs font-medium text-slate-700">
              {recentInvoices.map((inv) => (
                <tr key={inv.id} className="hover:bg-slate-50/60">
                  <td className="py-3 px-3 text-center">
                    <span
                      className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                        inv.type === 'invoice'
                          ? 'bg-blue-50 text-blue-600'
                          : 'bg-amber-50 text-amber-600'
                      }`}
                    >
                      {inv.type === 'invoice' ? 'فاکتور' : 'پیش‌فاکتور'}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-center font-mono font-bold text-blue-700 text-xs">
                    {inv.number}
                  </td>
                  <td className="py-3 px-4 font-bold text-slate-800">{inv.customerName}</td>
                  <td className="py-3 px-3 text-center text-slate-500" dir="ltr">
                    {toPersianDigits(inv.date)}
                  </td>
                  <td className="py-3 px-4 text-left font-black text-slate-900">
                    {formatPrice(inv.totalAmount)}
                  </td>
                  <td className="py-3 px-3 text-center">
                    <button
                      type="button"
                      onClick={() => openPrintInvoice(inv)}
                      className="w-7 h-7 rounded-lg inline-flex items-center justify-center text-amber-600 bg-amber-50 hover:bg-amber-100 transition-colors cursor-pointer"
                      title="پیش‌نمایش چاپ"
                    >
                      <Printer className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
