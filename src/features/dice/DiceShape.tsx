import type { DieSides } from './roll';

const outlines: Record<DieSides, string> = {
  2: '',
  4: 'M20 4 37 34H3z',
  6: 'M6 6h28v28H6z',
  8: 'M20 2 37 20 20 38 3 20z',
  10: 'M20 2 37 17 20 38 3 17z',
  12: 'M20 3 37 15 30.5 36h-21L3 15z',
  20: 'M20 2 36 11v18l-16 9-16-9V11z',
  100: 'M20 2 37 17 20 38 3 17z',
};
const facets: Partial<Record<DieSides, string>> = {
  10: 'M3 17l17 6 17-6M20 23v15',
  20: 'M20 9 31 27H9zM20 2v7M36 29 31 27M4 29l5-2',
  100: 'M3 17l17 6 17-6M20 23v15',
};

/** Original line-art outline of a die, with an optional face label. */
export function DiceShape({ sides, label, size = 40 }: { sides: DieSides; label?: string; size?: number }) {
  const text = label ?? (sides === 100 ? '%' : String(sides));
  const y = sides === 4 ? 27 : sides === 20 ? 22 : 21;
  return <svg className="dice-shape" width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
    {sides === 2 ? <circle cx="20" cy="20" r="16" /> : <path d={outlines[sides]} />}
    {facets[sides] && <path className="dice-facet" d={facets[sides]} />}
    <text x="20" y={y} textAnchor="middle" dominantBaseline="middle" fontSize={text.length > 2 ? 9 : 11}>{text}</text>
  </svg>;
}
