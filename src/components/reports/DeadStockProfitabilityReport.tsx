import React, { useMemo, useState } from 'react';
import {
  PackageX,
  TrendingUp,
  Layers,
  Award,
  Search,
  AlertTriangle,
} from 'lucide-react';
import { ItemRecord, SalesInvoiceRecord } from '../../types/foundation';
import {
  DisplayCurrencyMode,
  getCurrencyLabel,
  irrToDisplayAmount,
} from '../../utils/currencyUtils';
import { diffJalaliDays, getTodayJalali } from '../../utils/jalaliDate';

export interface DeadStockProfitabilityReportProps {
  items: ItemRecord[];
  salesInvoices: SalesInvoiceRecord[];
  displayCurrency: DisplayCurrencyMode;
}

type InnerTab = 'DEAD_STOCK' | 'TOP_ITEMS' | 'BY_BRAND' | 'BY_CATEGORY';

interface GroupProfitRow {
  key: string;
  labelFa: string;
  qtySold: number;
  revenueIrr: number;
  cogsIrr: number;
  profitIrr: number;
  marginPct: number;
}

export const DeadStockProfitabilityReport: React.FC<DeadStockProfitabilityReportProps> = ({
  items,
  salesInvoices,
  displayCurrency,
}) => {
  const currLabel = getCurrencyLabel(displayCurrency);
  const [innerTab, setInnerTab] = useState<InnerTab>('DEAD_STOCK');
  const [deadDaysThreshold, setDeadDaysThreshold] = useState<number>(60);
  const [search, setSearch] = useState('');

  const itemMap = useMemo(() => new Map(items.map((it) => [it.id, it])), [items]);
  const todayJalali = useMemo(() => getTodayJalali(), []);

  // Aggregate sales stats per item, brand, and category
  const analytics = useMemo(() => {
    const lastSaleDateByItem = new Map<number, string>();
    const itemStats = new Map<number, GroupProfitRow>();
    const brandStats = new Map<string, GroupProfitRow>();
    const categoryStats = new Map<string, GroupProfitRow>();

    const addToGroup = (
      map: Map<string, GroupProfitRow>,
      key: string,
      labelFa: string,
      qty: number,
      rev: number,
      cogs: number
    ) => {
      const existing = map.get(key) || {
        key,
        labelFa,
        qtySold: 0,
        revenueIrr: 0,
        cogsIrr: 0,
        profitIrr: 0,
        marginPct: 0,
      };
      existing.qtySold += qty;
      existing.revenueIrr += rev;
      existing.cogsIrr += cogs;
      existing.profitIrr = existing.revenueIrr - existing.cogsIrr;
      existing.marginPct =
        existing.revenueIrr > 0
          ? Math.round((existing.profitIrr / existing.revenueIrr) * 100)
          : 0;
      map.set(key, existing);
    };

    for (const inv of salesInvoices) {
      if (inv.status === 'CANCELLED') continue;
      for (const l of inv.lines || []) {
        if (!l.itemId || l.itemId <= 0 || l.isService) continue;
        const item = itemMap.get(l.itemId);
        const qty = Number(l.quantity || 0);
        const rev = Math.max(0, (Number(l.unitPriceIrr || 0) - Number(l.discountIrr || 0)) * qty);
        const unitCogs =
          Number(l.unitCogsIrr || 0) > 0
            ? Number(l.unitCogsIrr)
            : Number(item?.purchasePriceIrr || 0);
        const cogs = Number(l.totalCogsIrr || 0) > 0 ? Number(l.totalCogsIrr) : unitCogs * qty;

        const prevDate = lastSaleDateByItem.get(l.itemId);
        if (!prevDate || (inv.dateJalali && inv.dateJalali > prevDate)) {
          lastSaleDateByItem.set(l.itemId, inv.dateJalali || '');
        }

        const itTitle = item?.titleFa || l.itemTitleFa || `کالا ${l.itemId}`;
        const existingItem = itemStats.get(l.itemId) || {
          key: String(l.itemId),
          labelFa: itTitle,
          qtySold: 0,
          revenueIrr: 0,
          cogsIrr: 0,
          profitIrr: 0,
          marginPct: 0,
        };
        existingItem.qtySold += qty;
        existingItem.revenueIrr += rev;
        existingItem.cogsIrr += cogs;
        existingItem.profitIrr = existingItem.revenueIrr - existingItem.cogsIrr;
        existingItem.marginPct =
          existingItem.revenueIrr > 0
            ? Math.round((existingItem.profitIrr / existingItem.revenueIrr) * 100)
            : 0;
        itemStats.set(l.itemId, existingItem);

        const brandName = (item?.brandName || 'بدون برند').trim() || 'بدون برند';
        addToGroup(brandStats, brandName, brandName, qty, rev, cogs);

        const catName = (item?.categoryNameFa || 'بدون دسته‌بندی').trim() || 'بدون دسته‌بندی';
        addToGroup(categoryStats, catName, catName, qty, rev, cogs);
      }
    }

    const deadStockRows = items
      .filter((it) => {
        const stock = Number(it.totalStock ?? it.inventoryOnHand ?? 0);
        return stock > 0;
      })
      .map((it) => {
        const stock = Number(it.totalStock ?? it.inventoryOnHand ?? 0);
        const lastSaleDate = lastSaleDateByItem.get(it.id) || null;
        const daysIdle = lastSaleDate ? diffJalaliDays(lastSaleDate, todayJalali) : null;
        const tiedCapitalIrr = stock * Number(it.purchasePriceIrr || 0);
        const isDead = lastSaleDate === null || (daysIdle !== null && daysIdle >= deadDaysThreshold);
        return {
          item: it,
          stock,
          lastSaleDate,
          daysIdle,
          tiedCapitalIrr,
          isDead,
        };
      })
      .filter((row) => row.isDead)
      .sort((a, b) => b.tiedCapitalIrr - a.tiedCapitalIrr);

    const topItems = Array.from(itemStats.values()).sort((a, b) => b.profitIrr - a.profitIrr);
    const byBrand = Array.from(brandStats.values()).sort((a, b) => b.profitIrr - a.profitIrr);
    const byCategory = Array.from(categoryStats.values()).sort((a, b) => b.profitIrr - a.profitIrr);

    const deadCapitalTotalIrr = deadStockRows.reduce((s, r) => s + r.tiedCapitalIrr, 0);
    const deadQtyTotal = deadStockRows.reduce((s, r) => s + r.stock, 0);

    return {
      deadStockRows,
      deadCapitalTotalIrr,
      deadQtyTotal,
      topItems,
      byBrand,
      byCategory,
    };
  }, [items, salesInvoices, itemMap, deadDaysThreshold, todayJalali]);

  const q = search.trim().toLowerCase();

  const filteredDead = analytics.deadStockRows.filter(
    (r) =>
      !q ||
      (r.item.titleFa || '').toLowerCase().includes(q) ||
      (r.item.itemCode || '').toLowerCase().includes(q) ||
      (r.item.brandName || '').toLowerCase().includes(q)
  );

  const renderGroupProfitTable = (rows: GroupProfitRow[], labelHeader: string) => {
    const filtered = rows.filter((r) => !q || r.labelFa.toLowerCase().includes(q));
    const maxProfit = Math.max(1, ...filtered.map((r) => Math.max(0, r.profitIrr)));

    return (
      <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
        <table className="w-full text-right text-xs">
          <thead className="bg-slate-100/90 dark:bg-slate-800/90 text-slate-600 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-slate-700">
            <tr>
              <th className="p-3">{labelHeader}</th>
              <th className="p-3 text-center">تعداد فروش</th>
              <th className="p-3 text-left">فروش خالص ({currLabel})</th>
              <th className="p-3 text-left">بهای تمام‌شده</th>
              <th className="p-3 text-left">سود واقعی ({currLabel})</th>
              <th className="p-3 text-center">حاشیه سود</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-8 text-center text-slate-400">
                  داده فروشی برای نمایش در این بخش وجود ندارد.
                </td>
              </tr>
            ) : (
              filtered.map((r) => {
                const shareWidth = Math.max(4, Math.round((Math.max(0, r.profitIrr) / maxProfit) * 100));
                return (
                  <tr key={r.key} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="p-3 font-bold text-slate-900 dark:text-slate-100">
                      <div className="space-y-1">
                        <span>{r.labelFa}</span>
                        <div className="w-28 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${r.profitIrr >= 0 ? 'bg-emerald-500' : 'bg-rose-500'}`}
                            style={{ width: `${shareWidth}%` }}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="p-3 text-center font-mono tabular-nums font-bold">
                      {r.qtySold.toLocaleString('fa-IR')}
                    </td>
                    <td className="p-3 text-left font-mono tabular-nums">
                      {irrToDisplayAmount(r.revenueIrr, displayCurrency).toLocaleString('fa-IR')}
                    </td>
                    <td className="p-3 text-left font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {irrToDisplayAmount(r.cogsIrr, displayCurrency).toLocaleString('fa-IR')}
                    </td>
                    <td
                      className={`p-3 text-left font-mono tabular-nums font-black ${
                        r.profitIrr >= 0
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {irrToDisplayAmount(r.profitIrr, displayCurrency).toLocaleString('fa-IR')}
                    </td>
                    <td className="p-3 text-center">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-mono font-bold tabular-nums ${
                          r.marginPct >= 20
                            ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                            : r.marginPct >= 0
                            ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300'
                            : 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300'
                        }`}
                      >
                        {r.marginPct.toLocaleString('fa-IR')}٪
                      </span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* KPI strip for Dead Stock */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <div className="p-3.5 rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/30">
          <p className="text-[11px] font-bold text-amber-800 dark:text-amber-300">
            اقلام راکد (بیش از {deadDaysThreshold.toLocaleString('fa-IR')} روز)
          </p>
          <p className="text-xl font-black font-mono tabular-nums text-amber-950 dark:text-amber-100 mt-1">
            {analytics.deadStockRows.length.toLocaleString('fa-IR')} قلم
          </p>
        </div>
        <div className="p-3.5 rounded-xl border border-rose-200 dark:border-rose-800/70 bg-rose-50/70 dark:bg-rose-950/30">
          <p className="text-[11px] font-bold text-rose-800 dark:text-rose-300">
            سرمایه بلوکه‌شده در کالای راکد
          </p>
          <p className="text-xl font-black font-mono tabular-nums text-rose-950 dark:text-rose-100 mt-1">
            {irrToDisplayAmount(analytics.deadCapitalTotalIrr, displayCurrency).toLocaleString('fa-IR')}{' '}
            <small className="font-sans text-[11px] font-bold opacity-80">{currLabel}</small>
          </p>
        </div>
        <div className="p-3.5 rounded-xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/70 dark:bg-emerald-950/30">
          <p className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300">
            پرفروش‌ترین / پرسودترین کالا
          </p>
          <p className="text-sm font-black text-emerald-950 dark:text-emerald-100 mt-1 truncate">
            {analytics.topItems[0]?.labelFa || '—'}
          </p>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'DEAD_STOCK', label: 'کالاهای راکد', icon: PackageX },
              { id: 'TOP_ITEMS', label: 'سود واقعی کالاها', icon: TrendingUp },
              { id: 'BY_BRAND', label: 'سود هر برند', icon: Award },
              { id: 'BY_CATEGORY', label: 'سود هر دسته‌بندی', icon: Layers },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = innerTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setInnerTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold transition-colors cursor-pointer ${
                  active
                    ? 'bg-cyan-600 text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {innerTab === 'DEAD_STOCK' && (
            <select
              value={deadDaysThreshold}
              onChange={(e) => setDeadDaysThreshold(Number(e.target.value))}
              className="px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-800 dark:text-slate-200"
            >
              <option value={30}>راکد بالای ۳۰ روز</option>
              <option value={60}>راکد بالای ۶۰ روز</option>
              <option value={90}>راکد بالای ۹۰ روز</option>
              <option value={180}>راکد بالای ۱۸۰ روز</option>
            </select>
          )}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="فیلتر نام یا برند..."
              className="pr-8 pl-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100 w-44"
            />
          </div>
        </div>
      </div>

      {/* Table View */}
      {innerTab === 'DEAD_STOCK' ? (
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
          <table className="w-full text-right text-xs">
            <thead className="bg-slate-100/90 dark:bg-slate-800/90 text-slate-600 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-slate-700">
              <tr>
                <th className="p-3">نام کالا</th>
                <th className="p-3">برند / دسته</th>
                <th className="p-3 text-center">موجودی</th>
                <th className="p-3 text-center">آخرین فروش</th>
                <th className="p-3 text-center">مدت رکود</th>
                <th className="p-3 text-left">سرمایه بلوکه‌شده ({currLabel})</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredDead.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-400">
                    هیچ کالای راکدی در این بازه زمانی یافت نشد.
                  </td>
                </tr>
              ) : (
                filteredDead.map(({ item, stock, lastSaleDate, daysIdle, tiedCapitalIrr }) => (
                  <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="p-3">
                      <p className="font-bold text-slate-900 dark:text-slate-100">{item.titleFa}</p>
                      <p className="text-[10px] font-mono text-slate-400">{item.itemCode}</p>
                    </td>
                    <td className="p-3 text-slate-600 dark:text-slate-300">
                      {item.brandName || '—'} · {item.categoryNameFa || '—'}
                    </td>
                    <td className="p-3 text-center font-mono tabular-nums font-bold">
                      {stock.toLocaleString('fa-IR')} {item.unitNameFa || 'عدد'}
                    </td>
                    <td className="p-3 text-center font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {lastSaleDate || 'فروش نداشته'}
                    </td>
                    <td className="p-3 text-center">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                        <AlertTriangle className="w-3 h-3" />
                        {daysIdle !== null ? `${daysIdle.toLocaleString('fa-IR')} روز` : 'بدون گردش'}
                      </span>
                    </td>
                    <td className="p-3 text-left font-mono tabular-nums font-black text-rose-700 dark:text-rose-400">
                      {irrToDisplayAmount(tiedCapitalIrr, displayCurrency).toLocaleString('fa-IR')}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : innerTab === 'TOP_ITEMS' ? (
        renderGroupProfitTable(analytics.topItems, 'نام کالا')
      ) : innerTab === 'BY_BRAND' ? (
        renderGroupProfitTable(analytics.byBrand, 'برند')
      ) : (
        renderGroupProfitTable(analytics.byCategory, 'دسته‌بندی')
      )}
    </div>
  );
};
