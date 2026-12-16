import React, { useEffect, useRef } from 'react';
import { FoundationDataResponse } from '../types/foundation';
import { apiFetch } from '../utils/apiClient';
import {
  getCachedGoogleDriveToken,
  initGoogleDriveAuth,
  uploadBackupToGoogleDrive,
} from '../utils/googleDriveBackup';

interface AutoBackupSchedulerProps {
  foundationData: FoundationDataResponse | null;
  onBackupCompleted?: () => void;
}

/**
 * Background scheduler active across the entire app session.
 * - Handles Google Drive automatic uploads when enabled and user has connected Google Drive in this session.
 * - Triggers optional browser hard-disk auto-download mirror when configured alongside server-side disk snapshots.
 */
export const AutoBackupScheduler: React.FC<AutoBackupSchedulerProps> = ({
  foundationData,
  onBackupCompleted,
}) => {
  const runningRef = useRef(false);
  const lastDownloadedAtRef = useRef<string | null>(null);

  useEffect(() => {
    const unsubscribe = initGoogleDriveAuth(() => {
      window.dispatchEvent(new CustomEvent('mehregan:gdrive-auth-changed'));
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const cfg = foundationData?.settings?.autoBackup;
    if (!cfg?.enabled) return;
    if (foundationData?.connection?.connectionStatus === 'OFFLINE_STANDALONE') return;

    const canManage =
      foundationData?.activeUser?.isInitialAdmin ||
      foundationData?.activeUser?.assignedRoles?.includes('ADMIN') ||
      foundationData?.activeUser?.assignedRoles?.includes('OWNER');
    if (!canManage) return;

    const intervalMs = Math.max(5, Number(cfg.intervalMinutes) || 60) * 60_000;

    const checkAndRun = async () => {
      if (runningRef.current) return;
      const nowMs = Date.now();
      const lastMs = cfg.lastBackupAt ? new Date(cfg.lastBackupAt).getTime() : 0;

      // Mirror download on client hard drive if user enabled downloadOnHardDiskAuto and server just wrote a newer local backup
      if (
        cfg.destination === 'HARD_DISK' &&
        cfg.downloadOnHardDiskAuto &&
        cfg.lastBackupAt &&
        cfg.lastBackupStatus === 'SUCCESS' &&
        lastDownloadedAtRef.current !== cfg.lastBackupAt &&
        nowMs - lastMs < 120_000
      ) {
        lastDownloadedAtRef.current = cfg.lastBackupAt;
        try {
          const res = await apiFetch('/api/settings/backup');
          const data = await res.json();
          if (data?.ok && data.backup) {
            const blob = new Blob([JSON.stringify(data.backup, null, 2)], {
              type: 'application/json;charset=utf-8',
            });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = cfg.lastBackupFileName || `mehregan-auto-backup-${new Date().toISOString().slice(0, 10)}.json`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);
          }
        } catch {
          // silent non-blocking fallback
        }
      }

      if (cfg.destination !== 'GOOGLE_DRIVE') return;
      if (lastMs > 0 && nowMs - lastMs < intervalMs) return;

      const driveToken = getCachedGoogleDriveToken();
      if (!driveToken) {
        // User has not signed in to Google Drive in this browser session yet
        window.dispatchEvent(new CustomEvent('mehregan:gdrive-needs-auth'));
        return;
      }

      runningRef.current = true;
      try {
        const res = await apiFetch('/api/settings/backup');
        const data = await res.json();
        if (!res.ok || !data?.ok || !data.backup) {
          throw new Error(data?.messageFa || 'خطا در تهیه اطلاعات بکاپ برای گوگل درایو.');
        }

        const uploaded = await uploadBackupToGoogleDrive(
          data.backup,
          cfg.googleDriveFolderName || 'Mehregan_ERP_Backups',
          cfg.googleDriveFolderId
        );

        await apiFetch('/api/settings/auto-backup/record-external', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            status: 'SUCCESS',
            destination: 'GOOGLE_DRIVE',
            fileName: uploaded.fileName,
            googleDriveFolderId: uploaded.folderId,
            messageFa: `پشتیبان خودکار با موفقیت در گوگل درایو ذخیره شد (${uploaded.fileName}).`,
            isAuto: true,
          }),
        });

        window.dispatchEvent(new CustomEvent('mehregan:auto-backup-updated'));
        onBackupCompleted?.();
      } catch (err: unknown) {
        try {
          await apiFetch('/api/settings/auto-backup/record-external', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              status: 'ERROR',
              destination: 'GOOGLE_DRIVE',
              messageFa:
                err instanceof Error ? err.message : 'خطا در آپلود خودکار بکاپ به گوگل درایو.',
              isAuto: true,
            }),
          });
        } catch {
          // ignore secondary error
        }
      } finally {
        runningRef.current = false;
      }
    };

    const initialTimer = window.setTimeout(checkAndRun, 6000);
    const intervalId = window.setInterval(checkAndRun, 30_000);
    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(intervalId);
    };
  }, [
    foundationData?.settings?.autoBackup,
    foundationData?.activeUser,
    onBackupCompleted,
  ]);

  return null;
};
