import React, { useId, useState } from 'react';
import {
  BookmarkPlus,
  CheckCircle2,
  FolderOpen,
  Layers,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  ItemRecord,
  ServiceItemListTemplate,
} from '../../types/foundation';
import { PriceInput } from '../PriceInput';
import {
  DisplayCurrencyMode,
  getCurrencyLabel,
  irrToDisplayAmount,
  displayAmountToIrr,
  formatIrrDisplay,
} from '../../utils/currencyUtils';

export interface EditableServiceItemRow {
  itemId: number;
  itemTitleFa: string;
  quantity: number;
  unitFa: string;
  unitPriceIrr: number;
}

interface ServiceItemsChecklistEditorProps {
  items: EditableServiceItemRow[];
  onChange: (next: EditableServiceItemRow[]) => void;
  catalogItems?: ItemRecord[];
  templates?: ServiceItemListTemplate[];
  defaultTemplateName?: string;
  saveAsTemplateChecked?: boolean;
  onToggleSaveAsTemplate?: (checked: boolean) => void;
  templateNameInput?: string;
  onChangeTemplateName?: (name: string) => void;
  onTemplatesChanged?: () => Promise<void> | void;
  titleFa?: string;
  invoiceMode?: boolean;
  invoiceFooterHintFa?: string;
  displayCurrency?: DisplayCurrencyMode;
}

const DEFAULT_UNITS = ['مورد', 'عدد', 'متر', 'ساعت', 'بسته', 'دستگاه', 'رول', 'جفت', 'ست'];

