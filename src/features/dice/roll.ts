export const DIE_SIDES = [2, 4, 6, 8, 10, 12, 20, 100] as const;
export type DieSides = typeof DIE_SIDES[number];
export type DicePool = Partial<Record<DieSides, number>>;
export type DieResult = { sides: DieSides; value: number };
export type RollResult = { id: string; at: number; dice: DieResult[]; modifier: number; total: number };
/** Returns a float in [0, 1). Injected in tests; production uses crypto. */
export type RandomSource = () => number;

export function isDieSides(value: unknown): value is DieSides {
  return DIE_SIDES.includes(value as DieSides);
}

/** Uniform integer in [1, sides] using rejection sampling to avoid modulo bias. */
function cryptoRoll(sides: number) {
  const range = 2 ** 32;
  const limit = range - (range % sides);
  const buffer = new Uint32Array(1);
  do crypto.getRandomValues(buffer); while (buffer[0] >= limit);
  return (buffer[0] % sides) + 1;
}

export function rollDie(sides: DieSides, random?: RandomSource) {
  if (!random) return cryptoRoll(sides);
  const value = Math.floor(random() * sides) + 1;
  return Math.min(Math.max(value, 1), sides);
}

export function rollPool(pool: DicePool, modifier: number, random?: RandomSource): RollResult {
  const dice: DieResult[] = [];
  for (const sides of DIE_SIDES) {
    const count = pool[sides] ?? 0;
    for (let i = 0; i < count; i++) dice.push({ sides, value: rollDie(sides, random) });
  }
  const mod = Number.isFinite(modifier) ? Math.trunc(modifier) : 0;
  const total = dice.reduce((sum, die) => sum + die.value, 0) + mod;
  return { id: crypto.randomUUID(), at: Date.now(), dice, modifier: mod, total };
}

export function changeCount(pool: DicePool, sides: DieSides, delta: number): DicePool {
  const next = { ...pool };
  const count = (next[sides] ?? 0) + delta;
  if (count > 0) next[sides] = count; else delete next[sides];
  return next;
}

export const addDie = (pool: DicePool, sides: DieSides) => changeCount(pool, sides, 1);

export function poolSize(pool: DicePool) {
  return DIE_SIDES.reduce((sum, sides) => sum + (pool[sides] ?? 0), 0);
}

export function formatModifier(modifier: number) {
  return modifier < 0 ? `− ${Math.abs(modifier)}` : `+ ${modifier}`;
}

/** e.g. "3d6 + 1d20 + 2" */
export function formatPool(pool: DicePool, modifier = 0) {
  const parts = DIE_SIDES.filter(sides => pool[sides]).map(sides => `${pool[sides]}d${sides}`);
  const base = parts.join(' + ') || '0';
  return modifier ? `${base} ${formatModifier(modifier)}` : base;
}

/** Summarises a finished roll's dice back into pool notation. */
export function poolOf(result: Pick<RollResult, 'dice'>): DicePool {
  return result.dice.reduce<DicePool>((pool, die) => addDie(pool, die.sides), {});
}
