import fs from 'fs';
import path from 'path';
import { BACKUPS_ROOT_DIR } from './paths';
import { AutoBackupConfig, LocalBackupFileInfo } from '../types/foundation';

export const DEFAULT_AUTO_BACKUP_CONFIG: AutoBackupConfig = {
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

export function sanitizeSubfolderName(raw?: string | null): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);
  return cleaned || 'auto';
}

export function sanitizeDriveFolderName(raw?: string | null): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[\\/:*?"<>|]/g, '_')
    .slice(0, 64);
  return cleaned || 'Mehregan_ERP_Backups';
}

export function normalizeAutoBackupConfig(raw?: Partial<AutoBackupConfig> | null): AutoBackupConfig {
  const base = DEFAULT_AUTO_BACKUP_CONFIG;
  const intervalRaw = Number(raw?.intervalMinutes);
  const retentionRaw = Number(raw?.retentionCount);

  return {
    enabled: Boolean(raw?.enabled),
    destination: raw?.destination === 'GOOGLE_DRIVE' ? 'GOOGLE_DRIVE' : 'HARD_DISK',
    intervalMinutes:
      Number.isFinite(intervalRaw) && intervalRaw >= 5 && intervalRaw <= 10080
        ? Math.round(intervalRaw)
        : base.intervalMinutes,
    retentionCount:
      Number.isFinite(retentionRaw) && retentionRaw >= 1 && retentionRaw <= 200
        ? Math.round(retentionRaw)
        : base.retentionCount,
    hardDiskSubfolder: sanitizeSubfolderName(raw?.hardDiskSubfolder ?? base.hardDiskSubfolder),
    googleDriveFolderName: sanitizeDriveFolderName(raw?.googleDriveFolderName ?? base.googleDriveFolderName),
    googleDriveFolderId: raw?.googleDriveFolderId ? String(raw.googleDriveFolderId).trim() : null,
    downloadOnHardDiskAuto: Boolean(raw?.downloadOnHardDiskAuto),
    lastBackupAt: raw?.lastBackupAt ?? null,
    lastBackupStatus:
      raw?.lastBackupStatus === 'SUCCESS' || raw?.lastBackupStatus === 'ERROR'
        ? raw.lastBackupStatus
        : null,
    lastBackupDestination:
      raw?.lastBackupDestination === 'HARD_DISK' || raw?.lastBackupDestination === 'GOOGLE_DRIVE'
        ? raw.lastBackupDestination
        : null,
    lastBackupFileName: raw?.lastBackupFileName ?? null,
    lastBackupMessageFa: raw?.lastBackupMessageFa ?? null,
  };
}

export function resolveConfinedBackupDir(subfolder?: string | null): {
  rootDir: string;
  subfolder: string;
  targetDir: string;
} {
  const rootDir = path.resolve(BACKUPS_ROOT_DIR);
  if (!fs.existsSync(rootDir)) {
    fs.mkdirSync(rootDir, { recursive: true });
  }
  const safeSubfolder = sanitizeSubfolderName(subfolder);
  const targetDir = path.resolve(rootDir, safeSubfolder);
  if (!targetDir.startsWith(rootDir + path.sep)) {
    throw new Error('مسیر پوشه پشتیبان نامعتبر است.');
  }
  if (!fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir, { recursive: true });
  }
  return { rootDir, subfolder: safeSubfolder, targetDir };
}

export function resolveConfinedBackupFilePath(
  fileName: string,
  subfolder?: string | null
): { targetDir: string; subfolder: string; filePath: string; safeFileName: string } {
  const safeFileName = path.basename(String(fileName || '').trim());
  if (!/^[a-zA-Z0-9._-]+\.json$/i.test(safeFileName)) {
    throw new Error('نام فایل پشتیبان معتبر نیست.');
  }
  const { targetDir, subfolder: safeSubfolder } = resolveConfinedBackupDir(subfolder);
  const filePath = path.resolve(targetDir, safeFileName);
  if (!filePath.startsWith(targetDir + path.sep)) {
    throw new Error('دسترسی به مسیر خارج از پوشه پشتیبان مجاز نیست.');
  }
  return { targetDir, subfolder: safeSubfolder, filePath, safeFileName };
}

