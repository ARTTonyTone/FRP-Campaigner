import { strFromU8, strToU8, unzip, zip, type Zippable, type Unzipped } from 'fflate';
import type { Asset, Backup, Campaign, Settings, Theme, Workspace } from '../types';
import { AUDIO_LIMIT, AUDIO_MIMES, IMAGE_LIMIT, IMAGE_MIMES, validateUpload } from './assets';
import { readBackup } from './db';

const ARCHIVE_LIMIT = 250 * 1024 * 1024;
const MANIFEST_LIMIT = 10 * 1024 * 1024;
const ENTRY_LIMIT = 20_001;
type AssetMetadata = Omit<Asset, 'blob'> & { path: string; size: number };
type Manifest = Workspace & { version: 1; assets: AssetMetadata[] };
type ObjectValue = Record<string, unknown>;

function invalid(message: string): never { throw new Error(`Invalid backup: ${message}`); }
function object(value: unknown, label: string): ObjectValue {
  if (!value || typeof value !== 'object' || Array.isArray(value)) invalid(`${label} must be an object.`);
  return value as ObjectValue;
}
function text(value: unknown, label: string, max = 200_000, required = false): asserts value is string {
  if (typeof value !== 'string' || value.length > max || (required && !value.trim())) invalid(`${label} is missing or too long.`);
}
function id(value: unknown, label: string): asserts value is string {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(value)) invalid(`${label} is not a valid identifier.`);
}
function integer(value: unknown, label: string, minimum = 0): asserts value is number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < minimum) invalid(`${label} must be a safe integer of at least ${minimum}.`);
}
function array(value: unknown, label: string, max = 10_000): unknown[] {
  if (!Array.isArray(value) || value.length > max) invalid(`${label} must be a list with at most ${max} entries.`);
  return value;
}
function unique(value: unknown, label: string, seen: Set<string>): asserts value is string {
  id(value, label);
  if (seen.has(value)) invalid(`${label} is duplicated.`);
  seen.add(value);
}

/** Shared by backup validation and callers that want to validate a source before save. */
export function validMusicUrl(value: string, type: 'youtube' | 'spotify'): boolean {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return false;
    if (type === 'spotify') return url.hostname === 'open.spotify.com' && /^\/(?:intl-[a-z]{2}\/)?(?:track|album|playlist|episode|show)\/[a-zA-Z0-9]{22}\/?$/.test(url.pathname);
    const short = url.hostname === 'youtu.be';
    if (!short && !['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com'].includes(url.hostname)) return false;
    const segments = url.pathname.split('/').filter(Boolean);
    let video: string | null = null;
    if (short && segments.length === 1) video = segments[0];
    else if (!short && url.pathname === '/watch') video = url.searchParams.get('v');
    else if (!short && ['embed', 'shorts', 'live'].includes(segments[0]) && segments.length === 2) video = segments[1];
    else if (short || url.pathname !== '/playlist') return false;
    const playlist = url.searchParams.get('list');
    if (video !== null && !/^[\w-]{11}$/.test(video)) return false;
    if (playlist !== null && !/^[\w-]{10,150}$/.test(playlist)) return false;
    return !!(video || playlist);
  } catch { return false; }
}

function theme(value: unknown, label: string, images: Set<string>): void {
  const item = object(value, label);
  if (item.font !== undefined && !['sans', 'serif', 'mono'].includes(item.font as string)) invalid(`${label} font is unsupported.`);
  if (item.backgroundColor !== undefined && (typeof item.backgroundColor !== 'string' || !/^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(item.backgroundColor))) invalid(`${label} background color is invalid.`);
  if (item.backgroundAssetId !== undefined && item.backgroundAssetId !== null) assetReference(item.backgroundAssetId, `${label} background`, images);
}

function assetReference(value: unknown, label: string, assets: Set<string>, optional = false): void {
  if (optional && value === undefined) return;
  id(value, label);
  if (!assets.has(value)) invalid(`${label} refers to missing or incorrect media.`);
}