export const ServiceItemsChecklistEditor: React.FC<ServiceItemsChecklistEditorProps> = ({
  items,
  onChange,
  catalogItems = [],
  templates = [],
  defaultTemplateName = '',
  saveAsTemplateChecked = false,
  onToggleSaveAsTemplate,
  templateNameInput = '',
  onChangeTemplateName,
  onTemplatesChanged,
  titleFa = 'لیست اقلام و تجهیزات مورد نیاز (ورود دستی یا انتخاب الگو)',
  invoiceMode = false,
  invoiceFooterHintFa,
  displayCurrency = 'IRT',
}) => {
  const uid = useId();
  const currLabel = getCurrencyLabel(displayCurrency);
  const datalistId = `svc-catalog-items-${uid}`;
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('');
  const [savingTpl, setSavingTpl] = useState(false);
  const [tplNotice, setTplNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const selectedTemplate = templates.find((t) => String(t.id) === selectedTemplateId);
  const grandTotalIrr = items.reduce(
    (sum, row) => sum + (Number(row.quantity) || 0) * (Number(row.unitPriceIrr) || 0),
    0
  );

  const handleAddRow = () => {
    onChange([
      ...items,
      {
        itemId: 0,
        itemTitleFa: '',
        quantity: 1,
        unitFa: invoiceMode ? 'مورد' : 'عدد',
        unitPriceIrr: 0,
      },
    ]);
  };

  const handleRemoveRow = (idx: number) => {
    onChange(items.filter((_, i) => i !== idx));
  };

  const handleUpdateRow = (idx: number, patch: Partial<EditableServiceItemRow>) => {
    onChange(items.map((row, i) => (i === idx ? { ...row, ...patch } : row)));
  };

  const handleTitleChange = (idx: number, value: string) => {
    const matched = catalogItems.find((ci) => ci.titleFa.trim() === value.trim());
    if (matched) {
      handleUpdateRow(idx, {
        itemId: matched.id,
        itemTitleFa: value,
        unitFa: matched.unitNameFa || items[idx]?.unitFa || 'عدد',
        unitPriceIrr:
          (items[idx]?.unitPriceIrr || 0) > 0
            ? items[idx].unitPriceIrr
            : matched.salePriceIrr || 0,
      });
    } else {
      handleUpdateRow(idx, {
        itemId: 0,
        itemTitleFa: value,
      });
    }
  };

  const handleApplyTemplate = (mode: 'REPLACE' | 'APPEND') => {
    if (!selectedTemplate) return;
    const mapped: EditableServiceItemRow[] = (selectedTemplate.items || []).map((it) => ({
      itemId: Number(it.itemId) || 0,
      itemTitleFa: it.itemTitleFa,
      quantity: Number(it.quantity) || 1,
      unitFa: it.unitFa || 'عدد',
      unitPriceIrr: Number(it.unitPriceIrr) || 0,
    }));
    if (mode === 'REPLACE') {
      onChange(mapped);
    } else {
      onChange([...items, ...mapped]);
    }
    setTplNotice({
      type: 'success',
      text: `اقلام الگوی «${selectedTemplate.titleFa}» به لیست اضافه شدند.`,
    });
  };

  const handleDeleteTemplate = async () => {
    if (!selectedTemplate) return;
    try {
      const res = await fetch(`/api/services/item-templates/${selectedTemplate.id}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setSelectedTemplateId('');
        setTplNotice({ type: 'success', text: 'الگو حذف شد.' });
        if (onTemplatesChanged) await onTemplatesChanged();
      }
    } catch {
      setTplNotice({ type: 'error', text: 'خطا در حذف الگو.' });
    }
  };

  const handleSaveTemplateNow = async () => {
    const validItems = items.filter((i) => i.itemTitleFa.trim().length > 0);
    if (validItems.length === 0) {
      setTplNotice({ type: 'error', text: 'ابتدا حداقل یک قلم کالا در لیست وارد کنید.' });
      return;
    }
    const finalTitle = (templateNameInput || defaultTemplateName || '').trim();
    if (!finalTitle) {
      setTplNotice({ type: 'error', text: 'لطفاً یک عنوان برای الگو وارد کنید.' });
      return;
    }

    setSavingTpl(true);
    setTplNotice(null);
    try {
      const res = await fetch('/api/services/item-templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          titleFa: finalTitle,
          items: validItems,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.messageFa || 'خطا در ذخیره الگو.');
      }
      setTplNotice({ type: 'success', text: `الگوی «${data.template.titleFa}» ذخیره شد و در سفارش‌های بعدی قابل انتخاب است.` });
      if (onTemplatesChanged) await onTemplatesChanged();
    } catch (err: unknown) {
      setTplNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'خطا در ذخیره الگو.',
      });
    } finally {
      setSavingTpl(false);
    }
  };

  return (
    <div className="rounded-xl border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/40 dark:bg-slate-800/50 p-3.5 space-y-3 text-xs">
      <datalist id={datalistId}>
        {catalogItems.map((ci) => (
          <option key={ci.id} value={ci.titleFa} />
        ))}
      </datalist>

      {/* Header + Add Button */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-black text-indigo-950 dark:text-indigo-200">
          <Layers className="w-4 h-4 text-indigo-600 shrink-0" />
          <span>{titleFa}</span>
          <span className="px-1.5 py-0.5 rounded-md bg-indigo-100 dark:bg-indigo-900/60 text-indigo-800 dark:text-indigo-200 font-mono text-[10px]">
            {items.length.toLocaleString('fa-IR')} ردیف
          </span>
        </div>

        <button
          type="button"
          onClick={handleAddRow}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[11px] shadow-2xs cursor-pointer transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{invoiceMode ? 'افزودن ردیف هزینه / تجهیزات' : 'افزودن ردیف دستی'}</span>
        </button>
      </div>

      {/* Template Loader Row */}
      <div className="flex flex-wrap items-center gap-2 bg-white dark:bg-slate-900 p-2.5 rounded-xl border border-indigo-100 dark:border-slate-700">
        <span className="flex items-center gap-1 text-[11px] font-bold text-slate-600 dark:text-slate-300 shrink-0">
          <FolderOpen className="w-3.5 h-3.5 text-amber-600" />
          <span>استفاده از الگو:</span>
        </span>
        <select
          value={selectedTemplateId}
          onChange={(e) => setSelectedTemplateId(e.target.value)}
          className="flex-1 min-w-[180px] px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-900 dark:text-slate-100"
        >
          <option value="">
            {templates.length > 0
              ? '— انتخاب لیست از الگوهای ذخیره‌شده —'
              : '— هنوز الگویی ذخیره نشده است —'}
          </option>
          {templates.map((tpl) => (
            <option key={tpl.id} value={tpl.id}>
              {tpl.titleFa} ({(tpl.items || []).length.toLocaleString('fa-IR')} قلم)
            </option>
          ))}
        </select>

        {selectedTemplate && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleApplyTemplate('REPLACE')}
              className="px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 font-bold text-[11px] cursor-pointer"
            >
              بارگذاری لیست
            </button>
            <button
              type="button"
              onClick={() => handleApplyTemplate('APPEND')}
              className="px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-300 font-bold text-[11px] cursor-pointer"
            >
              + الحاق به لیست
            </button>
            <button
              type="button"
              onClick={handleDeleteTemplate}
              title="حذف این الگو"
              className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Items List */}
      {items.length === 0 ? (
        <div className="p-4 text-center text-[11px] text-slate-500 dark:text-slate-400 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl bg-white/60 dark:bg-slate-900/40">
          هنوز قلمی اضافه نشده است. برای افزودن دستی اقلام، دکمه «{invoiceMode ? 'افزودن ردیف هزینه / تجهیزات' : 'افزودن ردیف دستی'}» را بزنید یا از الگوهای بالا انتخاب کنید.
        </div>
      ) : invoiceMode ? (
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
          <table className="w-full text-right text-xs border-collapse">
            <thead>
              <tr className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-b border-slate-200 dark:border-slate-700 font-black text-[11px]">
                <th className="py-2 px-2 text-center w-10">ردیف</th>
                <th className="py-2 px-2">شرح هزینه نصب / تجهیزات متفرقه</th>
                <th className="py-2 px-2 text-center w-20">تعداد</th>
                <th className="py-2 px-2 text-center w-24">واحد</th>
                <th className="py-2 px-2 text-center w-36">مبلغ واحد / فی ({currLabel})</th>
                <th className="py-2 px-2 text-left w-32">جمع ردیف ({currLabel})</th>
                <th className="py-2 px-2 text-center w-10"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {items.map((row, idx) => {
                const rowTotalIrr = (Number(row.quantity) || 0) * (Number(row.unitPriceIrr) || 0);
                return (
                  <tr key={idx} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-1.5 px-2 text-center font-mono font-bold text-slate-500">
                      {(idx + 1).toLocaleString('fa-IR')}
                    </td>
                    <td className="py-1.5 px-2">
                      <input
                        type="text"
                        list={datalistId}
                        value={row.itemTitleFa}
                        onChange={(e) => handleTitleChange(idx, e.target.value)}
                        placeholder="مثلاً: اجرت نصب دوربین، کابل‌کشی، داکت، فیش متفرقه..."
                        className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-900 dark:text-slate-100"
                      />
                    </td>
                    <td className="py-1.5 px-2">
                      <input
                        type="number"
                        min="0.1"
                        step="any"
                        value={row.quantity}
                        onChange={(e) =>
                          handleUpdateRow(idx, { quantity: Math.max(0.1, Number(e.target.value) || 1) })
                        }
                        className="w-full px-2 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-mono font-bold text-center text-slate-900 dark:text-slate-100"
                      />
                    </td>
                    <td className="py-1.5 px-2">
                      <select
                        value={DEFAULT_UNITS.includes(row.unitFa) ? row.unitFa : 'مورد'}
                        onChange={(e) => handleUpdateRow(idx, { unitFa: e.target.value })}
                        className="w-full px-2 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-900 dark:text-slate-100"
                      >
                        {DEFAULT_UNITS.map((u) => (
                          <option key={u} value={u}>
                            {u}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-1.5 px-2">
                      <PriceInput
                        value={irrToDisplayAmount(row.unitPriceIrr, displayCurrency)}
                        onChange={(val) =>
                          handleUpdateRow(idx, {
                            unitPriceIrr: displayAmountToIrr(val, displayCurrency),
                          })
                        }
                        placeholder={`فی (${currLabel})`}
                        className="w-full px-2 py-1 text-[11px] font-mono"
                      />
                    </td>
                    <td className="py-1.5 px-2 text-left font-mono font-black text-emerald-800 dark:text-emerald-300 whitespace-nowrap">
                      {formatIrrDisplay(rowTotalIrr, displayCurrency, { withUnit: false })}
                    </td>
                    <td className="py-1.5 px-2 text-center">
                      <button
                        type="button"
                        onClick={() => handleRemoveRow(idx)}
                        title="حذف ردیف"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="space-y-2 max-h-60 overflow-y-auto pr-0.5">
          {items.map((row, idx) => (
            <div
              key={idx}
              className="grid grid-cols-12 gap-2 items-center bg-white dark:bg-slate-900 p-2 rounded-xl border border-slate-200 dark:border-slate-700"
            >
              <div className="col-span-12 sm:col-span-5">
                <input
                  type="text"
                  list={datalistId}
                  value={row.itemTitleFa}
                  onChange={(e) => handleTitleChange(idx, e.target.value)}
                  placeholder="نام کالا / قطعه (دستی بنویسید یا انتخاب کنید)..."
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="col-span-4 sm:col-span-2">
                <input
                  type="number"
                  min="0.1"
                  step="any"
                  value={row.quantity}
                  onChange={(e) =>
                    handleUpdateRow(idx, { quantity: Math.max(0.1, Number(e.target.value) || 1) })
                  }
                  placeholder="تعداد"
                  className="w-full px-2 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-mono font-bold text-center text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="col-span-4 sm:col-span-2">
                <select
                  value={DEFAULT_UNITS.includes(row.unitFa) ? row.unitFa : 'عدد'}
                  onChange={(e) => handleUpdateRow(idx, { unitFa: e.target.value })}
                  className="w-full px-2 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-900 dark:text-slate-100"
                >
                  {DEFAULT_UNITS.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>

              <div className="col-span-3 sm:col-span-2">
                <PriceInput
                  value={irrToDisplayAmount(row.unitPriceIrr, displayCurrency)}
                  onChange={(val) =>
                    handleUpdateRow(idx, {
                      unitPriceIrr: displayAmountToIrr(val, displayCurrency),
                    })
                  }
                  placeholder={`فی (${currLabel})`}
                  className="w-full px-2 py-1 text-[11px] font-mono"
                />
              </div>

              <div className="col-span-1 flex justify-center">
                <button
                  type="button"
                  onClick={() => handleRemoveRow(idx)}
                  title="حذف ردیف"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Grand Total Summary in Invoice Mode */}
      {invoiceMode && (
        <div className="p-3 rounded-xl bg-emerald-50/90 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-0.5">
            <div className="font-black text-emerald-950 dark:text-emerald-200 text-xs">
              جمع کل اقلام هزینه‌های نصب و تجهیزات متفرقه:
            </div>
            {invoiceFooterHintFa && (
              <div className="text-[11px] font-medium text-emerald-800 dark:text-emerald-300">
                {invoiceFooterHintFa}
              </div>
            )}
          </div>
          <div className="text-left font-mono">
            <div className="text-sm font-black text-emerald-900 dark:text-emerald-200">
              {formatIrrDisplay(grandTotalIrr, displayCurrency)}
            </div>
            <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
              {displayCurrency === 'IRT'
                ? `(${Math.round(grandTotalIrr).toLocaleString('fa-IR')} ریال)`
                : `(${Math.round(grandTotalIrr / 10).toLocaleString('fa-IR')} تومان)`}
            </div>
          </div>
        </div>
      )}

      {/* Save As Template Section */}
      {items.length > 0 && (
        <div className="pt-2 border-t border-indigo-100 dark:border-slate-700 flex flex-wrap items-center gap-2">
          {onToggleSaveAsTemplate && (
            <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-indigo-900 dark:text-indigo-200 cursor-pointer">
              <input
                type="checkbox"
                checked={saveAsTemplateChecked}
                onChange={(e) => onToggleSaveAsTemplate(e.target.checked)}
                className="rounded border-indigo-300 text-indigo-600"
              />
              <span>ذخیره خودکار این لیست به عنوان الگو هنگام ثبت</span>
            </label>
          )}

          {onChangeTemplateName && (
            <input
              type="text"
              value={templateNameInput}
              onChange={(e) => onChangeTemplateName(e.target.value)}
              placeholder={defaultTemplateName || 'نام الگو (مثلاً: اقلام نصب ۴ دوربین)...'}
              className="flex-1 min-w-[180px] px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-indigo-200 dark:border-slate-700 text-[11px] font-medium"
            />
          )}

          <button
            type="button"
            disabled={savingTpl}
            onClick={handleSaveTemplateNow}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-[11px] cursor-pointer"
          >
            <BookmarkPlus className="w-3.5 h-3.5" />
            <span>{savingTpl ? 'در حال ذخیره...' : 'ذخیره به عنوان الگو'}</span>
          </button>
        </div>
      )}

      {tplNotice && (
        <div
          className={`p-2 rounded-lg text-[11px] font-bold flex items-center gap-1.5 ${
            tplNotice.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-rose-50 text-rose-800 border border-rose-200'
          }`}
        >
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>{tplNotice.text}</span>
        </div>
      )}
    </div>
  );
};
