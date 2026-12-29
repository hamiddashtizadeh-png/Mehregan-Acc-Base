import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  Wrench,
  UserCheck,
  Calendar,
  DollarSign,
  Plus,
  CheckCircle,
  Clock,
  AlertCircle,
  Printer,
  Search,
  Building2,
  MapPin,
  FileText,
  XCircle,
  ChevronDown,
  X,
  CreditCard,
  Layers,
  Phone,
  FolderKanban,
  Box,
  TrendingUp,
  RotateCcw,
  Send,
  Check,
  ShieldCheck,
  Eye,
  ArrowRight,
  Trash2,
  Globe,
} from 'lucide-react';
import { JalaliDatePicker } from './ui';
import { getTodayJalali, normalizeJalaliDateString } from '../utils/jalaliDate';
import {
  FoundationDataResponse,
  InstallationJobRecord,
  InstallationJobStatus,
  PartyRecord,
  SalesInvoiceRecord,
  ProjectRecord,
  ProjectStatus,
  ProjectMaterialRequisitionRecord,
  ProjectProfitabilityDetail,
} from '../types/foundation';
import {
  printHtmlContent,
  escapePrintHtml,
  buildPrintHeaderHtml,
  buildPrintSignaturesHtml,
  buildPrintFooterHtml,
} from '../utils/printUtils';
import { QuickMasterModal, QuickAddButton, QuickMasterType } from './QuickMasterModal';
import { PriceInput } from './PriceInput';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { InstallerRemoteAndSheetHub } from './InstallerRemoteAndSheetHub';
import { CollapsibleReportSummary, FeedbackDialog } from './ui';
import {
  getRequisitionPresets,
  learnRequisitionItems,
  RequisitionPreset,
} from '../utils/requisitionPresets';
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

interface InstallationManagementViewProps {
  foundationData: FoundationDataResponse;
  onRefresh: () => void;
}

