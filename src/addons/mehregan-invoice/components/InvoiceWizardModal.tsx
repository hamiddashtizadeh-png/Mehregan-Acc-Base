import React, { useState, useEffect } from 'react';
import { useFactora } from '../context/FactoraContext';
import { getTodayShamsi } from '../utils/persianDate';
import { formatPrice } from '../utils/numberToWords';
import {
  X,
  User,
  Calendar,
  Camera,
  ShieldAlert,
  Sparkles,
  Check,
  ArrowLeft,
  ArrowRight,
  Phone,
  MapPin,
  Wrench,
  ShoppingBag,
} from 'lucide-react';
import { mehreganStoreImg, persiaWarrantyImg } from '../assets/brandingImages';
import { FactoraCustomer, InvoiceItem, InvoiceType, PaymentType } from '../types';

export default function InvoiceWizardModal() {
  const {
    isWizardOpen,
    setIsWizardOpen,
    customers,
    templates,
    getNextInvoiceNumber,
    startInvoiceFromWizard,
    openDirectNewInvoice,
    settings,
    showToast,
  } = useFactora();

  const [step, setStep] = useState(1);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [customerSuggestionsOpen, setCustomerSuggestionsOpen] = useState(false);

  const [type, setType] = useState<InvoiceType>('proforma');
  const [date, setDate] = useState('');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [paymentType] = useState<PaymentType>('cash');
  const [hasStamp] = useState(true);

  const [category, setCategory] = useState<'cctv' | 'alarm' | 'combo'>('cctv');
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('cctv-standard');
  const [isProject, setIsProject] = useState(true);

  useEffect(() => {
    if (isWizardOpen) {
      setStep(1);
      setCustomerName('');
      setCustomerPhone('');
      setCustomerAddress('');
      setType('proforma');
      setDate(getTodayShamsi());
      setInvoiceNumber(getNextInvoiceNumber());
      setCategory('cctv');
      setSelectedTemplateId('cctv-standard');
      setIsProject(true);
    }
  }, [isWizardOpen]);

  if (!isWizardOpen) return null;

  const filteredCustomers = customers.filter((c) =>
    c.name.toLowerCase().includes(customerName.toLowerCase())
  );

  const handleSelectCustomer = (c: FactoraCustomer) => {
    setCustomerName(c.name);
    setCustomerPhone(c.phone || '');
    setCustomerAddress(c.address || '');
    setCustomerSuggestionsOpen(false);
  };

  const handleCategorySelect = (cat: 'cctv' | 'alarm' | 'combo') => {
    setCategory(cat);
    const matching = templates.filter((t) => t.category === cat);
    if (matching.length > 0) {
      setSelectedTemplateId(matching[0].id);
    }
  };

  const activeTemplate =
    templates.find((t) => t.id === selectedTemplateId) ||
    templates.find((t) => t.category === category) ||
    templates[0];

  const matchingTemplates = templates.filter((t) => t.category === category);

  const handleCompleteWizard = () => {
    let finalItems: InvoiceItem[] = [];
    if (isProject && activeTemplate && activeTemplate.items) {
      finalItems = activeTemplate.items.map((item, idx) => ({
        id: 'wizard-item-' + (idx + 1) + '-' + Date.now(),
        name: item.name,
        quantity: 1,
        price: item.price || 0,
        unit: item.unit || 'عدد',
        total: (item.price || 0) * 1,
      }));
    } else {
      finalItems = [{ id: '1', name: '', quantity: 1, price: 0, total: 0 }];
    }

    startInvoiceFromWizard({
      type,
      number: invoiceNumber || getNextInvoiceNumber(),
      date: date || getTodayShamsi(),
      customerName: customerName.trim() || 'مشتری محترم',
      customerPhone,
      customerAddress,
      description: isProject
        ? `پروژه ${activeTemplate ? activeTemplate.name : 'نظارت و امنیت'} - برند تیاندی با گارانتی طلایی ۲۴ ماهه`
        : '',
      paymentType,
      hasStamp,
      isProject,
      templateName: isProject && activeTemplate ? activeTemplate.name : null,
      items: finalItems,
    });
    setIsWizardOpen(false);
    setStep(1);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-3 md:p-6 overflow-y-auto no-print">
      <div className="bg-white text-slate-800 rounded-3xl w-full max-w-3xl shadow-2xl border border-slate-100 overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-200">
        {/* Top Branding Banner */}
        <div className="relative bg-gradient-to-r from-slate-900 via-blue-950 to-indigo-950 text-white p-5 md:p-6 overflow-hidden">
          <div className="flex items-center justify-between gap-4 relative z-10">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-amber-400 p-0.5 shadow-md shrink-0 overflow-hidden">
                <img
                  src={settings.logoUrl || mehreganStoreImg}
                  alt="فروشگاه مهرگان"
                  className="w-full h-full object-cover rounded-[14px]"
                />
              </div>
              <div>
                <h2 className="text-sm md:text-base font-black tracking-tight">
                  ویزارد صدور سریع فاکتور و پیش‌فاکتور پروژه
                </h2>
                <p className="text-[11px] text-slate-300 mt-0.5">
                  {settings.shopName || 'فروشگاه دوربین مداربسته مهرگان - حمید دشتی‌زاده'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <img
                src={persiaWarrantyImg}
                alt="گارانتی پرشیا سرویس"
                className="w-9 h-9 object-contain hidden sm:block"
              />
              <button
                type="button"
                onClick={() => setIsWizardOpen(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Stepper */}
          <div className="mt-5 flex items-center justify-between gap-2 relative z-10">
            {[
              { num: 1, label: 'خریدار' },
              { num: 2, label: 'نوع سند' },
              { num: 3, label: 'حوزه کاری' },
              { num: 4, label: 'بارگذاری الگو' },
            ].map((s) => (
              <div
                key={s.num}
                onClick={() => {
                  if (s.num < step || (step === 1 && customerName.trim())) setStep(s.num);
                }}
                className={`flex items-center gap-2 cursor-pointer transition-all ${
                  step === s.num ? 'opacity-100' : step > s.num ? 'opacity-90' : 'opacity-40'
                }`}
              >
                <div
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-black transition-colors ${
                    step === s.num
                      ? 'bg-amber-400 text-slate-900 shadow-md ring-2 ring-amber-300/50'
                      : step > s.num
                      ? 'bg-blue-400 text-slate-900'
                      : 'bg-white/10 text-white'
                  }`}
                >
                  {step > s.num ? <Check className="w-3.5 h-3.5 stroke-[3]" /> : s.num}
                </div>
                <span className="text-xs font-bold hidden sm:inline">{s.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Wizard Content Body */}
        <div className="p-6 md:p-8 min-h-[380px] flex flex-col justify-between">
          {step === 1 && (
            <div className="space-y-6 animate-in fade-in duration-200">
              <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
                <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                  <User className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm md:text-base font-black text-slate-800">
                    مرحله اول: مشخصات خریدار یا کارفرما
                  </h3>
                  <p className="text-xs text-slate-500">
                    نام کارفرما را تایپ کنید یا از مشتریان قبلی انتخاب نمایید
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                <div className="relative">
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    نام و نام خانوادگی خریدار / عنوان پروژه <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={customerName}
                      onChange={(e) => {
                        setCustomerName(e.target.value);
                        setCustomerSuggestionsOpen(true);
                      }}
                      onFocus={() => setCustomerSuggestionsOpen(true)}
                      placeholder="مثال: آقای دهدشتی یا سید طاهر موسوی..."
                      className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 text-sm font-bold text-slate-800 focus:outline-none focus:border-blue-500 focus:bg-white transition-all shadow-inner"
                      autoFocus
                    />
                    <User className="w-5 h-5 text-slate-400 absolute left-3.5 top-3.5 pointer-events-none" />
                  </div>

                  {customerSuggestionsOpen && filteredCustomers.length > 0 && customerName.trim() && (
                    <div className="absolute z-30 right-0 left-0 mt-2 bg-white rounded-2xl shadow-xl border border-slate-100 p-2 max-h-52 overflow-y-auto">
                      <p className="text-[11px] font-bold text-slate-400 px-3 py-1.5">
                        مشتریان ثبت‌شده در سیستم:
                      </p>
                      {filteredCustomers.map((c) => (
                        <div
                          key={c.id}
                          onClick={() => handleSelectCustomer(c)}
                          className="px-3 py-2 rounded-xl hover:bg-blue-50 cursor-pointer flex items-center justify-between text-xs transition-colors"
                        >
                          <span className="font-bold text-slate-800">{c.name}</span>
                          <span className="text-slate-400 text-[11px] font-mono">
                            {c.phone || c.address}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      شماره تماس کارفرما (اختیاری)
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        placeholder="۰۹۱۷..."
                        dir="ltr"
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs font-mono font-bold text-slate-800 focus:outline-none focus:border-blue-500 focus:bg-white transition-all text-right"
                      />
                      <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      آدرس یا محل پروژه (اختیاری)
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        value={customerAddress}
                        onChange={(e) => setCustomerAddress(e.target.value)}
                        placeholder="گناوه، بلوار ساحلی، فروشگاه..."
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs font-bold text-slate-800 focus:outline-none focus:border-blue-500 focus:bg-white transition-all"
                      />
                      <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
                    </div>
                  </div>
                </div>

                {customers.length > 0 && (
                  <div className="pt-2">
                    <span className="text-[11px] font-bold text-slate-400 block mb-2">
                      انتخاب سریع از مشتریان پرتردد:
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {customers.slice(0, 5).map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => handleSelectCustomer(c)}
                          className="bg-slate-100 hover:bg-blue-100 hover:text-blue-700 text-slate-700 text-xs px-3 py-1 rounded-lg font-bold transition-colors cursor-pointer"
                        >
                          + {c.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-6 animate-in fade-in duration-200">
              <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
                <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                  <Calendar className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm md:text-base font-black text-slate-800">
                    مرحله دوم: نوع سند و تاریخ صدور
                  </h3>
                  <p className="text-xs text-slate-500">
                    مشخص کنید این سند پیش‌فاکتور است یا فاکتور نهایی فروش
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div
                  onClick={() => setType('proforma')}
                  className={`p-5 rounded-2xl border-2 cursor-pointer transition-all ${
                    type === 'proforma'
                      ? 'border-amber-500 bg-amber-50/50 shadow-md ring-2 ring-amber-200'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-black text-sm text-slate-900">
                      پیش‌فاکتور (استعلام قیمت)
                    </span>
                    <span
                      className={`w-5 h-5 rounded-full border flex items-center justify-center ${
                        type === 'proforma'
                          ? 'border-amber-600 bg-amber-600 text-white'
                          : 'border-slate-300'
                      }`}
                    >
                      {type === 'proforma' && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    مناسب برای ارائه قیمت اولیه، پروژه‌های مناقصه‌ای و براورد هزینه‌های نصب و تجهیزات قبل از تایید قطعی کارفرما.
                  </p>
                </div>

                <div
                  onClick={() => setType('invoice')}
                  className={`p-5 rounded-2xl border-2 cursor-pointer transition-all ${
                    type === 'invoice'
                      ? 'border-blue-600 bg-blue-50/50 shadow-md ring-2 ring-blue-200'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-black text-sm text-slate-900">فاکتور فروش (قطعی)</span>
                    <span
                      className={`w-5 h-5 rounded-full border flex items-center justify-center ${
                        type === 'invoice'
                          ? 'border-blue-600 bg-blue-600 text-white'
                          : 'border-slate-300'
                      }`}
                    >
                      {type === 'invoice' && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    سند قطعی فروش و تحویل تجهیزات به کارفرما پس از اتمام نصب یا تسویه حساب.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    شماره فاکتور / سند
                  </label>
                  <input
                    type="text"
                    value={invoiceNumber}
                    onChange={(e) => setInvoiceNumber(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs font-mono font-bold text-blue-700 text-center focus:outline-none focus:border-blue-500 focus:bg-white transition-all"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    تاریخ صدور (شمسی)
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      dir="ltr"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs font-bold text-slate-800 text-center focus:outline-none focus:border-blue-500 focus:bg-white transition-all"
                    />
                    <Calendar className="w-4 h-4 text-slate-400 absolute right-3 top-3 pointer-events-none" />
                  </div>
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-6 animate-in fade-in duration-200">
              <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
                <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <Camera className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm md:text-base font-black text-slate-800">
                    مرحله سوم: زمینه و حوزه کاری فاکتور
                  </h3>
                  <p className="text-xs text-slate-500">
                    انتخاب کنید این پروژه مربوط به دوربین مداربسته است یا دزدگیر یا سیستم ترکیبی
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div
                  onClick={() => handleCategorySelect('cctv')}
                  className={`p-5 rounded-2xl border-2 cursor-pointer text-center transition-all relative overflow-hidden ${
                    category === 'cctv'
                      ? 'border-blue-600 bg-blue-50/60 shadow-lg ring-2 ring-blue-300'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div className="w-12 h-12 mx-auto rounded-2xl bg-blue-100 text-blue-700 flex items-center justify-center mb-3">
                    <Camera className="w-6 h-6" />
                  </div>
                  <h4 className="font-black text-sm text-slate-900 mb-1">دوربین مداربسته Tiandy</h4>
                  <span className="inline-block bg-blue-100 text-blue-800 text-[10px] font-bold px-2 py-0.5 rounded-full mb-2">
                    گارانتی ۲۴ ماهه تعویض
                  </span>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    دستگاه NVR/DVR، دوربین‌های دید در شب رنگی، هارد، سوییچ، کابل و اجرت کانفیگ و انتقال تصویر
                  </p>
                </div>

                <div
                  onClick={() => handleCategorySelect('alarm')}
                  className={`p-5 rounded-2xl border-2 cursor-pointer text-center transition-all relative overflow-hidden ${
                    category === 'alarm'
                      ? 'border-rose-600 bg-rose-50/60 shadow-lg ring-2 ring-rose-300'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div className="w-12 h-12 mx-auto rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center mb-3">
                    <ShieldAlert className="w-6 h-6" />
                  </div>
                  <h4 className="font-black text-sm text-slate-900 mb-1">دزدگیر اماکن هوشمند</h4>
                  <span className="inline-block bg-rose-100 text-rose-800 text-[10px] font-bold px-2 py-0.5 rounded-full mb-2">
                    سیستم سیم‌کارتی ضد سرقت
                  </span>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    پنل مرکزی سیم‌کارتی، چشمی حرکتی، باتری بک‌آپ، آژیر بلندگو، کابل ضد نویز و اجرت نصب
                  </p>
                </div>

                <div
                  onClick={() => handleCategorySelect('combo')}
                  className={`p-5 rounded-2xl border-2 cursor-pointer text-center transition-all relative overflow-hidden ${
                    category === 'combo'
                      ? 'border-purple-600 bg-purple-50/60 shadow-lg ring-2 ring-purple-300'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div className="w-12 h-12 mx-auto rounded-2xl bg-purple-100 text-purple-700 flex items-center justify-center mb-3">
                    <Sparkles className="w-6 h-6" />
                  </div>
                  <h4 className="font-black text-sm text-slate-900 mb-1">پکیج ترکیبی حفاظتی</h4>
                  <span className="inline-block bg-purple-100 text-purple-800 text-[10px] font-bold px-2 py-0.5 rounded-full mb-2">
                    نظارت تصویری + دزدگیر
                  </span>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    شامل کلیه تجهیزات دوربین مداربسته و سیستم اعلام سرقت به همراه خدمات کامل نصب
                  </p>
                </div>
              </div>

              {matchingTemplates.length > 0 && (
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4">
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    انتخاب الگوی پیشنهادی این دسته:
                  </label>
                  <select
                    value={selectedTemplateId}
                    onChange={(e) => setSelectedTemplateId(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-bold text-slate-800 focus:outline-none focus:border-blue-500"
                  >
                    {matchingTemplates.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.items?.length || 0} قلم پیش‌فرض)
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

          {step === 4 && (
            <div className="space-y-6 animate-in fade-in duration-200">
              <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm md:text-base font-black text-slate-800">
                    مرحله چهارم: نوع فاکتور (پروژه‌ای هوشمند یا فروش عادی؟)
                  </h3>
                  <p className="text-xs text-slate-500">
                    با انتخاب پروژه‌ای، تمام اقلام الگو با تعداد ۱ بارگذاری می‌شوند تا بتوانید در فاکتور سریع تغییر دهید
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div
                  onClick={() => setIsProject(true)}
                  className={`p-5 rounded-2xl border-2 cursor-pointer transition-all relative ${
                    isProject
                      ? 'border-blue-600 bg-blue-50/50 shadow-md ring-2 ring-blue-300'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <Wrench className="w-5 h-5 text-blue-600" />
                      <span className="font-black text-sm text-slate-900">
                        پروژه‌ای (لود خودکار اقلام الگو)
                      </span>
                    </div>
                    <span className="bg-blue-600 text-white text-[10px] px-2 py-0.5 rounded-full font-bold">
                      پیشنهادی
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed mb-3">
                    اقلام استاندارد ({activeTemplate?.name || 'پروژه'}) به صورت پیش‌فرض در فاکتور قرار می‌گیرند.
                    <span className="font-bold text-blue-700 block mt-1">
                      تعداد تمامی اقلام روی ۱ قرار دارد و در فاکتور به آسانی می‌توانید تعداد، قیمت یا حذف/اضافه را تنظیم نمایید.
                    </span>
                  </p>
                </div>

                <div
                  onClick={() => setIsProject(false)}
                  className={`p-5 rounded-2xl border-2 cursor-pointer transition-all ${
                    !isProject
                      ? 'border-slate-800 bg-slate-50 shadow-md ring-2 ring-slate-300'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <ShoppingBag className="w-5 h-5 text-slate-700" />
                      <span className="font-black text-sm text-slate-900">
                        فروش عادی فروشگاهی (فاکتور خام)
                      </span>
                    </div>
                  </div>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    فاکتور با جدول اقلام خالی باز می‌شود و کالاها را به صورت دستی یا جستجو یکی‌یکی اضافه خواهید کرد.
                  </p>
                </div>
              </div>

              {isProject && activeTemplate && (
                <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200">
                  <div className="flex items-center justify-between mb-2.5">
                    <span className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-amber-500" />
                      پیش‌نمایش اقلام الگو که در فاکتور لود خواهند شد ({activeTemplate.items?.length || 0} قلم - همگی با تعداد ۱):
                    </span>
                    <span className="text-[11px] font-bold text-blue-600">{activeTemplate.name}</span>
                  </div>
                  <div className="max-h-44 overflow-y-auto space-y-1 pr-1">
                    {activeTemplate.items.map((it, idx) => (
                      <div
                        key={idx}
                        className="bg-white px-3 py-1.5 rounded-lg border border-slate-100 flex items-center justify-between text-xs"
                      >
                        <span className="font-medium text-slate-700">
                          {idx + 1}. {it.name}
                        </span>
                        <div className="flex items-center gap-3">
                          <span className="text-slate-400 font-mono text-[11px]">
                            تعداد: ۱ {it.unit || 'عدد'}
                          </span>
                          <span className="font-bold text-slate-900 font-mono">
                            {formatPrice(it.price)} تومان
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Footer Navigation */}
          <div className="pt-6 border-t border-slate-100 flex items-center justify-between">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => setStep((prev) => prev - 1)}
                className="px-5 py-2.5 rounded-xl border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-50 flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <ArrowRight className="w-4 h-4" />
                مرحله قبل
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setIsWizardOpen(false);
                  openDirectNewInvoice();
                }}
                className="text-xs text-slate-400 hover:text-slate-600 font-bold transition-colors cursor-pointer"
              >
                رد شدن از ویزارد (فاکتور عادی)
              </button>
            )}

            <div className="flex items-center gap-2">
              {step < 4 ? (
                <button
                  type="button"
                  onClick={() => {
                    if (step === 1 && !customerName.trim()) {
                      showToast('لطفاً نام خریدار یا کارفرما را وارد کنید.', 'error');
                      return;
                    }
                    setStep((prev) => prev + 1);
                  }}
                  className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-md shadow-blue-500/20 flex items-center gap-1.5 transition-all cursor-pointer"
                >
                  مرحله بعد
                  <ArrowLeft className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleCompleteWizard}
                  className="px-8 py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-sm font-black shadow-lg shadow-emerald-600/20 flex items-center gap-2 transition-all cursor-pointer"
                >
                  <Check className="w-5 h-5 stroke-[2.5]" />
                  تایید و ورود به فرم فاکتور
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
