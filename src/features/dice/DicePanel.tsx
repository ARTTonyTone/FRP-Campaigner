import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Icon } from '../../components/ui';
import { DiceShape } from './DiceShape';
import { DIE_SIDES, addDie, changeCount, formatModifier, formatPool, poolOf, poolSize, rollPool, type DicePool, type DieSides, type RollResult } from './roll';
import { clearHistory, loadHistory, saveHistory } from './history';
import './dice.css';

type Position = { x: number; y: number };
const EDGE = 8;

function clampPosition(pos: Position, panel: HTMLElement): Position {
  const maxX = Math.max(EDGE, window.innerWidth - panel.offsetWidth - EDGE);
  const maxY = Math.max(EDGE, window.innerHeight - panel.offsetHeight - EDGE);
  return { x: Math.min(Math.max(pos.x, EDGE), maxX), y: Math.min(Math.max(pos.y, EDGE), maxY) };
}

/** Global floating dice roller. Mounted once at the app shell so its state survives navigation. */
export default function DicePanel({ onStorageError }: { onStorageError?: (message: string) => void }) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<'tray' | 'history'>('tray');
  const [pool, setPool] = useState<DicePool>({});
  const [modifier, setModifier] = useState(0);
  const [modifierText, setModifierText] = useState('0');
  const [result, setResult] = useState<RollResult | null>(null);
  const [history, setHistory] = useState<RollResult[]>(loadHistory);
  const [position, setPosition] = useState<Position | null>(null);
  const panelRef = useRef<HTMLElement>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const drag = useRef<{ pointerId: number; dx: number; dy: number } | null>(null);
  const focusTarget = useRef<'panel' | 'launcher' | null>(null);

  useEffect(() => {
    if (focusTarget.current === 'panel') panelRef.current?.querySelector<HTMLElement>('.dice-toolbar button')?.focus();
    if (focusTarget.current === 'launcher') launcherRef.current?.focus();
    focusTarget.current = null;
  }, [open]);

  // Keep a dragged panel inside the viewport when the window or the panel's own size changes.
  const reclamp = useCallback(() => {
    const panel = panelRef.current;
    if (panel) setPosition(pos => {
      if (!pos) return pos;
      const next = clampPosition(pos, panel);
      return next.x === pos.x && next.y === pos.y ? pos : next;
    });
  }, []);
  useLayoutEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    window.addEventListener('resize', reclamp);
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(reclamp);
    if (panel) observer?.observe(panel);
    return () => { window.removeEventListener('resize', reclamp); observer?.disconnect(); };
  }, [open, reclamp]);

  const show = () => { focusTarget.current = 'panel'; setOpen(true); };
  const minimize = () => { focusTarget.current = 'launcher'; setOpen(false); };

  const applyModifier = (value: number) => { setModifier(value); setModifierText(String(value)); };
  const typeModifier = (text: string) => {
    setModifierText(text);
    const value = Number(text);
    if (text.trim() !== '' && Number.isInteger(value)) setModifier(value);
  };

  const roll = () => {
    if (!poolSize(pool)) return;
    const next = rollPool(pool, modifier);
    const updated = [next, ...history];
    setResult(next);
    setHistory(updated);
    if (!saveHistory(updated)) onStorageError?.('This roll could not be saved to the browser’s roll history.');
  };
  const wipeHistory = () => { clearHistory(); setHistory([]); };

  const startDrag = (event: PointerEvent<HTMLElement>) => {
    const panel = panelRef.current;
    if (!panel || event.button !== 0 || (event.target as Element).closest('button,input,label')) return;
    const rect = panel.getBoundingClientRect();
    drag.current = { pointerId: event.pointerId, dx: event.clientX - rect.left, dy: event.clientY - rect.top };
    event.currentTarget.setPointerCapture(event.pointerId);
    event.preventDefault();
  };
  const moveDrag = (event: PointerEvent<HTMLElement>) => {
    const state = drag.current, panel = panelRef.current;
    if (!state || !panel || state.pointerId !== event.pointerId) return;
    setPosition(clampPosition({ x: event.clientX - state.dx, y: event.clientY - state.dy }, panel));
  };
  const endDrag = (event: PointerEvent<HTMLElement>) => {
    if (drag.current?.pointerId !== event.pointerId) return;
    drag.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') { event.stopPropagation(); minimize(); }
  };

  if (!open) return <button ref={launcherRef} type="button" className="dice-launcher" aria-label="Open dice roller" title="Dice roller" onClick={show}>
    <DiceShape sides={20} size={34} />
  </button>;

  const traySides = DIE_SIDES.filter(sides => pool[sides]);
  const style = position ? { left: position.x, top: position.y, right: 'auto', bottom: 'auto' } : undefined;

  return <section ref={panelRef} className="dice-panel" role="dialog" aria-label="Dice roller" style={style} onKeyDown={onKeyDown}>
    <div className="dice-toolbar" role="toolbar" aria-label="Dice roller toolbar" onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={endDrag} onPointerCancel={endDrag}>
      <span className="dice-grip" title="Drag to move" aria-hidden="true"><Icon name="more" size={16} /></span>
      <div className="dice-buttons">
        {DIE_SIDES.map(sides => <button type="button" key={sides} className="dice-add" aria-label={`Add d${sides}`} title={`Add d${sides}`} onClick={() => { setPool(p => addDie(p, sides)); setView('tray'); }}>
          <DiceShape sides={sides} size={24} label="" /><span>d{sides}</span>
        </button>)}
      </div>
      <div className="dice-modifier" role="group" aria-label="Modifier">
        <button type="button" className="icon-button" aria-label="Decrease modifier" onClick={() => applyModifier(modifier - 1)}>−</button>
        <input type="number" inputMode="numeric" step={1} aria-label="Modifier value" value={modifierText} onChange={e => typeModifier(e.target.value)} onBlur={() => setModifierText(String(modifier))} />
        <button type="button" className="icon-button" aria-label="Increase modifier" onClick={() => applyModifier(modifier + 1)}>+</button>
      </div>
      <div className="dice-window-actions">
        <button type="button" className="icon-button" aria-label="Roll history" aria-pressed={view === 'history'} title="Roll history" onClick={() => setView(v => v === 'history' ? 'tray' : 'history')}><Icon name="clock" size={18} /></button>
        <button type="button" className="icon-button" aria-label="Minimize dice roller" title="Minimize" onClick={minimize}><Icon name="minus" size={18} /></button>
      </div>
    </div>

    {view === 'tray' ? <div className="dice-body">
      <div className="dice-section-heading">
        <h2>Dice tray <span className="dice-formula">{poolSize(pool) ? formatPool(pool, modifier) : ''}</span></h2>
        <button type="button" className="button secondary dice-small-button" disabled={!poolSize(pool)} onClick={() => { setPool({}); setResult(null); }}>Clear</button>
      </div>
      {traySides.length ? <ul className="dice-tray" aria-label="Selected dice">
        {traySides.map(sides => <TrayDie key={sides} sides={sides} count={pool[sides] ?? 0} onChange={delta => setPool(p => changeCount(p, sides, delta))} />)}
      </ul> : <p className="dice-empty">Pick dice from the toolbar to build a roll.</p>}
      <button type="button" className="button primary dice-roll" disabled={!poolSize(pool)} onClick={roll}>Roll{poolSize(pool) ? ` ${formatPool(pool, modifier)}` : ''}</button>
      <div className="dice-result" aria-live="polite">
        {result && <RollSummary roll={result} label="Latest roll" />}
      </div>
    </div> : <div className="dice-body">
      <div className="dice-section-heading">
        <h2>Roll history <span className="dice-formula">{history.length ? `${history.length} roll${history.length === 1 ? '' : 's'}` : ''}</span></h2>
        <button type="button" className="button secondary dice-small-button" disabled={!history.length} onClick={wipeHistory}>Clear history</button>
      </div>
      {history.length ? <ol className="dice-history" aria-label="Past rolls">
        {history.map(entry => <li key={entry.id}><RollSummary roll={entry} /></li>)}
      </ol> : <p className="dice-empty">No rolls yet. Every roll you make appears here.</p>}
    </div>}
  </section>;
}

