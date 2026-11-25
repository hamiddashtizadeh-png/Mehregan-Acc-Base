import React, { useState, useEffect } from 'react';
import { useFactora } from '../context/FactoraContext';
import { getTodayShamsi } from '../utils/persianDate';
import { formatPrice, numberToPersianWords, parsePrice } from '../utils/numberToWords';
import { X, Plus, Trash2, Calendar, Save, Search } from 'lucide-react';
import PriceInput from './PriceInput';
import { FactoraCustomer, FactoraProduct, InvoiceItem, InvoiceType, PaymentType } from '../types';

export default function InvoiceModal() {
  const {
    isInvoiceModalOpen,
    closeInvoiceModal,
    editingInvoice,
    addInvoice,
    updateInvoice,
    products,
    customers,
    addCustomer,
    getNextInvoiceNumber,
    showToast,
  } = useFactora();

  const [type, setType] = useState<InvoiceType>('invoice');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [date, setDate] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [description, setDescription] = useState('');
  const [paymentType, setPaymentType] = useState<PaymentType>('cash');
  const [hasStamp, setHasStamp] = useState(true);
  const [items, setItems] = useState<InvoiceItem[]>([
    { id: '1', name: '', quantity: 1, price: 0, total: 0 },
  ]);

  const [customerSuggestionsOpen, setCustomerSuggestionsOpen] = useState(false);
  const [activeSearchIndex, setActiveSearchIndex] = useState<number | null>(null);

  useEffect(() => {
    if (!isInvoiceModalOpen) return;
    if (editingInvoice) {
      setType(editingInvoice.type || 'invoice');
      setInvoiceNumber(editingInvoice.number || getNextInvoiceNumber());
      setDate(editingInvoice.date || getTodayShamsi());
      setCustomerName(editingInvoice.customerName || '');
      setCustomerPhone(editingInvoice.customerPhone || '');
      setCustomerAddress(editingInvoice.customerAddress || '');
      setDescription(editingInvoice.description || '');
      setPaymentType(editingInvoice.paymentType || 'cash');
      setHasStamp(editingInvoice.hasStamp !== undefined ? editingInvoice.hasStamp : true);
      setItems(
        editingInvoice.items && editingInvoice.items.length > 0
          ? editingInvoice.items
          : [{ id: '1', name: '', quantity: 1, price: 0, total: 0 }]
      );
    } else {
      setType('invoice');
      setInvoiceNumber(getNextInvoiceNumber());
      setDate(getTodayShamsi());
      setCustomerName('');
      setCustomerPhone('');
      setCustomerAddress('');
      setDescription('');
      setPaymentType('cash');
      setHasStamp(true);
      setItems([{ id: '1', name: '', quantity: 1, price: 0, total: 0 }]);
    }
  }, [editingInvoice, isInvoiceModalOpen]);

  if (!isInvoiceModalOpen) return null;

  const updateItem = (index: number, field: 'quantity' | 'price' | 'name', value: string | number) => {
    setItems((prev) => {
      const updated = [...prev];
      const item = { ...updated[index] };

      if (field === 'quantity') {
        const qty = parseFloat(String(value)) || 0;
        item.quantity = qty;
        item.total = qty * item.price;
      } else if (field === 'price') {
        const price = typeof value === 'number' ? value : parsePrice(value);
        item.price = price;
        item.total = item.quantity * price;
      } else if (field === 'name') {
        item.name = String(value);
      }

      updated[index] = item;
      return updated;
    });
  };

  const selectProductForItem = (index: number, prod: FactoraProduct) => {
    setItems((prev) => {
      const updated = [...prev];
      updated[index] = {
        ...updated[index],
        name: prod.name,
        price: prod.price,
        unit: prod.unit || updated[index].unit || 'عدد',
        total: updated[index].quantity * prod.price,
      };
      return updated;
    });
    setActiveSearchIndex(null);
  };

  const addItemRow = () => {
    setItems((prev) => [
      ...prev,
      { id: Date.now().toString(), name: '', quantity: 1, price: 0, total: 0 },
    ]);
  };

  const removeItemRow = (index: number) => {
    if (items.length === 1) {
      setItems([{ id: Date.now().toString(), name: '', quantity: 1, price: 0, total: 0 }]);
      return;
    }
    setItems((prev) => prev.filter((_, i) => i !== index));
  };

  const grandTotal = items.reduce((sum, item) => sum + (item.total || 0), 0);
  const wordsAmount = numberToPersianWords(grandTotal);

  const selectCustomer = (cust: FactoraCustomer) => {
    setCustomerName(cust.name);
    setCustomerPhone(cust.phone || '');
    setCustomerAddress(cust.address || '');
    setCustomerSuggestionsOpen(false);
  };

  const filteredCustomers = customers.filter((c) =>
    c.name.toLowerCase().includes(customerName.toLowerCase())
  );

  const existingId =
    editingInvoice && 'id' in editingInvoice && editingInvoice.id ? editingInvoice.id : null;
  const isFromWizard = Boolean(
    editingInvoice && 'isNewFromWizard' in editingInvoice && editingInvoice.isNewFromWizard
  );
  const isEditingExisting = Boolean(editingInvoice && !isFromWizard && existingId);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim()) {
      showToast('لطفاً نام خریدار را وارد کنید.', 'error');
      return;
    }
    const cleanedItems = items.filter((it) => it.name.trim() !== '');
    if (cleanedItems.length === 0) {
      showToast('لطفاً حداقل یک کالا یا خدمت به فاکتور اضافه کنید.', 'error');
      return;
    }

    const invoicePayload = {
      id:
        isEditingExisting && existingId
          ? existingId
          : 'inv-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7),
      number: invoiceNumber.trim() || getNextInvoiceNumber(),
      type,
      date,
      customerName: customerName.trim(),
      customerPhone,
      customerAddress,
      description,
      paymentType,
      hasStamp,
      isProject: Boolean(editingInvoice?.isProject),
      templateName: editingInvoice?.templateName || null,
      items: cleanedItems,
      totalAmount: grandTotal,
    };

    if (isEditingExisting) {
      updateInvoice(invoicePayload);
    } else {
      addInvoice(invoicePayload);
      const exists = customers.some((c) => c.name.trim() === customerName.trim());
      if (!exists && customerName.trim()) {
        addCustomer({
          id: Date.now().toString(),
          name: customerName.trim(),
          phone: customerPhone,
          address: customerAddress,
        });
      }
    }
    closeInvoiceModal();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto no-print">
      <div className="bg-white text-slate-800 rounded-3xl w-full max-w-4xl shadow-2xl border border-slate-100 overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between">
          <button
            type="button"
            onClick={closeInvoiceModal}
            className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="text-center">
            <h2 className="text-base font-black text-slate-800">
              {isEditingExisting
                ? 'ویرایش فاکتور'
                : editingInvoice?.isProject
                ? 'صدور فاکتور پروژه (اقلام پیش‌فرض لود شده)'
                : 'صدور فاکتور جدید'}
            </h2>
            {editingInvoice?.templateName && (
              <p className="text-[11px] text-blue-600 font-bold mt-0.5">
                الگوی بارگذاری‌شده: {editingInvoice.templateName}
              </p>
            )}
          </div>
          <div className="w-8" />
        </div>

        {/* Form */}
        <form onSubmit={handleSave} className="p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
            <div className="md:col-span-4 relative">
              <input
                type="text"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                placeholder="۱۴۰۵/۰۹/۰۱"
                dir="ltr"
                className="w-full bg-slate-50 border border-slate-200 rounded-xl pr-10 pl-3 py-2.5 text-xs font-bold text-center text-slate-800 focus:outline-none focus:border-blue-500 focus:bg-white transition-all"
              />
              <Calendar className="w-4 h-4 text-slate-400 absolute right-3 top-3 pointer-events-none" />
            </div>

            <div className="md:col-span-4">
              <input
                type="text"
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
                placeholder="INV-14"
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs font-mono font-bold text-center text-blue-700 focus:outline-none focus:border-blue-500 focus:bg-white transition-all"
              />
            </div>

            <div className="md:col-span-4 flex bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-bold">
              <button
                type="button"
                onClick={() => setType('invoice')}
                className={`flex-1 py-1.5 rounded-lg transition-all text-center cursor-pointer ${
                  type === 'invoice'
                    ? 'bg-white text-blue-600 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                فاکتور
              </button>
              <button
                type="button"
                onClick={() => setType('proforma')}
                className={`flex-1 py-1.5 rounded-lg transition-all text-center cursor-pointer ${
                  type === 'proforma'
                    ? 'bg-white text-amber-600 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                پیش فاکتور
              </button>
            </div>
          </div>

          {/* Customer Selection Row */}
          <div className="relative">
            <input
              type="text"
              value={customerName}
              onChange={(e) => {
                setCustomerName(e.target.value);
                setCustomerSuggestionsOpen(true);
              }}
              onFocus={() => setCustomerSuggestionsOpen(true)}
              placeholder="انتخاب یا تایپ نام خریدار / مشتری..."
              className="w-full bg-slate-50 border border-slate-200 rounded-xl pr-10 pl-4 py-2.5 text-xs font-bold text-slate-800 focus:outline-none focus:border-blue-500 focus:bg-white transition-all"
            />
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-3 pointer-events-none" />

            {customerSuggestionsOpen && customerName.trim() && filteredCustomers.length > 0 && (
              <div className="absolute z-30 right-0 left-0 mt-1 bg-white rounded-2xl shadow-xl border border-slate-200 p-1.5 max-h-48 overflow-y-auto">
                {filteredCustomers.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => selectCustomer(c)}
                    className="w-full text-right px-3 py-2 rounded-xl hover:bg-blue-50 text-xs flex items-center justify-between cursor-pointer"
                  >
                    <span className="font-bold text-slate-800">{c.name}</span>
                    <span className="text-slate-400 text-[11px] font-mono">{c.phone || c.address}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Items Table */}
          <div className="border border-slate-200 rounded-2xl overflow-visible bg-white shadow-xs">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="bg-slate-50 text-slate-500 text-xs font-bold border-b border-slate-200">
                  <th className="py-2.5 px-3 text-center w-10">#</th>
                  <th className="py-2.5 px-3">کالا / خدمات</th>
                  <th className="py-2.5 px-2 text-center w-24">مقدار</th>
                  <th className="py-2.5 px-2 text-center w-36">قیمت واحد (تومان)</th>
                  <th className="py-2.5 px-3 text-center w-36">قیمت کل</th>
                  <th className="py-2.5 px-2 text-center w-12">حذف</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {items.map((item, index) => {
                  const matchingProducts = products.filter((p) =>
                    p.name.toLowerCase().includes((item.name || '').toLowerCase())
                  );

                  return (
                    <tr key={item.id || index} className="group hover:bg-slate-50/60">
                      <td className="py-2.5 px-3 text-center font-bold text-slate-400">
                        {index + 1}
                      </td>
                      <td className="py-2.5 px-3 relative">
                        <input
                          type="text"
                          value={item.name}
                          onChange={(e) => {
                            updateItem(index, 'name', e.target.value);
                            setActiveSearchIndex(index);
                          }}
                          onFocus={() => setActiveSearchIndex(index)}
                          placeholder="نام کالا یا شرح خدمات..."
                          className="w-full bg-slate-50 group-hover:bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-800 focus:outline-none focus:border-blue-500 focus:bg-white transition-all"
                        />

                        {activeSearchIndex === index && item.name.trim() !== '' && (
                          <div className="absolute z-30 right-3 left-3 mt-1 bg-white rounded-xl shadow-xl border border-slate-200 p-1 max-h-44 overflow-y-auto">
                            {matchingProducts.length > 0 ? (
                              matchingProducts.slice(0, 8).map((prod) => (
                                <button
                                  key={prod.id}
                                  type="button"
                                  onClick={() => selectProductForItem(index, prod)}
                                  className="w-full text-right px-3 py-1.5 rounded-lg hover:bg-blue-50 text-xs flex items-center justify-between cursor-pointer"
                                >
                                  <span className="font-semibold text-slate-800">{prod.name}</span>
                                  <span className="text-[11px] font-bold text-blue-600">
                                    {formatPrice(prod.price)} تومان
                                  </span>
                                </button>
                              ))
                            ) : (
                              <div className="px-3 py-2 text-xs text-slate-400 text-center">
                                کالای جدید وارد می‌شود
                              </div>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-2">
                        <input
                          type="number"
                          step="any"
                          min="0.1"
                          value={item.quantity}
                          onChange={(e) => updateItem(index, 'quantity', e.target.value)}
                          dir="ltr"
                          className="w-full bg-slate-50 group-hover:bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-center font-bold text-slate-800 focus:outline-none focus:border-blue-500 focus:bg-white transition-all"
                        />
                      </td>
                      <td className="py-2.5 px-2">
                        <PriceInput
                          value={item.price}
                          onChange={(val) => updateItem(index, 'price', val)}
                          dir="ltr"
                          className="w-full bg-slate-50 group-hover:bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-center font-bold text-slate-800 focus:outline-none focus:border-blue-500 focus:bg-white transition-all font-mono"
                        />
                      </td>
                      <td className="py-2.5 px-3 text-center font-bold text-slate-800 text-xs">
                        {formatPrice(item.total)} تومان
                      </td>
                      <td className="py-2.5 px-2 text-center">
                        <button
                          type="button"
                          onClick={() => removeItemRow(index)}
                          className="w-7 h-7 rounded-lg flex items-center justify-center text-rose-500 hover:bg-rose-50 transition-colors cursor-pointer"
                          title="حذف سطر"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            <div className="p-2 border-t border-slate-100 bg-slate-50/50">
              <button
                type="button"
                onClick={addItemRow}
                className="w-full py-2 border-2 border-dashed border-emerald-400 hover:border-emerald-500 rounded-xl text-emerald-600 font-bold text-xs flex items-center justify-center gap-1.5 hover:bg-emerald-50/50 transition-all cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>افزودن کالا / خدمات</span>
              </button>
            </div>
          </div>

          {/* Description */}
          <div>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="توضیحات فاکتور (اختیاری - مانند شرایط گارانتی یا برند)"
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2 text-xs font-medium text-slate-700 placeholder-slate-400 focus:outline-none focus:border-blue-500 focus:bg-white"
            />
          </div>

          {/* Summary Panel */}
          <div className="bg-slate-50 border border-slate-200/90 rounded-2xl p-4 space-y-2">
            <div className="text-xs font-extrabold text-slate-500 border-b border-slate-200/60 pb-2">
              جمع‌بندی
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500 font-medium">جمع کل:</span>
              <span className="font-extrabold text-slate-800">{formatPrice(grandTotal)} تومان</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-emerald-600 font-bold">مبلغ قابل پرداخت:</span>
              <span className="font-black text-emerald-600 text-sm">
                {formatPrice(grandTotal)} تومان
              </span>
            </div>
            <div className="pt-1 text-[11px] text-slate-400 font-medium">
              <span>حروف: </span>
              <span className="text-slate-600 font-semibold">{wordsAmount}</span>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="pt-2 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100">
            <div className="flex items-center gap-3">
              <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setHasStamp(true)}
                  className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                    hasStamp ? 'bg-white text-blue-600 shadow-xs font-bold' : 'text-slate-500'
                  }`}
                >
                  با مهر
                </button>
                <button
                  type="button"
                  onClick={() => setHasStamp(false)}
                  className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                    !hasStamp ? 'bg-white text-blue-600 shadow-xs font-bold' : 'text-slate-500'
                  }`}
                >
                  بدون مهر
                </button>
              </div>

              <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setPaymentType('cash')}
                  className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                    paymentType === 'cash'
                      ? 'bg-white text-blue-600 shadow-xs font-bold'
                      : 'text-slate-500'
                  }`}
                >
                  نقدی
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentType('credit')}
                  className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                    paymentType === 'credit'
                      ? 'bg-white text-blue-600 shadow-xs font-bold'
                      : 'text-slate-500'
                  }`}
                >
                  غیرنقدی
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={closeInvoiceModal}
                className="px-6 py-2.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-bold transition-colors cursor-pointer"
              >
                انصراف
              </button>
              <button
                type="submit"
                className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 active:scale-[0.98] text-white px-6 py-2.5 rounded-xl text-xs font-bold shadow-md shadow-blue-500/25 transition-all cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>ثبت فاکتور</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
