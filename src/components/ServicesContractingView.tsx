import React, { useState, useMemo } from 'react';
import {
  Wrench,
  UserCheck,
  CheckCircle2,
  AlertTriangle,
  Plus,
  Search,
  Package,
  Printer,
  FileText,
  Layers,
  Shield,
  Building2,
  Phone,
  MapPin,
  Clock,
  Landmark,
  ExternalLink,
} from 'lucide-react';
import {
  FoundationDataResponse,
  ServiceJobTicketRecord,
  JobTicketPriority,
  JobTicketStatus,
  ServiceSparePartLine,
} from '../types/foundation';
import { printHtmlContent } from '../utils/printUtils';
import { getTodayJalali } from '../utils/jalaliDate';
import { Card, Button, JalaliDatePicker, FeedbackDialog } from './ui';
import { PriceInput } from './PriceInput';
import {
  ServiceItemsChecklistEditor,
  EditableServiceItemRow,
} from './services/ServiceItemsChecklistEditor';
import {
  getDisplayCurrencyMode,
  getCurrencyLabel,
  irrToDisplayAmount,
  displayAmountToIrr,
  formatIrrDisplay,
  formatCounterUnitEquivalent,
} from '../utils/currencyUtils';

interface ServicesContractingViewProps {
  foundationData: FoundationDataResponse;
  onRefresh: () => Promise<void>;
}

