import React, { useState, useMemo } from 'react';
import { useFactora } from '../context/FactoraContext';
import { formatPrice, toPersianDigits } from '../utils/numberToWords';
import {
  Search,
  Plus,
  Trash2,
  Copy,
  Edit3,
  Printer,
  FileText,
  ChevronRight,
  ChevronLeft,
} from 'lucide-react';

export default function InvoiceList() {
  const {
    invoices,
    openNewInvoice,
    openEditInvoice,
    openPrintInvoice,
    deleteInvoice,
    duplicateInvoice,
  } = useFactora();

  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'invoice' | 'proforma'>('all');
  const [paymentFilter, setPaymentFilter] = useState<'all' | 'cash' | 'credit'>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const filteredInvoices = useMemo(() => {
    return invoices.filter((inv) => {
      if (typeFilter !== 'all' && inv.type !== typeFilter) return false;
      if (paymentFilter !== 'all' && inv.paymentType !== paymentFilter) return false;
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase();
        const matchNumber = (inv.number || '').toLowerCase().includes(term);
        const matchCustomer = (inv.customerName || '').toLowerCase().includes(term);
        const matchDesc = (inv.description || '').toLowerCase().includes(term);
        const matchDate = (inv.date || '').includes(term);
        if (!matchNumber && !matchCustomer && !matchDesc && !matchDate) return false;
      }
      return true;
    });
  }, [invoices, typeFilter, paymentFilter, searchTerm]);

  const totalCount = filteredInvoices.length;
  const totalSum = filteredInvoices.reduce((acc, inv) => acc + (inv.totalAmount || 0), 0);

  const totalPages = Math.ceil(totalCount / itemsPerPage) || 1;
  const safePage = Math.min(currentPage, totalPages);
  const paginatedInvoices = useMemo(() => {
    const start = (safePage - 1) * itemsPerPage;
    return filteredInvoices.slice(start, start + itemsPerPage);
  }, [filteredInvoices, safePage]);

  return (
    <div className="space-y-5">
      {/* Top Filter and Action Bar */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={openNewInvoice}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 active:scale-[0.98] text-white px-5 py-2.5 rounded-xl font-bold text-sm shadow-md shadow-blue-500/25 transition-all duration-150 cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[3]" />
            <span>فاکتور جدید</span>
          </button>

          <div className="flex items-center gap-2 bg-slate-50 border border-slate-200/80 px-4 py-2 rounded-xl text-xs font-bold text-slate-700">
            <span className="text-slate-400">جمع:</span>
            <span className="text-slate-900 font-extrabold">{formatPrice(totalSum)} تومان</span>
          </div>

          <div className="flex items-center gap-2 bg-slate-50 border border-slate-200/80 px-3.5 py-2 rounded-xl text-xs font-bold text-slate-700">
            <span className="text-slate-400">تعداد:</span>
            <span className="text-slate-900 font-extrabold">{toPersianDigits(totalCount)}</span>
          </div>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200/70 text-xs font-medium">
            <button
              type="button"
              onClick={() => {
                setPaymentFilter('credit');
                setCurrentPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                paymentFilter === 'credit'
                  ? 'bg-white text-blue-600 font-bold shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              غیرنقدی
            </button>
            <button
              type="button"
              onClick={() => {
                setPaymentFilter('cash');
                setCurrentPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                paymentFilter === 'cash'
                  ? 'bg-white text-blue-600 font-bold shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              نقدی
            </button>
            <button
              type="button"
              onClick={() => {
                setPaymentFilter('all');
                setCurrentPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                paymentFilter === 'all'
                  ? 'bg-white text-blue-600 font-bold shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              همه پرداخت‌ها
            </button>
          </div>

          <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200/70 text-xs font-medium">
            <button
              type="button"
              onClick={() => {
                setTypeFilter('proforma');
                setCurrentPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                typeFilter === 'proforma'
                  ? 'bg-white text-blue-600 font-bold shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              پیش‌فاکتور
            </button>
            <button
              type="button"
              onClick={() => {
                setTypeFilter('invoice');
                setCurrentPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                typeFilter === 'invoice'
                  ? 'bg-white text-blue-600 font-bold shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              فاکتور
            </button>
            <button
              type="button"
              onClick={() => {
                setTypeFilter('all');
                setCurrentPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                typeFilter === 'all'
                  ? 'bg-white text-blue-600 font-bold shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              همه
            </button>
          </div>
        </div>

        <div className="relative min-w-[240px]">
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setCurrentPage(1);
            }}
            placeholder="جستجو..."
            className="w-full bg-slate-50 border border-slate-200 rounded-xl pr-9 pl-7 py-2 text-xs font-medium focus:outline-none focus:border-blue-500 focus:bg-white transition-all text-slate-800"
          />
          <Search className="w-4 h-4 text-slate-400 absolute right-3 top-2.5 pointer-events-none" />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              className="absolute left-2.5 top-2 text-sm text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              ×
            </button>
          )}
        </div>
      </div>

      {/* Invoices Table Card */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-500 text-xs font-bold select-none">
                <th className="py-3.5 px-4 text-center w-24">نوع</th>
                <th className="py-3.5 px-4 text-center w-24">پرداخت</th>
                <th className="py-3.5 px-4 text-center w-28">شماره</th>
                <th className="py-3.5 px-5">خریدار</th>
                <th className="py-3.5 px-5">شرح</th>
                <th className="py-3.5 px-4 text-center w-32">تاریخ</th>
                <th className="py-3.5 px-5 text-left w-44">قابل پرداخت (تومان)</th>
                <th className="py-3.5 px-4 text-center w-40">عملیات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm font-medium text-slate-700">
              {paginatedInvoices.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-16 text-center text-slate-400">
                    <FileText className="w-12 h-12 mx-auto stroke-1 text-slate-300 mb-2" />
                    هیچ فاکتوری با این مشخصات یافت نشد
                  </td>
                </tr>
              ) : (
                paginatedInvoices.map((inv) => {
                  const isInvoice = inv.type === 'invoice';
                  const isCash = inv.paymentType === 'cash';

                  return (
                    <tr key={inv.id} className="hover:bg-blue-50/30 transition-colors group">
                      <td className="py-3.5 px-4 text-center">
                        <span
                          className={`inline-block px-3 py-1 rounded-full text-xs font-bold border ${
                            isInvoice
                              ? 'bg-blue-50 text-blue-600 border-blue-200/80'
                              : 'bg-amber-50 text-amber-600 border-amber-200/80'
                          }`}
                        >
                          {isInvoice ? 'فاکتور' : 'پیش‌فاکتور'}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <span
                          className={`inline-block px-3 py-1 rounded-full text-xs font-bold border ${
                            isCash
                              ? 'bg-emerald-50 text-emerald-600 border-emerald-200/80'
                              : 'bg-purple-50 text-purple-600 border-purple-200/80'
                          }`}
                        >
                          {isCash ? 'نقدی' : 'غیرنقدی'}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <span className="font-mono font-bold text-xs bg-slate-100/90 text-blue-700 border border-slate-200/80 px-2.5 py-1 rounded-lg">
                          {inv.number}
                        </span>
                      </td>

                      <td className="py-3.5 px-5 font-semibold text-slate-800">
                        {inv.customerName || 'بدون نام'}
                      </td>

                      <td className="py-3.5 px-5 text-slate-500 text-xs max-w-xs truncate">
                        {inv.description ? inv.description : '—'}
                      </td>

                      <td className="py-3.5 px-4 text-center text-xs font-semibold text-slate-600" dir="ltr">
                        {toPersianDigits(inv.date)}
                      </td>

                      <td className="py-3.5 px-5 text-left font-bold text-slate-900 tracking-tight">
                        {formatPrice(inv.totalAmount)}
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openPrintInvoice(inv)}
                            title="چاپ فاکتور"
                            className="w-8 h-8 rounded-lg flex items-center justify-center text-amber-500 bg-amber-50/80 border border-amber-200/70 hover:bg-amber-100 hover:text-amber-600 transition-colors cursor-pointer"
                          >
                            <Printer className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => openEditInvoice(inv)}
                            title="ویرایش فاکتور"
                            className="w-8 h-8 rounded-lg flex items-center justify-center text-emerald-600 bg-emerald-50/80 border border-emerald-200/70 hover:bg-emerald-100 hover:text-emerald-700 transition-colors cursor-pointer"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => duplicateInvoice(inv)}
                            title="کپی و ایجاد فاکتور مشابه"
                            className="w-8 h-8 rounded-lg flex items-center justify-center text-blue-600 bg-blue-50/80 border border-blue-200/70 hover:bg-blue-100 hover:text-blue-700 transition-colors cursor-pointer"
                          >
                            <Copy className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => deleteInvoice(inv.id)}
                            title="حذف فاکتور"
                            className="w-8 h-8 rounded-lg flex items-center justify-center text-rose-500 bg-rose-50/80 border border-rose-200/70 hover:bg-rose-100 hover:text-rose-600 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="p-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <span>تعداد در هر صفحه: ۱۰ مورد</span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={safePage === 1}
              className="p-1.5 rounded-lg border border-slate-200 text-slate-600 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
              <button
                key={page}
                type="button"
                onClick={() => setCurrentPage(page)}
                className={`w-7 h-7 rounded-lg font-bold transition-all cursor-pointer ${
                  safePage === page ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {toPersianDigits(page)}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={safePage === totalPages}
              className="p-1.5 rounded-lg border border-slate-200 text-slate-600 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
