import React, { useEffect, useState } from 'react';
import { DatabaseBackup, AlertTriangle, Settings, X } from 'lucide-react';
import { FoundationDataResponse } from '../../types/foundation';
import { Button } from '../ui';
import {
  getBackupOverdueThresholdDays,
  getLatestBackupIso,
  getBackupOnCloseEnabled,
  recordManualBackupTimestamp,
} from '../../utils/printTemplateSettings';
import { apiFetch } from '../../utils/apiClient';
import { buildOfflineDatabaseBackup } from '../../utils/offlineBackupRestore';
import { showToast } from '../ui/ToastProvider';

interface AutoBackupOverdueBannerProps {
  foundationData: FoundationDataResponse;
  onOpenBackupSettings: () => void;
}

export async function downloadQuickBackupSnapshot(
  foundationData: FoundationDataResponse
): Promise<boolean> {
  try {
    let backupObj: unknown;
    try {
      const res = await apiFetch('/api/settings/backup');
      const data = await res.json();
      if (!res.ok || !data?.ok || !data.backup) {
        throw new Error(data?.messageFa || 'خطا در تهیه نسخه پشتیبان');
      }
      backupObj = data.backup;
    } catch {
      backupObj = buildOfflineDatabaseBackup(foundationData);
    }

    const blob = new Blob([JSON.stringify(backupObj, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `mehregan-backup-${dateStamp}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    recordManualBackupTimestamp();
    showToast({
      variant: 'success',
      title: 'پشتیبان‌گیری انجام شد',
      message: 'فایل نسخه پشتیبان با موفقیت دانلود و ذخیره گردید.',
    });
    return true;
  } catch (err) {
    showToast({
      variant: 'error',
      title: 'خطا در پشتیبان‌گیری',
      message: err instanceof Error ? err.message : 'عملیات پشتیبان‌گیری ناموفق بود.',
    });
    return false;
  }
}

export const AutoBackupOverdueBanner: React.FC<AutoBackupOverdueBannerProps> = ({
  foundationData,
  onOpenBackupSettings,
}) => {
  const [tick, setTick] = useState(0);
  const [dismissed, setDismissed] = useState(false);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    const onUpdated = () => {
      setTick((t) => t + 1);
      setDismissed(false);
    };
    window.addEventListener('mehregan:auto-backup-updated', onUpdated);
    return () => window.removeEventListener('mehregan:auto-backup-updated', onUpdated);
  }, []);

  // Optional close reminder when backup-on-close is enabled
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!getBackupOnCloseEnabled()) return;
      const latestIso = getLatestBackupIso(foundationData.settings?.autoBackup?.lastBackupAt);
      const ageHours = latestIso ? (Date.now() - new Date(latestIso).getTime()) / 36e5 : 999;
      if (ageHours >= 6) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [foundationData.settings?.autoBackup?.lastBackupAt]);

  if (dismissed) return null;

  void tick;
  const thresholdDays = getBackupOverdueThresholdDays();
  const latestIso = getLatestBackupIso(foundationData.settings?.autoBackup?.lastBackupAt);
  const daysSince = latestIso
    ? Math.floor((Date.now() - new Date(latestIso).getTime()) / 86_400_000)
    : null;

  const isOverdue = daysSince === null || daysSince >= thresholdDays;
  if (!isOverdue) return null;

  const handleBackupNow = async () => {
    setRunning(true);
    try {
      await downloadQuickBackupSnapshot(foundationData);
    } finally {
      setRunning(false);
    }
  };

  return (
    <div
      dir="rtl"
      className="no-print mb-3 px-4 py-2.5 rounded-xl bg-amber-50/90 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/70 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950 dark:text-amber-100"
    >
      <div className="flex items-center gap-2">
        <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
        <span>
          {daysSince === null ? (
            <strong>هنوز هیچ نسخه پشتیبانی در این سیستم ثبت نشده است.</strong>
          ) : (
            <span>
              از آخرین پشتیبان‌گیری{' '}
              <strong className="tabular-nums">{daysSince.toLocaleString('fa-IR')}</strong> روز گذشته است.
            </span>
          )}{' '}
          برای حفظ امنیت اطلاعات، پیشنهاد می‌شود یک نسخه پشتیبان تهیه کنید.
        </span>
      </div>
      <div className="flex items-center gap-1.5">
        <Button
          type="button"
          variant="warning"
          size="sm"
          onClick={handleBackupNow}
          disabled={running}
          leftIcon={<DatabaseBackup className="w-3.5 h-3.5" />}
          className="h-7 text-[11px] font-bold"
        >
          {running ? 'در حال تهیه...' : 'پشتیبان‌گیری الان'}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onOpenBackupSettings}
          leftIcon={<Settings className="w-3.5 h-3.5" />}
          className="h-7 text-[11px] font-bold"
        >
          تنظیمات زمان‌بندی
        </Button>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="p-1 rounded text-amber-700/70 hover:text-amber-950 dark:text-amber-300/70 dark:hover:text-white cursor-pointer"
          aria-label="بستن موقت هشدار"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