export const ServicesContractingView: React.FC<ServicesContractingViewProps> = ({
  foundationData,
  onRefresh,
}) => {
  const displayCurrency = getDisplayCurrencyMode(foundationData.settings);
  const currLabel = getCurrencyLabel(displayCurrency);
  const [activeSubTab, setActiveSubTab] = useState<'NEW_TICKET' | 'TICKETS_LIST' | 'TECHNICIANS_LIST' | 'ACCOUNTING_MAP'>('NEW_TICKET');

  // Form State
  const customerParties = (foundationData.parties || []).filter(
    (p) => p.roles?.includes('CUSTOMER') || p.primaryType === 'CUSTOMER'
  );
  const [customerId, setCustomerId] = useState<number>(
    customerParties[0]?.id || foundationData.parties?.[0]?.id || 1
  );
  const [ticketTitle, setTicketTitle] = useState('');
  const [ticketDescription, setTicketDescription] = useState('');
  const [priority, setPriority] = useState<JobTicketPriority>('NORMAL');
  const [technicianId, setTechnicianId] = useState<number>(3);
  const [laborFeeIrr, setLaborFeeIrr] = useState<number>(0);
  const [dateJalali, setDateJalali] = useState(() => getTodayJalali());
  const [dueDateJalali, setDueDateJalali] = useState(() => getTodayJalali());
  const [newTicketParts, setNewTicketParts] = useState<EditableServiceItemRow[]>([]);
  const [saveNewTicketAsTemplate, setSaveNewTicketAsTemplate] = useState(false);
  const [newTicketTemplateName, setNewTicketTemplateName] = useState('');

  // Feedback State
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Search & Filter
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Add Spare Parts Modal
  const [selectedTicketForParts, setSelectedTicketForParts] = useState<ServiceJobTicketRecord | null>(null);
  const [partEntryMode, setPartEntryMode] = useState<'CATALOG' | 'MANUAL'>('CATALOG');
  const [selectedPartItemId, setSelectedPartItemId] = useState<number>(foundationData.items?.[0]?.id || 1);
  const [manualPartTitleFa, setManualPartTitleFa] = useState<string>('');
  const [manualPartUnitFa, setManualPartUnitFa] = useState<string>('عدد');
  const [manualPartPriceIrr, setManualPartPriceIrr] = useState<number>(0);
  const [partQuantity, setPartQuantity] = useState<number>(2);

  // Inspected Invoice/Accounting Ticket Modal
  const [inspectedTicket, setInspectedTicket] = useState<ServiceJobTicketRecord | null>(null);

  // Edit & Merge state
  const [selectedTicketIds, setSelectedTicketIds] = useState<number[]>([]);
  const [editingTicket, setEditingTicket] = useState<ServiceJobTicketRecord | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editPriority, setEditPriority] = useState<JobTicketPriority>('NORMAL');
  const [editTechnicianId, setEditTechnicianId] = useState<number>(0);
  const [editLaborFee, setEditLaborFee] = useState<number>(0);
  const [editCustomerId, setEditCustomerId] = useState<number>(1);
  const [editDate, setEditDate] = useState('');
  const [editDueDate, setEditDueDate] = useState('');
  const [editStatus, setEditStatus] = useState<JobTicketStatus>('OPEN');
  const [editTicketParts, setEditTicketParts] = useState<EditableServiceItemRow[]>([]);
  const [saveEditTicketTemplate, setSaveEditTicketTemplate] = useState(false);
  const [editTicketTemplateName, setEditTicketTemplateName] = useState('');

  const handleOpenEdit = (t: ServiceJobTicketRecord) => {
    setEditingTicket(t);
    setEditTitle(t.titleFa);
    setEditDescription(t.descriptionFa);
    setEditPriority(t.priority);
    setEditTechnicianId(t.technicianId || technicians[0]?.id || 1);
    setEditLaborFee(t.laborFeeIrr);
    setEditCustomerId(t.customerId);
    setEditDate(t.dateJalali);
    setEditDueDate(t.dueDateJalali || '');
    setEditStatus(t.status);
    setEditTicketParts(
      (t.spareParts || []).map((p) => ({
        itemId: Number(p.itemId) || 0,
        itemTitleFa: p.itemTitleFa,
        quantity: Number(p.quantity) || 1,
        unitFa: p.unitFa || 'عدد',
        unitPriceIrr: Number(p.unitPriceIrr) || 0,
      }))
    );
    setSaveEditTicketTemplate(false);
    setEditTicketTemplateName('');
  };

  const handleSaveEditTicket = async () => {
    if (!editingTicket) return;
    try {
      setIsSubmitting(true);
      const formattedParts = editTicketParts
        .filter((p) => p.itemTitleFa.trim().length > 0)
        .map((p) => ({
          itemId: p.itemId || 0,
          itemTitleFa: p.itemTitleFa.trim(),
          quantity: Math.max(0.01, Number(p.quantity) || 1),
          unitFa: p.unitFa || 'عدد',
          unitPriceIrr: Math.max(0, Number(p.unitPriceIrr) || 0),
          totalPriceIrr: Math.max(0.01, Number(p.quantity) || 1) * Math.max(0, Number(p.unitPriceIrr) || 0),
        }));

      const res = await fetch(`/api/services/tickets/${editingTicket.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          titleFa: editTitle,
          descriptionFa: editDescription,
          priority: editPriority,
          technicianId: editTechnicianId,
          laborFeeIrr: editLaborFee,
          customerId: editCustomerId,
          dateJalali: editDate,
          dueDateJalali: editDueDate,
          status: editStatus,
          spareParts: formattedParts,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.messageFa || 'خطا در ویرایش تیکت کار');
      }

      if (saveEditTicketTemplate && formattedParts.length > 0) {
        await fetch('/api/services/item-templates', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            titleFa: (editTicketTemplateName || editTitle || editingTicket.titleFa).trim(),
            items: formattedParts,
          }),
        }).catch(() => {});
      }

      setSuccessMessage(`تیکت کار ${data.ticket.ticketNumber} با موفقیت ویرایش شد.`);
      setEditingTicket(null);
      await onRefresh();
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'خطای ارتباط با سرور');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleMergeTickets = async () => {
    if (selectedTicketIds.length === 0) {
      setErrorMessage('لطفاً حداقل یک تیکت را برای ادغام در فاکتور انتخاب کنید.');
      return;
    }
    try {
      setIsSubmitting(true);
      const res = await fetch('/api/services/tickets/merge-invoice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ticketIds: selectedTicketIds }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.messageFa || 'خطا در ادغام تیکت‌ها و صدور فاکتور');
      }
      setSuccessMessage(`صورت‌حساب ادغامی رسمی شماره ${data.salesInvoice.invoiceNumber} با موفقیت صادر شد.`);
      setSelectedTicketIds([]);
      await onRefresh();
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'خطای ارتباط با سرور');
    } finally {
      setIsSubmitting(false);
    }
  };

  const tickets = foundationData.serviceJobTickets || [];
  const technicians = (foundationData.parties || []).filter(
    (p) => p.roles.includes('INSTALLER') || p.primaryType === 'INSTALLER'
  );

  const filteredTickets = useMemo(() => {
    return tickets.filter((t) => {
      const matchSearch =
        t.ticketNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
        t.titleFa.toLowerCase().includes(searchTerm.toLowerCase()) ||
        t.customerNameFa.toLowerCase().includes(searchTerm.toLowerCase());
      const matchStatus = statusFilter === 'ALL' || t.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [tickets, searchTerm, statusFilter]);

  const stats = useMemo(() => {
    const totalCount = tickets.length;
    const activeCount = tickets.filter((t) => t.status !== 'COMPLETED' && t.status !== 'CANCELLED').length;
    const completedCount = tickets.filter((t) => t.status === 'COMPLETED').length;
    const totalRevenueIrr = tickets.reduce((acc, t) => acc + t.totalCostIrr, 0);
    return { totalCount, activeCount, completedCount, totalRevenueIrr };
  }, [tickets]);

  const handleCreateTicket = async () => {
    try {
      setIsSubmitting(true);
      setErrorMessage(null);
      setSuccessMessage(null);

      const formattedParts = newTicketParts
        .filter((p) => p.itemTitleFa.trim().length > 0)
        .map((p) => {
          const qty = Math.max(0.01, Number(p.quantity) || 1);
          const unitPrice = Math.max(0, Number(p.unitPriceIrr) || 0);
          return {
            itemId: p.itemId || 0,
            itemTitleFa: p.itemTitleFa.trim(),
            quantity: qty,
            unitFa: p.unitFa || 'عدد',
            unitPriceIrr: unitPrice,
            totalPriceIrr: qty * unitPrice,
          };
        });

      const res = await fetch('/api/services/tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerId,
          titleFa: ticketTitle,
          descriptionFa: ticketDescription,
          priority,
          technicianId,
          laborFeeIrr,
          dateJalali,
          dueDateJalali,
          spareParts: formattedParts,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.messageFa || 'خطا در ثبت تیکت کار');
      }

      if (saveNewTicketAsTemplate && formattedParts.length > 0) {
        await fetch('/api/services/item-templates', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            titleFa: (newTicketTemplateName || ticketTitle).trim() || `الگوی ${data.ticket?.ticketNumber}`,
            items: formattedParts,
          }),
        }).catch(() => {});
      }

      setSuccessMessage(`تیکت کار ${data.ticket?.ticketNumber} با موفقیت ثبت و به تکنسین ارجاع گردید.`);
      setTicketTitle('');
      setTicketDescription('');
      setLaborFeeIrr(0);
      setNewTicketParts([]);
      setSaveNewTicketAsTemplate(false);
      setNewTicketTemplateName('');
      await onRefresh();
      setActiveSubTab('TICKETS_LIST');
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'خطای ارتباط با سرور');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateStatus = async (ticketId: number, status: JobTicketStatus) => {
    try {
      const res = await fetch(`/api/services/tickets/${ticketId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (data.ok) {
        await onRefresh();
      }
    } catch {
      // ignore
    }
  };

  const handleAddSparePart = async () => {
    if (!selectedTicketForParts) return;
    try {
      let partLine: ServiceSparePartLine;
      if (partEntryMode === 'MANUAL') {
        if (!manualPartTitleFa.trim()) {
          setErrorMessage('لطفاً نام قطعه یا کالای دستی را وارد کنید.');
          return;
        }
        const unitPrice = Math.max(0, Number(manualPartPriceIrr) || 0);
        partLine = {
          itemId: 0,
          itemTitleFa: manualPartTitleFa.trim(),
          quantity: partQuantity,
          unitFa: manualPartUnitFa || 'عدد',
          unitPriceIrr: unitPrice,
          totalPriceIrr: unitPrice * partQuantity,
        };
      } else {
        const item = foundationData.items?.find((i) => i.id === selectedPartItemId);
        const unitPrice = item?.salePriceIrr || 1000000;
        partLine = {
          itemId: selectedPartItemId,
          itemTitleFa: item?.titleFa || 'قطعه مصرفی',
          quantity: partQuantity,
          unitFa: item?.unitNameFa || 'عدد',
          unitPriceIrr: unitPrice,
          totalPriceIrr: unitPrice * partQuantity,
        };
      }

      const res = await fetch(`/api/services/tickets/${selectedTicketForParts.id}/parts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ spareParts: [partLine] }),
      });
      const data = await res.json();
      if (data.ok) {
        setSelectedTicketForParts(null);
        setManualPartTitleFa('');
        setManualPartPriceIrr(0);
        await onRefresh();
      }
    } catch {
      // ignore
    }
  };

  const handleInvoiceTicket = async (ticketId: number) => {
    try {
      setIsSubmitting(true);
      const res = await fetch(`/api/services/tickets/${ticketId}/invoice`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      const data = await res.json();
      if (data.ok) {
        setSuccessMessage(`صورت‌حساب رسمی شماره ${data.salesInvoice?.invoiceNumber} با موفقیت صادر و در دفتر فروش ثبت گردید.`);
        await onRefresh();
      }
    } catch {
      // ignore
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePrintJobSheet = async (t: ServiceJobTicketRecord) => {
    const partsHtml =
      t.spareParts.length > 0
        ? t.spareParts
            .map(
              (p, idx) => `
        <tr>
          <td style="padding: 6px 8px; border-bottom: 1px solid #e2e8f0; text-align: center;">${idx + 1}</td>
          <td style="padding: 6px 8px; border-bottom: 1px solid #e2e8f0; font-weight: bold;">${p.itemTitleFa}</td>
          <td style="padding: 6px 8px; border-bottom: 1px solid #e2e8f0; text-align: center; font-family: monospace;">${p.quantity}</td>
          <td style="padding: 6px 8px; border-bottom: 1px solid #e2e8f0; text-align: left;">${formatIrrDisplay(p.unitPriceIrr, displayCurrency, { withUnit: false })}</td>
          <td style="padding: 6px 8px; border-bottom: 1px solid #e2e8f0; text-align: left; font-weight: bold;">${formatIrrDisplay(p.totalPriceIrr, displayCurrency, { withUnit: false })}</td>
        </tr>
      `
            )
            .join('')
        : `<tr><td colSpan="5" style="padding: 10px; text-align: center; color: #64748b;">هیچ قطعه مصرفی ثبت نشده است.</td></tr>`;

    const html = `
      <div style="font-family: 'Vazirmatn', Tahoma, sans-serif; direction: rtl; width: 100%; max-width: 210mm; margin: 0 auto; padding: 16px; color: #0f172a; background: #ffffff;">
        <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 16px;">
          <div>
            <div style="font-size: 10px; font-weight: 900; color: #4338ca; text-transform: uppercase;">واحد خدمات فنی، مهندسی و پشتیبانی مهرگان</div>
            <h2 style="margin: 4px 0 0; font-size: 20px; font-weight: 900; color: #0f172a;">برگه سفارش کار و گزارش انجام خدمات فنی</h2>
          </div>
          <div style="text-align: left; font-size: 11px;">
            <div>شماره تیکت: <strong style="color: #4338ca; font-size: 14px;">${t.ticketNumber}</strong></div>
            <div>تاریخ پذیرش: <strong>${t.dateJalali}</strong></div>
            <div>مهلت تحویل: <strong>${t.dueDateJalali || '—'}</strong></div>
          </div>
        </div>

        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; background: #f8fafc; border: 1px solid #cbd5e1; padding: 12px; border-radius: 12px; margin-bottom: 16px; font-size: 11px;">
          <div>
            <div>کارفرما / طرف حساب: <strong>${t.customerNameFa}</strong></div>
            <div>شماره تماس: <strong style="font-family: monospace;">${t.customerPhone}</strong></div>
            <div>آدرس پروژه: <strong>${t.customerAddressFa}</strong></div>
          </div>
          <div>
            <div>عنوان کار فنی: <strong>${t.titleFa}</strong></div>
            <div>تکنسین مسئول: <strong style="color: #4338ca;">${t.technicianNameFa || 'تکنسین عمومی'}</strong></div>
            <div>اولویت رسیدگی: <strong>${t.priority === 'EMERGENCY' ? 'اضطراری' : t.priority === 'URGENT' ? 'فوری' : 'عادی'}</strong></div>
          </div>
        </div>

        <div style="margin-bottom: 16px; font-size: 11px;">
          <h4 style="margin: 0 0 6px; font-weight: 900;">شرح کامل سفارش کار و عیب‌یابی:</h4>
          <div style="background: #ffffff; border: 1px solid #cbd5e1; padding: 10px; border-radius: 8px; line-height: 1.6;">
            ${t.descriptionFa}
          </div>
        </div>

        <div style="margin-bottom: 16px; font-size: 11px;">
          <h4 style="margin: 0 0 6px; font-weight: 900;">فهرست قطعات و مصالح مصرف‌شده در محل پروژه:</h4>
          <table style="width: 100%; border-collapse: collapse;">
            <thead>
              <tr style="background: #f1f5f9; border-bottom: 2px solid #cbd5e1;">
                <th style="padding: 6px 8px; text-align: center;">ردیف</th>
                <th style="padding: 6px 8px; text-align: right;">شرح قطعه / کالا</th>
                <th style="padding: 6px 8px; text-align: center;">تعداد</th>
                <th style="padding: 6px 8px; text-align: left;">فی (${currLabel})</th>
                <th style="padding: 6px 8px; text-align: left;">مبلغ کل (${currLabel})</th>
              </tr>
            </thead>
            <tbody>
              ${partsHtml}
            </tbody>
          </table>
        </div>

        <div style="border-top: 2px solid #0f172a; padding-top: 10px; font-size: 11px; line-height: 1.8;">
          <div style="display: flex; justify-content: space-between;">
            <span>اجرت و دستمزد خدمات فنی:</span>
            <strong>${formatIrrDisplay(t.laborFeeIrr, displayCurrency)}</strong>
          </div>
          <div style="display: flex; justify-content: space-between;">
            <span>جمع قطعات مصرفی:</span>
            <strong>${formatIrrDisplay(t.sparePartsTotalIrr, displayCurrency)}</strong>
          </div>
          <div style="display: flex; justify-content: space-between; font-size: 14px; font-weight: 900; border-top: 2px solid #0f172a; padding-top: 8px; margin-top: 8px; color: #4338ca;">
            <span>جمع کل هزینه خدمات و قطعات:</span>
            <span>${formatIrrDisplay(t.totalCostIrr, displayCurrency)}</span>
          </div>
          <div style="text-align: left; font-size: 10px; color: #64748b;">
            ${t.totalCostIrr > 0 ? `(${formatCounterUnitEquivalent(t.totalCostIrr, displayCurrency)})` : ''}
          </div>
        </div>

        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-top: 40px; text-align: center; font-size: 11px;">
          <div style="border-top: 1px solid #0f172a; padding-top: 8px;">
            <strong>امضا و مهر تکنسین مجری کار</strong>
          </div>
          <div style="border-top: 1px solid #0f172a; padding-top: 8px;">
            <strong>تأیید تحویل و رضایت‌نامه کارفرما</strong>
          </div>
        </div>
      </div>
    `;

    await printHtmlContent({ title: `برگه سفارش کار ${t.ticketNumber}`, bodyHtml: html });
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-indigo-800 via-indigo-700 to-purple-900 text-white p-6 rounded-3xl shadow-lg relative overflow-hidden border border-indigo-600/40">
        <div className="absolute -top-16 -left-16 w-56 h-56 bg-white/5 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-16 -right-16 w-56 h-56 bg-purple-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-950/70 text-indigo-200 text-xs font-bold border border-indigo-400/30 backdrop-blur-md">
              <Wrench className="w-3.5 h-3.5 text-indigo-300" />
              <span>ماژول تخصصی فاز ۱۰: خدمات فنی، مهندسی و پیمانکاری (Job Tickets)</span>
            </div>
            <h1 className="text-xl md:text-3xl font-black tracking-tight flex items-center gap-2">
              <span>مدیریت سفارش کار، اعزام تکنسین، قطعات مصرفی و فاکتور خدمات</span>
              <span className="text-xs font-normal px-2.5 py-1 rounded-lg bg-white/15 text-indigo-100">فاز ۱۰</span>
            </h1>
            <p className="text-xs md:text-sm text-indigo-100/90 leading-relaxed max-w-3xl">
              ثبت تیکت‌های کار فنی، ارجاع به تکنسین، تخصیص قطعات و مصالح در محل کارفرما و صدور یک‌کلیکه صورت‌حساب قطعی خدمات با سند روزنامه.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="bg-white/10 backdrop-blur-md px-4 py-2.5 rounded-2xl border border-white/20 text-center shadow-inner">
              <span className="text-[10px] text-indigo-200 block font-medium">تیکت‌های فعال</span>
              <span className="text-xl font-black text-indigo-100">{stats.activeCount}</span>
            </div>
            <div className="bg-white/10 backdrop-blur-md px-4 py-2.5 rounded-2xl border border-white/20 text-center shadow-inner">
              <span className="text-[10px] text-indigo-200 block font-medium">تکنسین‌های فعال</span>
              <span className="text-xl font-black text-indigo-100">{technicians.length}</span>
            </div>
            <div className="bg-white/10 backdrop-blur-md px-4 py-2.5 rounded-2xl border border-white/20 text-center shadow-inner">
              <span className="text-[10px] text-indigo-200 block font-medium">کل درآمد خدمات</span>
              <span className="text-xl font-black text-emerald-200">{formatIrrDisplay(stats.totalRevenueIrr, displayCurrency)}</span>
            </div>
          </div>
        </div>

        {/* Sub Nav */}
        <div className="relative z-10 flex flex-wrap items-center gap-2 mt-6 pt-4 border-t border-indigo-500/40">
          <button
            type="button"
            onClick={() => setActiveSubTab('NEW_TICKET')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-black transition-all cursor-pointer ${
              activeSubTab === 'NEW_TICKET'
                ? 'bg-white text-indigo-950 shadow-md ring-2 ring-white/50 scale-[1.02]'
                : 'bg-indigo-950/60 text-indigo-100 hover:bg-indigo-900/80 border border-indigo-500/30'
            }`}
          >
            <Plus className="w-4 h-4 text-indigo-600" />
            <span>پذیرش و ثبت تیکت کار جدید</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('TICKETS_LIST')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-black transition-all cursor-pointer ${
              activeSubTab === 'TICKETS_LIST'
                ? 'bg-white text-indigo-950 shadow-md ring-2 ring-white/50 scale-[1.02]'
                : 'bg-indigo-950/60 text-indigo-100 hover:bg-indigo-900/80 border border-indigo-500/30'
            }`}
          >
            <Layers className="w-4 h-4 text-indigo-600" />
            <span>کارتابل تیکت‌های فنی و سفارشات ({tickets.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('TECHNICIANS_LIST')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-black transition-all cursor-pointer ${
              activeSubTab === 'TECHNICIANS_LIST'
                ? 'bg-white text-indigo-950 shadow-md ring-2 ring-white/50 scale-[1.02]'
                : 'bg-indigo-950/60 text-indigo-100 hover:bg-indigo-900/80 border border-indigo-500/30'
            }`}
          >
            <UserCheck className="w-4 h-4 text-indigo-600" />
            <span>کارکرد و ظرفیت تکنسین‌ها ({technicians.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('ACCOUNTING_MAP')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-black transition-all cursor-pointer ${
              activeSubTab === 'ACCOUNTING_MAP'
                ? 'bg-white text-indigo-950 shadow-md ring-2 ring-white/50 scale-[1.02]'
                : 'bg-indigo-950/60 text-indigo-100 hover:bg-indigo-900/80 border border-indigo-500/30'
            }`}
          >
            <Landmark className="w-4 h-4 text-amber-500" />
            <span>ردپای حسابداری و تبدیل تیکت به فاکتور</span>
          </button>
        </div>
      </div>

      {/* Messages */}
      <FeedbackDialog
        successMessage={successMessage}
        errorMessage={errorMessage}
        onClearSuccess={() => setSuccessMessage(null)}
        onClearError={() => setErrorMessage(null)}
      />

      {/* ========================================================================= */}
      {/* SUBTAB 1: NEW JOB TICKET */}
      {/* ========================================================================= */}
      {activeSubTab === 'NEW_TICKET' && (
        <Card className="p-6 space-y-6 rounded-3xl border-slate-200 shadow-md">
          <h3 className="text-xs font-black text-slate-800 pb-3 border-b border-slate-100 flex items-center gap-2">
            <Wrench className="w-4 h-4 text-indigo-700" />
            <span>اطلاعات سفارش کار، کارفرما و شرح خرابی / خدمات درخواستی</span>
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="space-y-1">
              <label className="block font-bold text-slate-700">کارفرما / مشتری طرف‌حساب:</label>
              <select
                value={customerId}
                onChange={(e) => setCustomerId(Number(e.target.value))}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-medium"
              >
                {foundationData.parties?.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.fullName} {p.companyTitle ? `(${p.companyTitle})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="block font-bold text-slate-700">ارجاع به تکنسین / مجری فنی:</label>
              <select
                value={technicianId}
                onChange={(e) => setTechnicianId(Number(e.target.value))}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-bold text-indigo-900"
              >
                {technicians.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.fullName} ({t.installerSkills || 'تکنسین عمومی'})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="block font-bold text-slate-700">اولویت رسیدگی:</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as JobTicketPriority)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-bold"
              >
                <option value="NORMAL">عادی (Normal)</option>
                <option value="URGENT">فوری و اولویت بالا (Urgent)</option>
                <option value="EMERGENCY">اضطراری و توقف کارگاه (Emergency)</option>
              </select>
            </div>

            <div className="space-y-1 md:col-span-2">
              <label className="block font-bold text-slate-700">عنوان و موضوع کار فنی:</label>
              <input
                type="text"
                value={ticketTitle}
                onChange={(e) => setTicketTitle(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-bold"
              />
            </div>

            <div className="space-y-1">
              <label className="block font-bold text-slate-700">اجرت و دستمزد تخمینی ({currLabel}):</label>
              <PriceInput
                value={irrToDisplayAmount(laborFeeIrr, displayCurrency)}
                onChange={(val) => setLaborFeeIrr(displayAmountToIrr(val, displayCurrency))}
                className="w-full font-black text-emerald-800"
                unit={currLabel}
              />
            </div>

            <div className="space-y-1 md:col-span-3">
              <label className="block font-bold text-slate-700">شرح دقیق عیب، محل پروژه و الزامات اجرایی:</label>
              <textarea
                rows={3}
                value={ticketDescription}
                onChange={(e) => setTicketDescription(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl"
              />
            </div>

            <div className="space-y-1">
              <label className="block font-bold text-slate-700">تاریخ پذیرش کار:</label>
              <JalaliDatePicker
                value={dateJalali}
                onChange={setDateJalali}
              />
            </div>

            <div className="space-y-1">
              <label className="block font-bold text-slate-700">مهلت انجام (تحویل نهایی):</label>
              <JalaliDatePicker
                value={dueDateJalali}
                onChange={setDueDateJalali}
              />
            </div>
          </div>

          <ServiceItemsChecklistEditor
            items={newTicketParts}
            onChange={setNewTicketParts}
            catalogItems={foundationData.items || []}
            templates={foundationData.serviceItemTemplates || []}
            defaultTemplateName={ticketTitle}
            saveAsTemplateChecked={saveNewTicketAsTemplate}
            onToggleSaveAsTemplate={setSaveNewTicketAsTemplate}
            templateNameInput={newTicketTemplateName}
            onChangeTemplateName={setNewTicketTemplateName}
            onTemplatesChanged={onRefresh}
            titleFa="لیست اقلام و قطعات مصرفی سفارش (ورود دستی یا انتخاب الگو)"
            displayCurrency={displayCurrency}
          />

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <Button
              variant="primary"
              onClick={handleCreateTicket}
              disabled={isSubmitting || !ticketTitle.trim()}
              className="bg-indigo-600 hover:bg-indigo-700 text-white font-black py-3 rounded-2xl shadow-md cursor-pointer"
              leftIcon={<Wrench className="w-4 h-4" />}
            >
              {isSubmitting ? 'در حال ثبت تیکت...' : 'ثبت و ارجاع تیکت به تکنسین'}
            </Button>
          </div>
        </Card>
      )}

      {/* ========================================================================= */}
      {/* SUBTAB 2: TICKETS LIST */}
      {/* ========================================================================= */}
      {activeSubTab === 'TICKETS_LIST' && (
        <Card className="p-6 space-y-4 rounded-3xl border-slate-200 shadow-md">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 absolute right-3 top-2.5 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="جستجوی شماره تیکت، عنوان یا کارفرما..."
                className="w-full pr-9 pl-3 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-xl"
              />
            </div>

            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-500 font-bold">وضعیت تیکت:</span>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold"
              >
                <option value="ALL">همه وضعیت‌ها</option>
                <option value="OPEN">پذیرش شده (OPEN)</option>
                <option value="ASSIGNED">ارجاع به تکنسین</option>
                <option value="IN_PROGRESS">در حال اجرا</option>
                <option value="PARTS_CONSUMED">قطعات مصرف شده</option>
                <option value="COMPLETED">تکمیل و فاکتور شده</option>
              </select>
            </div>
          </div>

          {/* Bulk Merge Banner */}
          {selectedTicketIds.length > 0 && (
            <div className="bg-indigo-50 border border-indigo-300 p-3 rounded-2xl flex items-center justify-between text-xs font-bold text-indigo-950 mb-4 animate-in fade-in">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-indigo-600 text-white flex items-center justify-center font-black">
                  {selectedTicketIds.length}
                </span>
                <span>تیکت سفارش خدمات انتخاب شده. آیا می‌خواهید همه آن‌ها را در یک **فاکتور فروش ادغامی رسمی** ترکیب کنید؟</span>
              </div>
              <Button
                variant="primary"
                size="sm"
                onClick={handleMergeTickets}
                disabled={isSubmitting}
                leftIcon={<FileText className="w-4 h-4" />}
              >
                ادغام و صدور فاکتور فروش یکپارچه
              </Button>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="bg-slate-100 text-slate-800 border-b border-slate-200 font-black">
                  <th className="py-3 px-3 w-10 text-center">
                    <input
                      type="checkbox"
                      checked={selectedTicketIds.length > 0 && selectedTicketIds.length === filteredTickets.length}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedTicketIds(filteredTickets.map(t => t.id));
                        } else {
                          setSelectedTicketIds([]);
                        }
                      }}
                      className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 w-4 h-4 cursor-pointer"
                    />
                  </th>
                  <th className="py-3 px-3">شماره تیکت</th>
                  <th className="py-3 px-3">کارفرما / آدرس</th>
                  <th className="py-3 px-3">عنوان کار</th>
                  <th className="py-3 px-3">تکنسین مسئول</th>
                  <th className="py-3 px-3 text-center">اولویت</th>
                  <th className="py-3 px-3 text-left">هزینه کل ({currLabel})</th>
                  <th className="py-3 px-3 text-center">وضعیت</th>
                  <th className="py-3 px-3 text-center">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {filteredTickets.map((t) => (
                  <tr key={t.id} className="hover:bg-indigo-50/40 transition-colors">
                    <td className="py-3 px-3 text-center">
                      <input
                        type="checkbox"
                        checked={selectedTicketIds.includes(t.id)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedTicketIds([...selectedTicketIds, t.id]);
                          } else {
                            setSelectedTicketIds(selectedTicketIds.filter(id => id !== t.id));
                          }
                        }}
                        className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 w-4 h-4 cursor-pointer"
                      />
                    </td>
                    <td className="py-3 px-3 font-black text-indigo-900">{t.ticketNumber}</td>
                    <td className="py-3 px-3">
                      <div className="font-bold text-slate-800">{t.customerNameFa}</div>
                      <div className="text-[10px] text-slate-500 truncate max-w-xs">{t.customerAddressFa}</div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-bold text-slate-800">{t.titleFa}</div>
                      {t.spareParts.length > 0 && (
                        <div className="text-[10px] text-indigo-600 font-bold">
                          {t.spareParts.length} قلم قطعه مصرفی
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3 font-bold text-indigo-900">
                      {t.technicianNameFa || '— بدون مجری —'}
                    </td>
                    <td className="py-3 px-3 text-center">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                          t.priority === 'EMERGENCY'
                            ? 'bg-rose-100 text-rose-800'
                            : t.priority === 'URGENT'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {t.priority === 'EMERGENCY'
                          ? 'اضطراری'
                          : t.priority === 'URGENT'
                          ? 'فوری'
                          : 'عادی'}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-left font-black text-emerald-800">
                      {formatIrrDisplay(t.totalCostIrr, displayCurrency, { withUnit: false })}{' '}
                      <span className="text-[10px] font-normal text-slate-400">{currLabel}</span>
                    </td>
                    <td className="py-3 px-3 text-center">
                      <select
                        value={t.status}
                        onChange={(e) => handleUpdateStatus(t.id, e.target.value as JobTicketStatus)}
                        className={`px-2 py-1 rounded-xl text-xs font-bold border cursor-pointer ${
                          t.status === 'COMPLETED'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                            : t.status === 'IN_PROGRESS' || t.status === 'PARTS_CONSUMED'
                            ? 'bg-blue-50 text-blue-800 border-blue-300'
                            : 'bg-slate-50 text-slate-700 border-slate-300'
                        }`}
                      >
                        <option value="OPEN">پذیرش شده</option>
                        <option value="ASSIGNED">ارجاع به مجری</option>
                        <option value="IN_PROGRESS">در حال اجرا</option>
                        <option value="PARTS_CONSUMED">قطعات مصرف شد</option>
                        <option value="COMPLETED">تکمیل و پایان کار</option>
                      </select>
                    </td>
                    <td className="py-3 px-3 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => setSelectedTicketForParts(t)}
                          title="ثبت قطعات مصرفی در محل"
                          leftIcon={<Package className="w-3.5 h-3.5" />}
                        >
                          قطعه
                        </Button>

                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleOpenEdit(t)}
                          title="ویرایش اطلاعات تیکت"
                        >
                          ویرایش
                        </Button>

                        {t.status !== 'COMPLETED' ? (
                          <Button
                            size="sm"
                            variant="primary"
                            onClick={() => handleInvoiceTicket(t.id)}
                            title="صدور صورت‌حساب قطعی خدمات"
                            leftIcon={<FileText className="w-3.5 h-3.5" />}
                          >
                            فاکتور
                          </Button>
                        ) : (
                          <span className="text-[10px] text-emerald-800 font-bold px-2 py-1 bg-emerald-50 border border-emerald-200 rounded-xl">
                            ✔ فاکتور شد
                          </span>
                        )}

                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handlePrintJobSheet(t)}
                          title="چاپ برگه کار فنی"
                          leftIcon={<Printer className="w-3.5 h-3.5" />}
                        >
                          چاپ برگه
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Edit Ticket Modal */}
          {editingTicket && (
            <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
              <div className="bg-white rounded-3xl shadow-2xl max-w-3xl w-full max-h-[92vh] overflow-y-auto p-6 space-y-4 border border-slate-200 animate-in zoom-in-95">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                    <Wrench className="w-4 h-4 text-indigo-600" />
                    <span>ویرایش تیکت سفارش خدمات: {editingTicket.ticketNumber}</span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => setEditingTicket(null)}
                    className="text-slate-400 hover:text-slate-700 font-bold text-base cursor-pointer"
                  >
                    ✕
                  </button>
                </div>

                <div className="space-y-3 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="font-bold text-slate-700">کارفرما:</label>
                      <select
                        value={editCustomerId}
                        onChange={(e) => setEditCustomerId(Number(e.target.value))}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-medium"
                      >
                        {foundationData.parties?.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.fullName}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="font-bold text-slate-700">تکنسین مسئول:</label>
                      <select
                        value={editTechnicianId}
                        onChange={(e) => setEditTechnicianId(Number(e.target.value))}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-medium"
                      >
                        {technicians.map((tech) => (
                          <option key={tech.id} value={tech.id}>
                            {tech.fullName}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-slate-700">عنوان خدمات / درخواست:</label>
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-medium"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-slate-700">شرح کامل و عیب‌یابی:</label>
                    <textarea
                      rows={3}
                      value={editDescription}
                      onChange={(e) => setEditDescription(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-medium"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <label className="font-bold text-slate-700">اولویت:</label>
                      <select
                        value={editPriority}
                        onChange={(e) => setEditPriority(e.target.value as JobTicketPriority)}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-medium"
                      >
                        <option value="NORMAL">عادی</option>
                        <option value="URGENT">فوری</option>
                        <option value="EMERGENCY">اضطراری</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="font-bold text-slate-700">وضعیت:</label>
                      <select
                        value={editStatus}
                        onChange={(e) => setEditStatus(e.target.value as JobTicketStatus)}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-medium"
                      >
                        <option value="OPEN">پذیرش شده</option>
                        <option value="ASSIGNED">ارجاع به مجری</option>
                        <option value="IN_PROGRESS">در حال اجرا</option>
                        <option value="PARTS_CONSUMED">قطعات مصرف شد</option>
                        <option value="COMPLETED">تکمیل شده</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="font-bold text-slate-700">مبلغ اجرت ({currLabel}):</label>
                      <PriceInput
                        value={irrToDisplayAmount(editLaborFee, displayCurrency)}
                        onChange={(val) => setEditLaborFee(displayAmountToIrr(val, displayCurrency))}
                        unit={currLabel}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-mono font-bold"
                      />
                    </div>
                  </div>

                  <ServiceItemsChecklistEditor
                    items={editTicketParts}
                    onChange={setEditTicketParts}
                    catalogItems={foundationData.items || []}
                    templates={foundationData.serviceItemTemplates || []}
                    defaultTemplateName={editTitle}
                    saveAsTemplateChecked={saveEditTicketTemplate}
                    onToggleSaveAsTemplate={setSaveEditTicketTemplate}
                    templateNameInput={editTicketTemplateName}
                    onChangeTemplateName={setEditTicketTemplateName}
                    onTemplatesChanged={onRefresh}
                    titleFa="ویرایش لیست اقلام و قطعات سفارش (دستی یا الگو)"
                    displayCurrency={displayCurrency}
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setEditingTicket(null)}
                  >
                    انصراف
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={handleSaveEditTicket}
                    disabled={isSubmitting}
                  >
                    ذخیره تغییرات
                  </Button>
                </div>
              </div>
            </div>
          )}
        </Card>
      )}

      {/* ========================================================================= */}
      {/* SUBTAB 3: TECHNICIANS LIST */}
      {/* ========================================================================= */}
      {activeSubTab === 'TECHNICIANS_LIST' && (
        <Card className="p-6 space-y-4 rounded-3xl border-slate-200 shadow-md">
          <div className="pb-3 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="text-base font-black text-slate-800">
                فهرست تکنسین‌ها، کارشناسان فنی و مجریان پروژه‌های خدماتی
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                مشاهده سوابق، تخصص‌ها، کارکردهای فعال و توزیع بارهای کاری تکنسین‌های اعزامی
              </p>
            </div>
            <span className="px-3 py-1 bg-indigo-50 border border-indigo-200 text-indigo-900 rounded-full text-xs font-bold">
              {technicians.length} تکنسین فعال
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {technicians.map((tech) => {
              const techTickets = tickets.filter((t) => t.technicianId === tech.id);
              const activeTechTickets = techTickets.filter((t) => t.status !== 'COMPLETED' && t.status !== 'CANCELLED');
              const totalTechLaborIrr = techTickets.reduce((sum, t) => sum + t.laborFeeIrr, 0);

              return (
                <div key={tech.id} className="p-5 rounded-3xl border border-slate-200 bg-white space-y-3 shadow-xs hover:shadow-md transition-shadow">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-indigo-100 border border-indigo-200 text-indigo-800 flex items-center justify-center font-black text-lg shadow-xs">
                      {tech.fullName.charAt(0)}
                    </div>
                    <div>
                      <h4 className="text-sm font-black text-slate-900">{tech.fullName}</h4>
                      <span className="text-[11px] text-slate-500 font-mono block">{tech.mobile}</span>
                    </div>
                  </div>

                  <div className="text-xs space-y-1.5 bg-slate-50 p-3 rounded-2xl border border-slate-100">
                    <div className="flex justify-between">
                      <span className="text-slate-500">تخصص اصلی: </span>
                      <span className="font-bold text-indigo-900">{tech.installerSkills || 'مجری فنی و پشتیبانی'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">منطقه فعالیت: </span>
                      <span className="font-bold text-slate-700">{tech.city || 'تهران'}</span>
                    </div>
                    <div className="flex justify-between pt-1 border-t border-slate-200">
                      <span className="text-slate-500">تیکت‌های در دست اجرا: </span>
                      <span className="font-black text-orange-950">{activeTechTickets.length} مورد</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">مجموع اجرت کارکرد: </span>
                      <span className="font-black text-emerald-800">{formatIrrDisplay(totalTechLaborIrr, displayCurrency)}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* ========================================================================= */}
      {/* SUBTAB 4: ACCOUNTING MAP */}
      {/* ========================================================================= */}
      {activeSubTab === 'ACCOUNTING_MAP' && (
        <Card className="p-6 space-y-6 rounded-3xl border-slate-200 shadow-lg">
          <div className="pb-4 border-b border-slate-200 space-y-1">
            <div className="flex items-center gap-2">
              <Landmark className="w-6 h-6 text-indigo-600" />
              <h2 className="text-lg font-black text-slate-900">
                ردپای حسابداری: چرخه تبدیل تیکت کار فنی به فاکتور رسمی و سند روزنامه
              </h2>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              توضیح کامل چرخه یکپارچه بین پذیرش تیکت، تخصیص دستمزد تکنسین، کسر قطعات مصرفی از انبار و صدور خودکار سند حسابداری.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-2.5">
              <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-black text-sm shadow-sm">
                ۱
              </div>
              <h4 className="text-xs font-black text-indigo-950">۱. ثبت تیکت کار (Job Ticket)</h4>
              <p className="text-[11px] text-indigo-900/80 leading-relaxed">
                تیکت با کد <code className="bg-indigo-100 px-1 rounded font-bold">TCK-1405-xxx</code> جهت اعزام تکنسین صادر و هزینه دستمزد اولیه تعیین می‌شود.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-blue-50/70 border border-blue-200 space-y-2.5">
              <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center font-black text-sm shadow-sm">
                ۲
              </div>
              <h4 className="text-xs font-black text-blue-950">۲. تخصیص قطعات مصرفی انبار</h4>
              <p className="text-[11px] text-blue-900/80 leading-relaxed">
                قطعات مصرف‌شده در محل پروژه به صورت خطی به تیکت اضافه گردیده و موجودی کالا در انبار قطعات کسر می‌شود.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-2.5">
              <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-black text-sm shadow-sm">
                ۳
              </div>
              <h4 className="text-xs font-black text-emerald-950">۳. صدور فاکتور فروش رسمی</h4>
              <p className="text-[11px] text-emerald-900/80 leading-relaxed">
                با یک کلیک فاکتور فروش خدماتی با کد <code className="bg-emerald-100 px-1 rounded font-bold">INV-SVC-1405-xxx</code> صادر و به بدهکار مشتری منظور می‌شود.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-2.5">
              <div className="w-10 h-10 rounded-xl bg-amber-600 text-white flex items-center justify-center font-black text-sm shadow-sm">
                ۴
              </div>
              <h4 className="text-xs font-black text-amber-950">۴. ثبت سند دوبل حسابداری</h4>
              <p className="text-[11px] text-amber-900/80 leading-relaxed">
                سند روزنامه دوبل صادر می‌گردد: بدهکار حساب‌های دریافتنی (۱۰۳۰)، بستانکار درآمد خدمات فنی (۶۰۲۰) و مالیات (۳۰۴۰).
              </p>
            </div>
          </div>
        </Card>
      )}

      {/* ========================================================================= */}
      {/* MODAL 1: ADD SPARE PARTS */}
      {/* ========================================================================= */}
      {selectedTicketForParts && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <Card className="w-full max-w-md p-6 bg-white space-y-4 shadow-xl rounded-3xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Package className="w-5 h-5 text-indigo-700" />
                <h3 className="text-sm font-black text-slate-900">
                  ثبت قطعات مصرفی برای تیکت {selectedTicketForParts.ticketNumber}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTicketForParts(null)}
                className="text-slate-400 hover:text-slate-700 font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="flex items-center gap-2 bg-slate-100 p-1 rounded-xl text-xs font-bold">
              <button
                type="button"
                onClick={() => setPartEntryMode('CATALOG')}
                className={`flex-1 py-1.5 rounded-lg cursor-pointer transition-colors ${
                  partEntryMode === 'CATALOG'
                    ? 'bg-white text-indigo-800 shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                انتخاب از انبار
              </button>
              <button
                type="button"
                onClick={() => setPartEntryMode('MANUAL')}
                className={`flex-1 py-1.5 rounded-lg cursor-pointer transition-colors ${
                  partEntryMode === 'MANUAL'
                    ? 'bg-white text-indigo-800 shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                ورود دستی نام قطعه
              </button>
            </div>

            <div className="space-y-3 text-xs">
              {partEntryMode === 'CATALOG' ? (
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">انتخاب کالا / قطعه از انبار:</label>
                  <select
                    value={selectedPartItemId}
                    onChange={(e) => setSelectedPartItemId(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-medium"
                  >
                    {foundationData.items?.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.titleFa} - {formatIrrDisplay(item.salePriceIrr || 0, displayCurrency)}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <>
                  <div className="space-y-1">
                    <label className="font-bold text-slate-700">نام قطعه / اقلام مصرفی (دستی):</label>
                    <input
                      type="text"
                      value={manualPartTitleFa}
                      onChange={(e) => setManualPartTitleFa(e.target.value)}
                      placeholder="مثلاً: سیم‌کشی داکت نمره ۲، فیش BNC..."
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-medium"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="font-bold text-slate-700">واحد:</label>
                      <input
                        type="text"
                        value={manualPartUnitFa}
                        onChange={(e) => setManualPartUnitFa(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-medium"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-bold text-slate-700">قیمت واحد ({currLabel}):</label>
                      <PriceInput
                        value={irrToDisplayAmount(manualPartPriceIrr, displayCurrency)}
                        onChange={(val) => setManualPartPriceIrr(displayAmountToIrr(val, displayCurrency))}
                        unit={currLabel}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-mono font-bold"
                      />
                    </div>
                  </div>
                </>
              )}

              <div className="space-y-1">
                <label className="font-bold text-slate-700">تعداد مصرف شده در محل:</label>
                <input
                  type="number"
                  min="1"
                  value={partQuantity}
                  onChange={(e) => setPartQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-bold text-center font-mono"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <Button variant="outline" size="sm" onClick={() => setSelectedTicketForParts(null)}>
                انصراف
              </Button>
              <Button variant="primary" size="sm" onClick={handleAddSparePart} className="bg-indigo-600 text-white font-black" leftIcon={<Package className="w-4 h-4" />}>
                ثبت قطعه مصرفی
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
};
