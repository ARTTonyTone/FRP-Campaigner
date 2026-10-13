import { describe, expect, it } from 'vitest';
import { layoutTimeline } from './layout';
import type { TimelineCard } from '../../types';

describe('timeline layout', () => {
  it('keeps simultaneous and nearby cards selectable without changing their times', () => {
    const cards: TimelineCard[] = [
      {id:'a',kind:'event',title:'A',notes:'',minute:10,order:1},
      {id:'b',kind:'event',title:'B',notes:'',minute:10,order:2},
      {id:'c',kind:'event',title:'C',notes:'',minute:20,order:3},
      {id:'d',kind:'event',title:'D',notes:'',minute:500,order:4},
    ];
    const layout=layoutTimeline(cards,0,1);
    expect(new Set([layout.cardTops.a,layout.cardTops.b,layout.cardTops.c]).size).toBe(3);
    expect(layout.cardTops.d).toBe(layout.cardTops.a);
    expect(layout.lanes[1].top).toBeGreaterThan(layout.cardTops.c+96);
    expect(cards[1].minute).toBe(10);
  });
});