/** Pure schema/reference validation; parseBackup also decodes all media. */
export function validateManifest(value: unknown): Manifest {
  const manifest = object(value, 'manifest');
  if (manifest.version !== 1) invalid('this backup version is not supported.');
  const images = new Set<string>();
  const audio = new Set<string>();
  const assetIds = new Set<string>();
  let totalBytes = 0;
  for (const raw of array(manifest.assets, 'assets', ENTRY_LIMIT - 1)) {
    const asset = object(raw, 'asset');
    unique(asset.id, 'asset ID', assetIds);
    text(asset.name, 'asset name', 500, true);
    integer(asset.createdAt, 'asset creation time');
    integer(asset.size, 'asset size', 1);
    if (asset.type !== 'image' && asset.type !== 'audio') invalid('asset type is unsupported.');
    const isImage = asset.type === 'image';
    if (typeof asset.mime !== 'string' || !(isImage ? IMAGE_MIMES : AUDIO_MIMES).has(asset.mime)) invalid('asset MIME type is unsupported.');
    if (asset.size > (isImage ? IMAGE_LIMIT : AUDIO_LIMIT)) invalid('a media file exceeds the upload size limit.');
    if (asset.path !== `assets/${asset.id}`) invalid('media paths must match their asset IDs.');
    totalBytes += asset.size;
    if (totalBytes > ARCHIVE_LIMIT) invalid('uncompressed media exceeds 250 MB.');
    (isImage ? images : audio).add(asset.id);
  }
  const settings = object(manifest.settings, 'settings');
  text(settings.gmName, 'GM name', 200, true);
  assetReference(settings.avatarId, 'GM avatar', images, true);
  theme(settings.theme, 'application theme', images);
  const pageThemes = object(settings.pageThemes, 'page themes');
  for (const page of ['campaigns', 'characters', 'timeline']) theme(pageThemes[page], `${page} theme`, images);
  const campaignIds = new Set<string>();
  for (const raw of array(manifest.campaigns, 'campaigns', 500)) {
    const campaign = object(raw, 'campaign');
    unique(campaign.id, 'campaign ID', campaignIds);
    text(campaign.name, 'campaign name', 500, true);
    text(campaign.description, 'campaign description');
    integer(campaign.createdAt, 'campaign creation time');
    integer(campaign.updatedAt, 'campaign update time');
    integer(campaign.currentMinute, 'campaign time');
    integer(campaign.stepMinutes, 'time step', 1);
    theme(campaign.theme, 'campaign theme', images);
    assetReference(campaign.coverId, 'campaign cover', images, true);
    const characterIds = new Set<string>();
    for (const rawCharacter of array(campaign.characters, 'characters')) {
      const character = object(rawCharacter, 'character');
      unique(character.id, 'character ID', characterIds);
      text(character.name, 'character name', 500, true);
      if (character.kind !== 'PC' && character.kind !== 'NPC') invalid('character kind must be PC or NPC.');
      text(character.summary, 'character summary'); text(character.notes, 'character notes');
      for (const tag of array(character.tags, 'character tags', 100)) text(tag, 'tag', 200, true);
      assetReference(character.portraitId, 'character portrait', images, true);
      if (character.position !== undefined) {
        const position = object(character.position, 'character position');
        for (const axis of ['x', 'y']) if (typeof position[axis] !== 'number' || !Number.isFinite(position[axis]) || Math.abs(position[axis] as number) > 1_000_000) invalid('character position is out of bounds.');
      }
    }
    const relationshipIds = new Set<string>();
    for (const rawRelationship of array(campaign.relationships, 'relationships')) {
      const relationship = object(rawRelationship, 'relationship');
      unique(relationship.id, 'relationship ID', relationshipIds);
      assetReference(relationship.fromId, 'relationship character', characterIds);
      assetReference(relationship.toId, 'relationship character', characterIds);
      if (relationship.fromId === relationship.toId) invalid('a relationship must connect two different characters.');
      text(relationship.label, 'relationship label', 500, true);
      text(relationship.notes, 'relationship notes');
    }
    const cardIds = new Set<string>();
    for (const rawCard of array(campaign.cards, 'timeline cards')) {
      const card = object(rawCard, 'timeline card');
      unique(card.id, 'timeline card ID', cardIds);
      text(card.title, 'timeline title', 500, true); text(card.notes, 'timeline notes');
      if (card.minute !== null) integer(card.minute, 'timeline card time');
      integer(card.order, 'timeline creation order');
      assetReference(card.imageId, 'timeline image', images, true);
      if (card.kind === 'weather') text(card.condition, 'weather condition', 500);
      else if (card.kind === 'custom') text(card.category, 'custom category', 500);
      else if (card.kind === 'music') {
        const source = object(card.source, 'music source');
        if (source.type === 'file') assetReference(source.assetId, 'music audio', audio);
        else if (source.type === 'youtube' || source.type === 'spotify') {
          if (typeof source.url !== 'string' || source.url.length > 2000 || !validMusicUrl(source.url, source.type)) invalid(`music requires a valid HTTPS ${source.type === 'youtube' ? 'YouTube video or playlist' : 'Spotify'} URL.`);
        } else invalid('music source is unsupported.');
      } else if (card.kind !== 'event') invalid('timeline card kind is unsupported.');
    }
  }
  return manifest as unknown as Manifest;
}

