import React, { useCallback, useEffect, useState } from 'react';
import {
  HardDrive,
  Cloud,
  Clock,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Download,
  Trash2,
  RotateCcw,
  FolderOpen,
  Play,
  LogOut,
  ExternalLink,
  Save,
  ShieldCheck,
} from 'lucide-react';
import {
  AutoBackupConfig,
  AutoBackupDestination,
  FoundationDataResponse,
  LocalBackupFileInfo,
} from '../types/foundation';
import {
  apiFetch,
  formatFetchErrorMessageFa,
  isFileProtocolRuntime,
  isNetworkFetchError,
} from '../utils/apiClient';
import { buildOfflineDatabaseBackup } from '../utils/offlineBackupRestore';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { ensureLocalFactoraSyncedBeforeBackup } from '../addons/mehregan-invoice/utils/factoraStorageSync';
import {
  getBackupOnCloseEnabled,
  getBackupOverdueThresholdDays,
  setBackupOnCloseEnabled,
  setBackupOverdueThresholdDays,
} from '../utils/printTemplateSettings';
import {
  GoogleDriveBackupFile,
  deleteGoogleDriveBackup,
  downloadGoogleDriveBackup,
  getCachedGoogleDriveToken,
  getCurrentGoogleDriveUser,
  initGoogleDriveAuth,
  listGoogleDriveBackups,
  signInToGoogleDrive,
  signOutFromGoogleDrive,
  uploadBackupToGoogleDrive,
} from '../utils/googleDriveBackup';

interface AutoBackupPanelProps {
  foundationData: FoundationDataResponse;
  onRefresh: () => Promise<void>;
  onFeedback: (msg: { type: 'SUCCESS' | 'ERROR'; textFa: string }) => void;
  onLoadRestorePayload: (payload: unknown, fileName: string) => Promise<void>;
}

const INTERVAL_OPTIONS = [
  { value: 15, label: 'هر ۱۵ دقیقه' },
  { value: 30, label: 'هر ۳۰ دقیقه' },
  { value: 60, label: 'هر ۱ ساعت (پیش‌فرض)' },
  { value: 360, label: 'هر ۶ ساعت' },
  { value: 720, label: 'هر ۱۲ ساعت' },
  { value: 1440, label: 'روزانه (هر ۲۴ ساعت)' },
];

const RETENTION_OPTIONS = [5, 10, 20, 30, 50];

function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '۰ بایت';
  if (bytes < 1024) return `${bytes.toLocaleString('fa-IR')} بایت`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} کیلوبایت`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} مگابایت`;
}

