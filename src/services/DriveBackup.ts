import AsyncStorage from '@react-native-async-storage/async-storage';
import { GoogleSignin } from '@react-native-google-signin/google-signin';
import { open } from '@op-engineering/op-sqlite';
import RNFS from 'react-native-fs';
import { BEST_COMPRESSION, unzip, zip } from 'react-native-zip-archive';

import { getAllItems } from '../../db/ItemOperations';
import { getAllSalesForBackup, type SaleLine, type SaleSummary } from '../../db/SalesOperations';
import {
  ITEMS_DIRTY_KEY,
  LAST_ITEM_BACKUP_KEY,
  LAST_INVOICE_BACKUP_KEY,
  LAST_ITEMS_HASH_KEY,
  markItemsBackupDirty,
} from './BackupState';

const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3';
// Keep all Swiftbill backup artifacts together in one app-named Drive folder.
const BACKUP_FOLDER = 'Swiftbill';
const ITEMS_FOLDER = 'Items';
const INVOICES_FOLDER = 'Invoices';
const DRIVE_ROOT_FOLDER_ID_KEY = '@swiftbill/drive-root-folder-id';
const DRIVE_ITEMS_FOLDER_ID_KEY = '@swiftbill/drive-items-folder-id';
const DRIVE_INVOICES_FOLDER_ID_KEY = '@swiftbill/drive-invoices-folder-id';
const ITEMS_DATABASE_NAME = 'swiftbill-items.sqlite';
const ITEMS_ARCHIVE_NAME = 'swiftbill-items.sqlite.zip';
const ITEMS_BACKUP_PREFIX = 'swiftbill-items-';
const SALES_BACKUP_PREFIX = 'swiftbill-sales-';
const MAX_BACKUPS = 15;

type BackupSale = SaleSummary & { lines: SaleLine[] };

GoogleSignin.configure({ scopes: [DRIVE_SCOPE] });

export const getGoogleAccount = async () => GoogleSignin.getCurrentUser();

export const changeGoogleAccount = async () => {
  await GoogleSignin.signOut();
  const response = await GoogleSignin.signIn();
  if (response.type !== 'success') {
    throw new Error('Google account selection was cancelled.');
  }
  return response.data.user;
};

const today = () => new Date().toISOString().slice(0, 10);
const localPath = (path: string) => path.replace(/^file:\/\//, '');

const hashItems = async () => {
  const items = await getAllItems();
  const canonical = JSON.stringify(
    items.sort((a, b) => a.id - b.id).map(item => ({
      id: item.id,
      item_name: item.item_name,
      search_tags: item.search_tags,
      quantity: item.quantity,
      purchase_price: item.purchase_price,
      selling_price: Number(item.selling_price ?? 0),
      unit: item.unit,
      date_added: item.date_added,
    })),
  );
  let hash = 2166136261;
  for (let index = 0; index < canonical.length; index += 1) {
    hash ^= canonical.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
};

const requestAccessToken = async (interactive: boolean) => {
  await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: interactive });

  if (interactive) {
    const response = await GoogleSignin.signIn();
    if (response.type !== 'success') {
      throw new Error('Google Drive sign-in was cancelled.');
    }
  } else {
    const response = await GoogleSignin.signInSilently();
    if (response.type !== 'success') {
      throw new Error('Sign in manually once before automatic backups can run.');
    }
  }

  return (await GoogleSignin.getTokens()).accessToken;
};

const driveRequest = async (
  token: string,
  path: string,
  init: RequestInit = {},
) => {
  const response = await fetch(`${DRIVE_API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });

  if (!response.ok) {
    throw new Error(`Google Drive request failed (${response.status}).`);
  }

  return response.json() as Promise<Record<string, unknown>>;
};

const findFile = async (token: string, name: string, parentId?: string) => {
  const parts = [
    `name = '${name.replace(/'/g, "\\'")}'`,
    'trashed = false',
  ];
  if (parentId) {
    parts.push(`'${parentId}' in parents`);
  }

  const query = encodeURIComponent(parts.join(' and '));
  const result = await driveRequest(
    token,
    `/files?q=${query}&spaces=drive&fields=files(id,name)&pageSize=1`,
  );
  const files = (result.files || []) as Array<Record<string, unknown>>;
  return files[0] ? String(files[0].id) : null;
};

