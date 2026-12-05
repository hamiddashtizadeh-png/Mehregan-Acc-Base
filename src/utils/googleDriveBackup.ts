import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export const SCOPES = ['https://www.googleapis.com/auth/drive.file'];

const firebaseApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(firebaseApp);

const provider = new GoogleAuthProvider();
for (const scope of SCOPES) {
  provider.addScope(scope);
}
provider.setCustomParameters({
  prompt: 'select_account',
});

// In-memory OAuth access token cache only (never stored in localStorage/sessionStorage)
let isSigningIn = false;
let cachedAccessToken: string | null = null;
let currentGoogleUser: User | null = null;

export interface GoogleDriveBackupFile {
  id: string;
  name: string;
  size: number;
  createdTime: string;
  webViewLink?: string;
}

export function initGoogleDriveAuth(
  onStateChange: (state: { user: User | null; accessToken: string | null; needsAuth: boolean }) => void
): () => void {
  return onAuthStateChanged(auth, (user) => {
    currentGoogleUser = user;
    if (user && cachedAccessToken) {
      onStateChange({ user, accessToken: cachedAccessToken, needsAuth: false });
    } else if (!isSigningIn) {
      if (!user) {
        cachedAccessToken = null;
      }
      onStateChange({ user, accessToken: cachedAccessToken, needsAuth: !cachedAccessToken });
    }
  });
}

export async function signInToGoogleDrive(): Promise<{ user: User; accessToken: string }> {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('توکن دسترسی گوگل درایو از احراز هویت دریافت نشد. لطفاً مجدداً تلاش کنید.');
    }
    cachedAccessToken = credential.accessToken;
    currentGoogleUser = result.user;
    return { user: result.user, accessToken: cachedAccessToken };
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code;
    if (code === 'auth/popup-closed-by-user') {
      throw new Error('پنجره ورود به حساب گوگل توسط کاربر بسته شد.');
    }
    if (code === 'auth/popup-blocked') {
      throw new Error('پنجره ورود گوگل توسط مرورگر مسدود شد؛ لطفاً بازشدن پنجره (Pop-up) را مجاز کنید.');
    }
    throw new Error(
      err instanceof Error ? err.message : 'خطا در اتصال به حساب گوگل درایو.'
    );
  } finally {
    isSigningIn = false;
  }
}

export async function signOutFromGoogleDrive(): Promise<void> {
  cachedAccessToken = null;
  currentGoogleUser = null;
  await auth.signOut();
}

export function getCachedGoogleDriveToken(): string | null {
  return cachedAccessToken;
}

export function getCurrentGoogleDriveUser(): User | null {
  return currentGoogleUser;
}