export const AutoBackupPanel: React.FC<AutoBackupPanelProps> = ({
  foundationData,
  onRefresh,
  onFeedback,
  onLoadRestorePayload,
}) => {
  const initialCfg: AutoBackupConfig = foundationData.settings.autoBackup || {
    enabled: false,
    destination: 'HARD_DISK',
    intervalMinutes: 60,
    retentionCount: 20,
    hardDiskSubfolder: 'auto',
    googleDriveFolderName: 'Mehregan_ERP_Backups',
    googleDriveFolderId: null,
    downloadOnHardDiskAuto: false,
    lastBackupAt: null,
    lastBackupStatus: null,
    lastBackupDestination: null,
    lastBackupFileName: null,
    lastBackupMessageFa: null,
  };

  const [config, setConfig] = useState<AutoBackupConfig>(initialCfg);
  const [activeTargetDir, setActiveTargetDir] = useState<string>('');
  const [localFiles, setLocalFiles] = useState<LocalBackupFileInfo[]>([]);
  const [driveFiles, setDriveFiles] = useState<GoogleDriveBackupFile[]>([]);
  const [archiveTab, setArchiveTab] = useState<AutoBackupDestination>(
    initialCfg.destination || 'HARD_DISK'
  );

  const [isSavingConfig, setIsSavingConfig] = useState(false);
  const [isRunningBackupNow, setIsRunningBackupNow] = useState(false);
  const [isLoadingLocalFiles, setIsLoadingLocalFiles] = useState(false);
  const [isLoadingDriveFiles, setIsLoadingDriveFiles] = useState(false);
  const [overdueDays, setOverdueDays] = useState<number>(() => getBackupOverdueThresholdDays());
  const [warnOnClose, setWarnOnClose] = useState<boolean>(() => getBackupOnCloseEnabled());
  const [restoringFileName, setRestoringFileName] = useState<string | null>(null);

  // Google Drive Auth State (Access token kept strictly in memory)
  const [driveToken, setDriveToken] = useState<string | null>(() => getCachedGoogleDriveToken());
  const [driveUserEmail, setDriveUserEmail] = useState<string | null>(
    () => getCurrentGoogleDriveUser()?.email || null
  );
  const [driveUserName, setDriveUserName] = useState<string | null>(
    () => getCurrentGoogleDriveUser()?.displayName || null
  );
  const [isSigningInGoogle, setIsSigningInGoogle] = useState(false);

  // Explicit confirmation dialog state for deleting files (Hard Disk & Google Drive)
  const [pendingDelete, setPendingDelete] = useState<{
    source: AutoBackupDestination;
    idOrName: string;
    displayName: string;
  } | null>(null);
  const [isDeletingFile, setIsDeletingFile] = useState(false);

  const isOfflineStandalone =
    foundationData.connection?.connectionStatus === 'OFFLINE_STANDALONE';

  const loadLocalBackupStatus = useCallback(async () => {
    if (isOfflineStandalone) {
      setIsLoadingLocalFiles(false);
      return;
    }
    setIsLoadingLocalFiles(true);
    try {
      const res = await apiFetch('/api/settings/auto-backup');
      const data = await res.json();
      if (res.ok && data.ok) {
        if (data.config) setConfig(data.config);
        if (data.activeTargetDir) setActiveTargetDir(data.activeTargetDir);
        if (Array.isArray(data.localFiles)) setLocalFiles(data.localFiles);
      }
    } catch {
      // ignore transient error
    } finally {
      setIsLoadingLocalFiles(false);
    }
  }, [isOfflineStandalone]);

  const loadDriveFiles = useCallback(
    async (folderName?: string, folderId?: string | null) => {
      const token = getCachedGoogleDriveToken();
      if (!token) {
        setDriveFiles([]);
        return;
      }
      setIsLoadingDriveFiles(true);
      try {
        const result = await listGoogleDriveBackups(
          folderName || config.googleDriveFolderName || 'Mehregan_ERP_Backups',
          folderId !== undefined ? folderId : config.googleDriveFolderId
        );
        setDriveFiles(result.files);
        if (result.folderId && result.folderId !== config.googleDriveFolderId) {
          setConfig((prev) => ({ ...prev, googleDriveFolderId: result.folderId }));
        }
      } catch (err: unknown) {
        onFeedback({
          type: 'ERROR',
          textFa:
            err instanceof Error ? err.message : 'خطا در دریافت لیست بکاپ‌های گوگل درایو.',
        });
      } finally {
        setIsLoadingDriveFiles(false);
      }
    },
    [config.googleDriveFolderName, config.googleDriveFolderId, onFeedback]
  );

  useEffect(() => {
    loadLocalBackupStatus();
    const unsub = initGoogleDriveAuth(({ user, accessToken }) => {
      setDriveToken(accessToken);
      setDriveUserEmail(user?.email || null);
      setDriveUserName(user?.displayName || null);
    });
    const onAutoUpdated = () => {
      loadLocalBackupStatus();
      if (getCachedGoogleDriveToken()) {
        loadDriveFiles();
      }
    };
    window.addEventListener('mehregan:auto-backup-updated', onAutoUpdated);
    return () => {
      unsub();
      window.removeEventListener('mehregan:auto-backup-updated', onAutoUpdated);
    };
  }, [loadLocalBackupStatus, loadDriveFiles]);

  useEffect(() => {
    if (driveToken && archiveTab === 'GOOGLE_DRIVE') {
      loadDriveFiles();
    }
  }, [driveToken, archiveTab, loadDriveFiles]);

  const handleSaveAutoConfig = async (nextConfig?: AutoBackupConfig) => {
    const payload = nextConfig || config;
    if (isOfflineStandalone) {
      onFeedback({
        type: 'SUCCESS',
        textFa: 'در حالت آفلاین مستقل می‌توانید از دکمه «پشتیبان‌گیری فوری همین الان» برای دانلود فایل بکاپ JSON استفاده کنید.',
      });
      return;
    }
    setIsSavingConfig(true);
    try {
      const res = await apiFetch('/api/settings/auto-backup', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data?.messageFa || 'خطا در ذخیره تنظیمات پشتیبان‌گیری خودکار.');
      }
      if (data.config) setConfig(data.config);
      if (data.activeTargetDir) setActiveTargetDir(data.activeTargetDir);
      if (Array.isArray(data.localFiles)) setLocalFiles(data.localFiles);
      onFeedback({ type: 'SUCCESS', textFa: data.messageFa });
      await onRefresh();
    } catch (err: unknown) {
      onFeedback({
        type: 'ERROR',
        textFa: formatFetchErrorMessageFa(err, 'خطا در ذخیره تنظیمات پشتیبان‌گیری خودکار.'),
      });
    } finally {
      setIsSavingConfig(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setIsSigningInGoogle(true);
    try {
      const result = await signInToGoogleDrive();
      setDriveToken(result.accessToken);
      setDriveUserEmail(result.user.email || null);
      setDriveUserName(result.user.displayName || null);
      setArchiveTab('GOOGLE_DRIVE');
      onFeedback({
        type: 'SUCCESS',
        textFa: `اتصال به گوگل درایو با حساب «${result.user.email || result.user.displayName}» برقرار شد.`,
      });
      await loadDriveFiles(config.googleDriveFolderName, config.googleDriveFolderId);
    } catch (err: unknown) {
      onFeedback({
        type: 'ERROR',
        textFa: err instanceof Error ? err.message : 'خطا در ورود به حساب گوگل.',
      });
    } finally {
      setIsSigningInGoogle(false);
    }
  };

  const handleGoogleSignOut = async () => {
    await signOutFromGoogleDrive();
    setDriveToken(null);
    setDriveUserEmail(null);
    setDriveUserName(null);
    setDriveFiles([]);
    onFeedback({
      type: 'SUCCESS',
      textFa: 'اتصال گوگل درایو در این نشست قطع شد.',
    });
  };

  const handleRunBackupNow = async () => {
    setIsRunningBackupNow(true);
    try {
      if (!isOfflineStandalone) {
        await ensureLocalFactoraSyncedBeforeBackup(foundationData?.mehreganInvoiceData);
      }
      if (config.destination === 'HARD_DISK') {
        if (isOfflineStandalone) {
          const offlineBackup = buildOfflineDatabaseBackup(foundationData);
          const jsonText = JSON.stringify(offlineBackup, null, 2);
          const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
          const url = URL.createObjectURL(blob);
          const dateStamp = new Date().toISOString().slice(0, 10);
          const fileName = `mehregan-backup-${dateStamp}.json`;
          const link = document.createElement('a');
          link.href = url;
          link.download = fileName;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          URL.revokeObjectURL(url);
          onFeedback({
            type: 'SUCCESS',
            textFa: `در حالت آفلاین دسکتاپ، فایل پشتیبان (${fileName}) مستقیم دانلود شد.`,
          });
          return;
        }
        // Ensure latest subfolder/retention settings are saved first
        await apiFetch('/api/settings/auto-backup', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(config),
        });
        const res = await apiFetch('/api/settings/auto-backup/run-local', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ isAuto: false }),
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          throw new Error(data?.messageFa || 'خطا در ذخیره بکاپ روی هارد دیسک.');
        }
        if (data.config) setConfig(data.config);
        if (data.activeTargetDir) setActiveTargetDir(data.activeTargetDir);
        if (Array.isArray(data.localFiles)) setLocalFiles(data.localFiles);
        setArchiveTab('HARD_DISK');
        onFeedback({ type: 'SUCCESS', textFa: data.messageFa });
        await onRefresh();
      } else {
        if (!getCachedGoogleDriveToken()) {
          throw new Error('ابتدا با دکمه «ورود با حساب گوگل» به گوگل درایو متصل شوید.');
        }
        let backupObj: unknown;
        if (isOfflineStandalone) {
          backupObj = buildOfflineDatabaseBackup(foundationData);
        } else {
          try {
            const backupRes = await apiFetch('/api/settings/backup');
            const backupData = await backupRes.json();
            if (!backupRes.ok || !backupData?.ok || !backupData.backup) {
              throw new Error(backupData?.messageFa || 'خطا در تهیه خروجی دیتابیس.');
            }
            backupObj = backupData.backup;
          } catch (fetchErr: unknown) {
            if (isFileProtocolRuntime() && isNetworkFetchError(fetchErr)) {
              backupObj = buildOfflineDatabaseBackup(foundationData);
            } else {
              throw fetchErr;
            }
          }
        }
        const uploaded = await uploadBackupToGoogleDrive(
          backupObj,
          config.googleDriveFolderName || 'Mehregan_ERP_Backups',
          config.googleDriveFolderId
        );
        const messageFa = `فایل پشتیبان (${uploaded.fileName}) با موفقیت در گوگل درایو ذخیره شد.`;
        if (!isOfflineStandalone) {
          try {
            const recRes = await apiFetch('/api/settings/auto-backup/record-external', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                status: 'SUCCESS',
                destination: 'GOOGLE_DRIVE',
                fileName: uploaded.fileName,
                googleDriveFolderId: uploaded.folderId,
                messageFa,
                isAuto: false,
              }),
            });
            const recData = await recRes.json();
            if (recData?.config) setConfig(recData.config);
          } catch {
            // non-fatal
          }
        }
        setArchiveTab('GOOGLE_DRIVE');
        await loadDriveFiles(config.googleDriveFolderName, uploaded.folderId);
        onFeedback({ type: 'SUCCESS', textFa: messageFa });
        if (!isOfflineStandalone) {
          await onRefresh();
        }
      }
    } catch (err: unknown) {
      onFeedback({
        type: 'ERROR',
        textFa: formatFetchErrorMessageFa(err, 'خطا در اجرای پشتیبان‌گیری.'),
      });
    } finally {
      setIsRunningBackupNow(false);
    }
  };

  const handleDownloadLocalFile = async (fileName: string) => {
    try {
      const res = await apiFetch(
        `/api/settings/auto-backup/local-files/${encodeURIComponent(fileName)}/download`
      );
      if (!res.ok) {
        throw new Error('خطا در دانلود فایل پشتیبان از هارد.');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err: unknown) {
      onFeedback({
        type: 'ERROR',
        textFa: err instanceof Error ? err.message : 'خطا در دانلود فایل.',
      });
    }
  };

  const handlePreviewRestoreLocal = async (fileName: string) => {
    setRestoringFileName(fileName);
    try {
      const res = await apiFetch(
        `/api/settings/auto-backup/local-files/${encodeURIComponent(fileName)}/download`
      );
      if (!res.ok) {
        throw new Error('خطا در خواندن فایل پشتیبان از هارد دیسک.');
      }
      const parsed = await res.json();
      await onLoadRestorePayload(parsed, fileName);
    } catch (err: unknown) {
      onFeedback({
        type: 'ERROR',
        textFa: err instanceof Error ? err.message : 'خطا در خواندن فایل بکاپ.',
      });
    } finally {
      setRestoringFileName(null);
    }
  };

  const handlePreviewRestoreDrive = async (file: GoogleDriveBackupFile) => {
    setRestoringFileName(file.id);
    try {
      const parsed = await downloadGoogleDriveBackup(file.id);
      await onLoadRestorePayload(parsed, file.name);
    } catch (err: unknown) {
      onFeedback({
        type: 'ERROR',
        textFa: err instanceof Error ? err.message : 'خطا در دانلود فایل بکاپ از گوگل درایو.',
      });
    } finally {
      setRestoringFileName(null);
    }
  };

  const handleConfirmDeleteFile = async () => {
    if (!pendingDelete) return;
    setIsDeletingFile(true);
    try {
      if (pendingDelete.source === 'HARD_DISK') {
        const res = await apiFetch(
          `/api/settings/auto-backup/local-files/${encodeURIComponent(pendingDelete.idOrName)}`,
          { method: 'DELETE' }
        );
        const data = await res.json();
        if (!res.ok || !data.ok) {
          throw new Error(data?.messageFa || 'خطا در حذف فایل از هارد دیسک.');
        }
        if (Array.isArray(data.localFiles)) setLocalFiles(data.localFiles);
        onFeedback({ type: 'SUCCESS', textFa: data.messageFa });
      } else {
        await deleteGoogleDriveBackup(pendingDelete.idOrName);
        onFeedback({
          type: 'SUCCESS',
          textFa: `فایل پشتیبان «${pendingDelete.displayName}» از گوگل درایو حذف شد.`,
        });
        await loadDriveFiles();
      }
      setPendingDelete(null);
    } catch (err: unknown) {
      onFeedback({
        type: 'ERROR',
        textFa: err instanceof Error ? err.message : 'خطا در حذف فایل پشتیبان.',
      });
    } finally {
      setIsDeletingFile(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Automatic Backup Configuration Card */}
      <div className="rounded-2xl border border-indigo-200 dark:border-indigo-900/60 bg-white dark:bg-slate-900 p-6 shadow-xs space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-900/60">
              <Clock className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-black text-slate-900 dark:text-slate-100">
                سیستم پشتیبان‌گیری خودکار (Auto-Backup Scheduler)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                ذخیره‌سازی زمان‌بندی‌شده و خودکار نسخه کامل دیتابیس روی هارد دیسک یا گوگل درایو
              </p>
            </div>
          </div>

          <label className="inline-flex items-center gap-3 px-4 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={config.enabled}
              onChange={(e) => setConfig((prev) => ({ ...prev, enabled: e.target.checked }))}
              className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
            />
            <span className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
              {config.enabled ? 'پشتیبان‌گیری خودکار فعال است' : 'فعال‌سازی پشتیبان‌گیری خودکار'}
            </span>
          </label>
        </div>

        {/* Destination Selection: Hard Disk vs Google Drive */}
        <div className="space-y-2.5">
          <label className="block text-xs font-black text-slate-700 dark:text-slate-200">
            انتخاب محل ذخیره فایل‌های پشتیبان:
          </label>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Option 1: Hard Disk */}
            <button
              type="button"
              onClick={() => {
                setConfig((prev) => ({ ...prev, destination: 'HARD_DISK' }));
                setArchiveTab('HARD_DISK');
              }}
              className={`text-right p-4 rounded-2xl border-2 transition-all cursor-pointer flex items-start gap-3.5 ${
                config.destination === 'HARD_DISK'
                  ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30 shadow-xs'
                  : 'border-slate-200 dark:border-slate-800 hover:border-emerald-300 dark:hover:border-emerald-800 bg-slate-50/50 dark:bg-slate-800/30'
              }`}
            >
              <div
                className={`p-2.5 rounded-xl shrink-0 ${
                  config.destination === 'HARD_DISK'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                <HardDrive className="w-5 h-5" />
              </div>
              <div className="space-y-1 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black text-slate-900 dark:text-slate-100">
                    ذخیره روی هارد دیسک (Hard Drive)
                  </span>
                  {config.destination === 'HARD_DISK' && (
                    <span className="px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-bold">
                      انتخاب‌شده
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                  ذخیره‌سازی خودکار و آفلاین روی هارد سیستم در پوشه امن پشتیبان‌ها حتی بدون نیاز به اتصال اینترنت
                </p>
              </div>
            </button>

            {/* Option 2: Google Drive */}
            <button
              type="button"
              onClick={() => {
                setConfig((prev) => ({ ...prev, destination: 'GOOGLE_DRIVE' }));
                setArchiveTab('GOOGLE_DRIVE');
              }}
              className={`text-right p-4 rounded-2xl border-2 transition-all cursor-pointer flex items-start gap-3.5 ${
                config.destination === 'GOOGLE_DRIVE'
                  ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/30 shadow-xs'
                  : 'border-slate-200 dark:border-slate-800 hover:border-blue-300 dark:hover:border-blue-800 bg-slate-50/50 dark:bg-slate-800/30'
              }`}
            >
              <div
                className={`p-2.5 rounded-xl shrink-0 ${
                  config.destination === 'GOOGLE_DRIVE'
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                <Cloud className="w-5 h-5" />
              </div>
              <div className="space-y-1 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black text-slate-900 dark:text-slate-100">
                    ذخیره ابری در گوگل درایو (Google Drive)
                  </span>
                  {config.destination === 'GOOGLE_DRIVE' && (
                    <span className="px-2 py-0.5 rounded-md bg-blue-600 text-white text-[10px] font-bold">
                      انتخاب‌شده
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                  ارسال خودکار فایل پشتیبان به فضای ابری Google Drive با ایمنی بالا در برابر خرابی یا فرمت شدن هارد
                </p>
              </div>
            </button>
          </div>
        </div>

        {/* Schedule & Destination Specific Settings */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-slate-50/80 dark:bg-slate-800/40 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800">
          <div>
            <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              بازه زمانی پشتیبان‌گیری خودکار:
            </label>
            <select
              value={config.intervalMinutes}
              onChange={(e) =>
                setConfig((prev) => ({ ...prev, intervalMinutes: Number(e.target.value) || 60 }))
              }
              className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-800 dark:text-slate-100"
            >
              {INTERVAL_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {config.destination === 'HARD_DISK' ? (
            <>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  نام پوشه روی هارد دیسک:
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={config.hardDiskSubfolder}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, hardDiskSubfolder: e.target.value }))
                  }
                  placeholder="auto"
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono font-bold text-slate-800 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  سقف نگهداری نسخه‌های خودکار روی هارد:
                </label>
                <select
                  value={config.retentionCount}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, retentionCount: Number(e.target.value) || 20 }))
                  }
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-800 dark:text-slate-100"
                >
                  {RETENTION_OPTIONS.map((cnt) => (
                    <option key={cnt} value={cnt}>
                      حداکثر {cnt.toLocaleString('fa-IR')} نسخه آخر
                    </option>
                  ))}
                </select>
              </div>
            </>
          ) : (
            <>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  نام پوشه در گوگل درایو:
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={config.googleDriveFolderName}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      googleDriveFolderName: e.target.value,
                      googleDriveFolderId: null,
                    }))
                  }
                  placeholder="Mehregan_ERP_Backups"
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono font-bold text-slate-800 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  حداکثر نسخه‌های نمایشی در آرشیو:
                </label>
                <select
                  value={config.retentionCount}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, retentionCount: Number(e.target.value) || 20 }))
                  }
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-800 dark:text-slate-100"
                >
                  {RETENTION_OPTIONS.map((cnt) => (
                    <option key={cnt} value={cnt}>
                      {cnt.toLocaleString('fa-IR')} نسخه
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}
        </div>

        {/* Destination Specific Connection / Path Banner */}
        {config.destination === 'HARD_DISK' ? (
          <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/20 p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 font-bold text-emerald-900 dark:text-emerald-200">
                <FolderOpen className="w-4 h-4 shrink-0" />
                <span>مسیر ذخیره روی هارد دیسک:</span>
              </div>
              <code
                dir="ltr"
                className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 text-[11px] font-mono text-slate-700 dark:text-slate-200 break-all"
              >
                {activeTargetDir || `.mehregan-data/backups/${config.hardDiskSubfolder || 'auto'}`}
              </code>
            </div>
            <label className="flex items-center gap-2 text-[11px] text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(config.downloadOnHardDiskAuto)}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, downloadOnHardDiskAuto: e.target.checked }))
                }
                className="rounded text-emerald-600 focus:ring-emerald-500"
              />
              <span>
                هنگام اجرای پشتیبان‌گیری خودکار روی هارد، یک کپی نیز در پوشه Downloads مرورگر ذخیره شود
              </span>
            </label>
          </div>
        ) : (
          <div className="rounded-xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/50 dark:bg-blue-950/20 p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-black text-blue-950 dark:text-blue-100">
                <Cloud className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <span>
                  {driveToken
                    ? `متصل به گوگل درایو (${driveUserName || driveUserEmail || 'حساب تاییدشده'})`
                    : 'برای پشتیبان‌گیری در گوگل درایو، وارد حساب گوگل شوید'}
                </span>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-400">
                {driveToken
                  ? `دسترسی فقط به فایل‌های بکاپ ساخته شده توسط این برنامه در پوشه «${config.googleDriveFolderName}» فعال است.`
                  : 'برنامه تنها به پوشه و فایل‌های پشتیبان ایجادشده توسط خودش در Google Drive دسترسی خواهد داشت.'}
              </p>
            </div>

            {driveToken ? (
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 text-xs font-bold border border-emerald-200 dark:border-emerald-800">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  متصل
                </span>
                <button
                  type="button"
                  onClick={handleGoogleSignOut}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  قطع اتصال
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={isSigningInGoogle}
                onClick={handleGoogleSignIn}
                className="inline-flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 shadow-xs text-xs font-bold transition-all cursor-pointer disabled:opacity-60"
              >
                <span className="w-5 h-5 shrink-0 inline-block">
                  <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" style={{ display: 'block' }}>
                    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                    <path fill="none" d="M0 0h48v48H0z" />
                  </svg>
                </span>
                <span>{isSigningInGoogle ? 'در حال اتصال...' : 'Sign in with Google · اتصال به گوگل درایو'}</span>
              </button>
            )}
          </div>
        )}

        {/* Overdue Warning & Close Reminder Preferences */}
        <div className="p-3.5 rounded-xl bg-amber-50/60 dark:bg-amber-950/25 border border-amber-200/80 dark:border-amber-800/60 flex flex-wrap items-center justify-between gap-3 text-xs">
          <label className="inline-flex items-center gap-2 font-bold text-amber-950 dark:text-amber-100">
            <span>نمایش هشدار تأخیر اگر بیش از</span>
            <select
              value={overdueDays}
              onChange={(e) => {
                const v = Number(e.target.value) || 3;
                setOverdueDays(v);
                setBackupOverdueThresholdDays(v);
              }}
              className="h-8 px-2 rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 text-xs font-black tabular-nums"
            >
              <option value={1}>۱ روز</option>
              <option value={2}>۲ روز</option>
              <option value={3}>۳ روز</option>
              <option value={7}>۷ روز</option>
              <option value={14}>۱۴ روز</option>
            </select>
            <span>از آخرین بکاپ گذشته باشد</span>
          </label>
          <label className="inline-flex items-center gap-2 font-bold text-amber-950 dark:text-amber-100 cursor-pointer">
            <input
              type="checkbox"
              checked={warnOnClose}
              onChange={(e) => {
                const next = e.target.checked;
                setWarnOnClose(next);
                setBackupOnCloseEnabled(next);
              }}
              className="w-4 h-4 accent-amber-600"
            />
            <span>یادآوری پشتیبان‌گیری هنگام بستن برنامه</span>
          </label>
        </div>

        {/* Last Backup Status & Action Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="text-xs space-y-1">
            {config.lastBackupAt ? (
              <div className="flex flex-wrap items-center gap-2">
                {config.lastBackupStatus === 'ERROR' ? (
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                )}
                <span className="font-bold text-slate-800 dark:text-slate-200">
                  آخرین پشتیبان:{' '}
                  {new Date(config.lastBackupAt).toLocaleString('fa-IR')}
                </span>
                <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-bold">
                  {config.lastBackupDestination === 'GOOGLE_DRIVE' ? 'گوگل درایو' : 'هارد دیسک'}
                </span>
                {config.lastBackupFileName && (
                  <span dir="ltr" className="font-mono text-[11px] text-slate-500">
                    {config.lastBackupFileName}
                  </span>
                )}
              </div>
            ) : (
              <span className="text-slate-500 dark:text-slate-400">
                هنوز پشتیبان‌گیری خودکاری ثبت نشده است.
              </span>
            )}
            {config.lastBackupMessageFa && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {config.lastBackupMessageFa}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={isSavingConfig}
              onClick={() => handleSaveAutoConfig()}
              className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-extrabold shadow-xs transition-colors cursor-pointer inline-flex items-center gap-2"
            >
              {isSavingConfig ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              <span>ذخیره تنظیمات زمان‌بندی</span>
            </button>

            <button
              type="button"
              disabled={isRunningBackupNow}
              onClick={handleRunBackupNow}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-extrabold shadow-xs transition-colors cursor-pointer inline-flex items-center gap-2"
            >
              {isRunningBackupNow ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <Play className="w-4 h-4" />
              )}
              <span>
                {config.destination === 'GOOGLE_DRIVE'
                  ? 'آپلود فوری بکاپ به گوگل درایو'
                  : 'اجرای فوری بکاپ روی هارد دیسک'}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Backup Files Archive (Hard Disk & Google Drive) */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <div>
              <h3 className="text-sm font-black text-slate-900 dark:text-slate-100">
                آرشیو نسخه‌های پشتیبان ذخیره‌شده
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                مشاهده، دانلود، بازگردانی مستقیم یا حذف نسخه‌های موجود روی هارد دیسک و گوگل درایو
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold">
              <button
                type="button"
                onClick={() => setArchiveTab('HARD_DISK')}
                className={`px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                  archiveTab === 'HARD_DISK'
                    ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-300 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <HardDrive className="w-3.5 h-3.5" />
                <span>هارد دیسک ({localFiles.length.toLocaleString('fa-IR')})</span>
              </button>
              <button
                type="button"
                onClick={() => setArchiveTab('GOOGLE_DRIVE')}
                className={`px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                  archiveTab === 'GOOGLE_DRIVE'
                    ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-300 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <Cloud className="w-3.5 h-3.5" />
                <span>گوگل درایو ({driveFiles.length.toLocaleString('fa-IR')})</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                if (archiveTab === 'HARD_DISK') loadLocalBackupStatus();
                else loadDriveFiles();
              }}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
              title="بروزرسانی لیست"
            >
              <RefreshCw
                className={`w-4 h-4 ${
                  (archiveTab === 'HARD_DISK' ? isLoadingLocalFiles : isLoadingDriveFiles)
                    ? 'animate-spin'
                    : ''
                }`}
              />
            </button>
          </div>
        </div>

        {archiveTab === 'HARD_DISK' ? (
          localFiles.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-dashed border-slate-200 dark:border-slate-700">
              هنوز فایل پشتیبانی در پوشه هارد دیسک ذخیره نشده است. برای ذخیره اولین نسخه، دکمه «اجرای فوری بکاپ روی هارد دیسک» را بزنید.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300">
                    <th className="py-2.5 px-3">نام فایل</th>
                    <th className="py-2.5 px-3">تاریخ و ساعت</th>
                    <th className="py-2.5 px-3">حجم</th>
                    <th className="py-2.5 px-3 text-left">عملیات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {localFiles.map((file) => (
                    <tr
                      key={file.fileName}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      <td className="py-2.5 px-3 font-mono font-bold text-slate-800 dark:text-slate-200" dir="ltr">
                        {file.fileName}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                        {new Date(file.createdAt).toLocaleString('fa-IR')}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-600 dark:text-slate-400">
                        {formatFileSize(file.sizeBytes)}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleDownloadLocalFile(file.fileName)}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                            دانلود
                          </button>
                          <button
                            type="button"
                            disabled={restoringFileName === file.fileName}
                            onClick={() => handlePreviewRestoreLocal(file.fileName)}
                            className="px-2.5 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 dark:hover:bg-blue-900/60 text-blue-700 dark:text-blue-300 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            {restoringFileName === file.fileName ? 'در حال بررسی...' : 'بازگردانی'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setPendingDelete({
                                source: 'HARD_DISK',
                                idOrName: file.fileName,
                                displayName: file.fileName,
                              })
                            }
                            className="px-2.5 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            حذف
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : !driveToken ? (
          <div className="p-8 text-center space-y-3 bg-blue-50/40 dark:bg-blue-950/20 rounded-xl border border-dashed border-blue-200 dark:border-blue-800">
            <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
              برای مشاهده و مدیریت نسخه‌های پشتیبان ذخیره‌شده در گوگل درایو، ابتدا وارد حساب گوگل خود شوید.
            </p>
            <button
              type="button"
              disabled={isSigningInGoogle}
              onClick={handleGoogleSignIn}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 shadow-xs text-xs font-bold cursor-pointer"
            >
              <span>Sign in with Google · ورود به گوگل درایو</span>
            </button>
          </div>
        ) : driveFiles.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-dashed border-slate-200 dark:border-slate-700">
            هنوز هیچ فایل پشتیبانی در پوشه «{config.googleDriveFolderName}» گوگل درایو یافت نشد.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300">
                  <th className="py-2.5 px-3">نام فایل در گوگل درایو</th>
                  <th className="py-2.5 px-3">تاریخ آپلود</th>
                  <th className="py-2.5 px-3">حجم</th>
                  <th className="py-2.5 px-3 text-left">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {driveFiles.map((file) => (
                  <tr
                    key={file.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                  >
                    <td className="py-2.5 px-3 font-mono font-bold text-slate-800 dark:text-slate-200" dir="ltr">
                      {file.name}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                      {new Date(file.createdTime).toLocaleString('fa-IR')}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-600 dark:text-slate-400">
                      {formatFileSize(file.size)}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="flex items-center justify-end gap-1.5">
                        {file.webViewLink && (
                          <a
                            href={file.webViewLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-bold inline-flex items-center gap-1"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            مشاهده
                          </a>
                        )}
                        <button
                          type="button"
                          disabled={restoringFileName === file.id}
                          onClick={() => handlePreviewRestoreDrive(file)}
                          className="px-2.5 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 dark:hover:bg-blue-900/60 text-blue-700 dark:text-blue-300 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          {restoringFileName === file.id ? 'در حال دریافت...' : 'بازگردانی'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setPendingDelete({
                              source: 'GOOGLE_DRIVE',
                              idOrName: file.id,
                              displayName: file.name,
                            })
                          }
                          className="px-2.5 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          حذف
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Mandatory Explicit Confirmation Dialog Before Deleting Backup Files */}
      <ConfirmDeleteModal
        isOpen={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        onConfirm={handleConfirmDeleteFile}
        isLoading={isDeletingFile}
        title={
          pendingDelete?.source === 'GOOGLE_DRIVE'
            ? 'تایید حذف فایل از گوگل درایو'
            : 'تایید حذف فایل پشتیبان از هارد دیسک'
        }
        message={
          pendingDelete?.source === 'GOOGLE_DRIVE'
            ? `آیا از حذف فایل پشتیبان «${pendingDelete.displayName}» از فضای گوگل درایو خود مطمئن هستید؟ این عملیات قابل بازگشت نیست.`
            : `آیا از حذف فایل پشتیبان «${pendingDelete?.displayName}» از پوشه هارد دیسک مطمئن هستید؟`
        }
        details={
          pendingDelete
            ? `محل فایل: ${
                pendingDelete.source === 'GOOGLE_DRIVE' ? 'Google Drive' : 'هارد دیسک سرور'
              }\nنام فایل: ${pendingDelete.displayName}`
            : undefined
        }
        confirmText="تایید و حذف فایل"
        cancelText="انصراف"
      />
    </div>
  );
};
