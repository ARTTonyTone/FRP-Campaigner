import { describe, expect, it } from 'vitest';
import { strToU8, zipSync } from 'fflate';
import { parseBackup, validateManifest, validMusicUrl } from './backup';
import { defaultSettings, newCampaign } from './model';

function fixture() {
  const campaign = newCampaign('The Glass Coast');
  campaign.characters = [
    { id: 'a', name: 'Arden', kind: 'PC', summary: '', notes: '', tags: [] },
    { id: 'b', name: 'Bryn', kind: 'NPC', summary: '', notes: '', tags: [] },
  ];
  campaign.relationships = [{ id: 'r', fromId: 'a', toId: 'b', label: 'Siblings', notes: '' }];
  return { version: 1, settings: defaultSettings(), campaigns: [campaign], assets: [] as Record<string, unknown>[] };
}

function archive(manifest: unknown, extra: Record<string, Uint8Array> = {}) {
  return new Blob([new Uint8Array(zipSync({ 'manifest.json': strToU8(JSON.stringify(manifest)), ...extra }))]);
}

describe('backup validation before restore', () => {
  it('round-trips a complete workspace manifest', async () => {
    const expected = fixture();
    expect(await parseBackup(archive(expected))).toEqual(expected);
  });
  it('rejects corrupt archives and missing manifests', async () => {
    await expect(parseBackup(new Blob(['not a zip']))).rejects.toThrow('ZIP');
    await expect(parseBackup(new Blob([new Uint8Array(zipSync({}))]))).rejects.toThrow('manifest');
  });
  it('rejects unsupported versions, unsafe time, and dangling relationships', () => {
    const backup = fixture();
    expect(() => validateManifest({ ...backup, version: 2 })).toThrow('version');
    backup.campaigns[0].currentMinute = Number.MAX_SAFE_INTEGER + 1;
    expect(() => validateManifest(backup)).toThrow('safe integer');
    backup.campaigns[0].currentMinute = 0;
    backup.campaigns[0].relationships[0].toId = 'missing';
    expect(() => validateManifest(backup)).toThrow('missing');
  });
  it('rejects duplicate IDs, missing image references and incorrect media types', () => {
    const backup = fixture();
    backup.campaigns[0].characters[1].id = 'a';
    expect(() => validateManifest(backup)).toThrow('duplicated');
    backup.campaigns[0].characters[1].id = 'b';
    backup.campaigns[0].coverId = 'missing';
    expect(() => validateManifest(backup)).toThrow('missing');
    backup.assets = [{ id: 'missing', name: 'track.mp3', type: 'audio', mime: 'audio/mpeg', size: 10, createdAt: 0, path: 'assets/missing' }];
    expect(() => validateManifest(backup)).toThrow('incorrect media');
  });
  it('rejects extra paths and mismatched media sizes without touching storage', async () => {
    await expect(parseBackup(archive(fixture(), { '../unwanted.txt': strToU8('x') }))).rejects.toThrow('path');
    const backup = fixture();
    backup.assets.push({ id: 'image', name: 'image.png', type: 'image', mime: 'image/png', size: 3, createdAt: 0, path: 'assets/image' });
    await expect(parseBackup(archive(backup, { 'assets/image': new Uint8Array([0, 1]) }))).rejects.toThrow('incorrect size');
  });
  it('rejects unsupported MIME types and oversized declared files', () => {
    const backup = fixture();
    backup.assets.push({ id: 'image', name: 'image.svg', type: 'image', mime: 'image/svg+xml', size: 3, createdAt: 0, path: 'assets/image' });
    expect(() => validateManifest(backup)).toThrow('MIME');
    backup.assets[0].mime = 'image/png';
    backup.assets[0].size = 16 * 1024 * 1024;
    expect(() => validateManifest(backup)).toThrow('size limit');
  });
});

describe('music URL validation', () => {
  it('accepts video, playlist, shortened video and Spotify share URLs', () => {
    expect(validMusicUrl('https://www.youtube.com/watch?v=M7lc1UVf-VE', 'youtube')).toBe(true);
    expect(validMusicUrl('https://youtu.be/M7lc1UVf-VE?si=example', 'youtube')).toBe(true);
    expect(validMusicUrl('https://www.youtube.com/playlist?list=PL1234567890', 'youtube')).toBe(true);
    expect(validMusicUrl('https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC?si=example', 'spotify')).toBe(true);
  });
  it('rejects lookalike hosts, credentials, scripts and incomplete links', () => {
    expect(validMusicUrl('https://youtube.com.attacker.test/watch?v=M7lc1UVf-VE', 'youtube')).toBe(false);
    expect(validMusicUrl('https://attacker@youtube.com/watch?v=M7lc1UVf-VE', 'youtube')).toBe(false);
    expect(validMusicUrl('javascript:alert(1)', 'youtube')).toBe(false);
    expect(validMusicUrl('https://youtube.com/watch', 'youtube')).toBe(false);
    expect(validMusicUrl('https://open.spotify.com/', 'spotify')).toBe(false);
  });
});
