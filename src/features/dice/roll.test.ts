import { describe, expect, it } from 'vitest';
import { DIE_SIDES, addDie, changeCount, formatPool, poolSize, rollDie, rollPool } from './roll';
import { parseHistory } from './history';

describe('rollDie', () => {
  it('maps the random extremes to 1 and the max face for every die', () => {
    for (const sides of DIE_SIDES) {
      expect(rollDie(sides, () => 0)).toBe(1);
      expect(rollDie(sides, () => 0.999999)).toBe(sides);
    }
  });

  it('stays within [1, sides] using the crypto source and reaches every face of small dice', () => {
    for (const sides of DIE_SIDES) {
      const values = Array.from({ length: 4000 }, () => rollDie(sides));
      const seen = new Set(values);
      expect(values.every(Number.isInteger)).toBe(true);
      expect(Math.min(...values)).toBeGreaterThanOrEqual(1);
      expect(Math.max(...values)).toBeLessThanOrEqual(sides);
      if (sides <= 20) expect(seen.size).toBe(sides);
    }
  });

  it('gives d2 only 1 or 2 and d100 a single 1–100 result', () => {
    expect(rollDie(2, () => 0.49)).toBe(1);
    expect(rollDie(2, () => 0.5)).toBe(2);
    expect(rollDie(100, () => 0.5)).toBe(51);
  });
});

describe('rollPool', () => {
  it('rolls every die in the pool and adds the modifier', () => {
    const result = rollPool({ 6: 3, 20: 1 }, 3, () => 0.5);
    expect(result.dice.map(d => d.sides)).toEqual([6, 6, 6, 20]);
    expect(result.dice.map(d => d.value)).toEqual([4, 4, 4, 11]);
    expect(result.total).toBe(4 * 3 + 11 + 3);
  });

  it('supports negative modifiers', () => {
    const result = rollPool({ 4: 2 }, -5, () => 0);
    expect(result.total).toBe(2 - 5);
    expect(result.modifier).toBe(-5);
  });

  it('handles an empty pool and invalid modifiers', () => {
    expect(rollPool({}, 2).dice).toEqual([]);
    expect(rollPool({}, 2).total).toBe(2);
    expect(rollPool({}, Number.NaN).total).toBe(0);
  });
});

describe('pool helpers', () => {
  it('adds dice, changes counts, and removes a die at zero', () => {
    let pool = addDie(addDie({}, 6), 6);
    expect(pool[6]).toBe(2);
    pool = changeCount(pool, 6, -1);
    expect(pool[6]).toBe(1);
    pool = changeCount(pool, 6, -1);
    expect(6 in pool).toBe(false);
    expect(poolSize(pool)).toBe(0);
  });

  it('formats the pool in standard notation', () => {
    expect(formatPool({ 20: 1, 6: 3 }, 2)).toBe('3d6 + 1d20 + 2');
    expect(formatPool({ 8: 1 }, -1)).toBe('1d8 − 1');
  });
});

describe('parseHistory', () => {
  it('returns an empty list for missing or corrupt data and drops invalid entries', () => {
    expect(parseHistory(null)).toEqual([]);
    expect(parseHistory('{nope')).toEqual([]);
    expect(parseHistory('{"a":1}')).toEqual([]);
    const valid = { id: 'a', at: 1, dice: [{ sides: 6, value: 3 }], modifier: 1, total: 4 };
    expect(parseHistory(JSON.stringify([valid, { id: 'b' }, { ...valid, dice: [{ sides: 7, value: 1 }] }]))).toEqual([valid]);
  });
});