export const InstallationManagementView: React.FC<InstallationManagementViewProps> = ({
  foundationData,
  onRefresh,
}) => {
  const displayCurrency = getDisplayCurrencyMode(foundationData.settings);
  const currLabel = getCurrencyLabel(displayCurrency);
  const parties = foundationData.parties || [];
  const salesInvoices = foundationData.salesInvoices || [];

  const [localJobs, setLocalJobs] = useState<InstallationJobRecord[]>(foundationData.installationJobs || []);
  const [quickMasterType, setQuickMasterType] = useState<QuickMasterType | null>(null);
  const [quickMasterRole, setQuickMasterRole] = useState<'CUSTOMER' | 'SUPPLIER' | 'INSTALLER' | 'OTHER'>('CUSTOMER');

  const fetchJobsDirect = async () => {
    try {
      const res = await fetch('/api/installation/jobs');
      const data = await res.json();
      if (data.ok && Array.isArray(data.jobs)) {
        setLocalJobs(data.jobs);
      }
    } catch {
      // transient
    }
  };

  React.useEffect(() => {
    if (Array.isArray(foundationData.installationJobs)) {
      setLocalJobs(foundationData.installationJobs);
    }
  }, [foundationData.installationJobs]);

  // Stage 11: Module Tab State
  const [activeModuleTab, setActiveModuleTab] = useState<'PROJECTS' | 'REQUISITIONS' | 'PROFITABILITY' | 'SERVICES' | 'REMOTE_SYNC'>('PROJECTS');
  const [projects, setProjects] = useState<ProjectRecord[]>(foundationData.projects || []);
  const [requisitions, setRequisitions] = useState<ProjectMaterialRequisitionRecord[]>(foundationData.projectRequisitions || []);
  const [selectedProfitability, setSelectedProfitability] = useState<ProjectProfitabilityDetail | null>(null);
  const [installerFilterId, setInstallerFilterId] = useState<string>('ALL');

  // Stage 11 Modals
  const [isCreateProjectOpen, setIsCreateProjectOpen] = useState(false);
  const [isCreateReqOpen, setIsCreateReqOpen] = useState(false);
  const [selectedReqForAction, setSelectedReqForAction] = useState<{ req: ProjectMaterialRequisitionRecord; type: 'APPROVE' | 'ISSUE' | 'CONSUME' | 'RETURN' } | null>(null);

  // Pricing & Final Invoice Modal State
  const [selectedReqForPricing, setSelectedReqForPricing] = useState<ProjectMaterialRequisitionRecord | null>(null);
  const [pricingItems, setPricingItems] = useState<
    Array<{
      itemId?: number | null;
      itemNameFa: string;
      quantity: number;
      unitFa: string;
      unitPriceIrr: number;
    }>
  >([]);
  const [isSubmittingPricing, setIsSubmittingPricing] = useState(false);

  // Delete States
  const [deleteTarget, setDeleteTarget] = useState<{
    type: 'PROJECT' | 'JOB';
    title: string;
    message: string;
    details: string;
    id: number;
  } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // New Project Form State
  const [newPrjForm, setNewPrjForm] = useState({
    titleFa: '',
    customerId: parties.find((p) => p.roles?.includes('CUSTOMER') || p.primaryType === 'CUSTOMER')?.id || parties[0]?.id || 1,
    installerId: '',
    salesInvoiceId: '',
    contractAmountIrr: 450000000,
    locationAddressFa: '',
    startDateJalali: getTodayJalali(),
    targetCompletionDateJalali: '1405/03/15',
    notesFa: '',
  });

  // Manager Dynamic Requisition Checklist State
  const [managerReqProjectId, setManagerReqProjectId] = useState<number>(projects[0]?.id || 1);
  const [editingRequisitionId, setEditingRequisitionId] = useState<number | null>(null);
  const [managerChecklistItems, setManagerChecklistItems] = useState<
    Array<{ id: string; itemId?: number | null; itemNameFa: string; requestedQty: number; unitFa: string; notesFa?: string }>
  >([
    { id: '1', itemId: null, itemNameFa: 'کابل شبکه Cat6 SFTP', requestedQty: 50, unitFa: 'متر', notesFa: '' },
    { id: '2', itemId: null, itemNameFa: 'دوربین ۴ مگاپیکسل دید در شب', requestedQty: 4, unitFa: 'عدد', notesFa: '' },
  ]);
  const [managerReqNotes, setManagerReqNotes] = useState<string>('');
  const [isSubmittingManagerReq, setIsSubmittingManagerReq] = useState<boolean>(false);
  const [managerQuickPresets, setManagerQuickPresets] = useState<RequisitionPreset[]>(() => getRequisitionPresets());

  // Approval Modal State
  const [approvalItems, setApprovalItems] = useState<
    Array<{ id: string; itemNameFa: string; requestedQty: number; approvedQty: number; unitFa: string; notesFa?: string }>
  >([]);
  const [isSubmittingApproval, setIsSubmittingApproval] = useState<boolean>(false);

  // Active User & Installer Role Check
  const activeUser = foundationData.activeUser;
  const isInstallerUser = Boolean(
    activeUser.installerPartyId ||
    activeUser.jobTitle?.includes('نصاب') ||
    activeUser.assignedRoles?.includes('INSTALLER')
  );

  // Visit Report Modals & Reassign State
  const [selectedVisitReportPrj, setSelectedVisitReportPrj] = useState<ProjectRecord | null>(null);
  const [visitDateJalali, setVisitDateJalali] = useState('1405/01/25');
  const [visitNotesFa, setVisitNotesFa] = useState('');
  const [visitProjectStatus, setVisitProjectStatus] = useState<'DRAFT' | 'APPROVED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED'>('IN_PROGRESS');

  const [reviewReportPrj, setReviewReportPrj] = useState<ProjectRecord | null>(null);
  const [reviewNotesFa, setReviewNotesFa] = useState('');

  const [reassignPrj, setReassignPrj] = useState<ProjectRecord | null>(null);
  const [reassignInstallerId, setReassignInstallerId] = useState<string>('');

  const fetchProjects = async () => {
    try {
      const url = installerFilterId !== 'ALL' ? `/api/projects?installerId=${installerFilterId}` : '/api/projects';
      const res = await fetch(url);
      const data = await res.json();
      if (data.ok && Array.isArray(data.projects)) {
        setProjects(data.projects);
      }
    } catch {
      // transient
    }
  };

  const fetchRequisitions = async () => {
    try {
      const url = installerFilterId !== 'ALL' ? `/api/projects/requisitions?installerId=${installerFilterId}` : '/api/projects/requisitions';
      const res = await fetch(url);
      const data = await res.json();
      if (data.ok && Array.isArray(data.requisitions)) {
        setRequisitions(data.requisitions);
      }
    } catch {
      // transient
    }
  };

  const loadProjectProfitability = async (prjId: number) => {
    try {
      const res = await fetch(`/api/projects/${prjId}/profitability`);
      const data = await res.json();
      if (data.ok && data.detail) {
        setSelectedProfitability(data.detail);
      }
    } catch {
      // transient
    }
  };

  useEffect(() => {
    fetchProjects();
    fetchRequisitions();
  }, [installerFilterId]);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // New Job Modal State
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [titleFa, setTitleFa] = useState('');
  const [customerId, setCustomerId] = useState<number>(
    parties.find((p) => p.roles?.includes('CUSTOMER') || p.primaryType === 'CUSTOMER')?.id || parties[0]?.id || 1
  );
  const [salesInvoiceId, setSalesInvoiceId] = useState<string>('');
  const [installerId, setInstallerId] = useState<string>('');
  const [locationAddressFa, setLocationAddressFa] = useState('');
  const [scheduledDateJalali, setScheduledDateJalali] = useState(() => getTodayJalali());
  const [notesFa, setNotesFa] = useState('');
  const [newJobItems, setNewJobItems] = useState<EditableServiceItemRow[]>([
    { itemId: 0, itemTitleFa: '', quantity: 1, unitFa: 'مورد', unitPriceIrr: 0 },
  ]);
  const [saveNewJobTemplate, setSaveNewJobTemplate] = useState(false);
  const [newJobTemplateName, setNewJobTemplateName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Edit & Merge Installation Jobs State
  const [selectedJobIds, setSelectedJobIds] = useState<number[]>([]);
  const [editingJob, setEditingJob] = useState<InstallationJobRecord | null>(null);
  const [editJobForm, setEditJobForm] = useState<{
    titleFa: string;
    customerId: number;
    installerId: string;
    serviceFeeIrr: number;
    additionalExpensesIrr: number;
    locationAddressFa: string;
    scheduledDateJalali: string;
    status: InstallationJobStatus;
    notesFa: string;
    items: EditableServiceItemRow[];
  }>({
    titleFa: '',
    customerId: 1,
    installerId: '',
    serviceFeeIrr: 0,
    additionalExpensesIrr: 0,
    locationAddressFa: '',
    scheduledDateJalali: getTodayJalali(),
    status: 'PENDING_ASSIGNMENT',
    notesFa: '',
    items: [],
  });
  const [saveEditJobTemplate, setSaveEditJobTemplate] = useState(false);
  const [editJobTemplateName, setEditJobTemplateName] = useState('');

  // Status Change / Assign Modal State
  const [selectedJob, setSelectedJob] = useState<InstallationJobRecord | null>(null);
  const [updateStatus, setUpdateStatus] = useState<InstallationJobStatus>('COMPLETED');
  const [updateInstallerId, setUpdateInstallerId] = useState<string>('');
  const [updatePaidAmountIrr, setUpdatePaidAmountIrr] = useState<number>(0);
  const [updateCompletedDate, setUpdateCompletedDate] = useState(() => getTodayJalali());
  const [updateNotes, setUpdateNotes] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);

  // Print Job Sheet Modal State
  const [printJob, setPrintJob] = useState<InstallationJobRecord | null>(null);

  // Filtered List
  const filteredJobs = useMemo(() => {
    const q = (searchQuery || '').trim().toLowerCase();
    return localJobs.filter((j) => {
      const matchesSearch =
        !q ||
        (j.jobCode || '').toLowerCase().includes(q) ||
        (j.titleFa || '').toLowerCase().includes(q) ||
        (j.customerTitleFa || '').toLowerCase().includes(q) ||
        ((j.installerTitleFa || '').toLowerCase().includes(q)) ||
        ((j.locationAddressFa || '').toLowerCase().includes(q));

      const matchesStatus = statusFilter === 'ALL' || j.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [localJobs, searchQuery, statusFilter]);

  // Installers List
  const installers = useMemo(() => {
    const list = parties.filter((p) => p.roles?.includes('INSTALLER') || p.primaryType === 'INSTALLER');
    return list.length > 0 ? list : parties;
  }, [parties]);

  // Customers List
  const customers = useMemo(() => {
    return parties.filter((p) => p.roles?.includes('CUSTOMER') || p.primaryType === 'CUSTOMER');
  }, [parties]);

  // Summary Metrics
  const metrics = useMemo(() => {
    const totalCount = localJobs.length;
    const pendingCount = localJobs.filter((j) => j.status === 'PENDING_ASSIGNMENT').length;
    const inProgressCount = localJobs.filter((j) => j.status === 'IN_PROGRESS' || j.status === 'ASSIGNED').length;
    const completedCount = localJobs.filter((j) => j.status === 'COMPLETED').length;
    const totalValue = localJobs.reduce((sum, j) => sum + j.totalCostIrr, 0);
    const totalCollected = localJobs.reduce((sum, j) => sum + j.paidAmountIrr, 0);

    return {
      totalCount,
      pendingCount,
      inProgressCount,
      completedCount,
      totalValue,
      totalCollected,
    };
  }, [localJobs]);

  const handleCreateProjectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPrjForm.titleFa.trim()) {
      setFeedback({ type: 'error', message: 'عنوان پروژه الزامی است.' });
      return;
    }
    try {
      const res = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...newPrjForm,
          installerId: newPrjForm.installerId ? Number(newPrjForm.installerId) : undefined,
          salesInvoiceId: newPrjForm.salesInvoiceId ? Number(newPrjForm.salesInvoiceId) : undefined,
          contractAmountIrr: Number(newPrjForm.contractAmountIrr) || 0,
        }),
      });
      const data = await res.json();
      if (data.ok) {
        setFeedback({ type: 'success', message: data.messageFa });
        setIsCreateProjectOpen(false);
        setNewPrjForm({
          titleFa: '',
          customerId: parties[0]?.id || 1,
          installerId: '',
          salesInvoiceId: '',
          contractAmountIrr: 450000000,
          locationAddressFa: '',
          startDateJalali: '1405/01/25',
          targetCompletionDateJalali: '1405/03/15',
          notesFa: '',
        });
        await fetchProjects();
        await onRefresh();
      } else {
        setFeedback({ type: 'error', message: data.messageFa || 'خطا در ثبت پروژه' });
      }
    } catch {
      setFeedback({ type: 'error', message: 'خطا در ارتباط با سرور' });
    }
  };

  const handleOpenManagerReqModal = (projectId: number, existingReq?: ProjectMaterialRequisitionRecord | null) => {
    setManagerReqProjectId(projectId);
    setManagerQuickPresets(getRequisitionPresets());

    const existing = existingReq || requisitions.find((r) => r.projectId === projectId && r.status !== 'PRICED_AND_INVOICED');
    if (existing) {
      setEditingRequisitionId(existing.id);
      setManagerReqNotes(existing.notesFa || '');
      if (Array.isArray(existing.items) && existing.items.length > 0) {
        setManagerChecklistItems(
          existing.items.map((i, idx) => ({
            id: i.id || String(idx + 1),
            itemId: i.itemId || null,
            itemNameFa: i.itemNameFa,
            requestedQty: i.requestedQty,
            unitFa: i.unitFa || 'عدد',
            notesFa: i.notesFa || '',
          }))
        );
      } else {
        setManagerChecklistItems([
          {
            id: '1',
            itemId: existing.itemId || null,
            itemNameFa: existing.itemTitleFa || 'کالای درخواستی',
            requestedQty: existing.requestedQty || 1,
            unitFa: 'عدد',
            notesFa: existing.notesFa || '',
          },
        ]);
      }
    } else {
      setEditingRequisitionId(null);
      setManagerReqNotes('');
      setManagerChecklistItems([
        { id: '1', itemId: null, itemNameFa: 'کابل شبکه Cat6 SFTP', requestedQty: 50, unitFa: 'متر', notesFa: '' },
        { id: '2', itemId: null, itemNameFa: 'دوربین ۴ مگاپیکسل دید در شب', requestedQty: 4, unitFa: 'عدد', notesFa: '' },
      ]);
    }
    setIsCreateReqOpen(true);
  };

  const handleAddManagerChecklistItemRow = () => {
    setManagerChecklistItems((prev) => [
      ...prev,
      {
        id: `row-${Date.now()}-${prev.length}`,
        itemId: null,
        itemNameFa: '',
        requestedQty: 1,
        unitFa: 'عدد',
        notesFa: '',
      },
    ]);
  };

  const handleRemoveManagerChecklistItemRow = (id: string) => {
    if (managerChecklistItems.length <= 1) return;
    setManagerChecklistItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleUpdateManagerChecklistItem = (
    id: string,
    field: 'itemNameFa' | 'requestedQty' | 'unitFa' | 'notesFa',
    val: any
  ) => {
    setManagerChecklistItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: val } : item))
    );
  };

  const handleAddManagerQuickPreset = (itemNameFa: string, defaultQty: number = 1, unitFa: string = 'عدد') => {
    setManagerChecklistItems((prev) => [
      ...prev,
      {
        id: `line-${Date.now()}-${prev.length}`,
        itemId: null,
        itemNameFa,
        requestedQty: defaultQty,
        unitFa,
        notesFa: '',
      },
    ]);
  };

  const handleSubmitManagerRequisition = async (e: React.FormEvent) => {
    e.preventDefault();
    const validItems = managerChecklistItems.filter((i) => i.itemNameFa.trim() !== '' && i.requestedQty > 0);
    if (validItems.length === 0) {
      setFeedback({ type: 'error', message: 'لطفاً حداقل یک ردیف کالا با نام و تعداد معتبر وارد نمایید.' });
      return;
    }

    try {
      setIsSubmittingManagerReq(true);
      // Automatically learn new items for future projects
      const updatedPresets = learnRequisitionItems(validItems);
      setManagerQuickPresets(updatedPresets);

      let res;
      if (editingRequisitionId) {
        res = await fetch(`/api/projects/requisitions/${editingRequisitionId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            items: validItems,
            notesFa: managerReqNotes.trim(),
          }),
        });
      } else {
        res = await fetch(`/api/projects/${managerReqProjectId}/requisitions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            items: validItems,
            notesFa: managerReqNotes.trim(),
          }),
        });
      }

      const data = await res.json();
      if (data.ok) {
        setFeedback({
          type: 'success',
          message: data.messageFa || (editingRequisitionId ? 'اصلاحیه درخواست کالا با موفقیت ذخیره گردید.' : 'چک‌لیست درخواست کالا با موفقیت ثبت شد.'),
        });
        setIsCreateReqOpen(false);
        setEditingRequisitionId(null);
        await fetchRequisitions();
        await fetchProjects();
        await onRefresh();
      } else {
        setFeedback({ type: 'error', message: data.messageFa || 'خطا در ثبت/اصلاح درخواست کالا' });
      }
    } catch {
      setFeedback({ type: 'error', message: 'خطا در ارتباط با سرور' });
    } finally {
      setIsSubmittingManagerReq(false);
    }
  };

  const handleOpenApproveModal = (req: ProjectMaterialRequisitionRecord) => {
    setSelectedReqForAction({ req, type: 'APPROVE' });
    if (Array.isArray(req.items) && req.items.length > 0) {
      setApprovalItems(
        req.items.map((i, idx) => ({
          id: i.id || String(idx + 1),
          itemNameFa: i.itemNameFa,
          requestedQty: i.requestedQty,
          approvedQty: i.approvedQty !== undefined ? i.approvedQty : i.requestedQty,
          unitFa: i.unitFa || 'عدد',
          notesFa: i.notesFa || '',
        }))
      );
    } else {
      setApprovalItems([
        {
          id: '1',
          itemNameFa: req.itemTitleFa || 'کالای درخواستی',
          requestedQty: req.requestedQty || 1,
          approvedQty: req.approvedQty || req.requestedQty || 1,
          unitFa: 'عدد',
          notesFa: req.notesFa || '',
        },
      ]);
    }
  };

  const handleApproveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReqForAction || selectedReqForAction.type !== 'APPROVE') return;
    const req = selectedReqForAction.req;

    try {
      setIsSubmittingApproval(true);
      const totalApproved = approvalItems.reduce((sum, item) => sum + (Number(item.approvedQty) || 0), 0);

      const res = await fetch(`/api/projects/requisitions/${req.id}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          approvedQty: totalApproved,
          items: approvalItems,
        }),
      });

      const data = await res.json();
      if (data.ok) {
        setFeedback({
          type: 'success',
          message: data.messageFa || `درخواست ${req.requestCode} با موفقیت تصویب و برای نصاب ارسال شد. وضعیت به «تأیید مدیر» تغییر یافت.`,
        });
        setSelectedReqForAction(null);
        await fetchRequisitions();
        await fetchProjects();
        await onRefresh();
      } else {
        setFeedback({ type: 'error', message: data.messageFa || 'خطا در تأیید درخواست کالا' });
      }
    } catch {
      setFeedback({ type: 'error', message: 'خطا در ارتباط با سرور' });
    } finally {
      setIsSubmittingApproval(false);
    }
  };

  const handleOpenPricingModal = (req: ProjectMaterialRequisitionRecord) => {
    setSelectedReqForPricing(req);
    if (Array.isArray(req.items) && req.items.length > 0) {
      setPricingItems(
        req.items.map((i) => ({
          itemId: i.itemId || null,
          itemNameFa: i.itemNameFa || req.itemTitleFa || 'کالا',
          quantity: i.actualConsumedQty ?? i.requestedQty,
          unitFa: i.unitFa || 'عدد',
          unitPriceIrr: 0,
        }))
      );
    } else {
      setPricingItems([
        {
          itemId: req.itemId || null,
          itemNameFa: req.itemTitleFa || 'کالا',
          quantity: req.consumedQty || req.requestedQty || 1,
          unitFa: 'عدد',
          unitPriceIrr: 0,
        },
      ]);
    }
  };

  const handlePriceAndInvoiceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReqForPricing) return;

    try {
      setIsSubmittingPricing(true);
      const res = await fetch(`/api/projects/requisitions/${selectedReqForPricing.id}/price-and-invoice`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: pricingItems.map((pi) => ({
            itemId: pi.itemId || undefined,
            itemTitleFa: pi.itemNameFa,
            quantity: pi.quantity,
            unitFa: pi.unitFa,
            unitPriceIrr: Number(pi.unitPriceIrr) || 0,
          })),
        }),
      });

      const data = await res.json();
      if (data.ok) {
        setFeedback({
          type: 'success',
          message: data.messageFa || 'فاکتور فروش با موفقیت صادر و پروژه به حالت تکمیل نهایی تغییر یافت.',
        });
        setSelectedReqForPricing(null);
        await fetchRequisitions();
        await fetchProjects();
        await onRefresh();
      } else {
        setFeedback({ type: 'error', message: data.messageFa || 'خطا در قیمت‌گذاری و صدور فاکتور' });
      }
    } catch {
      setFeedback({ type: 'error', message: 'خطا در ارتباط با سرور' });
    } finally {
      setIsSubmittingPricing(false);
    }
  };

  const handleSubmitVisitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVisitReportPrj) return;
    try {
      const res = await fetch(`/api/projects/${selectedVisitReportPrj.id}/visit-report`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          visitDateJalali,
          notesFa: visitNotesFa,
          updatedProjectStatus: visitProjectStatus,
        }),
      });
      const data = await res.json();
      if (data.ok) {
        setFeedback({ type: 'success', message: data.messageFa });
        setSelectedVisitReportPrj(null);
        setVisitNotesFa('');
        await fetchProjects();
        await onRefresh();
      } else {
        setFeedback({ type: 'error', message: data.messageFa || 'خطا در ثبت گزارش بازدید' });
      }
    } catch {
      setFeedback({ type: 'error', message: 'خطا در برقراری ارتباط با سرور' });
    }
  };

  const handleReviewVisitReport = async (approved: boolean) => {
    if (!reviewReportPrj) return;
    try {
      const res = await fetch(`/api/projects/${reviewReportPrj.id}/review-visit-report`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ approved, reviewNotesFa }),
      });
      const data = await res.json();
      if (data.ok) {
        setFeedback({ type: 'success', message: data.messageFa });
        setReviewReportPrj(null);
        setReviewNotesFa('');
        await fetchProjects();
        await onRefresh();
      } else {
        setFeedback({ type: 'error', message: data.messageFa || 'خطا در بررسی گزارش بازدید' });
      }
    } catch {
      setFeedback({ type: 'error', message: 'خطا در برقراری ارتباط با سرور' });
    }
  };

  const handleReassignInstaller = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reassignPrj) return;
    try {
      const res = await fetch(`/api/projects/${reassignPrj.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          installerId: reassignInstallerId ? Number(reassignInstallerId) : null,
        }),
      });
      const data = await res.json();
      if (data.ok) {
        setFeedback({ type: 'success', message: data.messageFa });
        setReassignPrj(null);
        await fetchProjects();
        await onRefresh();
      } else {
        setFeedback({ type: 'error', message: data.messageFa || 'خطا در تغییر نصاب' });
      }
    } catch {
      setFeedback({ type: 'error', message: 'خطا در برقراری ارتباط با سرور' });
    }
  };

  const handleCreateJob = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!titleFa.trim()) {
      setFeedback({ type: 'error', message: 'لطفاً عنوان خدمت نصب را وارد کنید.' });
      return;
    }
    if (!locationAddressFa.trim()) {
      setFeedback({ type: 'error', message: 'لطفاً آدرس دقیق محل نصب را وارد کنید.' });
      return;
    }

    setIsSubmitting(true);
    setFeedback(null);

    try {
      const formattedItems = newJobItems
        .filter((it) => it.itemTitleFa.trim().length > 0)
        .map((it) => {
          const qty = Math.max(0.01, Number(it.quantity) || 1);
          const unitPrice = Math.max(0, Number(it.unitPriceIrr) || 0);
          return {
            itemId: it.itemId || 0,
            itemTitleFa: it.itemTitleFa.trim(),
            quantity: qty,
            unitFa: it.unitFa || 'مورد',
            unitPriceIrr: unitPrice,
            totalPriceIrr: qty * unitPrice,
          };
        });

      if (formattedItems.length === 0) {
        setFeedback({ type: 'error', message: 'لطفاً حداقل یک ردیف هزینه نصب یا تجهیزات متفرقه وارد کنید.' });
        setIsSubmitting(false);
        return;
      }

      const res = await fetch('/api/installation/jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          titleFa: titleFa.trim(),
          customerId,
          salesInvoiceId: salesInvoiceId ? Number(salesInvoiceId) : undefined,
          installerId: installerId ? Number(installerId) : undefined,
          locationAddressFa: locationAddressFa.trim(),
          scheduledDateJalali,
          notesFa: notesFa.trim() || undefined,
          items: formattedItems,
        }),
      });

      const json = await res.json();
      if (json.ok) {
        if (saveNewJobTemplate && formattedItems.length > 0) {
          await fetch('/api/services/item-templates', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              titleFa: (newJobTemplateName || titleFa).trim() || `الگوی ${json.job?.jobCode || 'خدمات'}`,
              items: formattedItems,
            }),
          }).catch(() => {});
        }
        setFeedback({
          type: 'success',
          message:
            json.messageFa ||
            (salesInvoiceId
              ? 'پرونده خدمات ثبت شد و اقلام به فاکتور فروش اصلی و حساب نصاب اضافه گردید.'
              : 'پرونده خدمات نصب با موفقیت ثبت و مبلغ به حساب نصاب منظور گردید.'),
        });
        setIsCreateModalOpen(false);
        setTitleFa('');
        setLocationAddressFa('');
        setNotesFa('');
        setSalesInvoiceId('');
        setNewJobItems([{ itemId: 0, itemTitleFa: '', quantity: 1, unitFa: 'مورد', unitPriceIrr: 0 }]);
        setSaveNewJobTemplate(false);
        setNewJobTemplateName('');
        if (json.job) {
          setLocalJobs((prev) => [json.job, ...prev.filter((j) => j.id !== json.job.id)]);
        }
        onRefresh();
        fetchJobsDirect();
      } else {
        setFeedback({ type: 'error', message: json.messageFa || 'خطا در ثبت پرونده نصب.' });
      }
    } catch {
      setFeedback({ type: 'error', message: 'ارتباط با سرور برقرار نشد.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateJobStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedJob) return;

    setIsUpdating(true);
    setFeedback(null);

    try {
      const res = await fetch(`/api/installation/jobs/${selectedJob.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: updateStatus,
          installerId: updateInstallerId ? Number(updateInstallerId) : undefined,
          paidAmountIrr: Number(updatePaidAmountIrr) || 0,
          completedDateJalali: updateCompletedDate,
          notesFa: updateNotes.trim() || undefined,
        }),
      });

      const json = await res.json();
      if (json.ok) {
        setFeedback({ type: 'success', message: json.messageFa || 'وضعیت سفارش نصب با موفقیت به‌روزرسانی شد.' });
        setSelectedJob(null);
        if (json.job) {
          setLocalJobs((prev) => prev.map((j) => (j.id === json.job.id ? json.job : j)));
        }
        onRefresh();
        fetchJobsDirect();
      } else {
        setFeedback({ type: 'error', message: json.messageFa || 'خطا در به‌روزرسانی وضعیت.' });
      }
    } catch {
      setFeedback({ type: 'error', message: 'خطا در شبکه یا سرور.' });
    } finally {
      setIsUpdating(false);
    }
  };

  const handleOpenEditJob = (job: InstallationJobRecord) => {
    setEditingJob(job);
    setEditJobForm({
      titleFa: job.titleFa,
      customerId: job.customerId,
      installerId: job.installerId ? String(job.installerId) : '',
      serviceFeeIrr: job.serviceFeeIrr,
      additionalExpensesIrr: job.additionalExpensesIrr,
      locationAddressFa: job.locationAddressFa,
      scheduledDateJalali: normalizeJalaliDateString(job.scheduledDateJalali, getTodayJalali()),
      status: job.status,
      notesFa: job.notesFa || '',
      items: (job.items || []).map((it) => ({
        itemId: Number(it.itemId) || 0,
        itemTitleFa: it.itemTitleFa,
        quantity: Number(it.quantity) || 1,
        unitFa: it.unitFa || 'عدد',
        unitPriceIrr: Number(it.unitPriceIrr) || 0,
      })),
    });
    setSaveEditJobTemplate(false);
    setEditJobTemplateName('');
  };

  const localJobsRef = useRef<InstallationJobRecord[]>(localJobs);
  localJobsRef.current = localJobs;
  const foundationJobsRef = useRef<InstallationJobRecord[]>(foundationData.installationJobs || []);
  foundationJobsRef.current = foundationData.installationJobs || [];
  const handleOpenEditJobRef = useRef(handleOpenEditJob);
  handleOpenEditJobRef.current = handleOpenEditJob;

  useEffect(() => {
    const applyOpenEdit = (detail: any) => {
      if (detail?.target !== 'INSTALLATION_JOB') return;
      const sourceList = localJobsRef.current.length > 0 ? localJobsRef.current : foundationJobsRef.current;
      const target = sourceList.find(
        (j) =>
          (detail.id && j.id === Number(detail.id)) ||
          (detail.jobCode && j.jobCode === detail.jobCode)
      );
      if (target) {
        handleOpenEditJobRef.current(target);
      }
    };
    const pendingOpenEdit = (window as any).__mehreganPendingOpenEdit;
    if (pendingOpenEdit?.target === 'INSTALLATION_JOB') {
      delete (window as any).__mehreganPendingOpenEdit;
      applyOpenEdit(pendingOpenEdit);
    }
    const openEditListener = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail?.target === 'INSTALLATION_JOB') {
        if ((window as any).__mehreganPendingOpenEdit) delete (window as any).__mehreganPendingOpenEdit;
        applyOpenEdit(detail);
      }
    };
    window.addEventListener('mehregan:open-edit-doc', openEditListener);
    return () => window.removeEventListener('mehregan:open-edit-doc', openEditListener);
  }, []);

  const handleSaveEditJob = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingJob) return;
    setIsUpdating(true);
    setFeedback(null);
    try {
      const formattedItems = editJobForm.items
        .filter((it) => it.itemTitleFa.trim().length > 0)
        .map((it) => {
          const qty = Math.max(0.01, Number(it.quantity) || 1);
          const unitPrice = Math.max(0, Number(it.unitPriceIrr) || 0);
          return {
            itemId: it.itemId || 0,
            itemTitleFa: it.itemTitleFa.trim(),
            quantity: qty,
            unitFa: it.unitFa || 'عدد',
            unitPriceIrr: unitPrice,
            totalPriceIrr: qty * unitPrice,
          };
        });

      const res = await fetch(`/api/installation/jobs/${editingJob.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          titleFa: editJobForm.titleFa,
          customerId: editJobForm.customerId,
          installerId: editJobForm.installerId ? Number(editJobForm.installerId) : null,
          serviceFeeIrr: editJobForm.serviceFeeIrr,
          additionalExpensesIrr: editJobForm.additionalExpensesIrr,
          locationAddressFa: editJobForm.locationAddressFa,
          scheduledDateJalali: editJobForm.scheduledDateJalali,
          status: editJobForm.status,
          notesFa: editJobForm.notesFa,
          items: formattedItems,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.messageFa || 'خطا در ویرایش سفارش خدمات.');
      }

      if (saveEditJobTemplate && formattedItems.length > 0) {
        await fetch('/api/services/item-templates', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            titleFa: (editJobTemplateName || editJobForm.titleFa).trim() || `الگوی ${editingJob.jobCode}`,
            items: formattedItems,
          }),
        }).catch(() => {});
      }

      setFeedback({ type: 'success', message: json.messageFa || 'سفارش خدمات با موفقیت ویرایش شد.' });
      setEditingJob(null);
      if (json.job) {
        setLocalJobs((prev) => prev.map((j) => (j.id === json.job.id ? json.job : j)));
      }
      onRefresh();
      fetchJobsDirect();
    } catch (err: unknown) {
      setFeedback({ type: 'error', message: err instanceof Error ? err.message : 'خطا در ویرایش سفارش خدمات.' });
    } finally {
      setIsUpdating(false);
    }
  };

  const handleMergeSelectedJobsToInvoice = async (jobIdsToMerge?: number[]) => {
    const ids = jobIdsToMerge || selectedJobIds;
    if (ids.length === 0) {
      setFeedback({ type: 'error', message: 'لطفاً حداقل یک سفارش خدمات را انتخاب کنید.' });
      return;
    }
    setIsUpdating(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/installation/jobs/merge-invoice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobIds: ids }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.messageFa || 'خطا در ادغام و صدور فاکتور فروش.');
      }
      setFeedback({
        type: 'success',
        message: json.messageFa || `فاکتور فروش شماره ${json.salesInvoice?.invoiceNumber} با موفقیت صادر شد.`,
      });
      setSelectedJobIds([]);
      onRefresh();
      fetchJobsDirect();
    } catch (err: unknown) {
      setFeedback({ type: 'error', message: err instanceof Error ? err.message : 'خطا در ادغام و صدور فاکتور.' });
    } finally {
      setIsUpdating(false);
    }
  };

  const handleDeleteProject = (prj: ProjectRecord) => {
    setDeleteError(null);
    setDeleteTarget({
      type: 'PROJECT',
      title: 'تایید حذف پروژه CCTV',
      message: `آیا از حذف کامل پروژه «${prj.titleFa}» با کد ${prj.projectCode} اطمینان دارید؟`,
      details: `عنوان: ${prj.titleFa}\nمشتری: ${prj.customerTitleFa || '-'}\nمبلغ قرارداد: ${formatIrrDisplay(prj.contractAmountIrr, displayCurrency)}`,
      id: prj.id,
    });
  };

  const handleDeleteJob = (job: InstallationJobRecord) => {
    setDeleteError(null);
    setDeleteTarget({
      type: 'JOB',
      title: 'تایید حذف سفارش نصب',
      message: `آیا از حذف سفارش نصب «${job.jobCode}» اطمینان دارید؟`,
      details: `کد سفارش: ${job.jobCode}\nعنوان: ${job.titleFa}`,
      id: job.id,
    });
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      const url =
        deleteTarget.type === 'PROJECT'
          ? `/api/projects/${deleteTarget.id}`
          : `/api/installation/jobs/${deleteTarget.id}`;
      const res = await fetch(url, { method: 'DELETE' });
      const data = await res.json();
      if (data.ok) {
        setFeedback({ type: 'success', message: data.messageFa || 'حذف با موفقیت انجام گردید.' });
        setDeleteTarget(null);
        setDeleteError(null);
        onRefresh();
        if (deleteTarget.type === 'PROJECT') {
          fetchProjects();
        } else {
          fetchJobsDirect();
        }
      } else {
        const msg = data.messageFa || 'امکان حذف وجود ندارد.';
        setDeleteError(msg);
        setFeedback({ type: 'error', message: msg });
      }
    } catch {
      const msg = 'خطا در ارتباط با سرور هنگام حذف.';
      setDeleteError(msg);
      setFeedback({ type: 'error', message: msg });
    } finally {
      setIsDeleting(false);
    }
  };

  const getStatusBadge = (status: InstallationJobStatus) => {
    switch (status) {
      case 'PENDING_ASSIGNMENT':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-200">
            <Clock className="h-3 w-3 text-amber-600" />
            در انتظار تخصیص نصاب
          </span>
        );
      case 'ASSIGNED':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-100 text-blue-800 border border-blue-200">
            <UserCheck className="h-3 w-3 text-blue-600" />
            تخصیص‌یافته به نصاب
          </span>
        );
      case 'IN_PROGRESS':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-indigo-100 text-indigo-800 border border-indigo-200">
            <Wrench className="h-3 w-3 text-indigo-600" />
            در حال اجرا در محل
          </span>
        );
      case 'COMPLETED':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
            <CheckCircle className="h-3 w-3 text-emerald-600" />
            تکمیل و تحویل نهایی
          </span>
        );
      case 'CANCELLED':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-100 text-rose-800 border border-rose-200">
            <XCircle className="h-3 w-3 text-rose-600" />
            لغو شده
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <div className="space-y-6 text-slate-900 dark:text-slate-100">
      {/* Header Banner */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 text-slate-900 dark:text-slate-100 font-black text-lg">
            <div className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 border border-indigo-200/60 dark:border-indigo-800/50">
              <Wrench className="h-5 w-5" />
            </div>
            <span>مدیریت خدمات نصب، راه‌اندازی و پروژه‌های فنی</span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
            پیگیری پرونده‌های نصب دوربین و شبکه، تخصیص نصاب مسئول، ثبت اجرت و هزینه‌های جانبی و تحویل نهایی به مشتری
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsCreateModalOpen(true)}
          className="btn-primary-theme inline-flex items-center gap-2 text-white px-4 py-2.5 rounded-xl text-xs font-black shadow-md transition-all border-0 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>ثبت سفارش خدمات نصب جدید</span>
        </button>
      </div>

      {/* Feedback Banner */}
      <FeedbackDialog feedback={feedback} onClose={() => setFeedback(null)} />

      {/* Installer User Restricted Access Notice */}
      {isInstallerUser && (
        <div className="bg-cyan-50 dark:bg-cyan-950/40 border border-cyan-300 dark:border-cyan-800 rounded-2xl p-3.5 flex items-center justify-between text-xs text-cyan-950 dark:text-cyan-200 shadow-xs">
          <div className="flex items-center gap-2 font-bold">
            <UserCheck className="h-4 w-4 text-cyan-700 dark:text-cyan-400 shrink-0" />
            <span>
              کارتابل اختصاصی نصاب: هم‌اکنون با حساب کاربر <strong>{activeUser.fullName}</strong> متصل هستید.
              فقط پروژه‌های اختصاص‌یافته به شما قابل مشاهده است و اطلاعات مالی/قیمت‌های خرید مسدود می‌باشد.
            </span>
          </div>
        </div>
      )}

      {/* Module Sub-Tab Navigation Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-2 shadow-xs flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 overflow-x-auto scrollbar-none">
          <button
            type="button"
            onClick={() => setActiveModuleTab('PROJECTS')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer ${
              activeModuleTab === 'PROJECTS'
                ? 'btn-primary-theme shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <FolderKanban className="h-4 w-4" />
            <span>کارتابل پروژه‌ها</span>
            <span
              className={`px-1.5 py-0.5 text-[10px] rounded-md font-mono ${
                activeModuleTab === 'PROJECTS'
                  ? 'bg-white/20 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
              }`}
            >
              {projects.length.toLocaleString('fa-IR')}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveModuleTab('REQUISITIONS')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer ${
              activeModuleTab === 'REQUISITIONS'
                ? 'btn-primary-theme shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Box className="h-4 w-4" />
            <span>حواله‌ها و درخواست‌های کالا</span>
            <span
              className={`px-1.5 py-0.5 text-[10px] rounded-md font-mono ${
                activeModuleTab === 'REQUISITIONS'
                  ? 'bg-white/20 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
              }`}
            >
              {requisitions.length.toLocaleString('fa-IR')}
            </span>
          </button>

          {!isInstallerUser && (
            <button
              type="button"
              onClick={() => setActiveModuleTab('PROFITABILITY')}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                activeModuleTab === 'PROFITABILITY'
                  ? 'btn-primary-theme shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <TrendingUp className="h-4 w-4" />
              <span>تحلیل سودآوری پروژه‌ها</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setActiveModuleTab('SERVICES')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer ${
              activeModuleTab === 'SERVICES'
                ? 'btn-primary-theme shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Wrench className="h-4 w-4" />
            <span>سفارشات نصب متفرقه</span>
            <span
              className={`px-1.5 py-0.5 text-[10px] rounded-md font-mono ${
                activeModuleTab === 'SERVICES'
                  ? 'bg-white/20 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
              }`}
            >
              {localJobs.length.toLocaleString('fa-IR')}
            </span>
          </button>

          {!isInstallerUser && (
            <button
              type="button"
              onClick={() => setActiveModuleTab('REMOTE_SYNC')}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                activeModuleTab === 'REMOTE_SYNC'
                  ? 'btn-primary-theme shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Globe className="h-4 w-4" />
              <span>ارتباط میدانی نصاب‌ها (کلودفلر / گوگل شیت)</span>
            </button>
          )}
        </div>

        {activeModuleTab === 'PROJECTS' && !isInstallerUser && (
          <button
            type="button"
            onClick={() => setIsCreateProjectOpen(true)}
            className="btn-primary-theme inline-flex items-center gap-1.5 text-white px-3.5 py-2 rounded-xl text-xs font-bold shadow-xs transition-all border-0 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>تعریف پروژه جدید</span>
          </button>
        )}

        {activeModuleTab === 'REQUISITIONS' && (
          <button
            type="button"
            onClick={() => setIsCreateReqOpen(true)}
            className="btn-primary-theme inline-flex items-center gap-1.5 text-white px-3.5 py-2 rounded-xl text-xs font-bold shadow-xs transition-all border-0 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>درخواست کالا</span>
          </button>
        )}
      </div>

      {/* ------------------- MODULE TAB 1: PROJECTS & INSTALLER WORKSPACE ------------------- */}
      {activeModuleTab === 'PROJECTS' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 flex-1">
              <div className="relative flex-1 max-w-sm">
                <Search className="h-4 w-4 text-slate-400 absolute right-3 top-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="جستجو در عنوان، کد پروژه، مشتری، آدرس..."
                  className="w-full pl-3 pr-9 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-500"
                />
              </div>

              {!isInstallerUser && (
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-slate-500 font-medium">نصاب:</span>
                  <select
                    value={installerFilterId}
                    onChange={(e) => setInstallerFilterId(e.target.value)}
                    className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-500 font-medium"
                  >
                    <option value="ALL">همه نصابان</option>
                    {installers.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.fullName}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-500 font-medium">وضعیت:</span>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-500 font-medium"
                >
                  <option value="ALL">همه وضعیت‌ها</option>
                  <option value="DRAFT">پیش‌نویس</option>
                  <option value="APPROVED">تأییدشده و آماده اجرا</option>
                  <option value="IN_PROGRESS">در حال اجرا</option>
                  <option value="COMPLETED">تکمیل و تحویل نهایی</option>
                  <option value="CANCELLED">لغو شده</option>
                </select>
              </div>
            </div>

            <div className="text-xs text-slate-500 font-mono">
              پروژه‌ها: {projects.length}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {projects.length === 0 ? (
              <div className="col-span-full bg-white border border-slate-200 rounded-xl p-8 text-center text-slate-400 text-xs">
                هیچ پروژه‌ای یافت نشد.
              </div>
            ) : (
              projects
                .filter((p) => {
                  const q = searchQuery.trim().toLowerCase();
                  const matchesSearch =
                    !q ||
                    p.projectCode.toLowerCase().includes(q) ||
                    p.titleFa.toLowerCase().includes(q) ||
                    p.customerTitleFa.toLowerCase().includes(q) ||
                    (p.locationAddressFa || '').toLowerCase().includes(q);
                  const matchesStatus = statusFilter === 'ALL' || p.status === statusFilter;
                  return matchesSearch && matchesStatus;
                })
                .map((prj) => (
                  <div
                    key={prj.id}
                    className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm hover:shadow-md transition-all flex flex-col justify-between space-y-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-extrabold text-xs text-indigo-900 bg-indigo-50 border border-indigo-200 px-2.5 py-1 rounded-lg">
                          {prj.projectCode}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border ${
                            prj.status === 'COMPLETED'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                              : prj.status === 'IN_PROGRESS'
                              ? 'bg-blue-50 text-blue-800 border-blue-300'
                              : prj.status === 'APPROVED'
                              ? 'bg-amber-50 text-amber-800 border-amber-300'
                              : 'bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                        >
                          {prj.status === 'COMPLETED'
                            ? '🟢 تکمیل نهایی'
                            : prj.status === 'IN_PROGRESS'
                            ? '🔵 در حال اجرا'
                            : prj.status === 'APPROVED'
                            ? '🟡 آماده اجرا'
                            : 'پیش‌نویس'}
                        </span>
                      </div>

                      <h3 className="font-bold text-sm text-slate-900 leading-snug">{prj.titleFa}</h3>

                      <div className="space-y-1.5 text-xs text-slate-600 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                        <div className="flex items-center gap-1.5 font-medium">
                          <Building2 className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                          <span>کارفرما: <strong>{prj.customerTitleFa}</strong></span>
                        </div>
                        <div className="flex items-center gap-1.5 truncate">
                          <MapPin className="h-3.5 w-3.5 text-rose-500 shrink-0" />
                          <span className="truncate" title={prj.locationAddressFa}>
                            {prj.locationAddressFa}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 font-mono">
                          <Calendar className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                          <span>شروع: {prj.startDateJalali}</span>
                          {prj.targetCompletionDateJalali && (
                            <span> | تحویل: {prj.targetCompletionDateJalali}</span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-xs bg-slate-50 px-3 py-2 rounded-xl border border-slate-200">
                        <div className="flex items-center gap-1.5">
                          <UserCheck className="h-4 w-4 text-indigo-600 shrink-0" />
                          <span>
                            نصاب: <strong>{prj.installerTitleFa || 'تخصیص داده نشده'}</strong>
                          </span>
                        </div>
                        {!isInstallerUser && (
                          <button
                            type="button"
                            onClick={() => {
                              setReassignPrj(prj);
                              setReassignInstallerId(prj.installerId ? String(prj.installerId) : '');
                            }}
                            className="text-[11px] font-bold text-indigo-700 hover:underline cursor-pointer"
                          >
                            تغییر نصاب
                          </button>
                        )}
                      </div>

                      {prj.lastVisitReport ? (
                        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs space-y-1.5">
                          <div className="flex items-center justify-between font-bold text-amber-950">
                            <span className="flex items-center gap-1">
                              <FileText className="h-3.5 w-3.5 text-amber-700" />
                              گزارش بازدید ({prj.lastVisitReport.visitDateJalali}):
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] ${
                                prj.lastVisitReport.status === 'APPROVED'
                                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                  : prj.lastVisitReport.status === 'REJECTED'
                                  ? 'bg-red-100 text-red-800 border border-red-300'
                                  : 'bg-amber-100 text-amber-900 border border-amber-300'
                              }`}
                            >
                              {prj.lastVisitReport.status === 'APPROVED'
                                ? 'تأییدشده'
                                : prj.lastVisitReport.status === 'REJECTED'
                                ? 'ردشده'
                                : 'در انتظار بررسی'}
                            </span>
                          </div>
                          <p className="text-slate-700 text-[11px] line-clamp-2">
                            {prj.lastVisitReport.notesFa}
                          </p>
                          {!isInstallerUser && prj.lastVisitReport.status === 'SUBMITTED' && (
                            <button
                              type="button"
                              onClick={() => {
                                setReviewReportPrj(prj);
                                setReviewNotesFa('');
                              }}
                              className="mt-1 w-full text-center bg-amber-600 text-white font-bold text-[11px] py-1 rounded-lg hover:bg-amber-700 transition-colors cursor-pointer"
                            >
                              بررسی گزارش نصاب
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="text-[11px] text-slate-400 italic text-center py-1">
                          هنوز گزارش بازدیدی برای این پروژه ثبت نگردیده است.
                        </div>
                      )}

                      {!isInstallerUser && prj.contractAmountIrr > 0 && (
                        <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-100 font-mono">
                          <span className="text-slate-500">مبلغ قرارداد:</span>
                          <span className="font-bold text-slate-900">
                            {formatIrrDisplay(prj.contractAmountIrr, displayCurrency)}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="pt-3 border-t border-slate-100 grid grid-cols-2 gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedVisitReportPrj(prj);
                          setVisitDateJalali('1405/01/25');
                          setVisitNotesFa(prj.lastVisitReport?.notesFa || '');
                          setVisitProjectStatus(prj.status);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-indigo-50 text-indigo-900 font-bold hover:bg-indigo-100 transition-colors flex items-center justify-center gap-1 text-[11px] cursor-pointer"
                      >
                        <FileText className="h-3.5 w-3.5 text-indigo-600" />
                        <span>ثبت گزارش کار</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleOpenManagerReqModal(prj.id)}
                        className="px-2.5 py-1.5 rounded-lg bg-indigo-50 text-indigo-900 font-bold hover:bg-indigo-100 border border-indigo-200 transition-colors flex items-center justify-center gap-1 text-[11px] cursor-pointer"
                        title="مشاهده، ثبت یا اصلاح چک‌لیست درخواست کالای پروژه"
                      >
                        <Box className="h-3.5 w-3.5 text-indigo-700" />
                        <span>درخواست / اصلاح کالا</span>
                      </button>

                      {!isInstallerUser && (
                        <div className="col-span-2 flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setActiveModuleTab('PROFITABILITY');
                              loadProjectProfitability(prj.id);
                            }}
                            className="flex-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-900 font-bold hover:bg-emerald-100 transition-colors flex items-center justify-center gap-1.5 text-[11px] cursor-pointer"
                          >
                            <TrendingUp className="h-3.5 w-3.5 text-emerald-600" />
                            <span>ریز سودآوری و بهای تمام‌شده</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteProject(prj)}
                            className="p-1.5 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 transition-colors cursor-pointer"
                            title="حذف کامل پروژه"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))
            )}
          </div>
        </div>
      )}

      {/* ------------------- MODULE TAB 2: MATERIAL REQUISITIONS ------------------- */}
      {activeModuleTab === 'REQUISITIONS' && (
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
          <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <span className="font-bold text-xs text-slate-900">لیست حواله‌ها و درخواست‌های کالای پروژه‌ها</span>
            <button
              type="button"
              onClick={() => handleOpenManagerReqModal(projects[0]?.id || 1)}
              className="bg-indigo-600 text-white px-3 py-1.5 rounded-lg text-xs font-bold hover:bg-indigo-700 transition-colors shadow-2xs cursor-pointer flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>+ ثبت درخواست کالا</span>
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-slate-100 border-b border-slate-200 text-slate-700 font-bold">
                <tr>
                  <th className="px-4 py-3">کد درخواست</th>
                  <th className="px-4 py-3">عنوان پروژه</th>
                  <th className="px-4 py-3">عنوان کالا</th>
                  <th className="px-4 py-3">انبار مبدأ</th>
                  <th className="px-4 py-3">تعداد</th>
                  <th className="px-4 py-3">درخواست‌کننده</th>
                  <th className="px-4 py-3">وضعیت</th>
                  <th className="px-4 py-3 text-center">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {requisitions.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-slate-400">
                      هیچ درخواست کالایی ثبت نگردیده است.
                    </td>
                  </tr>
                ) : (
                  requisitions.map((req) => (
                    <tr key={req.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono font-bold text-indigo-900">{req.requestCode}</td>
                      <td className="px-4 py-3 font-semibold">{req.projectTitleFa}</td>
                      <td className="px-4 py-3 text-slate-800 max-w-xs">
                        {Array.isArray(req.items) && req.items.length > 0 ? (
                          <div className="space-y-1">
                            {req.items.map((i, idx) => (
                              <div key={idx} className="text-[11px] font-medium bg-slate-50 px-2 py-0.5 rounded border border-slate-100 flex items-center justify-between">
                                <span>• {i.itemNameFa}</span>
                                <span className="font-mono text-slate-600 font-bold">
                                  {i.actualConsumedQty ?? i.requestedQty} {i.unitFa || 'عدد'}
                                </span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <span>{req.itemTitleFa}</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{req.sourceWarehouseTitleFa}</td>
                      <td className="px-4 py-3 font-mono font-bold">
                        خواسته: {req.requestedQty} | تحویل: {req.issuedQty} | مصرف: {req.consumedQty}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{req.requestedByNameFa}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${
                            req.status === 'PRICED_AND_INVOICED'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                              : req.status === 'CONSUMPTION_SUBMITTED'
                              ? 'bg-teal-50 text-teal-800 border-teal-300'
                              : req.status === 'READY_FOR_INSTALL'
                              ? 'bg-indigo-50 text-indigo-800 border-indigo-300'
                              : req.status === 'APPROVED'
                              ? 'bg-blue-50 text-blue-800 border-blue-300'
                              : 'bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                        >
                          {req.status === 'PRICED_AND_INVOICED'
                            ? `تأیید نهایی (فاکتور ${req.finalInvoiceNumber || ''})`
                            : req.status === 'CONSUMPTION_SUBMITTED'
                            ? 'گزارش مصرفی ارسال شد'
                            : req.status === 'READY_FOR_INSTALL'
                            ? `آماده نصب (${req.scheduledInstallDateJalali || '—'})`
                            : req.status === 'APPROVED'
                            ? 'تأیید مدیر'
                            : 'درخواست اولیه'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          {req.status === 'REQUESTED' && !isInstallerUser && (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleOpenApproveModal(req)}
                                className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] cursor-pointer shadow-xs transition-colors flex items-center gap-1"
                                title="بررسی، تعدیل اقلام و تأیید نهایی جهت ارسال به نصاب"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>تأیید درخواست</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleOpenManagerReqModal(req.projectId, req)}
                                className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[11px] cursor-pointer border border-slate-200 transition-colors"
                                title="اصلاحیه و ویرایش اقلام چک‌لیست"
                              >
                                اصلاحیه
                              </button>
                            </div>
                          )}
                          {req.status === 'CONSUMPTION_SUBMITTED' && !isInstallerUser && (
                            <button
                              type="button"
                              onClick={() => handleOpenPricingModal(req)}
                              className="px-2.5 py-1 rounded-lg bg-teal-600 text-white font-bold hover:bg-teal-700 text-[11px] cursor-pointer shadow-2xs"
                            >
                              قیمت‌گذاری و صدور فاکتور رسمی
                            </button>
                          )}
                          {req.status === 'PRICED_AND_INVOICED' && (
                            <span className="text-[11px] font-bold text-emerald-700 font-mono">
                              فاکتور {req.finalInvoiceNumber}
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ------------------- MODULE TAB 3: PROFITABILITY (MANAGER ONLY) ------------------- */}
      {activeModuleTab === 'PROFITABILITY' && !isInstallerUser && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6 shadow-sm">
          <div className="flex items-center justify-between border-b pb-4">
            <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-emerald-600" />
              <span>تحلیل جامع سودآوری و بهای تمام‌شده پروژه‌های اجرایی</span>
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {projects.map((p) => (
              <div
                key={p.id}
                onClick={() => loadProjectProfitability(p.id)}
                className="bg-slate-50 border border-slate-200 rounded-xl p-4 cursor-pointer hover:border-emerald-500 hover:bg-emerald-50/30 transition-all space-y-2"
              >
                <div className="flex justify-between font-bold text-xs">
                  <span>{p.titleFa}</span>
                  <span className="font-mono text-indigo-900">{p.projectCode}</span>
                </div>
                <div className="text-[11px] text-slate-600 font-mono space-y-1">
                  <div className="flex justify-between">
                    <span>مبلغ قرارداد:</span>
                    <span>{formatIrrDisplay(p.contractAmountIrr, displayCurrency)}</span>
                  </div>
                  <div className="flex justify-between text-rose-700">
                    <span>هزینه کالا و مواد:</span>
                    <span>{formatIrrDisplay(p.consumedMaterialsCostIrr, displayCurrency)}</span>
                  </div>
                  <div className="flex justify-between text-emerald-700 font-bold pt-1 border-t">
                    <span>سود خالص:</span>
                    <span>{formatIrrDisplay(p.netProfitIrr, displayCurrency)} ({p.netMarginPct}%)</span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {selectedProfitability && (
            <div className="border border-emerald-300 bg-emerald-50/50 rounded-2xl p-5 space-y-4">
              <h4 className="font-bold text-sm text-emerald-950">
                جزئیات بهای تمام‌شده پروژه «{selectedProfitability.projectTitleFa}» ({selectedProfitability.projectCode})
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
                <div className="bg-white p-3 rounded-xl border border-emerald-200">
                  <span className="text-slate-500 block text-[11px]">مبلغ کل قرارداد</span>
                  <strong className="text-slate-900">{formatIrrDisplay(selectedProfitability.contractAmountIrr, displayCurrency)}</strong>
                </div>
                <div className="bg-white p-3 rounded-xl border border-rose-200">
                  <span className="text-slate-500 block text-[11px]">ارزش اقلام مصرفی</span>
                  <strong className="text-rose-700">{formatIrrDisplay(selectedProfitability.totalMaterialCostIrr, displayCurrency)}</strong>
                </div>
                <div className="bg-white p-3 rounded-xl border border-amber-200">
                  <span className="text-slate-500 block text-[11px]">دستمزد و هزینه‌ها</span>
                  <strong className="text-amber-800">{formatIrrDisplay(selectedProfitability.installerWagesIrr + selectedProfitability.allocatedExpensesIrr, displayCurrency)}</strong>
                </div>
                <div className="bg-white p-3 rounded-xl border border-emerald-300">
                  <span className="text-slate-500 block text-[11px]">سود خالص نهایی</span>
                  <strong className="text-emerald-800">{formatIrrDisplay(selectedProfitability.netProfitIrr, displayCurrency)}</strong>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ------------------- MODULE TAB 4: SERVICES & INSTALLATION JOBS ------------------- */}
      {activeModuleTab === 'SERVICES' && (
        <>
          {/* KPI Cards */}
          <CollapsibleReportSummary
            label="خلاصه گزارش"
            subtitleFa="آمار سفارشات نصب، پروژه‌های در انتظار و تکمیل‌شده"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>کل سفارشات نصب</span>
                  <Layers className="h-4 w-4 text-slate-400" />
                </div>
                <div className="text-xl font-extrabold text-slate-900 mt-2 font-mono">
                  {metrics.totalCount} <span className="text-xs font-normal text-slate-500">پرونده</span>
                </div>
              </div>

              <div className="bg-amber-50/60 border border-amber-200/80 rounded-xl p-4 shadow-sm">
                <div className="flex items-center justify-between text-xs text-amber-800 font-medium">
                  <span>در انتظار تخصیص نصاب</span>
                  <Clock className="h-4 w-4 text-amber-600" />
                </div>
                <div className="text-xl font-extrabold text-amber-950 mt-2 font-mono">
                  {metrics.pendingCount} <span className="text-xs font-normal text-amber-800">پروژه</span>
                </div>
              </div>

              <div className="bg-indigo-50/60 border border-indigo-200/80 rounded-xl p-4 shadow-sm">
                <div className="flex items-center justify-between text-xs text-indigo-800 font-medium">
                  <span>در حال اجرا / تخصیص‌یافته</span>
                  <Wrench className="h-4 w-4 text-indigo-600" />
                </div>
                <div className="text-xl font-extrabold text-indigo-950 mt-2 font-mono">
                  {metrics.inProgressCount} <span className="text-xs font-normal text-indigo-800">پروژه</span>
                </div>
              </div>

              <div className="bg-emerald-50/60 border border-emerald-200/80 rounded-xl p-4 shadow-sm">
                <div className="flex items-center justify-between text-xs text-emerald-800 font-medium">
                  <span>تکمیل و تحویل نهایی</span>
                  <CheckCircle className="h-4 w-4 text-emerald-600" />
                </div>
                <div className="text-xl font-extrabold text-emerald-950 mt-2 font-mono">
                  {metrics.completedCount} <span className="text-xs font-normal text-emerald-800">پروژه</span>
                </div>
              </div>
            </div>
          </CollapsibleReportSummary>

          {/* Filter & Search Bar */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[280px]">
              <div className="relative flex-1 max-w-md">
                <Search className="h-4 w-4 text-slate-400 absolute right-3 top-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="جستجو در کد، عنوان نصب، مشتری، نصاب یا آدرس..."
                  className="w-full pl-3 pr-9 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-500 font-medium">وضعیت:</span>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-500"
                >
                  <option value="ALL">همه وضعیت‌ها</option>
                  <option value="PENDING_ASSIGNMENT">در انتظار تخصیص نصاب</option>
                  <option value="ASSIGNED">تخصیص‌یافته به نصاب</option>
                  <option value="IN_PROGRESS">در حال اجرا</option>
                  <option value="COMPLETED">تکمیل و تحویل شده</option>
                  <option value="CANCELLED">لغو شده</option>
                </select>
              </div>
            </div>

            <div className="text-xs text-slate-500 font-mono">
              نمایش {filteredJobs.length} از {localJobs.length} پرونده نصب
            </div>
          </div>

          {/* Bulk Merge Banner for Installation Jobs */}
          {selectedJobIds.length > 0 && (
            <div className="bg-indigo-50 border border-indigo-300 p-3 rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-indigo-950">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-indigo-600 text-white flex items-center justify-center font-black">
                  {selectedJobIds.length}
                </span>
                <span>سفارش خدمات انتخاب شده است. می‌توانید همه آن‌ها را در یک فاکتور فروش یکپارچه ادغام کنید:</span>
              </div>
              <button
                type="button"
                disabled={isUpdating}
                onClick={() => handleMergeSelectedJobsToInvoice()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-xs cursor-pointer disabled:opacity-50"
              >
                <FileText className="w-4 h-4" />
                <span>ادغام و صدور فاکتور فروش</span>
              </button>
            </div>
          )}

          {/* Jobs Table */}
          <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <tr>
                    <th className="px-3 py-3 w-10 text-center">
                      <input
                        type="checkbox"
                        checked={selectedJobIds.length > 0 && selectedJobIds.length === filteredJobs.length}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedJobIds(filteredJobs.map((j) => j.id));
                          } else {
                            setSelectedJobIds([]);
                          }
                        }}
                        className="rounded border-slate-300 text-indigo-600 w-4 h-4 cursor-pointer"
                      />
                    </th>
                    <th className="px-4 py-3">کد پروژه</th>
                    <th className="px-4 py-3">عنوان خدمات نصب</th>
                    <th className="px-4 py-3">مشتری سفارش‌دهنده</th>
                    <th className="px-4 py-3">فاکتور فروش مرتبط</th>
                    <th className="px-4 py-3">نصاب مسئول</th>
                    <th className="px-4 py-3">اجرت و هزینه کل</th>
                    <th className="px-4 py-3">تاریخ برنامه‌ریزی</th>
                    <th className="px-4 py-3">وضعیت</th>
                    <th className="px-4 py-3 text-center">عملیات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredJobs.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="px-4 py-8 text-center text-slate-400">
                        هیچ پرونده خدمات نصبی یافت نشد.
                      </td>
                    </tr>
                  ) : (
                    filteredJobs.map((j) => (
                      <tr key={j.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="px-3 py-3 text-center">
                          <input
                            type="checkbox"
                            checked={selectedJobIds.includes(j.id)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedJobIds((prev) => [...prev, j.id]);
                              } else {
                                setSelectedJobIds((prev) => prev.filter((id) => id !== j.id));
                              }
                            }}
                            className="rounded border-slate-300 text-indigo-600 w-4 h-4 cursor-pointer"
                          />
                        </td>
                        <td className="px-4 py-3 font-mono font-bold text-slate-900">{j.jobCode}</td>
                        <td className="px-4 py-3 max-w-xs">
                          <div className="font-semibold text-slate-900">{j.titleFa}</div>
                          <div className="text-[11px] text-slate-500 truncate mt-0.5" title={j.locationAddressFa}>
                            📍 {j.locationAddressFa}
                          </div>
                          {j.items && j.items.length > 0 && (
                            <div className="text-[10px] font-bold text-indigo-700 mt-0.5">
                              📦 {j.items.length.toLocaleString('fa-IR')} قلم کالا/تجهیزات پیوست‌شده
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-800">{j.customerTitleFa}</td>
                        <td className="px-4 py-3 font-mono text-slate-600">
                          {j.invoiceNumber ? (
                            <span className="inline-flex items-center gap-1 bg-slate-100 text-slate-800 px-2 py-0.5 rounded border border-slate-200">
                              <FileText className="h-3 w-3 text-blue-600" />
                              {j.invoiceNumber}
                            </span>
                          ) : (
                            <span className="text-slate-400">مستقل (بدون فاکتور)</span>
                          )}
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-800">
                          {j.installerTitleFa ? (
                            <span className="text-indigo-900 font-semibold">{j.installerTitleFa}</span>
                          ) : (
                            <span className="text-amber-700 italic">تعیین نشده</span>
                          )}
                        </td>
                        <td className="px-4 py-3 font-mono font-bold text-slate-900">
                          {formatIrrDisplay(j.totalCostIrr, displayCurrency, { withUnit: false })}{' '}
                          <span className="text-[10px] text-slate-500 font-normal">{currLabel}</span>
                          {j.paidAmountIrr > 0 && (
                            <div className="text-[10px] text-emerald-600 font-normal">
                              دریافتی: {formatIrrDisplay(j.paidAmountIrr, displayCurrency)}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 font-mono text-slate-600">{j.scheduledDateJalali}</td>
                        <td className="px-4 py-3">{getStatusBadge(j.status)}</td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-center gap-1.5 flex-wrap">
                            <button
                              type="button"
                              onClick={() => handleOpenEditJob(j)}
                              className="px-2 py-1 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 font-semibold hover:bg-indigo-100 transition-colors text-[11px] cursor-pointer"
                            >
                              ویرایش
                            </button>

                            {!j.salesInvoiceId && j.status !== 'CANCELLED' && (
                              <button
                                type="button"
                                onClick={() => handleMergeSelectedJobsToInvoice([j.id])}
                                className="px-2 py-1 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold hover:bg-emerald-100 transition-colors text-[11px] cursor-pointer"
                                title="صدور فاکتور فروش از این سفارش"
                              >
                                صدور فاکتور
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => {
                                setSelectedJob(j);
                                setUpdateStatus(j.status);
                                setUpdateInstallerId(j.installerId ? String(j.installerId) : '');
                                setUpdatePaidAmountIrr(j.paidAmountIrr);
                                setUpdateNotes(j.notesFa || '');
                              }}
                              className="px-2.5 py-1 rounded bg-slate-100 text-slate-700 font-semibold hover:bg-slate-200 transition-colors text-[11px] cursor-pointer"
                            >
                              وضعیت / نصاب
                            </button>

                            <button
                              type="button"
                              onClick={() => setPrintJob(j)}
                              className="p-1 rounded text-slate-600 hover:bg-slate-100 transition-colors"
                              title="چاپ فرم تحویل خدمات نصب"
                            >
                              <Printer className="h-4 w-4" />
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDeleteJob(j)}
                              className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                              title="حذف سفارش نصب"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* ------------------- MODULE TAB 5: REMOTE INSTALLER ACCESS & GOOGLE SHEETS SYNC ------------------- */}
      {activeModuleTab === 'REMOTE_SYNC' && (
        <InstallerRemoteAndSheetHub
          foundationData={foundationData}
          onRefresh={onRefresh}
        />
      )}

      {/* ------------------- MODALS ------------------- */}

      {/* VISIT REPORT MODAL FOR INSTALLER */}
      {selectedVisitReportPrj && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <span className="font-bold text-sm text-slate-900">ثبت گزارش بازدید و پیشرفت کار پروژه</span>
              <button
                type="button"
                onClick={() => setSelectedVisitReportPrj(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSubmitVisitReport} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">عنوان پروژه</label>
                <input
                  type="text"
                  disabled
                  value={`${selectedVisitReportPrj.projectCode} - ${selectedVisitReportPrj.titleFa}`}
                  className="w-full px-3 py-2 text-xs bg-slate-100 border border-slate-200 rounded-lg text-slate-700"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">تاریخ بازدید (شمسی)</label>
                <input
                  type="text"
                  required
                  value={visitDateJalali}
                  onChange={(e) => setVisitDateJalali(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">وضعیت پروژه</label>
                <select
                  value={visitProjectStatus}
                  onChange={(e) => setVisitProjectStatus(e.target.value as ProjectStatus)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500 font-bold"
                >
                  <option value="IN_PROGRESS">در حال اجرای پروژه در محل</option>
                  <option value="COMPLETED">تکمیل و آماده تحویل نهایی</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">توضیحات و گزارش فنی بازدید</label>
                <textarea
                  required
                  rows={4}
                  value={visitNotesFa}
                  onChange={(e) => setVisitNotesFa(e.target.value)}
                  placeholder="توضیحات پیشرفت کار، متراژ کابل‌کشی، زوایای دید دوربین‌ها و اقلام مورد نیاز..."
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t">
                <button
                  type="button"
                  onClick={() => setSelectedVisitReportPrj(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 bg-slate-100 rounded-lg hover:bg-slate-200"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 cursor-pointer"
                >
                  ارسال گزارش بازدید
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MANAGER REVIEW VISIT REPORT MODAL */}
      {reviewReportPrj && reviewReportPrj.lastVisitReport && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <span className="font-bold text-sm text-slate-900">بررسی و تأیید گزارش بازدید نصاب</span>
              <button
                type="button"
                onClick={() => setReviewReportPrj(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-xs">
              <div className="bg-slate-50 p-3 rounded-xl border space-y-1">
                <div>پروژه: <strong>{reviewReportPrj.titleFa}</strong></div>
                <div>نصاب: <strong>{reviewReportPrj.lastVisitReport.submittedByNameFa}</strong></div>
                <div>تاریخ گزارش: <strong className="font-mono">{reviewReportPrj.lastVisitReport.visitDateJalali}</strong></div>
                <div className="pt-2 text-slate-800 font-medium">
                  متن گزارش: «{reviewReportPrj.lastVisitReport.notesFa}»
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">توضیحات و بازخورد مدیر فنی</label>
                <input
                  type="text"
                  value={reviewNotesFa}
                  onChange={(e) => setReviewNotesFa(e.target.value)}
                  placeholder="یادداشت مدیر در صورت نیاز..."
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t">
                <button
                  type="button"
                  onClick={() => handleReviewVisitReport(false)}
                  className="px-4 py-2 text-xs font-bold text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 cursor-pointer"
                >
                  رد گزارش
                </button>
                <button
                  type="button"
                  onClick={() => handleReviewVisitReport(true)}
                  className="px-5 py-2 text-xs font-bold text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 cursor-pointer"
                >
                  تأیید گزارش نصاب
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* REASSIGN INSTALLER MODAL */}
      {reassignPrj && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <span className="font-bold text-sm text-slate-900">تخصیص / تغییر نصاب پروژه</span>
              <button
                type="button"
                onClick={() => setReassignPrj(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleReassignInstaller} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">پروژه انتخاب‌شده</label>
                <input
                  type="text"
                  disabled
                  value={`${reassignPrj.projectCode} - ${reassignPrj.titleFa}`}
                  className="w-full px-3 py-2 text-xs bg-slate-100 border border-slate-200 rounded-lg text-slate-700 font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">انتخاب نصاب مسئول جدید</label>
                <select
                  value={reassignInstallerId}
                  onChange={(e) => setReassignInstallerId(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500 font-bold"
                >
                  <option value="">-- لغو تخصیص نصاب --</option>
                  {installers.map((inst) => (
                    <option key={inst.id} value={inst.id}>
                      {inst.fullName}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t">
                <button
                  type="button"
                  onClick={() => setReassignPrj(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 bg-slate-100 rounded-lg hover:bg-slate-200"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 cursor-pointer"
                >
                  ثبت تخصیص جدید
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CREATE PROJECT MODAL */}
      {isCreateProjectOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl overflow-hidden my-8 animate-in fade-in zoom-in duration-150">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-2">
                <FolderKanban className="h-5 w-5 text-indigo-600" />
                <span className="font-bold text-sm text-slate-900">تعریف و ثبت پروژه جدید (نظارت تصویری / شبکه)</span>
              </div>
              <button
                type="button"
                onClick={() => setIsCreateProjectOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateProjectSubmit} className="p-6 space-y-5">
              {/* Section 1: Basic Info */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold text-indigo-900 flex items-center gap-1.5 pb-1 border-b border-slate-100">
                  <Building2 className="h-4 w-4 text-indigo-600" />
                  <span>مشخصات پایه پروژه</span>
                </h4>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    عنوان پروژه <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={newPrjForm.titleFa}
                    onChange={(e) => setNewPrjForm({ ...newPrjForm, titleFa: e.target.value })}
                    placeholder="مثال: اجرای شبکه و ۶۴ دوربین مداربسته مجتمع امین"
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500 font-medium"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center justify-between">
                      <span>کارفرما / خریدار پروژه <span className="text-rose-500">*</span></span>
                      <button
                        type="button"
                        onClick={() => {
                          setQuickMasterRole('CUSTOMER');
                          setQuickMasterType('PARTY');
                        }}
                        className="text-[11px] text-emerald-600 hover:text-emerald-800 font-bold flex items-center gap-0.5 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                        <span>مشتری جدید</span>
                      </button>
                    </label>
                    <select
                      value={newPrjForm.customerId}
                      onChange={(e) => setNewPrjForm({ ...newPrjForm, customerId: Number(e.target.value) })}
                      className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500 font-medium"
                    >
                      {customers.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.fullName} ({c.partyCode})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center justify-between">
                      <span>نصاب مسئول پروژه</span>
                      <button
                        type="button"
                        onClick={() => {
                          setQuickMasterRole('INSTALLER');
                          setQuickMasterType('PARTY');
                        }}
                        className="text-[11px] text-indigo-600 hover:text-indigo-800 font-bold flex items-center gap-0.5 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                        <span>نصاب جدید</span>
                      </button>
                    </label>
                    <select
                      value={newPrjForm.installerId}
                      onChange={(e) => setNewPrjForm({ ...newPrjForm, installerId: e.target.value })}
                      className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500 font-medium"
                    >
                      <option value="">-- تعیین بعداً (در انتظار تخصیص) --</option>
                      {installers.map((inst) => (
                        <option key={inst.id} value={inst.id}>
                          🔧 {inst.fullName}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Section 2: Financials & Schedule */}
              <div className="space-y-3 pt-2">
                <h4 className="text-xs font-bold text-indigo-900 flex items-center gap-1.5 pb-1 border-b border-slate-100">
                  <DollarSign className="h-4 w-4 text-emerald-600" />
                  <span>مبالغ قرارداد و زمان‌بندی</span>
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      مبلغ کل قرارداد ({currLabel})
                    </label>
                    <PriceInput
                      value={irrToDisplayAmount(newPrjForm.contractAmountIrr, displayCurrency)}
                      onChange={(val) =>
                        setNewPrjForm({
                          ...newPrjForm,
                          contractAmountIrr: displayAmountToIrr(val, displayCurrency),
                        })
                      }
                      className="w-full text-xs font-mono font-bold"
                      unit={currLabel}
                    />
                  </div>

                  <div>
                    <JalaliDatePicker
                      label="تاریخ شروع قرارداد (شمسی)"
                      value={newPrjForm.startDateJalali}
                      onChange={(val) => setNewPrjForm({ ...newPrjForm, startDateJalali: val })}
                    />
                  </div>
                </div>
              </div>

              {/* Section 3: Location */}
              <div className="space-y-3 pt-2">
                <h4 className="text-xs font-bold text-indigo-900 flex items-center gap-1.5 pb-1 border-b border-slate-100">
                  <MapPin className="h-4 w-4 text-rose-600" />
                  <span>موقعیت مکانی و آدرس اجرای کار</span>
                </h4>

                <div>
                  <textarea
                    rows={2}
                    value={newPrjForm.locationAddressFa}
                    onChange={(e) => setNewPrjForm({ ...newPrjForm, locationAddressFa: e.target.value })}
                    placeholder="آدرس دقیق موقعیت نصب..."
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsCreateProjectOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 cursor-pointer shadow-xs transition-colors"
                >
                  ثبت و ایجاد پروژه جدید
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MANAGER DYNAMIC REQUISITION MODAL (فرم داینامیک درخواست / اصلاح کالا شبیه کارتابل نصاب) */}
      {isCreateReqOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-hidden">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden text-right dir-rtl animate-in fade-in zoom-in-95 duration-150">
            <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 shrink-0 flex items-center justify-between">
              <div className="space-y-0.5">
                <span className="text-[11px] font-mono font-bold text-indigo-700 bg-indigo-50 px-2.5 py-0.5 rounded border border-indigo-200">
                  {editingRequisitionId ? `اصلاحیه درخواست حواله کالا` : `ثبت چک‌لیست درخواست کالا`}
                </span>
                <h3 className="text-sm font-black text-slate-900 mt-1">
                  {editingRequisitionId
                    ? `ویرایش و اصلاحیه اقلام برای پروژه «${projects.find((p) => p.id === managerReqProjectId)?.titleFa || ''}»`
                    : `چک‌لیست اقلام مورد نیاز پروژه`}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsCreateReqOpen(false);
                  setEditingRequisitionId(null);
                }}
                className="text-slate-400 hover:text-slate-700 p-1.5 rounded-lg hover:bg-slate-100"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmitManagerRequisition} className="flex-1 flex flex-col overflow-hidden min-h-0">
              <div className="p-6 overflow-y-auto flex-1 space-y-4 text-xs font-sans">
                {/* Select Project */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    انتخاب پروژه مربوطه:
                  </label>
                  <select
                    value={managerReqProjectId}
                    onChange={(e) => {
                      const newPid = Number(e.target.value);
                      handleOpenManagerReqModal(newPid);
                    }}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-bold text-slate-900 focus:bg-white focus:outline-none"
                  >
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.projectCode} - {p.titleFa} ({p.customerTitleFa})
                      </option>
                    ))}
                  </select>
                </div>

                {editingRequisitionId && (
                  <div className="bg-amber-50 border border-amber-200 p-3 rounded-xl text-amber-900 text-xs flex items-center justify-between">
                    <span>
                      ⚠️ شما در حال ویرایش و اصلاح اقلام درخواست ثبت‌شده شماره <strong>{requisitions.find((r) => r.id === editingRequisitionId)?.requestCode}</strong> هستید.
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingRequisitionId(null);
                        setManagerChecklistItems([
                          { id: '1', itemId: null, itemNameFa: '', requestedQty: 1, unitFa: 'عدد', notesFa: '' },
                        ]);
                      }}
                      className="text-xs text-indigo-700 font-bold underline hover:text-indigo-900 cursor-pointer"
                    >
                      ثبت درخواست جدید به‌جای اصلاحیه
                    </button>
                  </div>
                )}

                {/* Quick Add Presets Bar */}
                <div className="bg-indigo-50/70 border border-indigo-200 p-3 rounded-xl space-y-2">
                  <span className="text-[11px] font-extrabold text-indigo-900 block">
                    ⚡ افزودن سریع اقلام پرکاربرد پروژه:
                  </span>
                  <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto p-0.5">
                    {managerQuickPresets.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleAddManagerQuickPreset(preset.itemNameFa, preset.defaultQty, preset.unitFa)}
                        className="px-2.5 py-1 bg-white hover:bg-indigo-100 text-indigo-900 border border-indigo-200 rounded-lg text-[11px] font-bold transition-colors cursor-pointer flex items-center gap-1 shadow-2xs"
                        title={`افزودن ${preset.itemNameFa} (${preset.defaultQty} ${preset.unitFa})`}
                      >
                        <span>+ {preset.itemNameFa}</span>
                        <span className="text-[10px] text-indigo-500 font-mono">({preset.defaultQty} {preset.unitFa})</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Items Dynamic Checklist */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-800">
                      لیست اقلام چک‌لیست درخواست کالا <span className="text-rose-500">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={handleAddManagerChecklistItemRow}
                      className="inline-flex items-center gap-1 px-3 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg text-xs font-bold transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>افزودن ردیف کالا</span>
                    </button>
                  </div>

                  <div className="space-y-2">
                    {managerChecklistItems.map((item, idx) => (
                      <div
                        key={item.id}
                        className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2 hover:border-slate-300 transition-colors"
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-400 w-5 text-center shrink-0">
                            {idx + 1}.
                          </span>

                          <div className="flex-1 min-w-0">
                            <input
                              type="text"
                              value={item.itemNameFa}
                              onChange={(e) => handleUpdateManagerChecklistItem(item.id, 'itemNameFa', e.target.value)}
                              placeholder="نام کالا یا تجهیزات (مثال: لوله پلی‌اتیلن ۲۵، کابل Cat6...)"
                              className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-900 focus:outline-none focus:border-indigo-500"
                            />
                          </div>

                          <div className="w-20 shrink-0">
                            <input
                              type="number"
                              min={1}
                              value={item.requestedQty}
                              onChange={(e) =>
                                handleUpdateManagerChecklistItem(
                                  item.id,
                                  'requestedQty',
                                  Number(e.target.value) || 1
                                )
                              }
                              className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-mono font-bold text-slate-900 text-center focus:outline-none focus:border-indigo-500"
                              placeholder="تعداد"
                            />
                          </div>

                          <div className="w-20 shrink-0">
                            <input
                              type="text"
                              value={item.unitFa}
                              onChange={(e) => handleUpdateManagerChecklistItem(item.id, 'unitFa', e.target.value)}
                              placeholder="واحد"
                              className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-700 text-center focus:outline-none focus:border-indigo-500"
                            />
                          </div>

                          <button
                            type="button"
                            onClick={() => handleRemoveManagerChecklistItemRow(item.id)}
                            disabled={managerChecklistItems.length <= 1}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg disabled:opacity-30 disabled:pointer-events-none transition-colors shrink-0 cursor-pointer"
                            title="حذف این ردیف"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Notes */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    توضیحات و یادداشت فنی مدیر / اصلاحیه:
                  </label>
                  <textarea
                    rows={2}
                    value={managerReqNotes}
                    onChange={(e) => setManagerReqNotes(e.target.value)}
                    placeholder="توضیحات در مورد علت یا محل مصرف این اقلام، اولویت اجرا..."
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-medium text-slate-900 focus:bg-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 shrink-0 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setIsCreateReqOpen(false);
                    setEditingRequisitionId(null);
                  }}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 bg-slate-100 rounded-lg hover:bg-slate-200 cursor-pointer"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingManagerReq}
                  className="px-5 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg cursor-pointer shadow-xs transition-colors disabled:opacity-50 flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>
                    {isSubmittingManagerReq
                      ? 'در حال ثبت...'
                      : editingRequisitionId
                      ? 'ثبت اصلاحیه درخواست کالا'
                      : 'ثبت و ارسال چک‌لیست کالا'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* APPROVE REQUISITION MODAL (تأیید و ارسال کالا توسط مدیر به نصاب) */}
      {selectedReqForAction?.type === 'APPROVE' && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-hidden">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden text-right dir-rtl animate-in fade-in zoom-in-95 duration-150">
            <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 shrink-0 flex items-center justify-between">
              <div className="space-y-0.5">
                <span className="text-[11px] font-mono font-bold text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded border border-emerald-200">
                  {selectedReqForAction.req.requestCode}
                </span>
                <h3 className="text-sm font-black text-slate-900 mt-1">
                  بررسی و تأیید درخواست کالای «{selectedReqForAction.req.projectTitleFa}»
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedReqForAction(null)}
                className="text-slate-400 hover:text-slate-700 p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleApproveSubmit} className="flex-1 flex flex-col overflow-hidden min-h-0">
              <div className="p-6 overflow-y-auto flex-1 space-y-4 text-xs font-sans">
                <div className="bg-emerald-50/70 border border-emerald-200 p-3.5 rounded-xl space-y-1.5 text-slate-800">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      درخواست‌کننده: <strong>{selectedReqForAction.req.requestedByNameFa}</strong>
                    </div>
                    <div>
                      کد پروژه: <strong className="font-mono text-indigo-900">{selectedReqForAction.req.projectCode}</strong>
                    </div>
                  </div>
                  {selectedReqForAction.req.notesFa && (
                    <div className="text-[11px] text-emerald-950 pt-1.5 border-t border-emerald-200/60">
                      یادداشت ثبت‌شده: «{selectedReqForAction.req.notesFa}»
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                    <span>اقلام درخواستی (تعداد تایید شده را در صورت نیاز اصلاح نمایید):</span>
                    <span className="text-slate-500 font-normal text-[11px]">
                      {approvalItems.length} قلم کالا
                    </span>
                  </div>

                  <div className="border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-100">
                    {approvalItems.map((item, idx) => (
                      <div key={item.id} className="p-3 bg-white hover:bg-slate-50 flex items-center justify-between gap-3 text-xs">
                        <div className="flex-1 min-w-0">
                          <span className="font-bold text-slate-900 block truncate">{item.itemNameFa}</span>
                          <span className="text-[10px] text-slate-500 font-medium">
                            مقدار درخواستی نصاب: <strong className="font-mono text-slate-700">{item.requestedQty} {item.unitFa}</strong>
                          </span>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <label className="text-[11px] font-bold text-slate-700 whitespace-nowrap">
                            تعداد تأییدشده:
                          </label>
                          <input
                            type="number"
                            min={0}
                            value={item.approvedQty}
                            onChange={(e) => {
                              const val = Number(e.target.value);
                              setApprovalItems((prev) =>
                                prev.map((it, i) => (i === idx ? { ...it, approvedQty: val } : it))
                              );
                            }}
                            className="w-20 px-2 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-center font-mono font-bold text-slate-900 focus:bg-white focus:outline-none focus:border-indigo-500"
                          />
                          <span className="text-[11px] text-slate-600 font-bold min-w-[28px]">{item.unitFa}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="p-3 bg-indigo-50 border border-indigo-200 rounded-xl text-[11px] text-indigo-900 leading-relaxed">
                  💡 پس از تأیید، این درخواست به وضعیت <strong>«تأیید و ارسال کالا توسط مدیر»</strong> درمی‌آید و نصاب در کارتابل خود می‌تواند پروژه را به <strong>«آماده برای نصب»</strong> تغییر داده و تاریخ زمان‌بندی نصب را تعیین نماید.
                </div>
              </div>

              <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 shrink-0 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedReqForAction(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 bg-slate-100 rounded-lg hover:bg-slate-200 cursor-pointer"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingApproval}
                  className="px-5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg cursor-pointer shadow-xs transition-colors disabled:opacity-50 flex items-center gap-1.5"
                >
                  <Check className="w-4 h-4" />
                  <span>{isSubmittingApproval ? 'در حال ارسال...' : 'تأیید و ارسال کالا برای نصاب'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-3xl lg:max-w-4xl max-h-[92vh] overflow-y-auto my-4 animate-in fade-in zoom-in duration-150">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-2 text-slate-900 font-bold">
                <Wrench className="h-5 w-5 text-indigo-600" />
                <span className="text-sm">ثبت پرونده خدمات نصب و راه‌اندازی جدید</span>
              </div>
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateJob} className="p-6 space-y-5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  عنوان پروژه یا خدمات نصب <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={titleFa}
                  onChange={(e) => setTitleFa(e.target.value)}
                  placeholder="مثال: نصب و کابل‌کشی دوربین‌های مداربسته مجتمع نگین"
                  className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500 font-medium"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    مشتری سفارش‌دهنده <span className="text-rose-500">*</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <select
                      value={customerId}
                      onChange={(e) => setCustomerId(Number(e.target.value))}
                      className="flex-1 min-w-0 px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500 font-medium"
                    >
                      {customers.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.fullName} ({c.partyCode})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        setQuickMasterRole('CUSTOMER');
                        setQuickMasterType('PARTY');
                      }}
                      className="shrink-0 inline-flex items-center gap-1 px-3 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer shadow-2xs"
                      title="افزودن سریع شخص / خریدار جدید"
                    >
                      <Plus className="w-3.5 h-3.5 text-emerald-600" />
                      <span>مشتری جدید</span>
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    فاکتور فروش اصلی (اختیاری - با انتخاب، اقلام به فاکتور اضافه می‌شود)
                  </label>
                  <select
                    value={salesInvoiceId}
                    onChange={(e) => setSalesInvoiceId(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500 font-medium"
                  >
                    <option value="">-- بدون فاکتور (سفارش نصب مستقل) --</option>
                    {salesInvoices
                      .filter((inv) => inv.status !== 'CANCELLED')
                      .map((inv) => (
                        <option key={inv.id} value={inv.id}>
                          فاکتور {inv.invoiceNumber} - {inv.customerTitleFa}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    نصاب مسئول / تکنسین اجرا
                  </label>
                  <div className="flex items-center gap-2">
                    <select
                      value={installerId}
                      onChange={(e) => setInstallerId(e.target.value)}
                      className="flex-1 min-w-0 px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500 font-medium"
                    >
                      <option value="">-- تعیین بعداً (در انتظار تخصیص) --</option>
                      {installers.map((inst) => (
                        <option key={inst.id} value={inst.id}>
                          {inst.fullName}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        setQuickMasterRole('INSTALLER');
                        setQuickMasterType('PARTY');
                      }}
                      className="shrink-0 inline-flex items-center gap-1 px-3 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-300 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer shadow-2xs"
                      title="افزودن نصاب / تکنسین جدید"
                    >
                      <Plus className="w-3.5 h-3.5 text-indigo-600" />
                      <span>نصاب جدید</span>
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    تاریخ برنامه‌ریزی نصب (شمسی)
                  </label>
                  <JalaliDatePicker
                    value={scheduledDateJalali}
                    onChange={setScheduledDateJalali}
                  />
                </div>
              </div>

              <ServiceItemsChecklistEditor
                items={newJobItems}
                onChange={setNewJobItems}
                catalogItems={foundationData.items || []}
                templates={foundationData.serviceItemTemplates || []}
                defaultTemplateName={titleFa}
                saveAsTemplateChecked={saveNewJobTemplate}
                onToggleSaveAsTemplate={setSaveNewJobTemplate}
                templateNameInput={newJobTemplateName}
                onChangeTemplateName={setNewJobTemplateName}
                onTemplatesChanged={onRefresh}
                titleFa="اقلام هزینه‌های نصب و تجهیزات متفرقه (فاکتور ساده خدمات)"
                invoiceMode={true}
                displayCurrency={displayCurrency}
                invoiceFooterHintFa={
                  installerId && salesInvoiceId
                    ? 'جمع کل مستقیماً به حساب بستانکاری نصاب منظور شده و اقلام به فاکتور اصلی اضافه می‌شود.'
                    : installerId
                    ? 'جمع کل مستقیماً به حساب بستانکاری نصاب منظور می‌شود.'
                    : salesInvoiceId
                    ? 'اقلام و جمع کل مستقیماً به فاکتور فروش اصلی اضافه می‌شود.'
                    : 'پس از انتخاب نصاب یا ادغام با فاکتور فروش، جمع کل در حساب نصاب و فاکتور مشتری لحاظ می‌شود.'
                }
              />

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  آدرس کامل و دقیق محل اجرا <span className="text-rose-500">*</span>
                </label>
                <textarea
                  required
                  rows={2}
                  value={locationAddressFa}
                  onChange={(e) => setLocationAddressFa(e.target.value)}
                  placeholder="تهران، خیابان..."
                  className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">توضیحات تکمیلی</label>
                <input
                  type="text"
                  value={notesFa}
                  onChange={(e) => setNotesFa(e.target.value)}
                  placeholder="تجهیزات همراه نصاب، نکات ایمنی و هماهنگی‌ها..."
                  className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 text-xs font-bold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition-colors shadow-xs"
                >
                  {isSubmitting ? 'در حال ثبت...' : 'ثبت قطعی سفارش نصب'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT JOB MODAL */}
      {editingJob && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-3xl overflow-hidden max-h-[92vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
                <Wrench className="h-5 w-5 text-indigo-600" />
                <span>ویرایش سفارش خدمات [{editingJob.jobCode}]</span>
              </div>
              <button
                type="button"
                onClick={() => setEditingJob(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveEditJob} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">عنوان سفارش خدمات</label>
                <input
                  type="text"
                  required
                  value={editJobForm.titleFa}
                  onChange={(e) => setEditJobForm({ ...editJobForm, titleFa: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-slate-50"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">مشتری سفارش‌دهنده</label>
                  <select
                    value={editJobForm.customerId}
                    onChange={(e) => setEditJobForm({ ...editJobForm, customerId: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-slate-50"
                  >
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.fullName}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">نصاب / تکنسین مسئول</label>
                  <select
                    value={editJobForm.installerId}
                    onChange={(e) => setEditJobForm({ ...editJobForm, installerId: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-slate-50"
                  >
                    <option value="">-- تعیین نشده --</option>
                    {installers.map((inst) => (
                      <option key={inst.id} value={inst.id}>
                        {inst.fullName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">اجرت پایه خدمات ({currLabel})</label>
                  <PriceInput
                    value={irrToDisplayAmount(editJobForm.serviceFeeIrr, displayCurrency)}
                    onChange={(val) =>
                      setEditJobForm({
                        ...editJobForm,
                        serviceFeeIrr: displayAmountToIrr(val, displayCurrency),
                      })
                    }
                    unit={currLabel}
                    className="w-full font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">هزینه‌های جانبی ({currLabel})</label>
                  <PriceInput
                    value={irrToDisplayAmount(editJobForm.additionalExpensesIrr, displayCurrency)}
                    onChange={(val) =>
                      setEditJobForm({
                        ...editJobForm,
                        additionalExpensesIrr: displayAmountToIrr(val, displayCurrency),
                      })
                    }
                    unit={currLabel}
                    className="w-full font-mono font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">تاریخ برنامه‌ریزی (شمسی)</label>
                  <JalaliDatePicker
                    value={editJobForm.scheduledDateJalali}
                    onChange={(val) => setEditJobForm({ ...editJobForm, scheduledDateJalali: val })}
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">وضعیت سفارش</label>
                  <select
                    value={editJobForm.status}
                    onChange={(e) => setEditJobForm({ ...editJobForm, status: e.target.value as InstallationJobStatus })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-slate-50"
                  >
                    <option value="PENDING_ASSIGNMENT">در انتظار تخصیص نصاب</option>
                    <option value="ASSIGNED">تخصیص‌یافته</option>
                    <option value="IN_PROGRESS">در حال اجرا</option>
                    <option value="COMPLETED">تکمیل شده</option>
                    <option value="CANCELLED">لغو شده</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">آدرس محل اجرا</label>
                <textarea
                  rows={2}
                  value={editJobForm.locationAddressFa}
                  onChange={(e) => setEditJobForm({ ...editJobForm, locationAddressFa: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-slate-50"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">توضیحات تکمیلی</label>
                <input
                  type="text"
                  value={editJobForm.notesFa}
                  onChange={(e) => setEditJobForm({ ...editJobForm, notesFa: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-slate-50"
                />
              </div>

              <ServiceItemsChecklistEditor
                items={editJobForm.items}
                onChange={(nextItems) => {
                  const prevSum = editJobForm.items.reduce(
                    (s, row) => s + Math.round((Number(row.quantity) || 0) * (Number(row.unitPriceIrr) || 0)),
                    0
                  );
                  const nextSum = nextItems.reduce(
                    (s, row) => s + Math.round((Number(row.quantity) || 0) * (Number(row.unitPriceIrr) || 0)),
                    0
                  );
                  setEditJobForm((prev) => ({
                    ...prev,
                    items: nextItems,
                    serviceFeeIrr:
                      nextSum > 0 || (prevSum > 0 && nextSum === 0) ? nextSum : prev.serviceFeeIrr,
                  }));
                }}
                catalogItems={foundationData.items || []}
                templates={foundationData.serviceItemTemplates || []}
                defaultTemplateName={editJobForm.titleFa}
                saveAsTemplateChecked={saveEditJobTemplate}
                onToggleSaveAsTemplate={setSaveEditJobTemplate}
                templateNameInput={editJobTemplateName}
                onChangeTemplateName={setEditJobTemplateName}
                onTemplatesChanged={onRefresh}
                titleFa="ویرایش لیست اقلام و تجهیزات سفارش (ورود دستی یا الگو)"
                invoiceMode={true}
                displayCurrency={displayCurrency}
              />

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setEditingJob(null)}
                  className="px-4 py-2 font-semibold text-slate-600 bg-slate-100 rounded-lg hover:bg-slate-200"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={isUpdating}
                  className="px-5 py-2 font-bold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50"
                >
                  {isUpdating ? 'در حال ذخیره...' : 'ذخیره تغییرات'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* STATUS & INSTALLER UPDATE MODAL */}
      {selectedJob && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
                <UserCheck className="h-5 w-5 text-indigo-600" />
                <span>تغییر وضعیت و نصاب مسئول [{selectedJob.jobCode}]</span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedJob(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateJobStatus} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">وضعیت جدید انجام پروژه</label>
                <select
                  value={updateStatus}
                  onChange={(e) => setUpdateStatus(e.target.value as InstallationJobStatus)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500 font-semibold"
                >
                  <option value="PENDING_ASSIGNMENT">در انتظار تخصیص نصاب</option>
                  <option value="ASSIGNED">تخصیص‌یافته به نصاب</option>
                  <option value="IN_PROGRESS">در حال اجرا در محل</option>
                  <option value="COMPLETED">تکمیل و تحویل نهایی</option>
                  <option value="CANCELLED">لغو شده</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center justify-between">
                  <span>تکنسین / نصاب مسئول</span>
                  <button
                    type="button"
                    onClick={() => {
                      setQuickMasterRole('INSTALLER');
                      setQuickMasterType('PARTY');
                    }}
                    className="text-[10px] text-cyan-600 hover:text-cyan-800 font-bold flex items-center gap-0.5 cursor-pointer"
                    title="افزودن نصاب / تکنسین جدید"
                  >
                    <Plus className="w-3 h-3" />
                    <span>نصاب جدید</span>
                  </button>
                </label>
                <div className="flex items-center gap-1.5">
                  <select
                    value={updateInstallerId}
                    onChange={(e) => setUpdateInstallerId(e.target.value)}
                    className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                  >
                    <option value="">-- بدون تغییر --</option>
                    {installers.map((inst) => (
                      <option key={inst.id} value={inst.id}>
                        {inst.fullName}
                      </option>
                    ))}
                  </select>
                  <QuickAddButton
                    onClick={() => {
                      setQuickMasterRole('INSTALLER');
                      setQuickMasterType('PARTY');
                    }}
                    title="افزودن نصاب / تکنسین جدید"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  مبلغ دریافتی بابت اجرت و خدمات ({currLabel})
                </label>
                <PriceInput
                  value={irrToDisplayAmount(updatePaidAmountIrr, displayCurrency)}
                  onChange={(val) => setUpdatePaidAmountIrr(displayAmountToIrr(val, displayCurrency))}
                  className="w-full text-xs font-mono"
                  unit={currLabel}
                />
              </div>

              {updateStatus === 'COMPLETED' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">تاریخ تحویل نهایی (شمسی)</label>
                  <input
                    type="text"
                    value={updateCompletedDate}
                    onChange={(e) => setUpdateCompletedDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">یادداشت فنی یا گزارش کار</label>
                <input
                  type="text"
                  value={updateNotes}
                  onChange={(e) => setUpdateNotes(e.target.value)}
                  placeholder="گزارش تحویل، تست سلامت تجهیزات..."
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setSelectedJob(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 bg-slate-100 rounded-lg hover:bg-slate-200"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={isUpdating}
                  className="px-5 py-2 text-xs font-bold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50"
                >
                  {isUpdating ? 'در حال ثبت...' : 'بروزرسانی تغییرات'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PRINT JOB SHEET MODAL */}
      {printJob && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-2xl overflow-hidden my-8">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50 print:hidden">
              <span className="font-bold text-sm text-slate-900">چاپ برگه تحویل و رضایت‌سنجی خدمات نصب</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    if (!printJob) return;
                    const companyName = foundationData.settings?.companyName || 'سامانه حسابداری مهرگان';
                    const companyPhone = foundationData.settings?.phone || '';
                    const html = `
                      <div class="mrpt-doc">
                        ${buildPrintHeaderHtml({
                          companyName,
                          title: 'برگه کار و تحویل خدمات نصب و راه‌اندازی',
                          companyMeta: companyPhone ? `تلفن: ${companyPhone}` : undefined,
                          accentColor: '#3730a3',
                          metaRows: [
                            { label: 'کد پرونده', value: printJob.jobCode, mono: true },
                            { label: 'تاریخ تنظیم', value: printJob.scheduledDateJalali },
                            { label: 'واحد پول', value: currLabel },
                          ],
                        })}

                        <div class="mrpt-info-box">
                          <div><span class="mrpt-info-lbl">مشتری / کارفرما:</span><strong>${escapePrintHtml(printJob.customerTitleFa)}</strong></div>
                          <div><span class="mrpt-info-lbl">نصاب مسئول:</span><strong>${escapePrintHtml(printJob.installerTitleFa || 'تعیین نشده')}</strong></div>
                          <div class="span-2"><span class="mrpt-info-lbl">آدرس محل نصب:</span><strong>${escapePrintHtml(printJob.locationAddressFa || '—')}</strong></div>
                        </div>

                        <table class="mrpt-table">
                          <thead>
                            <tr>
                              <th class="center" style="width:38px;">ردیف</th>
                              <th>شرح خدمات و پروژه‌ها</th>
                              <th class="num" style="width:140px;">مبلغ (${escapePrintHtml(currLabel)})</th>
                            </tr>
                          </thead>
                          <tbody>
                            <tr>
                              <td class="center mrpt-mono">۱</td>
                              <td><strong>${escapePrintHtml(printJob.titleFa)}</strong> — اجرت پایه نصب و راه‌اندازی</td>
                              <td class="num mrpt-mono">${formatIrrDisplay(printJob.serviceFeeIrr, displayCurrency, { withUnit: false })}</td>
                            </tr>
                            <tr>
                              <td class="center mrpt-mono">۲</td>
                              <td>هزینه‌های جانبی و ایاب و ذهاب</td>
                              <td class="num mrpt-mono">${formatIrrDisplay(printJob.additionalExpensesIrr, displayCurrency, { withUnit: false })}</td>
                            </tr>
                          </tbody>
                          <tfoot>
                            <tr>
                              <td colspan="2" style="text-align:left;">جمع کل هزینه خدمات نصب (${escapePrintHtml(currLabel)}):</td>
                              <td class="num mrpt-mono" style="color:#312e81;">${formatIrrDisplay(printJob.totalCostIrr, displayCurrency)}</td>
                            </tr>
                          </tfoot>
                        </table>

                        ${buildPrintSignaturesHtml([
                          { title: 'امضاء و تایید تکنسین نصب' },
                          { title: 'تایید تحویل کالا و رضایت‌مندی مشتری' },
                        ])}
                        ${buildPrintFooterHtml()}
                      </div>
                    `;
                    await printHtmlContent({
                      title: `برگه تحویل نصب - ${printJob.jobCode}`,
                      bodyHtml: html,
                      isThermal: false,
                    });
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>چاپ برگه</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPrintJob(null)}
                  className="text-slate-400 hover:text-slate-700"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="p-8 space-y-6 text-right font-sans text-xs">
              <div className="border-b border-slate-300 pb-4 text-center">
                <h2 className="text-base font-extrabold text-slate-900">
                  فروشگاه دوربین مداربسته و تجهیزات شبکه مهرگان
                </h2>
                <h3 className="text-xs font-bold text-indigo-700 mt-1">
                  برگه کار و تحویل خدمات نصب و راه‌اندازی
                </h3>
                <div className="flex justify-between items-center text-[11px] text-slate-500 font-mono mt-3">
                  <span>کد پرونده: {printJob.jobCode}</span>
                  <span>تاریخ تنظیم: {printJob.scheduledDateJalali}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 border p-3 rounded-lg bg-slate-50">
                <div>
                  <span className="text-slate-500">مشتری: </span>
                  <span className="font-bold text-slate-900">{printJob.customerTitleFa}</span>
                </div>
                <div>
                  <span className="text-slate-500">نصاب مسئول: </span>
                  <span className="font-bold text-indigo-900">{printJob.installerTitleFa || 'تعیین نشده'}</span>
                </div>
                <div className="col-span-2">
                  <span className="text-slate-500">آدرس محل نصب: </span>
                  <span className="font-medium text-slate-900">{printJob.locationAddressFa}</span>
                </div>
              </div>

              <div className="border rounded-lg p-3 space-y-2">
                <div className="font-bold text-slate-900 border-b pb-1">شرح خدمات و هزینه‌ها:</div>
                <div className="flex justify-between py-1 border-b">
                  <span>عنوان پروژه:</span>
                  <span className="font-semibold">{printJob.titleFa}</span>
                </div>
                <div className="flex justify-between py-1 border-b font-mono">
                  <span>اجرت پایه نصب:</span>
                  <span>{formatIrrDisplay(printJob.serviceFeeIrr, displayCurrency)}</span>
                </div>
                <div className="flex justify-between py-1 border-b font-mono">
                  <span>هزینه‌های جانبی:</span>
                  <span>{formatIrrDisplay(printJob.additionalExpensesIrr, displayCurrency)}</span>
                </div>
                <div className="flex justify-between py-1 font-bold font-mono text-indigo-950 text-sm">
                  <span>جمع کل خدمات:</span>
                  <span>{formatIrrDisplay(printJob.totalCostIrr, displayCurrency)}</span>
                </div>
              </div>

              {printJob.items && printJob.items.length > 0 && (
                <div className="border rounded-lg p-3 space-y-2">
                  <div className="font-bold text-slate-900 border-b pb-1">لیست اقلام و تجهیزات پیوست‌شده:</div>
                  <table className="w-full text-right border-collapse text-[11px]">
                    <thead>
                      <tr className="bg-slate-100 border-b">
                        <th className="py-1.5 px-2 text-center">ردیف</th>
                        <th className="py-1.5 px-2">شرح کالا / قطعه</th>
                        <th className="py-1.5 px-2 text-center">تعداد</th>
                        <th className="py-1.5 px-2 text-center">واحد</th>
                        <th className="py-1.5 px-2 text-left">مبلغ کل ({currLabel})</th>
                      </tr>
                    </thead>
                    <tbody>
                      {printJob.items.map((it, idx) => (
                        <tr key={idx} className="border-b last:border-b-0">
                          <td className="py-1.5 px-2 text-center font-mono">{idx + 1}</td>
                          <td className="py-1.5 px-2 font-semibold">{it.itemTitleFa}</td>
                          <td className="py-1.5 px-2 text-center font-mono">{it.quantity}</td>
                          <td className="py-1.5 px-2 text-center">{it.unitFa || 'عدد'}</td>
                          <td className="py-1.5 px-2 text-left font-mono">
                            {formatIrrDisplay(it.totalPriceIrr || 0, displayCurrency, { withUnit: false })}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="grid grid-cols-2 gap-8 pt-8 text-center text-[11px]">
                <div className="space-y-12">
                  <p className="font-bold text-slate-800">امضاء و تایید تکنسین نصب:</p>
                  <p className="text-slate-400">.........................................</p>
                </div>
                <div className="space-y-12">
                  <p className="font-bold text-slate-800">تایید تحویل کالا و رضایت‌مندی مشتری:</p>
                  <p className="text-slate-400">.........................................</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* QUICK MASTER MODAL FOR INSTANT PARTY/CUSTOMER/INSTALLER CREATION */}
      {quickMasterType && (
        <QuickMasterModal
          isOpen={true}
          onClose={() => setQuickMasterType(null)}
          type={quickMasterType}
          defaultPartyRole={quickMasterRole}
          onSuccess={async (result) => {
            if (result.type === 'PARTY') {
              if (quickMasterRole === 'INSTALLER') {
                setInstallerId(String(result.id));
              } else {
                setCustomerId(result.id);
                setNewPrjForm((prev) => ({ ...prev, customerId: result.id }));
              }
            }
            if (onRefresh) await onRefresh();
            setQuickMasterType(null);
          }}
          onRefresh={onRefresh}
        />
      )}

      {/* MANAGER PRICING AND ISSUING FINAL INVOICE MODAL */}
      {selectedReqForPricing && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-hidden">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-xl max-h-[85vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 shrink-0 flex items-center justify-between">
              <span className="font-bold text-sm text-slate-900">
                قیمت‌گذاری اقلام مصرفی و صدور فاکتور فروش رسمی [{selectedReqForPricing.requestCode}]
              </span>
              <button
                type="button"
                onClick={() => setSelectedReqForPricing(null)}
                className="text-slate-400 hover:text-slate-700 p-1"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handlePriceAndInvoiceSubmit} className="flex-1 flex flex-col overflow-hidden min-h-0">
              <div className="p-6 overflow-y-auto flex-1 space-y-4 text-xs font-sans">
                <div className="bg-emerald-50 border border-emerald-200 p-3 rounded-xl text-emerald-950 leading-relaxed">
                  پروژه: <strong>«{selectedReqForPricing.projectTitleFa}»</strong> | نصاب/گزارش‌دهنده: <strong>{selectedReqForPricing.requestedByNameFa}</strong>
                  <p className="mt-1 text-[11px] text-emerald-900">
                    قیمت هر یک از اقلام گزارش‌شده توسط نصاب را وارد کنید. با ثبت نهایی، فاکتور رسمی فروش صادر شده، موجودی انبار اقلام کاتالوگی کسر می‌گردد و پروژه به حالت «تکمیل نهایی» تغییر می‌یابد.
                  </p>
                </div>

                <div className="space-y-3">
                  {pricingItems.map((pi, idx) => (
                    <div key={idx} className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-900">{pi.itemNameFa}</span>
                        <span className="font-mono text-slate-600 bg-white px-2 py-0.5 rounded border">
                          مقدار مصرفی: {pi.quantity} {pi.unitFa}
                        </span>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          قیمت واحد فروش ({currLabel}):
                        </label>
                        <PriceInput
                          value={irrToDisplayAmount(pi.unitPriceIrr, displayCurrency)}
                          onChange={(val) => {
                            const nextIrr = displayAmountToIrr(val, displayCurrency);
                            setPricingItems((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, unitPriceIrr: nextIrr } : item))
                            );
                          }}
                          className="w-full text-xs font-mono font-bold"
                          unit={currLabel}
                        />
                        <div className="text-[10px] text-slate-500 mt-0.5 text-left font-mono">
                          جمع این ردیف: {formatIrrDisplay((pi.quantity || 0) * (pi.unitPriceIrr || 0), displayCurrency)}{' '}
                          {((pi.quantity || 0) * (pi.unitPriceIrr || 0)) > 0
                            ? `(${formatCounterUnitEquivalent((pi.quantity || 0) * (pi.unitPriceIrr || 0), displayCurrency)})`
                            : ''}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {(() => {
                  const totalPricingIrr = pricingItems.reduce(
                    (sum, item) => sum + (item.quantity || 0) * (item.unitPriceIrr || 0),
                    0
                  );
                  return (
                    <div className="p-3 bg-indigo-50 border border-indigo-200 rounded-xl flex items-center justify-between font-bold text-indigo-950">
                      <span>جمع کل فاکتور صادر شده:</span>
                      <span className="font-mono text-sm">
                        {formatIrrDisplay(totalPricingIrr, displayCurrency)}
                        {totalPricingIrr > 0 ? ` (${formatCounterUnitEquivalent(totalPricingIrr, displayCurrency)})` : ''}
                      </span>
                    </div>
                  );
                })()}
              </div>

              <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 shrink-0 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedReqForPricing(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 bg-slate-100 rounded-lg hover:bg-slate-200"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingPricing}
                  className="px-5 py-2 text-xs font-bold text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 cursor-pointer shadow-xs"
                >
                  {isSubmittingPricing ? 'در حال صدور فاکتور...' : 'تأیید نهایی، قیمت‌گذاری و صدور فاکتور رسمی فروش'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CONFIRM DELETE MODAL */}
      <ConfirmDeleteModal
        isOpen={deleteTarget !== null}
        title={deleteTarget?.title || 'تایید حذف'}
        message={deleteTarget?.message || ''}
        details={deleteTarget?.details}
        errorMessage={deleteError}
        confirmText="حذف قطعی"
        cancelText="انصراف"
        isLoading={isDeleting}
        isDestructive={true}
        onConfirm={handleConfirmDelete}
        onClose={() => {
          setDeleteTarget(null);
          setDeleteError(null);
        }}
      />
    </div>
  );
};
