import type { TimelineCard } from '../../types';

/** Pack overlapping cards into rows, retaining their exact horizontal game time. */
export function layoutTimeline(cards: TimelineCard[], viewStart: number, scale: number) {
  const cardTops: Record<string, number> = {};
  let top = 50;
  const lanes = (['event', 'music', 'weather', 'custom'] as const).map(kind => {
    const rows: number[] = [];
    for (const card of cards.filter(c => c.kind === kind).sort((a,b) => a.minute! - b.minute! || a.order - b.order)) {
      const left = (card.minute! - viewStart) * scale;
      let row = rows.findIndex(end => end + 12 <= left);
      if (row === -1) row = rows.length;
      rows[row] = left + 152;
      cardTops[card.id] = top + 23 + row * 108;
    }
    const height = Math.max(128, 23 + rows.length * 108);
    const lane = { kind, top, height };
    top += height;
    return lane;
  });
  return { lanes, cardTops, height: top + 8 };
}