const findLatestFile = async (token: string, prefix: string, parentId: string) => {
  const query = encodeURIComponent(
    `'${parentId}' in parents and trashed = false and name contains '${prefix}'`,
  );
  const result = await driveRequest(
    token,
    `/files?q=${query}&spaces=drive&orderBy=createdTime desc&fields=files(id,name,createdTime)&pageSize=1`,
  );
  const files = (result.files || []) as Array<Record<string, unknown>>;
  return files[0] ? { id: String(files[0].id), name: String(files[0].name) } : null;
};

const getBackupFolderId = async (token: string) => {
  const existing = await findFile(token, BACKUP_FOLDER);
  if (existing) {
    await AsyncStorage.setItem(DRIVE_ROOT_FOLDER_ID_KEY, existing);
    return existing;
  }

  const created = await driveRequest(token, '/files', {
    method: 'POST',
    body: JSON.stringify({
      name: BACKUP_FOLDER,
      mimeType: 'application/vnd.google-apps.folder',
    }),
  });
  const folderId = String(created.id);
  await AsyncStorage.setItem(DRIVE_ROOT_FOLDER_ID_KEY, folderId);
  return folderId;
};

const getBackupSubfolderId = async (token: string, name: string) => {
  const backupFolderId = await getBackupFolderId(token);
  const existing = await findFile(token, name, backupFolderId);
  if (existing) {
    await AsyncStorage.setItem(
      name === ITEMS_FOLDER ? DRIVE_ITEMS_FOLDER_ID_KEY : DRIVE_INVOICES_FOLDER_ID_KEY,
      existing,
    );
    return existing;
  }

  const created = await driveRequest(token, '/files', {
    method: 'POST',
    body: JSON.stringify({
      name,
      parents: [backupFolderId],
      mimeType: 'application/vnd.google-apps.folder',
    }),
  });
  const folderId = String(created.id);
  await AsyncStorage.setItem(
    name === ITEMS_FOLDER ? DRIVE_ITEMS_FOLDER_ID_KEY : DRIVE_INVOICES_FOLDER_ID_KEY,
    folderId,
  );
  return folderId;
};

const uploadFile = async (
  token: string,
  folderId: string,
  name: string,
  path: string,
  mimeType: string,
) => {
  const existingId = await findFile(token, name, folderId);
  const filePath = localPath(path);
  if (!(await RNFS.exists(filePath))) {
    throw new Error(`Backup file was not created: ${filePath}`);
  }
  const fileSize = Number((await RNFS.stat(filePath)).size);
  if (!fileSize) {
    throw new Error(`Backup file is empty: ${filePath}`);
  }

  // Sending a Uint8Array or multipart FormData through React Native fetch can
  // either produce a zero-byte file or a generic network request failure.
  // Read the local file through the native file URI and send it as a Blob.
  const fileUri = filePath.startsWith('file://') ? filePath : `file://${filePath}`;
  const fileResponse = await fetch(fileUri);
  if (!fileResponse.ok) {
    throw new Error(`Unable to read backup file (${fileResponse.status}).`);
  }
  const fileBlob = await fileResponse.blob();
  const fileId =
    existingId ||
    String(
      (
        await driveRequest(token, '/files', {
          method: 'POST',
          body: JSON.stringify({ name, parents: [folderId], mimeType }),
        })
      ).id,
    );
  const response = await fetch(`${DRIVE_UPLOAD_API}/files/${fileId}?uploadType=media`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': mimeType },
    body: fileBlob,
  });
  if (!response.ok) {
    throw new Error(`Google Drive upload failed (${response.status}).`);
  }
};

