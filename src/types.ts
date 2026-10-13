export type FontChoice = 'sans' | 'serif' | 'mono';
export type PageKind = 'campaigns' | 'characters' | 'timeline';
export interface Theme {
  backgroundColor?: string;
  backgroundAssetId?: string | null;
  font?: FontChoice;
}
export interface Character {
  id: string;
  name: string;
  kind: 'PC' | 'NPC';
  summary: string;
  notes: string;
  tags: string[];
  portraitId?: string;
  position?: { x: number; y: number };
}
export interface Relationship {
  id: string;
  fromId: string;
  toId: string;
  label: string;
  notes: string;
}
export type MusicSource =
  | { type: 'file'; assetId: string }
  | { type: 'youtube'; url: string }
  | { type: 'spotify'; url: string };
export interface CardBase {
  id: string;
  title: string;
  notes: string;
  imageId?: string;
  minute: number | null;
  order: number;
}
export type TimelineCard =
  | (CardBase & { kind: 'event' })
  | (CardBase & { kind: 'weather'; condition: string })
  | (CardBase & { kind: 'custom'; category: string })
  | (CardBase & { kind: 'music'; source: MusicSource });
export interface Campaign {
  id: string;
  name: string;
  description: string;
  coverId?: string;
  createdAt: number;
  updatedAt: number;
  characters: Character[];
  relationships: Relationship[];
  cards: TimelineCard[];
  currentMinute: number;
  stepMinutes: number;
  theme: Theme;
}
export interface Asset {
  id: string;
  name: string;
  type: 'image' | 'audio';
  mime: string;
  blob: Blob;
  createdAt: number;
}
export interface Settings {
  gmName: string;
  avatarId?: string;
  theme: Theme;
  pageThemes: Record<PageKind, Theme>;
}
export interface Workspace {
  campaigns: Campaign[];
  settings: Settings;
}
export interface Backup extends Workspace {
  version: 1;
  assets: Asset[];
}