function escapeDriveQueryValue(val: string): string {
  return val.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

async function driveFetch(url: string, accessToken: string, init?: RequestInit): Promise<Response> {
  const headers = new Headers(init?.headers || {});
  headers.set('Authorization', `Bearer ${accessToken}`);
  const res = await fetch(url, { ...init, headers });
  if (res.status === 401) {
    cachedAccessToken = null;
    throw new Error('نشست اتصال به گوگل درایو منقضی شده است؛ لطفاً دوباره با گوگل وارد شوید.');
  }
  return res;
}

export async function ensureDriveBackupFolder(
  folderName: string,
  existingFolderId?: string | null
): Promise<{ folderId: string; folderName: string }> {
  const token = cachedAccessToken;
  if (!token) {
    throw new Error('ابتدا با حساب گوگل وارد شوید تا دسترسی گوگل درایو برقرار شود.');
  }

  const safeName = (folderName || 'Mehregan_ERP_Backups').trim() || 'Mehregan_ERP_Backups';

  // Verify existing folder ID if cached
  if (existingFolderId) {
    const checkRes = await driveFetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(existingFolderId)}?fields=id,name,trashed`,
      token
    );
    if (checkRes.ok) {
      const folderMeta = (await checkRes.json()) as { id?: string; name?: string; trashed?: boolean };
      if (folderMeta.id && !folderMeta.trashed) {
        return { folderId: folderMeta.id, folderName: folderMeta.name || safeName };
      }
    }
  }

  // Search for app-created folder by name
  const query = `name='${escapeDriveQueryValue(
    safeName
  )}' and mimeType='application/vnd.google-apps.folder' and trashed=false`;
  const searchRes = await driveFetch(
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
      query
    )}&fields=files(id,name)&pageSize=5`,
    token
  );
  if (searchRes.ok) {
    const searchJson = (await searchRes.json()) as { files?: Array<{ id: string; name: string }> };
    if (searchJson.files && searchJson.files.length > 0) {
      return {
        folderId: searchJson.files[0].id,
        folderName: searchJson.files[0].name,
      };
    }
  }

  // Create new folder in Drive
  const createRes = await driveFetch(
    'https://www.googleapis.com/drive/v3/files?fields=id,name',
    token,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: safeName,
        mimeType: 'application/vnd.google-apps.folder',
      }),
    }
  );
  if (!createRes.ok) {
    const errText = await createRes.text();
    throw new Error(`خطا در ایجاد پوشه بکاپ در گوگل درایو: ${errText}`);
  }
  const created = (await createRes.json()) as { id: string; name: string };
  return { folderId: created.id, folderName: created.name || safeName };
}

export async function uploadBackupToGoogleDrive(
  backupPayload: unknown,
  folderName: string,
  existingFolderId?: string | null
): Promise<{
  fileId: string;
  fileName: string;
  folderId: string;
  sizeBytes: number;
  createdTime: string;
  webViewLink?: string;
}> {
  const token = cachedAccessToken;
  if (!token) {
    throw new Error('اتصال به گوگل درایو برقرار نیست؛ لطفاً ابتدا وارد حساب گوگل شوید.');
  }

  const { folderId } = await ensureDriveBackupFolder(folderName, existingFolderId);
  const now = new Date();
  const stamp =
    [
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
  const jsonContent = JSON.stringify(backupPayload, null, 2);

  const boundary = `mehregan_backup_${Date.now()}_${Math.random().toString(36).slice(2)}`;
  const metadata = {
    name: fileName,
    mimeType: 'application/json',
    parents: [folderId],
    description: 'پشتیبان خودکار سامانه حسابداری و مدیریت مهرگان',
  };

  const multipartBody =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${jsonContent}\r\n` +
    `--${boundary}--`;

  const uploadRes = await driveFetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,size,createdTime,webViewLink',
    token,
    {
      method: 'POST',
      headers: {
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    }
  );

  if (!uploadRes.ok) {
    const errText = await uploadRes.text();
    throw new Error(`خطا در آپلود فایل پشتیبان به گوگل درایو: ${errText}`);
  }

  const uploaded = (await uploadRes.json()) as {
    id: string;
    name: string;
    size?: string;
    createdTime?: string;
    webViewLink?: string;
  };

  return {
    fileId: uploaded.id,
    fileName: uploaded.name || fileName,
    folderId,
    sizeBytes: Number(uploaded.size || jsonContent.length),
    createdTime: uploaded.createdTime || now.toISOString(),
    webViewLink: uploaded.webViewLink,
  };
}

export async function listGoogleDriveBackups(
  folderName: string,
  existingFolderId?: string | null
): Promise<{ folderId: string; files: GoogleDriveBackupFile[] }> {
  const token = cachedAccessToken;
  if (!token) {
    return { folderId: existingFolderId || '', files: [] };
  }

  const { folderId } = await ensureDriveBackupFolder(folderName, existingFolderId);
  const query = `'${escapeDriveQueryValue(folderId)}' in parents and trashed=false and mimeType='application/json'`;
  const res = await driveFetch(
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
      query
    )}&orderBy=createdTime desc&pageSize=50&fields=files(id,name,size,createdTime,webViewLink)`,
    token
  );
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`خطا در دریافت لیست فایل‌های بکاپ گوگل درایو: ${errText}`);
  }
  const json = (await res.json()) as {
    files?: Array<{
      id: string;
      name: string;
      size?: string;
      createdTime?: string;
      webViewLink?: string;
    }>;
  };

  return {
    folderId,
    files: (json.files || []).map((f) => ({
      id: f.id,
      name: f.name,
      size: Number(f.size || 0),
      createdTime: f.createdTime || new Date().toISOString(),
      webViewLink: f.webViewLink,
    })),
  };
}

export async function downloadGoogleDriveBackup(fileId: string): Promise<unknown> {
  const token = cachedAccessToken;
  if (!token) {
    throw new Error('اتصال به گوگل درایو برقرار نیست؛ لطفاً ابتدا وارد حساب گوگل شوید.');
  }
  const res = await driveFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
    token
  );
  if (!res.ok) {
    throw new Error('خطا در دریافت فایل پشتیبان از گوگل درایو.');
  }
  return res.json();
}

export async function deleteGoogleDriveBackup(fileId: string): Promise<void> {
  const token = cachedAccessToken;
  if (!token) {
    throw new Error('اتصال به گوگل درایو برقرار نیست؛ لطفاً ابتدا وارد حساب گوگل شوید.');
  }
  const res = await driveFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`,
    token,
    { method: 'DELETE' }
  );
  if (!res.ok && res.status !== 204) {
    throw new Error('خطا در حذف فایل پشتیبان از گوگل درایو.');
  }
}
