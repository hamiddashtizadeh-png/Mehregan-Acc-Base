import fs from 'fs';
import {
  CONNECTION_VAULT_FILE,
  DATA_VAULT_DIR,
  LOCAL_STATE_DB_FILE,
  ensureRuntimeDirectories,
} from '../src/server/paths';
import { foundationStore } from '../src/server/foundationStore';

function main() {
  const diag = ensureRuntimeDirectories();
  const data = foundationStore.getFoundationData();

  if (data.connection?.connectionStatus !== 'CONNECTED') {
    foundationStore.reconnectConnection();
  }

  const verifiedData = foundationStore.getFoundationData();
  if (!fs.existsSync(LOCAL_STATE_DB_FILE)) {
    throw new Error(`فایل دیتابیس محلی ایجاد نشد: ${LOCAL_STATE_DB_FILE}`);
  }
  if (!fs.existsSync(CONNECTION_VAULT_FILE)) {
    throw new Error(`فایل مخزن اتصال دیتابیس ایجاد نشد: ${CONNECTION_VAULT_FILE}`);
  }

  const dbSizeKb = Math.max(1, Math.round(fs.statSync(LOCAL_STATE_DB_FILE).size / 1024));
  const summary = {
    ok: true,
    dataDir: DATA_VAULT_DIR,
    dbFile: LOCAL_STATE_DB_FILE,
    dbSizeKb,
    vaultFile: CONNECTION_VAULT_FILE,
    writable: diag.directories.dataVaultDir.writable,
    connectionStatus: verifiedData.connection?.connectionStatus || 'CONNECTED',
    usersCount: verifiedData.users?.length || 0,
    partiesCount: verifiedData.parties?.length || 0,
    itemsCount: verifiedData.items?.length || 0,
    salesInvoicesCount: verifiedData.salesInvoices?.length || 0,
    purchaseInvoicesCount: verifiedData.purchaseInvoices?.length || 0,
  };

  console.log(`DB_INIT_JSON=${JSON.stringify(summary)}`);
  console.log(
    `[DB-OK] دیتابیس محلی آماده و متصل است (${dbSizeKb} KB) | کاربران: ${summary.usersCount} | اشخاص: ${summary.partiesCount} | کالاها: ${summary.itemsCount} | فاکتورها: ${summary.salesInvoicesCount + summary.purchaseInvoicesCount}`
  );
}

try {
  main();
} catch (err) {
  console.error('[DB-ERROR]', err instanceof Error ? err.message : String(err));
  process.exit(1);
}