function referencedAssets(campaigns: Campaign[], settings: Settings): Set<string> {
  const refs = new Set<string>();
  const add = (id: string | null | undefined) => { if (id) refs.add(id); };
  const addTheme = (value: Theme) => add(value.backgroundAssetId);
  add(settings.avatarId); addTheme(settings.theme); Object.values(settings.pageThemes).forEach(addTheme);
  for (const campaign of campaigns) {
    add(campaign.coverId); addTheme(campaign.theme);
    campaign.characters.forEach(character => add(character.portraitId));
    campaign.cards.forEach(card => { add(card.imageId); if (card.kind === 'music' && card.source.type === 'file') add(card.source.assetId); });
  }
  return refs;
}

export async function exportBackup(): Promise<Blob> {
  const snapshot = await readBackup();
  const refs = referencedAssets(snapshot.campaigns, snapshot.settings);
  const assets = snapshot.assets.filter(asset => refs.has(asset.id));
  const manifest: Manifest = {
    version: 1, campaigns: snapshot.campaigns, settings: snapshot.settings,
    assets: assets.map(({ blob, ...asset }) => ({ ...asset, path: `assets/${asset.id}`, size: blob.size })),
  };
  validateManifest(manifest);
  const manifestBytes = strToU8(JSON.stringify(manifest));
  if (manifestBytes.length > MANIFEST_LIMIT || manifestBytes.length + assets.reduce((size, asset) => size + asset.blob.size, 0) > ARCHIVE_LIMIT) {
    throw new Error('This workspace exceeds the 250 MB backup limit. Remove unused large media references before exporting.');
  }
  const files: Zippable = { 'manifest.json': manifestBytes };
  for (const asset of assets) files[`assets/${asset.id}`] = [new Uint8Array(await asset.blob.arrayBuffer()), { level: 0 }];
  const zipped = await new Promise<Uint8Array>((resolve, reject) => zip(files, { level: 6 }, (error, result) => error ? reject(error) : resolve(result)));
  if (zipped.length > ARCHIVE_LIMIT) throw new Error('This workspace exceeds the 250 MB backup limit. Remove unused large media references before exporting.');
  return new Blob([new Uint8Array(zipped)], { type: 'application/zip' });
}

export async function parseBackup(file: Blob): Promise<Backup> {
  if (!file.size || file.size > ARCHIVE_LIMIT) invalid('choose a ZIP backup smaller than 250 MB.');
  const bytes = new Uint8Array(await file.arrayBuffer());
  let files: Unzipped;
  let totalSize = 0;
  const names = new Set<string>();
  try {
    files = await new Promise<Unzipped>((resolve, reject) => unzip(bytes, {
      filter: entry => {
        if (names.has(entry.name) || names.size >= ENTRY_LIMIT) invalid('archive entries are duplicated or too numerous.');
        names.add(entry.name);
        if (entry.name !== 'manifest.json' && !/^assets\/[A-Za-z0-9_-]{1,128}$/.test(entry.name)) invalid('archive contains an unexpected file path.');
        const limit = entry.name === 'manifest.json' ? MANIFEST_LIMIT : AUDIO_LIMIT;
        totalSize += entry.originalSize;
        if (entry.originalSize > limit || totalSize > ARCHIVE_LIMIT) invalid('uncompressed archive exceeds the size limit.');
        return true;
      },
    }, (error, result) => error ? reject(error) : resolve(result)));
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('Invalid backup:')) throw error;
    invalid('the ZIP archive could not be read.');
  }
  if (!files['manifest.json']) invalid('manifest.json is missing.');
  let raw: unknown;
  try { raw = JSON.parse(strFromU8(files['manifest.json'])); }
  catch { invalid('manifest.json is not valid JSON.'); }
  const manifest = validateManifest(raw);
  if (Object.keys(files).length !== manifest.assets.length + 1) invalid('archive contents do not match the manifest.');
  const assets: Asset[] = [];
  for (const metadata of manifest.assets) {
    const bytes = files[metadata.path];
    if (!bytes || bytes.byteLength !== metadata.size) invalid(`${metadata.name} is missing or has an incorrect size.`);
    const file = new File([new Uint8Array(bytes)], metadata.name, { type: metadata.mime });
    try { await validateUpload(file, metadata.type); }
    catch (error) { invalid(`${metadata.name}: ${error instanceof Error ? error.message : 'media could not be decoded.'}`); }
    const { path: _path, size: _size, ...asset } = metadata;
    assets.push({ ...asset, blob: file });
  }
  return { version: 1, campaigns: manifest.campaigns, settings: manifest.settings, assets };
}