const pruneBackups = async (token: string, folderId: string, prefix: string) => {
  const query = encodeURIComponent(
    `'${folderId}' in parents and trashed = false and name contains '${prefix}'`,
  );
  const result = await driveRequest(
    token,
    `/files?q=${query}&spaces=drive&fields=files(id,name,createdTime)&pageSize=1000`,
  );
  const files = ((result.files || []) as Array<Record<string, unknown>>)
    .sort((a, b) => String(b.createdTime || '').localeCompare(String(a.createdTime || '')));
  for (const file of files.slice(MAX_BACKUPS)) {
    await fetch(`${DRIVE_API}/files/${String(file.id)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
  }
};

const createItemArchive = async () => {
  const backupDb = open({ name: ITEMS_DATABASE_NAME, location: RNFS.CachesDirectoryPath });
  const backupPath = localPath(backupDb.getDbPath());
  const items = await getAllItems();

  try {
    backupDb.executeSync('DROP TABLE IF EXISTS Items');
    backupDb.executeSync(`
      CREATE TABLE Items (
        id INTEGER PRIMARY KEY,
        item_name TEXT NOT NULL,
        search_tags TEXT,
        quantity REAL DEFAULT 0,
        purchase_price REAL DEFAULT 0,
        selling_price REAL NOT NULL DEFAULT 0,
        unit TEXT NOT NULL DEFAULT 'Piece',
        date_added TEXT
      )
    `);
    backupDb.executeSync('BEGIN IMMEDIATE TRANSACTION');
    for (const item of items) {
      backupDb.executeSync(
        `INSERT INTO Items (
          id, item_name, search_tags, quantity, purchase_price, selling_price, unit, date_added
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          item.id,
          item.item_name,
          item.search_tags,
          item.quantity,
          item.purchase_price,
          Number(item.selling_price ?? 0),
          String(item.unit),
          item.date_added,
        ],
      );
    }
    backupDb.executeSync('COMMIT');
    backupDb.executeSync('VACUUM');
  } catch (error) {
    try {
      backupDb.executeSync('ROLLBACK');
    } catch {
      // No transaction was active.
    }
    throw error;
  } finally {
    backupDb.close();
  }

  const archivePath = `${RNFS.CachesDirectoryPath}/${ITEMS_ARCHIVE_NAME}`;
  if (await RNFS.exists(archivePath)) {
    await RNFS.unlink(archivePath);
  }
  await zip(localPath(backupPath), localPath(archivePath), BEST_COMPRESSION);
  return archivePath;
};

const createInvoiceJson = async () => {
  const sales = await getAllSalesForBackup();
  const path = `${RNFS.CachesDirectoryPath}/swiftbill-invoices-${today()}.json`;
  const content = JSON.stringify(
    { exported_at: new Date().toISOString(), invoices: sales },
    null,
    2,
  );
  await RNFS.writeFile(path, content, 'utf8');
  return path;
};

export const backupToGoogleDrive = async () => {
  const currentHash = await hashItems();
  const previousHash = await AsyncStorage.getItem(LAST_ITEMS_HASH_KEY);
  if (currentHash === previousHash) return false;

  // Only authenticate and contact Drive after confirming local item data changed.
  const token = await requestAccessToken(true);
  const folderId = await getBackupSubfolderId(token, ITEMS_FOLDER);
  const archivePath = await createItemArchive();
  await uploadFile(token, folderId, `${ITEMS_BACKUP_PREFIX}${Date.now()}-${currentHash}.zip`, archivePath, 'application/zip');
  await pruneBackups(token, folderId, ITEMS_BACKUP_PREFIX);
  await Promise.all([
    AsyncStorage.setItem(LAST_ITEMS_HASH_KEY, currentHash),
    AsyncStorage.setItem(ITEMS_DIRTY_KEY, 'false'),
    AsyncStorage.setItem(LAST_ITEM_BACKUP_KEY, today()),
  ]);
  return true;
};

export const backupSalesOrdersToGoogleDrive = async () => {
  const token = await requestAccessToken(true);
  const folderId = await getBackupSubfolderId(token, INVOICES_FOLDER);
  const path = await createInvoiceJson();
  await uploadFile(token, folderId, `${SALES_BACKUP_PREFIX}${Date.now()}.json`, path, 'application/json');
  await pruneBackups(token, folderId, SALES_BACKUP_PREFIX);
};

