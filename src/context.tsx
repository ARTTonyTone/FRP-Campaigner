import { createContext, useContext, useEffect, useState } from 'react';
import type { Campaign, Settings } from './types';
import { getAsset, putAsset } from './data/db';
import { validateUpload } from './data/assets';

export interface AppStore {
  campaigns: Campaign[];
  settings: Settings;
  saveCampaign: (campaign: Campaign) => Promise<void>;
  removeCampaign: (id: string) => Promise<void>;
  saveSettings: (settings: Settings) => Promise<void>;
  reload: () => Promise<void>;
  notify: (message: string) => void;
  clipboard: Campaign | null;
  setClipboard: (campaign: Campaign | null) => void;
}
export const AppContext = createContext<AppStore | null>(null);
export function useApp() {
  const value = useContext(AppContext);
  if (!value) throw new Error('Application store is unavailable.');
  return value;
}
export function useAssetUrl(id?: string | null) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    let cancelled = false;
    let created: string | undefined;
    setUrl(undefined);
    if (id) void getAsset(id).then(asset => {
      if (asset && !cancelled) {
        created = URL.createObjectURL(asset.blob);
        setUrl(created);
      }
    }).catch(() => {});
    return () => { cancelled = true; if (created) URL.revokeObjectURL(created); };
  }, [id]);
  return url;
}
export async function uploadAsset(file: File, type: 'image' | 'audio') {
  const asset = await validateUpload(file, type);
  await putAsset(asset);
  return asset.id;
}
export const errorMessage = (error: unknown) => error instanceof Error ? error.message : 'Something went wrong. Please try again.';