function TrayDie({ sides, count, onChange }: { sides: DieSides; count: number; onChange: (delta: number) => void }) {
  return <li className="dice-tray-item">
    <button type="button" className="icon-button" aria-label={`Decrease d${sides}`} onClick={() => onChange(-1)}>−</button>
    <figure>
      <DiceShape sides={sides} size={44} />
      <figcaption><span className="sr-only">d{sides} count </span><span aria-hidden="true">d{sides} × </span><strong>{count}</strong></figcaption>
    </figure>
    <button type="button" className="icon-button" aria-label={`Increase d${sides}`} onClick={() => onChange(1)}>+</button>
  </li>;
}

function RollSummary({ roll, label }: { roll: RollResult; label?: string }) {
  const time = new Date(roll.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  return <div className="roll-summary" aria-label={label}>
    <div className="roll-summary-heading">
      <span className="dice-formula">{formatPool(poolOf(roll), roll.modifier)}</span>
      <time dateTime={new Date(roll.at).toISOString()}>{time}</time>
    </div>
    <ul className="roll-values" aria-label="Dice results">
      {roll.dice.map((die, index) => <li key={index} title={`d${die.sides}`}><span className="roll-die-type">d{die.sides}</span><strong className="roll-value">{die.value}</strong></li>)}
    </ul>
    <div className="roll-total">
      <span>Modifier <strong className="roll-modifier">{formatModifier(roll.modifier)}</strong></span>
      <span>Total <output className="roll-total-value" aria-label="Total">{roll.total}</output></span>
    </div>
  </div>;
}