export const runNightlyBackup = async () => {
  // BackgroundFetch is not guaranteed to fire at an exact minute. Use the
  // midnight-to-2am window and let the date keys make the job idempotent.
  if (new Date().getHours() > 2) {
    return;
  }

  const lastBackup = await AsyncStorage.getItem(LAST_ITEM_BACKUP_KEY);
  const lastInvoiceBackup = await AsyncStorage.getItem(LAST_INVOICE_BACKUP_KEY);
  const currentHash = await hashItems();
  const previousHash = await AsyncStorage.getItem(LAST_ITEMS_HASH_KEY);
  const itemsChanged = currentHash !== previousHash && lastBackup !== today();
  const invoiceChanged = lastInvoiceBackup !== today();
  if (!itemsChanged && !invoiceChanged) return;

  const token = await requestAccessToken(false);
  if (lastInvoiceBackup !== today()) {
    const folderId = await getBackupSubfolderId(token, INVOICES_FOLDER);
    const invoicePath = await createInvoiceJson();
    await uploadFile(
      token,
      folderId,
      `swiftbill-invoices-${today()}.json`,
      invoicePath,
      'application/json',
    );
    await AsyncStorage.setItem(LAST_INVOICE_BACKUP_KEY, today());
  }

  if (itemsChanged) {
    const folderId = await getBackupSubfolderId(token, ITEMS_FOLDER);
    const archivePath = await createItemArchive();
    await uploadFile(
      token,
      folderId,
      `${ITEMS_BACKUP_PREFIX}${Date.now()}-${currentHash}.zip`,
      archivePath,
      'application/zip',
    );
    await Promise.all([
      AsyncStorage.setItem(LAST_ITEMS_HASH_KEY, currentHash),
      AsyncStorage.setItem(ITEMS_DIRTY_KEY, 'false'),
      AsyncStorage.setItem(LAST_ITEM_BACKUP_KEY, today()),
    ]);
  }
};

export const restoreItemsFromGoogleDrive = async () => {
  const token = await requestAccessToken(true);
  const folderId = await getBackupSubfolderId(token, ITEMS_FOLDER);
  const latest = await findLatestFile(token, ITEMS_BACKUP_PREFIX, folderId);
  if (!latest) {
    throw new Error('No item backup was found in Google Drive.');
  }

  const archivePath = `${RNFS.CachesDirectoryPath}/${ITEMS_ARCHIVE_NAME}`;
  const download = RNFS.downloadFile({
    fromUrl: `${DRIVE_API}/files/${latest.id}?alt=media`,
    toFile: archivePath,
    headers: { Authorization: `Bearer ${token}` },
  });
  const result = await download.promise;
  if (result.statusCode !== 200) {
    throw new Error(`Google Drive download failed (${result.statusCode}).`);
  }
  const downloadedSize = Number((await RNFS.stat(archivePath)).size);
  if (!downloadedSize) {
    throw new Error('The latest item backup in Google Drive is empty.');
  }

  const extractionDir = `${RNFS.CachesDirectoryPath}/swiftbill-restore`;
  if (await RNFS.exists(extractionDir)) {
    await RNFS.unlink(extractionDir);
  }
  await RNFS.mkdir(extractionDir);
  await unzip(archivePath, extractionDir);

  const backupDb = open({ name: ITEMS_DATABASE_NAME, location: extractionDir, readOnly: true });
  const rows = backupDb.executeSync(
    'SELECT id, item_name, search_tags, quantity, purchase_price, selling_price, unit, date_added FROM Items',
  ).rows as Array<Record<string, unknown>>;
  backupDb.close();

  const inventoryDb = open({ name: 'InventoryData.db' });
  inventoryDb.executeSync('BEGIN IMMEDIATE TRANSACTION');
  try {
    inventoryDb.executeSync('DELETE FROM Items');
    for (const item of rows) {
      inventoryDb.executeSync(
        `INSERT INTO Items (
          id, item_name, search_tags, quantity, purchase_price, selling_price, unit, date_added
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          Number(item.id),
          String(item.item_name),
          item.search_tags === null ? null : String(item.search_tags || ''),
          Number(item.quantity || 0),
          Number(item.purchase_price || 0),
          Number(item.selling_price ?? 0),
          String(item.unit || 'Piece'),
          item.date_added === null ? null : String(item.date_added || ''),
        ],
      );
    }
    inventoryDb.executeSync('COMMIT');
  } catch (error) {
    inventoryDb.executeSync('ROLLBACK');
    throw error;
  } finally {
    inventoryDb.close();
  }

  await markItemsBackupDirty();
};
