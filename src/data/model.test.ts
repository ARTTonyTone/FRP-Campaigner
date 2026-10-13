import { describe, expect, it } from 'vitest';
import type { Campaign, TimelineCard } from '../types';
import { cloneCampaign, crossedCards, defaultSettings, formatTime, latestMusicCue, newCampaign, resolveTheme } from './model';

function fixture(): Campaign {
  const campaign = newCampaign('The Glass Coast', 'A tale of two ships');
  campaign.coverId = 'cover';
  campaign.characters = [
    { id: 'a', name: 'Arden', kind: 'PC', summary: '', notes: '', tags: ['sailor'], portraitId: 'portrait', position: { x: 10, y: 20 } },
    { id: 'b', name: 'Bryn', kind: 'NPC', summary: '', notes: '', tags: [] },
  ];
  campaign.relationships = [{ id: 'r', fromId: 'a', toId: 'b', label: 'Siblings', notes: 'Estranged' }];
  campaign.cards = [{ id: 'm', kind: 'music', title: 'Sea', notes: '', minute: 30, order: 0, source: { type: 'file', assetId: 'sea' } }];
  campaign.theme = { font: 'serif', backgroundAssetId: 'background' };
  campaign.currentMinute = 1450;
  return campaign;
}

describe('whole-campaign copy', () => {
  it('remaps all entity identities and relationship endpoints while retaining immutable media', () => {
    const original = fixture();
    const copy = cloneCampaign(original);
    expect(copy.id).not.toBe(original.id);
    expect(copy.name).toBe('The Glass Coast (copy)');
    expect(copy.characters.map(character => character.id)).not.toEqual(['a', 'b']);
    expect(copy.relationships[0]).toMatchObject({ fromId: copy.characters[0].id, toId: copy.characters[1].id, label: 'Siblings' });
    expect(copy.relationships[0].id).not.toBe('r');
    expect(copy.cards[0].id).not.toBe('m');
    expect(copy.cards[0]).toMatchObject({ source: { type: 'file', assetId: 'sea' } });
    expect(copy.coverId).toBe('cover');
    expect(copy.characters[0].portraitId).toBe('portrait');
    expect(copy.currentMinute).toBe(1450);
  });
  it('keeps nested edits and deletion independent in each direction', () => {
    const original = fixture();
    const copy = cloneCampaign(original);
    copy.characters[0].tags.push('captain');
    copy.characters[0].position!.x = 400;
    copy.relationships[0].notes = 'Reunited';
    copy.theme.font = 'mono';
    original.cards.length = 0;
    original.characters.length = 0;
    expect(copy.cards).toHaveLength(1);
    expect(copy.characters).toHaveLength(2);
    expect(original.relationships[0].notes).toBe('Estranged');
    expect(original.theme.font).toBe('serif');
  });
});

describe('timeline time and cues', () => {
  const cards: TimelineCard[] = [
    { id: 'initial', kind: 'event', title: 'Opening', notes: '', minute: 0, order: 0 },
    { id: 'music-a', kind: 'music', title: 'Morning', notes: '', minute: 10, order: 1, source: { type: 'file', assetId: 'audio' } },
    { id: 'unscheduled', kind: 'music', title: 'Shelf', notes: '', minute: null, order: 2, source: { type: 'file', assetId: 'audio' } },
    { id: 'music-b', kind: 'music', title: 'Evening', notes: '', minute: 20, order: 3, source: { type: 'file', assetId: 'audio' } },
    { id: 'weather', kind: 'weather', title: 'Rain', notes: '', minute: 20, order: 4, condition: 'Rain' },
    { id: 'music-c', kind: 'music', title: 'Night', notes: '', minute: 20, order: 5, source: { type: 'spotify', url: 'https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC' } },
  ];
  it('formats zero and midnight rollover', () => {
    expect(formatTime(0)).toBe('Day 1, 00:00');
    expect(formatTime(1439)).toBe('Day 1, 23:59');
    expect(formatTime(1440)).toBe('Day 2, 00:00');
    expect(formatTime(1441)).toBe('Day 2, 00:01');
  });
  it('includes the new time and excludes the previous time and unscheduled cards', () => {
    expect(crossedCards(cards, 0, 10).map(card => card.id)).toEqual(['music-a']);
    expect(crossedCards(cards, 10, 20).map(card => card.id)).toEqual(['music-b', 'weather', 'music-c']);
  });
  it('selects just the latest music cue, using creation order for equal times', () => {
    expect(latestMusicCue([...cards].reverse(), 0, 20)?.id).toBe('music-c');
    expect(latestMusicCue(cards, 0, 9)).toBeUndefined();
  });
  it('does not trigger on backward or unchanged time, and permits crossing again', () => {
    expect(crossedCards(cards, 20, 0)).toEqual([]);
    expect(latestMusicCue(cards, 20, 20)).toBeUndefined();
    expect(latestMusicCue(cards, 0, 10)?.id).toBe('music-a');
  });
});

describe('appearance inheritance', () => {
  it('overlays application, page and campaign choices and uses null to clear an image', () => {
    const settings = defaultSettings();
    settings.theme = { font: 'sans', backgroundColor: '#123456', backgroundAssetId: 'default-image' };
    settings.pageThemes.characters = { font: 'serif', backgroundColor: '#654321' };
    const campaign = newCampaign('Campaign');
    campaign.theme = { font: 'mono', backgroundAssetId: null };
    expect(resolveTheme(settings, 'characters', campaign)).toEqual({ font: 'mono', backgroundColor: '#654321', backgroundAssetId: null });
    campaign.theme = {};
    expect(resolveTheme(settings, 'characters', campaign)).toEqual({ font: 'serif', backgroundColor: '#654321', backgroundAssetId: 'default-image' });
  });
});
