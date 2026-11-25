import React, { useState } from 'react';
import { useFactora } from '../context/FactoraContext';
import { formatPrice } from '../utils/numberToWords';
import {
  Plus,
  Edit3,
  Trash2,
  Camera,
  ShieldAlert,
  Sparkles,
  Package,
  X,
  Check,
  Search,
  Layers,
} from 'lucide-react';
import { mehreganStoreImg } from '../assets/brandingImages';
import PriceInput from './PriceInput';
import { FactoraTemplate, FactoraTemplateItem, TemplateCategory } from '../types';

export default function TemplatesManager() {
  const { templates, addTemplate, updateTemplate, deleteTemplate, products, settings, showToast } =
    useFactora();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<FactoraTemplate | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategoryFilter, setActiveCategoryFilter] = useState<'all' | TemplateCategory>('all');

  const [formName, setFormName] = useState('');
  const [formCategory, setFormCategory] = useState<TemplateCategory>('cctv');
  const [formDescription, setFormDescription] = useState('');
  const [formItems, setFormItems] = useState<FactoraTemplateItem[]>([]);

  const handleOpenAdd = () => {
    setEditingTemplate(null);
    setFormName('');
    setFormCategory('cctv');
    setFormDescription('');
    setFormItems([
      {
        id: 't-item-' + Date.now(),
        name: 'دستگاه ضبط NVR / DVR تیاندی',
        price: 12500000,
        quantity: 1,
        unit: 'دستگاه',
      },
      {
        id: 't-item-' + (Date.now() + 1),
        name: 'دوربین مداربسته تیاندی دید در شب رنگی',
        price: 3450000,
        quantity: 1,
        unit: 'عدد',
      },
    ]);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (tpl: FactoraTemplate) => {
    setEditingTemplate(tpl);
    setFormName(tpl.name);
    setFormCategory(tpl.category || 'cctv');
    setFormDescription(tpl.description || '');
    setFormItems(
      tpl.items.map((it) => ({
        ...it,
        quantity: 1,
      }))
    );
    setIsModalOpen(true);
  };

  const handleAddItemRow = () => {
    setFormItems((prev) => [
      ...prev,
      { id: 't-item-' + Date.now(), name: '', price: 0, quantity: 1, unit: 'عدد' },
    ]);
  };

  const handleRemoveItemRow = (index: number) => {
    if (formItems.length <= 1) {
      showToast('الگو باید حداقل دارای یک قلم کالا باشد.', 'error');
      return;
    }
    setFormItems((prev) => prev.filter((_, i) => i !== index));
  };

  const handleItemChange = (
    index: number,
    field: keyof FactoraTemplateItem,
    value: string | number
  ) => {
    setFormItems((prev) => {
      const copy = [...prev];
      const nextItem = { ...copy[index], [field]: value };
      if (field === 'name') {
        const matched = products.find((p) => p.name === value);
        if (matched) {
          nextItem.price = matched.price;
          nextItem.unit = matched.unit || nextItem.unit;
        }
      }
      copy[index] = nextItem;
      return copy;
    });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) {
      showToast('لطفاً عنوان الگو را وارد نمایید.', 'error');
      return;
    }
    const cleanItems = formItems
      .filter((item) => item.name.trim() !== '')
      .map((item, idx) => ({
        id: item.id || `t-item-${idx + 1}-${Date.now()}`,
        name: item.name.trim(),
        price: Number(item.price) || 0,
        quantity: 1,
        unit: item.unit || 'عدد',
      }));

    if (cleanItems.length === 0) {
      showToast('حداقل نام یک قلم کالا یا خدمات را وارد کنید.', 'error');
      return;
    }

    if (editingTemplate) {
      updateTemplate({
        ...editingTemplate,
        name: formName.trim(),
        category: formCategory,
        description: formDescription.trim(),
        items: cleanItems,
      });
    } else {
      addTemplate({
        id: 'tpl-' + Date.now(),
        name: formName.trim(),
        category: formCategory,
        description: formDescription.trim(),
        items: cleanItems,
      });
    }
    setIsModalOpen(false);
  };

  const filteredTemplates = templates.filter((tpl) => {
    const matchesCategory = activeCategoryFilter === 'all' || tpl.category === activeCategoryFilter;
    const matchesSearch =
      tpl.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (tpl.description && tpl.description.toLowerCase().includes(searchQuery.toLowerCase())) ||
      tpl.items.some((it) => it.name.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesCategory && matchesSearch;
  });

  const getCategoryBadge = (cat: TemplateCategory) => {
    switch (cat) {
      case 'cctv':
        return (
          <span className="flex items-center gap-1 bg-blue-50 text-blue-700 border border-blue-200 px-2.5 py-1 rounded-lg text-xs font-bold">
            <Camera className="w-3.5 h-3.5" />
            <span>دوربین مداربسته Tiandy</span>
          </span>
        );
      case 'alarm':
        return (
          <span className="flex items-center gap-1 bg-amber-50 text-amber-700 border border-amber-200 px-2.5 py-1 rounded-lg text-xs font-bold">
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>دزدگیر اماکن هوشمند</span>
          </span>
        );
      case 'combo':
        return (
          <span className="flex items-center gap-1 bg-purple-50 text-purple-700 border border-purple-200 px-2.5 py-1 rounded-lg text-xs font-bold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>پکیج ترکیبی</span>
          </span>
        );
      default:
        return (
          <span className="flex items-center gap-1 bg-slate-100 text-slate-700 border border-slate-200 px-2.5 py-1 rounded-lg text-xs font-bold">
            <Package className="w-3.5 h-3.5" />
            <span>الگوی اختصاصی</span>
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-indigo-950 rounded-3xl p-6 md:p-8 text-white shadow-xl relative overflow-hidden flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="relative z-10 flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-amber-400 p-0.5 shadow-lg shrink-0 overflow-hidden">
            <img
              src={settings.logoUrl || mehreganStoreImg}
              alt="فروشگاه مهرگان"
              className="w-full h-full object-cover rounded-[14px]"
            />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl md:text-2xl font-black tracking-tight">
                الگوهای پیش‌فرض پروژه‌ها
              </h2>
              <span className="bg-amber-400/20 text-amber-300 border border-amber-400/30 text-xs px-2.5 py-0.5 rounded-full font-bold">
                مخصوص مهرگان
              </span>
            </div>
            <p className="text-xs md:text-sm text-slate-300 font-medium mt-1">
              تعریف و ویرایش پکیج‌های استاندارد دوربین مداربسته Tiandy، دزدگیر اماکن و اجرت‌های نصب
            </p>
          </div>
        </div>

        <div className="relative z-10 flex items-center gap-3 w-full md:w-auto">
          <button
            type="button"
            onClick={handleOpenAdd}
            className="flex-1 md:flex-none flex items-center justify-center gap-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 px-5 py-3 rounded-2xl font-black text-sm shadow-lg shadow-amber-500/25 active:scale-[0.98] transition-all cursor-pointer"
          >
            <Plus className="w-5 h-5 stroke-[3]" />
            <span>تعریف الگوی جدید</span>
          </button>
        </div>
      </div>

      {/* Filters and Search Bar */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-2 overflow-x-auto w-full md:w-auto pb-1 md:pb-0">
          <button
            type="button"
            onClick={() => setActiveCategoryFilter('all')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
              activeCategoryFilter === 'all'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            همه الگوها ({templates.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveCategoryFilter('cctv')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
              activeCategoryFilter === 'cctv'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <Camera className="w-3.5 h-3.5" />
            <span>دوربین مداربسته Tiandy</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveCategoryFilter('alarm')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
              activeCategoryFilter === 'alarm'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>دزدگیر اماکن</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveCategoryFilter('combo')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
              activeCategoryFilter === 'combo'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>پکیج ترکیبی</span>
          </button>
        </div>

        <div className="relative w-full md:w-80">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="جستجو در عنوان الگو یا اقلام..."
            className="w-full bg-slate-50 border border-slate-200 rounded-xl pr-10 pl-4 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:border-blue-500 focus:bg-white"
          />
          <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-2.5 pointer-events-none" />
        </div>
      </div>

      {/* Templates Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {filteredTemplates.map((tpl) => {
          const totalEstimate = tpl.items.reduce(
            (acc, curr) => acc + (curr.price || 0) * (curr.quantity || 1),
            0
          );
          return (
            <div
              key={tpl.id}
              className="bg-white rounded-3xl border border-slate-200/90 shadow-xs hover:shadow-md transition-all duration-200 overflow-hidden flex flex-col justify-between"
            >
              <div>
                <div className="p-5 border-b border-slate-100 flex items-start justify-between gap-4">
                  <div className="space-y-1.5">
                    {getCategoryBadge(tpl.category)}
                    <h3 className="text-base font-black text-slate-900 pt-1">{tpl.name}</h3>
                    {tpl.description && (
                      <p className="text-xs text-slate-500 leading-relaxed">{tpl.description}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleOpenEdit(tpl)}
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-blue-600 bg-blue-50 hover:bg-blue-100 transition-colors cursor-pointer"
                      title="ویرایش الگو"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteTemplate(tpl.id)}
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-rose-600 bg-rose-50 hover:bg-rose-100 transition-colors cursor-pointer"
                      title="حذف الگو"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="p-4 bg-slate-50/60 space-y-1.5 max-h-60 overflow-y-auto">
                  {tpl.items.map((it, idx) => (
                    <div
                      key={it.id || idx}
                      className="bg-white px-3 py-2 rounded-xl border border-slate-100 flex items-center justify-between text-xs"
                    >
                      <span className="font-semibold text-slate-700">
                        {idx + 1}. {it.name}
                      </span>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="text-[11px] text-slate-400">
                          ۱ {it.unit || 'عدد'}
                        </span>
                        <span className="font-bold text-slate-900 font-mono">
                          {formatPrice(it.price)} ت
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-xs">
                <span className="font-bold text-slate-500">
                  تعداد اقلام: {tpl.items.length} قلم
                </span>
                <span className="font-black text-blue-700">
                  برآورد پایه (با تعداد ۱): {formatPrice(totalEstimate)} تومان
                </span>
              </div>
            </div>
          );
        })}

        {filteredTemplates.length === 0 && (
          <div className="lg:col-span-2 bg-white rounded-3xl p-10 border border-dashed border-slate-200 text-center space-y-2">
            <Layers className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-sm font-bold text-slate-600">الگویی مطابق با فیلتر شما یافت نشد</p>
          </div>
        )}
      </div>

      {/* Add / Edit Template Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto no-print">
          <div className="bg-white text-slate-800 rounded-3xl w-full max-w-4xl shadow-2xl border border-slate-100 overflow-hidden my-auto">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-black text-slate-800 text-sm">
                {editingTemplate ? 'ویرایش الگوی پروژه' : 'تعریف الگوی پروژه جدید'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    عنوان الگو / پکیج
                  </label>
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="مثال: پروژه ۴ دوربین مداربسته Tiandy دید در شب رنگی"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-bold focus:outline-none focus:border-blue-500 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">دسته‌بندی</label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value as TemplateCategory)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-bold focus:outline-none focus:border-blue-500 focus:bg-white"
                  >
                    <option value="cctv">دوربین مداربسته Tiandy</option>
                    <option value="alarm">دزدگیر اماکن هوشمند</option>
                    <option value="combo">پکیج ترکیبی</option>
                    <option value="custom">الگوی اختصاصی</option>
                  </select>
                </div>
                <div className="md:col-span-3">
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    توضیحات مختصر درباره الگو
                  </label>
                  <input
                    type="text"
                    value={formDescription}
                    onChange={(e) => setFormDescription(e.target.value)}
                    placeholder="مثال: مناسب منازل مسکونی و مغازه‌ها با ۲ سال گارانتی تعویض پرشیا سرویس"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-medium focus:outline-none focus:border-blue-500 focus:bg-white"
                  />
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                  <div className="flex items-center gap-2">
                    <Package className="w-4 h-4 text-blue-600" />
                    <span className="text-xs font-black text-slate-800">
                      اقلام و خدمات پیش‌فرض این الگو
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddItemRow}
                    className="flex items-center gap-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>افزودن ردیف کالا / خدمات</span>
                  </button>
                </div>

                <div className="border border-slate-200 rounded-2xl overflow-hidden bg-slate-50/40">
                  <table className="w-full text-right border-collapse">
                    <thead>
                      <tr className="bg-slate-100 text-slate-700 text-xs font-bold border-b border-slate-200">
                        <th className="py-2.5 px-3 text-center w-10">#</th>
                        <th className="py-2.5 px-3">شرح کالا یا خدمات</th>
                        <th className="py-2.5 px-3 w-28 text-center">واحد</th>
                        <th className="py-2.5 px-3 w-40 text-center">قیمت واحد (تومان)</th>
                        <th className="py-2.5 px-3 w-20 text-center">تعداد پایه</th>
                        <th className="py-2.5 px-3 text-center w-12">حذف</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-xs">
                      {formItems.map((item, idx) => (
                        <tr key={item.id || idx} className="bg-white hover:bg-blue-50/20 transition-colors">
                          <td className="py-2 px-3 text-center font-bold text-slate-400">
                            {idx + 1}
                          </td>
                          <td className="py-2 px-3">
                            <input
                              type="text"
                              required
                              value={item.name}
                              onChange={(e) => handleItemChange(idx, 'name', e.target.value)}
                              placeholder="شرح کالا یا خدمات را بنویسید یا از لیست انتخاب کنید..."
                              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-semibold focus:outline-none focus:border-blue-500 focus:bg-white"
                              list={`factora-products-list-${idx}`}
                            />
                            <datalist id={`factora-products-list-${idx}`}>
                              {products.map((p) => (
                                <option key={p.id} value={p.name} />
                              ))}
                            </datalist>
                          </td>
                          <td className="py-2 px-3">
                            <select
                              value={item.unit || 'عدد'}
                              onChange={(e) => handleItemChange(idx, 'unit', e.target.value)}
                              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 text-xs font-semibold focus:outline-none focus:border-blue-500 focus:bg-white text-center"
                            >
                              <option value="عدد">عدد</option>
                              <option value="دستگاه">دستگاه</option>
                              <option value="متر">متر</option>
                              <option value="مورد">مورد</option>
                              <option value="پروژه">پروژه</option>
                              <option value="مجموعه">مجموعه</option>
                              <option value="بسته">بسته</option>
                            </select>
                          </td>
                          <td className="py-2 px-3">
                            <PriceInput
                              value={item.price}
                              onChange={(val) => handleItemChange(idx, 'price', val)}
                              dir="ltr"
                              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-black text-center focus:outline-none focus:border-blue-500 focus:bg-white font-mono"
                            />
                          </td>
                          <td className="py-2 px-3 text-center">
                            <span className="inline-block bg-slate-100 text-slate-700 px-3 py-1 rounded-lg text-xs font-black">
                              ۱
                            </span>
                          </td>
                          <td className="py-2 px-3 text-center">
                            <button
                              type="button"
                              onClick={() => handleRemoveItemRow(idx)}
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 px-2">
                  <span>جمعاً {formItems.length} قلم کالا/خدمات تعریف شد.</span>
                  <span className="text-blue-600 font-semibold">
                    ✓ تمامی اقلام با مقدار اولیه ۱ در فاکتور بارگذاری می‌شوند تا به سرعت تعداد را ویرایش کنید.
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-5 py-2.5 border border-slate-200 hover:bg-slate-100 rounded-xl text-xs font-bold text-slate-600 transition-colors cursor-pointer"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-7 py-2.5 rounded-xl text-xs font-black shadow-lg shadow-blue-500/25 active:scale-[0.98] transition-all cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>ذخیره الگو</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
