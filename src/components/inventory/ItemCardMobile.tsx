import React from 'react';
import {
  Barcode,
  AlertTriangle,
  Edit2,
  Trash2,
  TrendingUp,
  CheckCircle2,
  XCircle,
  Cpu,
  Layers,
} from 'lucide-react';
import { ItemRecord, ItemCategoryRecord, ItemBrandRecord } from '../../types/foundation';
import { Button, Badge } from '../ui';
import {
  DisplayCurrencyMode,
  getCurrencyLabel,
  getCurrencyShortLabel,
  irrToDisplayAmount,
} from '../../utils/currencyUtils';

interface ItemCardMobileProps {
  item: ItemRecord;
  categoryName?: string;
  brandName?: string;
  onViewKardex: (item: ItemRecord) => void;
  onEdit: (item: ItemRecord) => void;
  onToggleStatus: (item: ItemRecord) => void;
  onDelete: (item: ItemRecord) => void;
  displayCurrency?: DisplayCurrencyMode;
}

export const ItemCardMobile: React.FC<ItemCardMobileProps> = ({
  item,
  categoryName,
  brandName,
  onViewKardex,
  onEdit,
  onToggleStatus,
  onDelete,
  displayCurrency = 'IRT',
}) => {
  const isLowStock = item.isLowStock;
  const totalStock = item.totalStock ?? 0;
  const currLabel = getCurrencyLabel(displayCurrency);
  const currShort = getCurrencyShortLabel(displayCurrency);

  return (
    <div className="p-4 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs space-y-3 transition-all hover:border-slate-300 dark:hover:border-slate-700">
      {/* Header: Code, Barcode & Status Badge */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 flex-wrap">
          <Badge variant="neutral" size="sm" className="font-mono font-bold">
            {item.itemCode}
          </Badge>
          {item.barcode && (
            <span className="text-[10px] text-slate-500 font-mono bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">
              {item.barcode}
            </span>
          )}
          {item.isSerialized && (
            <Badge variant="purple" size="sm">
              <Barcode className="w-3 h-3 inline ml-1" />
              سریال‌دار {item.hasMacAddress ? '+ MAC' : ''}
            </Badge>
          )}
        </div>

        <Badge variant={item.status === 'ACTIVE' ? 'success' : 'neutral'} size="sm">
          {item.status === 'ACTIVE' ? 'فعال' : 'غیرفعال'}
        </Badge>
      </div>

      {/* Title & Hardware Model */}
      <div className="flex items-start gap-2.5">
        {item.imageUrl && (
          <div className="w-12 h-12 rounded-xl border border-slate-200 dark:border-slate-700 bg-white overflow-hidden shrink-0 flex items-center justify-center p-0.5">
            <img
              src={item.imageUrl}
              alt={item.model || item.titleFa}
              className="w-full h-full object-contain"
              loading="lazy"
            />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <h4 className="text-xs font-black text-slate-900 dark:text-slate-100 leading-snug">
            {item.titleFa}
          </h4>
          <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-500 dark:text-slate-400 flex-wrap">
            <span className="font-mono font-bold text-blue-700 dark:text-blue-400">
              {item.model}
            </span>
            <span>•</span>
            <span>{categoryName || item.categoryNameFa || 'دسته‌بندی'}</span>
            <span>•</span>
            <span>{brandName || item.brandName || 'برند'}</span>
          </div>
        </div>
      </div>

      {/* Technical Specs Preview */}
      {item.technicalSpecs && (
        <div className="flex flex-wrap gap-1.5 text-[10px] text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/60 p-2 rounded-xl">
          {item.technicalSpecs.resolution && (
            <span className="bg-white dark:bg-slate-700 px-1.5 py-0.5 rounded shadow-2xs font-mono">
              {String(item.technicalSpecs.resolution)}
            </span>
          )}
          {item.technicalSpecs.lens && (
            <span className="bg-white dark:bg-slate-700 px-1.5 py-0.5 rounded shadow-2xs">
              لنز: {String(item.technicalSpecs.lens)}
            </span>
          )}
          {item.technicalSpecs.poe && (
            <span className="bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 px-1.5 py-0.5 rounded font-bold">
              PoE
            </span>
          )}
          {item.technicalSpecs.casing && (
            <span className="bg-white dark:bg-slate-700 px-1.5 py-0.5 rounded shadow-2xs font-mono">
              {String(item.technicalSpecs.casing)}
            </span>
          )}
        </div>
      )}

      {/* Stock & Prices Grid */}
      <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
        <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/40">
          <span className="text-[10px] text-slate-400 block mb-0.5">موجودی انبار:</span>
          <div className="flex items-baseline gap-1">
            <span
              className={`text-base font-black font-mono ${
                isLowStock ? 'text-amber-600 dark:text-amber-400' : 'text-slate-900 dark:text-slate-100'
              }`}
            >
              {totalStock.toLocaleString('fa-IR')}
            </span>
            <span className="text-[10px] text-slate-500 font-sans">{item.unitNameFa || 'عدد'}</span>
          </div>
          {isLowStock && (
            <span className="text-[9px] text-amber-600 dark:text-amber-400 font-bold flex items-center gap-0.5 mt-0.5">
              <AlertTriangle className="w-3 h-3 inline" />
              نقطه سفارش ({item.minStockAlert})
            </span>
          )}
        </div>

        <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/40 text-left">
          <span className="text-[10px] text-slate-400 block mb-0.5 text-right">قیمت فروش:</span>
          <div className="text-left font-mono font-black text-sm text-emerald-700 dark:text-emerald-400">
            {irrToDisplayAmount(item.salePriceIrr || 0, displayCurrency).toLocaleString('fa-IR')}{' '}
            <span className="text-[10px] text-slate-500 font-sans font-normal">{currLabel}</span>
          </div>
          <div className="text-left font-mono text-[10px] text-slate-400 mt-0.5">
            خرید: {irrToDisplayAmount(item.purchasePriceIrr || 0, displayCurrency).toLocaleString('fa-IR')} {currShort}
          </div>
        </div>
      </div>

      {/* Action Buttons Strip */}
      <div className="flex items-center justify-between gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
        <Button
          type="button"
          variant="subtle"
          size="sm"
          className="h-8 text-xs text-blue-700 dark:text-blue-400 flex-1"
          onClick={() => onViewKardex(item)}
          leftIcon={<TrendingUp className="w-3.5 h-3.5" />}
        >
          کاردکس
        </Button>

        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 text-xs"
          onClick={() => onEdit(item)}
          leftIcon={<Edit2 className="w-3.5 h-3.5" />}
        >
          ویرایش
        </Button>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-8 w-8 p-0 text-slate-500 hover:text-slate-800"
          onClick={() => onToggleStatus(item)}
          title={item.status === 'ACTIVE' ? 'غیرفعال‌سازی' : 'فعال‌سازی'}
        >
          {item.status === 'ACTIVE' ? (
            <XCircle className="w-4 h-4 text-rose-500" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          )}
        </Button>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-8 w-8 p-0 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
          onClick={() => onDelete(item)}
          title="حذف کالا"
        >
          <Trash2 className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
};
