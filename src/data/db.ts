import type { Asset, Backup, Campaign, Settings, Workspace } from '../types';
import { defaultSettings } from './model';

const DATABASE = 'frp-campaigner';
let connection: Promise<IDBDatabase> | undefined;

function database(): Promise<IDBDatabase> {
  if (!connection) {
    connection = new Promise((resolve, reject) => {
      if (!globalThis.indexedDB) {
        reject(new Error('Browser storage is unavailable. Open this app in a browser that supports IndexedDB.'));
        return;
      }
      const request = indexedDB.open(DATABASE, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        db.createObjectStore('campaigns', { keyPath: 'id' });
        db.createObjectStore('assets', { keyPath: 'id' });
        db.createObjectStore('settings');
      };
      request.onerror = () => reject(request.error ?? new Error('Unable to open browser storage.'));
      request.onblocked = () => reject(new Error('Storage is blocked by another app tab. Close other tabs and reload.'));
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => { db.close(); connection = undefined; };
        resolve(db);
      };
    });
    connection.catch(() => { connection = undefined; });
  }
  return connection;
}

function completed(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(storageError(transaction.error));
    transaction.onerror = () => { /* onabort reports the final transaction failure */ };
  });
}

function storageError(error: DOMException | null): Error {
  if (error?.name === 'QuotaExceededError') return new Error('Browser storage is full. Export a backup and free browser storage, then try saving again. Your unsaved edits are still available.');
  return new Error(error?.message || 'Could not save to browser storage. Your unsaved edits are still available. Try again or export a backup.');
}

function result<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Unable to read browser storage.'));
  });
}

async function write(store: string, action: (store: IDBObjectStore) => void): Promise<void> {
  const db = await database();
  const transaction = db.transaction(store, 'readwrite');
  const done = completed(transaction);
  try { action(transaction.objectStore(store)); }
  catch (error) { transaction.abort(); await done.catch(() => {}); throw error; }
  await done;
}

/** A single readonly transaction gives export a consistent snapshot. */
export async function readBackup(): Promise<Backup> {
  const db = await database();
  const transaction = db.transaction(['campaigns', 'settings', 'assets'], 'readonly');
  const [campaigns, settings, assets] = await Promise.all([
    result<Campaign[]>(transaction.objectStore('campaigns').getAll()),
    result<Settings | undefined>(transaction.objectStore('settings').get('profile')),
    result<Asset[]>(transaction.objectStore('assets').getAll()),
  ]);
  return { version: 1, campaigns, settings: settings ?? defaultSettings(), assets };
}

export async function loadWorkspace(): Promise<Workspace> {
  const db = await database();
  const transaction = db.transaction(['campaigns', 'settings'], 'readonly');
  const [campaigns, settings] = await Promise.all([
    result<Campaign[]>(transaction.objectStore('campaigns').getAll()),
    result<Settings | undefined>(transaction.objectStore('settings').get('profile')),
  ]);
  return { campaigns, settings: settings ?? defaultSettings() };
}

export const putCampaign = (campaign: Campaign): Promise<void> => write('campaigns', store => { store.put(campaign); });
export const deleteCampaign = (id: string): Promise<void> => write('campaigns', store => { store.delete(id); });
export const putSettings = (settings: Settings): Promise<void> => write('settings', store => { store.put(settings, 'profile'); });
export const putAsset = (asset: Asset): Promise<void> => write('assets', store => { store.add(asset); });

export async function getAsset(id: string): Promise<Asset | undefined> {
  const db = await database();
  return result<Asset | undefined>(db.transaction('assets', 'readonly').objectStore('assets').get(id));
}

export async function listAssets(): Promise<Asset[]> {
  const db = await database();
  return result<Asset[]>(db.transaction('assets', 'readonly').objectStore('assets').getAll());
}

/** Call only after parseBackup succeeds. All clears and writes commit atomically. */
export async function replaceWorkspace(backup: Backup): Promise<void> {
  const db = await database();
  const transaction = db.transaction(['campaigns', 'settings', 'assets'], 'readwrite');
  const done = completed(transaction);
  try {
    const campaigns = transaction.objectStore('campaigns');
    const assets = transaction.objectStore('assets');
    const settings = transaction.objectStore('settings');
    campaigns.clear(); assets.clear(); settings.clear();
    backup.campaigns.forEach(campaign => campaigns.add(campaign));
    backup.assets.forEach(asset => assets.add(asset));
    settings.put(backup.settings, 'profile');
  } catch (error) {
    transaction.abort();
    await done.catch(() => {});
    throw error;
  }
  await done;
}
