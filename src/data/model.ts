import type { Campaign, PageKind, Settings, Theme, TimelineCard } from '../types';

export function defaultSettings(): Settings {
  return {
    gmName: 'Game Master',
    theme: { backgroundColor: '#151717', backgroundAssetId: null, font: 'sans' },
    pageThemes: { campaigns: {}, characters: {}, timeline: {} },
  };
}

export function newCampaign(name: string, description = ''): Campaign {
  const now = Date.now();
  return {
    id: crypto.randomUUID(), name, description, createdAt: now, updatedAt: now,
    characters: [], relationships: [], cards: [], currentMinute: 0, stepMinutes: 10, theme: {},
  };
}

/** Media are immutable, so copied campaigns can safely reference the same assets. */
export function cloneCampaign(original: Campaign): Campaign {
  const copy = structuredClone(original);
  const ids = new Map(copy.characters.map(character => [character.id, crypto.randomUUID()]));
  copy.id = crypto.randomUUID();
  copy.name = `${original.name} (copy)`;
  copy.createdAt = copy.updatedAt = Date.now();
  copy.characters = copy.characters.map(character => ({ ...character, id: ids.get(character.id)! }));
  copy.relationships = copy.relationships.map(relationship => ({
    ...relationship, id: crypto.randomUUID(), fromId: ids.get(relationship.fromId)!, toId: ids.get(relationship.toId)!,
  }));
  copy.cards = copy.cards.map(card => ({ ...card, id: crypto.randomUUID() }));
  return copy;
}

export function resolveTheme(settings: Settings, page: PageKind, campaign?: Campaign): Theme {
  return { ...defaultSettings().theme, ...settings.theme, ...settings.pageThemes[page], ...campaign?.theme };
}

export function formatTime(minute: number): string {
  const value = Math.max(0, Math.floor(minute));
  const day = Math.floor(value / 1440) + 1;
  const hour = String(Math.floor(value % 1440 / 60)).padStart(2, '0');
  const minutes = String(value % 60).padStart(2, '0');
  return `Day ${day}, ${hour}:${minutes}`;
}

export function crossedCards(cards: TimelineCard[], previous: number, next: number): TimelineCard[] {
  if (next <= previous) return [];
  return cards.filter(card => card.minute !== null && card.minute > previous && card.minute <= next)
    .sort((a, b) => a.minute! - b.minute! || a.order - b.order);
}

export function latestMusicCue(cards: TimelineCard[], previous: number, next: number): Extract<TimelineCard, { kind: 'music' }> | undefined {
  return crossedCards(cards, previous, next).filter((card): card is Extract<TimelineCard, { kind: 'music' }> => card.kind === 'music').at(-1);
}
