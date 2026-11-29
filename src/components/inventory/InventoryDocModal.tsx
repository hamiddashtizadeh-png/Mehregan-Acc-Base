import React from 'react';
import {
  FileText,
  ArrowDownLeft,
  ArrowUpRight,
  ArrowRightLeft,
  RotateCcw,
  Plus,
  X,
  Building2,
  Package,
  Barcode,
  Cpu,
} from 'lucide-react';
import {
  InventoryDocType,
  WarehouseRecord,
  PartyRecord,
  ItemRecord,
} from '../../types/foundation';
import { Modal, Button, Input, Select, Badge } from '../ui';
import { PriceInput } from '../PriceInput';
import { QuickAddButton } from '../QuickMasterModal';
import {
  DisplayCurrencyMode,
  displayAmountToIrr,
  getCurrencyLabel,
  irrToDisplayAmount,
} from '../../utils/currencyUtils';

interface InventoryDocModalProps {
  isOpen: boolean;
  onClose: () => void;
  docFormData: {
    docType: InventoryDocType;
    dateJalali: string;
    sourceWarehouseId: number;
    targetWarehouseId: number;
    partyId: number;
    itemId: number;
    quantity: number;
    unitCostIrr: number;
    serialNumbersText: string;
    macAddressesText: string;
    notesFa: string;
  };
  setDocFormData: React.Dispatch<React.SetStateAction<any>>;
  warehouses: WarehouseRecord[];
  parties: PartyRecord[];
  items: ItemRecord[];
  onSubmit: (e: React.FormEvent) => Promise<void>;
  isSubmitting: boolean;
  onQuickAdd: (type: 'WAREHOUSE' | 'PARTY') => void;
  enableHardwareMacTracking?: boolean;
  displayCurrency?: DisplayCurrencyMode;
}