export function writeLocalHardDiskBackup(
  backupPayload: unknown,
  config: AutoBackupConfig
): { fileInfo: LocalBackupFileInfo; deletedOldCount: number } {
  const { subfolder, targetDir } = resolveConfinedBackupDir(config.hardDiskSubfolder);
  const now = new Date();
  const stamp = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('-') +
    '_' +
    [
      String(now.getHours()).padStart(2, '0'),
      String(now.getMinutes()).padStart(2, '0'),
      String(now.getSeconds()).padStart(2, '0'),
    ].join('-');

  const fileName = `mehregan-auto-backup-${stamp}.json`;
  const { filePath } = resolveConfinedBackupFilePath(fileName, subfolder);
  const tmpPath = `${filePath}.tmp`;

  const jsonContent = JSON.stringify(backupPayload, null, 2);
  fs.writeFileSync(tmpPath, jsonContent, 'utf8');
  fs.renameSync(tmpPath, filePath);

  const stat = fs.statSync(filePath);
  const fileInfo: LocalBackupFileInfo = {
    fileName,
    subfolder,
    relativePath: path.join('backups', subfolder, fileName),
    fullPath: filePath,
    sizeBytes: stat.size,
    createdAt: now.toISOString(),
    isAutoBackup: true,
  };

  // Enforce retention count for auto backups in this folder
  let deletedOldCount = 0;
  const maxKeep = Math.max(1, Number(config.retentionCount) || 20);
  const autoFiles = fs
    .readdirSync(targetDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && /^mehregan-auto-backup-.*\.json$/i.test(entry.name))
    .map((entry) => {
      const p = path.resolve(targetDir, entry.name);
      const st = fs.statSync(p);
      return { name: entry.name, path: p, mtimeMs: st.mtimeMs };
    })
    .sort((a, b) => b.mtimeMs - a.mtimeMs);

  if (autoFiles.length > maxKeep) {
    for (const oldFile of autoFiles.slice(maxKeep)) {
      if (oldFile.path.startsWith(targetDir + path.sep)) {
        try {
          fs.unlinkSync(oldFile.path);
          deletedOldCount++;
        } catch {
          // ignore deletion failure for locked file
        }
      }
    }
  }

  return { fileInfo, deletedOldCount };
}

export function listLocalHardDiskBackups(subfolder?: string | null): {
  backupsRootDir: string;
  activeSubfolder: string;
  activeTargetDir: string;
  files: LocalBackupFileInfo[];
} {
  const { rootDir, subfolder: safeSubfolder, targetDir } = resolveConfinedBackupDir(subfolder);
  const entries = fs
    .readdirSync(targetDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith('.json'));

  const files: LocalBackupFileInfo[] = entries
    .map((entry) => {
      const fullPath = path.resolve(targetDir, entry.name);
      if (!fullPath.startsWith(targetDir + path.sep)) {
        return null;
      }
      const st = fs.statSync(fullPath);
      return {
        fileName: entry.name,
        subfolder: safeSubfolder,
        relativePath: path.join('backups', safeSubfolder, entry.name),
        fullPath,
        sizeBytes: st.size,
        createdAt: st.mtime.toISOString(),
        isAutoBackup: entry.name.startsWith('mehregan-auto-backup-'),
      };
    })
    .filter((item): item is LocalBackupFileInfo => item !== null)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  return {
    backupsRootDir: rootDir,
    activeSubfolder: safeSubfolder,
    activeTargetDir: targetDir,
    files,
  };
}

export function readLocalHardDiskBackupJson(fileName: string, subfolder?: string | null): unknown {
  const { filePath } = resolveConfinedBackupFilePath(fileName, subfolder);
  if (!fs.existsSync(filePath)) {
    throw new Error('فایل پشتیبان مورد نظر روی هارد یافت نشد.');
  }
  const raw = fs.readFileSync(filePath, 'utf8');
  return JSON.parse(raw);
}

export function deleteLocalHardDiskBackupFile(fileName: string, subfolder?: string | null): void {
  const { filePath } = resolveConfinedBackupFilePath(fileName, subfolder);
  if (!fs.existsSync(filePath)) {
    throw new Error('فایل پشتیبان مورد نظر برای حذف یافت نشد.');
  }
  fs.unlinkSync(filePath);
}