export const InventoryDocModal: React.FC<InventoryDocModalProps> = ({
  isOpen,
  onClose,
  docFormData,
  setDocFormData,
  warehouses,
  parties,
  items,
  onSubmit,
  isSubmitting,
  onQuickAdd,
  enableHardwareMacTracking = true,
  displayCurrency = 'IRT',
}) => {
  const selectedItem = items.find((i) => i.id === Number(docFormData.itemId));
  const currLabel = getCurrencyLabel(displayCurrency);

  // Determine which warehouse is relevant based on docType
  const showSourceWarehouse =
    docFormData.docType === 'OUTBOUND_SALE' ||
    docFormData.docType === 'TRANSFER' ||
    docFormData.docType === 'OUTBOUND_RETURN' ||
    docFormData.docType === 'ADJUSTMENT_OUT';

  const showTargetWarehouse =
    docFormData.docType === 'INBOUND_PURCHASE' ||
    docFormData.docType === 'TRANSFER' ||
    docFormData.docType === 'INBOUND_RETURN' ||
    docFormData.docType === 'ADJUSTMENT_IN';

  const docTypeOptions: Array<{ type: InventoryDocType; label: string; icon: React.ReactNode }> = [
    { type: 'INBOUND_PURCHASE', label: 'رسید ورود خرید', icon: <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-600" /> },
    { type: 'OUTBOUND_SALE', label: 'حواله خروج فروش', icon: <ArrowUpRight className="w-3.5 h-3.5 text-blue-600" /> },
    { type: 'TRANSFER', label: 'انتقال بین‌انبارها', icon: <ArrowRightLeft className="w-3.5 h-3.5 text-indigo-600" /> },
    { type: 'INBOUND_RETURN', label: 'مرجوعی از مشتری', icon: <RotateCcw className="w-3.5 h-3.5 text-cyan-600" /> },
    { type: 'OUTBOUND_RETURN', label: 'مرجوع به تأمین‌کننده', icon: <RotateCcw className="w-3.5 h-3.5 text-amber-600" /> },
    { type: 'ADJUSTMENT_IN', label: 'تعدیل افزایش', icon: <Plus className="w-3.5 h-3.5 text-teal-600" /> },
    { type: 'ADJUSTMENT_OUT', label: 'تعدیل کاهش', icon: <X className="w-3.5 h-3.5 text-rose-600" /> },
  ];

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      title={
        <span className="flex items-center gap-2">
          <FileText className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
          ثبت سند گردش انبار (رسید / حواله / انتقال / تعدیل)
        </span>
      }
      subtitle="ثبت معتبر و ممیزی‌شده تغییرات موجودی در کاردکس، اسناد ریالی و رهگیری سریال‌ها"
    >
      <form onSubmit={onSubmit} className="space-y-4">
        {/* Document Type Selector Chips */}
        <div>
          <label className="block text-xs font-extrabold text-slate-800 dark:text-slate-200 mb-1.5">
            نوع سند گردش انبار:
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            {docTypeOptions.map((opt) => (
              <button
                key={opt.type}
                type="button"
                onClick={() => setDocFormData((prev: any) => ({ ...prev, docType: opt.type }))}
                className={`p-2 rounded-xl text-[11px] font-bold border flex items-center justify-center gap-1.5 transition-all ${
                  docFormData.docType === opt.type
                    ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-300 shadow-xs'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:bg-slate-50'
                }`}
              >
                {opt.icon}
                <span>{opt.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Date and Party */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Input
            label="تاریخ ثبت سند (شمسی):"
            value={docFormData.dateJalali}
            onChange={(e) => setDocFormData((prev: any) => ({ ...prev, dateJalali: e.target.value }))}
            className="font-mono text-center"
            required
          />

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-extrabold text-slate-800 dark:text-slate-200">
                طرف حساب مرتبط:
              </label>
              <button
                type="button"
                onClick={() => onQuickAdd('PARTY')}
                className="text-[11px] text-emerald-600 dark:text-emerald-400 hover:underline font-bold"
              >
                + شخص جدید
              </button>
            </div>
            <div className="flex items-center gap-1.5">
              <Select
                value={docFormData.partyId}
                onChange={(e) =>
                  setDocFormData((prev: any) => ({ ...prev, partyId: Number(e.target.value) }))
                }
              >
                {parties.map((p) => {
                  const name = p.fullName || (p as any).nameFa || 'شخص';
                  const code = p.partyCode || (p as any).code || 'کد ' + p.id;
                  return (
                    <option key={p.id} value={p.id}>
                      {name} ({code})
                    </option>
                  );
                })}
              </Select>
              <QuickAddButton onClick={() => onQuickAdd('PARTY')} title="تعریف سریع طرف حساب" />
            </div>
          </div>
        </div>

        {/* Warehouses Selection (Source vs Target) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {showSourceWarehouse && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-extrabold text-slate-800 dark:text-slate-200">
                  انبار مبدأ (کسر موجودی):
                </label>
                <button
                  type="button"
                  onClick={() => onQuickAdd('WAREHOUSE')}
                  className="text-[11px] text-emerald-600 dark:text-emerald-400 hover:underline font-bold cursor-pointer"
                >
                  + مدیریت انبارها
                </button>
              </div>
              <div className="flex items-center gap-1.5">
                <Select
                  value={docFormData.sourceWarehouseId}
                  onChange={(e) =>
                    setDocFormData((prev: any) => ({ ...prev, sourceWarehouseId: Number(e.target.value) }))
                  }
                >
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.titleFa} ({w.warehouseCode})
                    </option>
                  ))}
                </Select>
                <QuickAddButton onClick={() => onQuickAdd('WAREHOUSE')} title="مدیریت و تعریف انبارها" />
              </div>
            </div>
          )}

          {showTargetWarehouse && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-extrabold text-slate-800 dark:text-slate-200">
                  انبار مقصد (افزایش موجودی):
                </label>
                <button
                  type="button"
                  onClick={() => onQuickAdd('WAREHOUSE')}
                  className="text-[11px] text-emerald-600 dark:text-emerald-400 hover:underline font-bold cursor-pointer"
                >
                  + مدیریت انبارها
                </button>
              </div>
              <div className="flex items-center gap-1.5">
                <Select
                  value={docFormData.targetWarehouseId}
                  onChange={(e) =>
                    setDocFormData((prev: any) => ({ ...prev, targetWarehouseId: Number(e.target.value) }))
                  }
                >
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.titleFa} ({w.warehouseCode})
                    </option>
                  ))}
                </Select>
                <QuickAddButton onClick={() => onQuickAdd('WAREHOUSE')} title="مدیریت و تعریف انبارها" />
              </div>
            </div>
          )}
        </div>

        {/* Item Selection with current stock preview */}
        <div>
          <label className="block text-xs font-extrabold text-slate-800 dark:text-slate-200 mb-1.5">
            کالای موضوع سند:
          </label>
          <Select
            value={docFormData.itemId}
            onChange={(e) =>
              setDocFormData((prev: any) => {
                const id = Number(e.target.value);
                const itm = items.find((i) => i.id === id);
                return {
                  ...prev,
                  itemId: id,
                  unitCostIrr: itm?.purchasePriceIrr || prev.unitCostIrr,
                };
              })
            }
          >
            {items.map((i) => (
              <option key={i.id} value={i.id}>
                [{i.itemCode}] {i.titleFa} — مدل: {i.model} (موجودی فعلی: {i.totalStock ?? 0} {i.unitNameFa})
              </option>
            ))}
          </Select>
          {selectedItem && (
            <div className="flex items-center gap-3 text-[11px] text-slate-500 mt-1">
              <span>واحد سنجش: {selectedItem.unitNameFa}</span>
              <span>•</span>
              <span>رهگیری: {selectedItem.isSerialized ? 'سریال‌دار' : 'تعدادی ساده'}</span>
              <span>•</span>
              <span className="font-bold text-slate-700">موجودی کل انبارها: {selectedItem.totalStock ?? 0}</span>
            </div>
          )}
        </div>

        {/* Quantity and Unit Cost */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Input
            label="تعداد / مقدار:"
            type="number"
            min={1}
            value={docFormData.quantity}
            onChange={(e) =>
              setDocFormData((prev: any) => ({ ...prev, quantity: Math.max(1, Number(e.target.value)) }))
            }
            required
          />

          <div>
            <label className="block text-xs font-extrabold text-slate-800 dark:text-slate-200 mb-1.5">
              بهای واحد خرید/ارزیابی ({currLabel}):
            </label>
            <PriceInput
              value={irrToDisplayAmount(docFormData.unitCostIrr, displayCurrency)}
              onChange={(val) =>
                setDocFormData((prev: any) => ({ ...prev, unitCostIrr: displayAmountToIrr(val, displayCurrency) }))
              }
              className="w-full font-bold"
              unit={currLabel}
            />
          </div>
        </div>

        {/* Serials & MAC Addresses Textareas (if serialized item) */}
        {selectedItem?.isSerialized && (
          <div className="p-3.5 rounded-2xl border border-purple-200 dark:border-purple-900 bg-purple-50/40 dark:bg-purple-950/20 space-y-3">
            <div className="flex items-center justify-between text-xs font-bold text-purple-900 dark:text-purple-300">
              <span className="flex items-center gap-1.5">
                <Barcode className="w-4 h-4 text-purple-600" />
                ثبت شماره سریال‌های اقلام (هر شماره در یک سطر):
              </span>
              <span className="text-[10px] text-purple-600 font-mono">
                تعداد خطوط باید برابر {docFormData.quantity} باشد
              </span>
            </div>
            <textarea
              rows={3}
              placeholder="مثال:&#10;SN-1405-998811&#10;SN-1405-998812"
              value={docFormData.serialNumbersText}
              onChange={(e) =>
                setDocFormData((prev: any) => ({ ...prev, serialNumbersText: e.target.value }))
              }
              className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-purple-200 dark:border-purple-800 rounded-xl text-xs font-mono text-left"
            />

            {enableHardwareMacTracking && (
              <>
                <div className="flex items-center justify-between text-xs font-bold text-indigo-900 dark:text-indigo-300 pt-1">
                  <span className="flex items-center gap-1.5">
                    <Cpu className="w-4 h-4 text-indigo-600" />
                    مک‌آدرس‌های متناظر سخت‌افزار (اختیاری - هر MAC در یک سطر):
                  </span>
                </div>
                <textarea
                  rows={2}
                  placeholder="مثال:&#10;00:1A:2B:3C:4D:5E&#10;00:1A:2B:3C:4D:5F"
                  value={docFormData.macAddressesText}
                  onChange={(e) =>
                    setDocFormData((prev: any) => ({ ...prev, macAddressesText: e.target.value }))
                  }
                  className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-800 rounded-xl text-xs font-mono text-left"
                />
              </>
            )}
          </div>
        )}

        <Input
          label="توضیحات و بابت سند:"
          placeholder="شرح علت صدور سند یا شماره بارنامه/حواله مرتبط"
          value={docFormData.notesFa}
          onChange={(e) => setDocFormData((prev: any) => ({ ...prev, notesFa: e.target.value }))}
        />

        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            انصراف
          </Button>
          <Button type="submit" variant="primary" size="sm" isLoading={isSubmitting}>
            ثبت نهایی سند انبار
          </Button>
        </div>
      </form>
    </Modal>
  );
};
