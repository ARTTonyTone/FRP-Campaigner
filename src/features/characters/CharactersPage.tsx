import { useEffect, useMemo, useRef, useState, type FormEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { AssetImage, EmptyState, Icon, Inspector, Modal } from '../../components/ui';
import { errorMessage, uploadAsset, useApp, useAssetUrl } from '../../context';
import type { Campaign, Character, Relationship } from '../../types';
import './characters.css';

type Selection = { kind: 'character' | 'relationship'; id: string };
type Point = { x: number; y: number };
const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();

function CharacterForm({ campaign, character, onClose, onSaved }: { campaign: Campaign; character?: Character; onClose: () => void; onSaved: (character: Character) => void }) {
  const { saveCampaign, notify } = useApp();
  const [draft, setDraft] = useState<Character>(() => character ?? { id: crypto.randomUUID(), name: '', kind: 'NPC', summary: '', notes: '', tags: [] });
  const [tags, setTags] = useState(draft.tags.join(', '));
  const [portrait, setPortrait] = useState<File>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true); setError('');
    try {
      if (!draft.name.trim()) throw new Error('Give this character a name.');
      const next = { ...draft, name: draft.name.trim(), tags: [...new Set(tags.split(',').map(tag => tag.trim()).filter(Boolean))] };
      if (next.tags.length > 100 || next.tags.some(tag => tag.length > 200)) throw new Error('Use at most 100 tags, each under 200 characters.');
      if (portrait) {
        next.portraitId = await uploadAsset(portrait, 'image');
        setDraft(next); setPortrait(undefined);
      }
      await saveCampaign({ ...campaign, characters: character ? campaign.characters.map(item => item.id === next.id ? next : item) : [...campaign.characters, next] });
      notify(character ? 'Character updated.' : 'Character added to the campaign.');
      onSaved(next);
    } catch (failure) { setError(errorMessage(failure)); }
    finally { setBusy(false); }
  }
  return <Modal title={character ? 'Edit character' : 'New character'} onClose={() => { if (!busy) onClose(); }}>
    <form onSubmit={submit} className="character-form">
      <div className="form-grid">
        <label className="field">Name<input autoFocus required maxLength={120} value={draft.name} onChange={event => setDraft({ ...draft, name: event.target.value })} placeholder="A name worth remembering" /></label>
        <label className="field">Character type<select value={draft.kind} onChange={event => setDraft({ ...draft, kind: event.target.value as Character['kind'] })}><option value="NPC">NPC · Non-player character</option><option value="PC">PC · Player character</option></select></label>
      </div>
      <label className="field">Short summary<textarea rows={2} maxLength={500} value={draft.summary} onChange={event => setDraft({ ...draft, summary: event.target.value })} placeholder="Their role, allegiance, or the secret behind their smile…" /></label>
      <label className="field">Portrait<input aria-label="Portrait" type="file" accept="image/*" onChange={event => setPortrait(event.target.files?.[0])} /><span className="field-hint">Upload an image from your device.</span></label>
      {draft.portraitId && <div className="character-upload-preview"><AssetImage id={draft.portraitId} alt="Current portrait" /><button type="button" className="button secondary" onClick={() => setDraft({ ...draft, portraitId: undefined })}>Remove current portrait</button></div>}
      <label className="field">Tags<input value={tags} onChange={event => setTags(event.target.value)} placeholder="Waterdeep, ally, merchant" /><span className="field-hint">Separate tags with commas.</span></label>
      <label className="field">GM notes<textarea rows={5} maxLength={200000} value={draft.notes} onChange={event => setDraft({ ...draft, notes: event.target.value })} placeholder="Motivations, secrets, voices, and things only you know." /></label>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="form-actions"><button type="button" className="button secondary" disabled={busy} onClick={onClose}>Cancel</button><button className="button primary" disabled={busy}>{busy ? 'Saving…' : character ? 'Save character' : 'Create character'}</button></div>
    </form>
  </Modal>;
}

function RelationshipForm({ campaign, relationship, onClose, onSaved }: { campaign: Campaign; relationship?: Relationship; onClose: () => void; onSaved: (relationship: Relationship) => void }) {
  const { saveCampaign, notify } = useApp();
  const [draft, setDraft] = useState<Relationship>(() => relationship ?? { id: crypto.randomUUID(), fromId: campaign.characters[0]?.id ?? '', toId: campaign.characters[1]?.id ?? '', label: '', notes: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      if (!draft.label.trim()) throw new Error('Give this connection a label.');
      if (!draft.fromId || !draft.toId || draft.fromId === draft.toId) throw new Error('Choose two different characters.');
      const next = { ...draft, label: draft.label.trim() };
      await saveCampaign({ ...campaign, relationships: relationship ? campaign.relationships.map(item => item.id === next.id ? next : item) : [...campaign.relationships, next] });
      notify(relationship ? 'Connection updated.' : 'Connection created.'); onSaved(next);
    } catch (failure) { setError(errorMessage(failure)); }
    finally { setBusy(false); }
  }
  return <Modal title={relationship ? 'Edit connection' : 'New connection'} onClose={() => { if (!busy) onClose(); }}>
    <form onSubmit={submit} className="character-form">
      <div className="form-grid"><label className="field">From character<select autoFocus value={draft.fromId} onChange={event => setDraft({ ...draft, fromId: event.target.value })}>{campaign.characters.map(character => <option key={character.id} value={character.id}>{character.name}</option>)}</select></label><label className="field">To character<select value={draft.toId} onChange={event => setDraft({ ...draft, toId: event.target.value })}>{campaign.characters.map(character => <option key={character.id} value={character.id}>{character.name}</option>)}</select></label></div>
      <label className="field">Connection label<input required maxLength={120} value={draft.label} onChange={event => setDraft({ ...draft, label: event.target.value })} placeholder="Old allies, sworn enemies, owes a favor…" /></label>
      <label className="field">Connection notes<textarea rows={5} maxLength={200000} value={draft.notes} onChange={event => setDraft({ ...draft, notes: event.target.value })} placeholder="The story that ties them together." /></label>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="form-actions"><button type="button" className="button secondary" disabled={busy} onClick={onClose}>Cancel</button><button className="button primary" disabled={busy}>{busy ? 'Saving…' : relationship ? 'Save connection' : 'Create connection'}</button></div>
    </form>
  </Modal>;
}

function GraphPortrait({ character, position }: { character: Character; position: Point }) {
  const url = useAssetUrl(character.portraitId);
  const clipId = `portrait-${character.id}`;
  return <>
    <circle cx={position.x} cy={position.y} r="33" className="mesh-node-halo" />
    <circle cx={position.x} cy={position.y} r="28" className="mesh-node-circle" />
    {url ? <><defs><clipPath id={clipId}><circle cx={position.x} cy={position.y} r="27" /></clipPath></defs><image href={url} x={position.x - 28} y={position.y - 28} width="56" height="56" preserveAspectRatio="xMidYMid slice" clipPath={`url(#${clipId})`} /></> : <text x={position.x} y={position.y + 5} className="mesh-node-initials">{initials(character.name)}</text>}
    <text x={position.x} y={position.y + 52} className="mesh-node-name">{character.name.length > 22 ? `${character.name.slice(0, 21)}…` : character.name}</text>
    <text x={position.x} y={position.y + 68} className="mesh-node-kind">{character.kind}</text>
  </>;
}

function ConnectionMesh({ campaign, selected, onSelect, onAdd }: { campaign: Campaign; selected?: Selection; onSelect: (selection: Selection) => void; onAdd: () => void }) {
  const { saveCampaign } = useApp();
  const svgRef = useRef<SVGSVGElement>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<Point>({ x: 0, y: 0 });
  const [positions, setPositions] = useState<Record<string, Point>>({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const drag = useRef<{ kind: 'node' | 'pan'; id?: string; start: Point; origin: Point; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const nodes = useMemo(() => Object.fromEntries(campaign.characters.map((character, index) => {
    const angle = index * Math.PI * 2 / campaign.characters.length - Math.PI / 2;
    return [character.id, positions[character.id] ?? character.position ?? (campaign.characters.length === 1 ? { x: 450, y: 245 } : { x: 450 + Math.cos(angle) * 225, y: 245 + Math.sin(angle) * 145 })];
  })), [campaign.characters, positions]);
  const coordinate = (event: ReactPointerEvent) => {
    const matrix = svgRef.current?.getScreenCTM();
    return matrix ? new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse()) : { x: event.clientX, y: event.clientY };
  };
  function startDrag(event: ReactPointerEvent, id?: string) {
    if (saving || event.button !== 0) return;
    event.preventDefault(); event.stopPropagation();
    svgRef.current?.setPointerCapture(event.pointerId);
    drag.current = { kind: id ? 'node' : 'pan', id, start: coordinate(event), origin: id ? nodes[id] : pan, moved: false };
    suppressClick.current = false;
  }
  function moveDrag(event: ReactPointerEvent) {
    const current = drag.current;
    if (!current) return;
    const point = coordinate(event);
    const dx = point.x - current.start.x, dy = point.y - current.start.y;
    if (Math.hypot(dx, dy) < 3 && !current.moved) return;
    current.moved = true;
    if (current.kind === 'pan') setPan({ x: current.origin.x + dx, y: current.origin.y + dy });
    else if (current.id) setPositions(previous => ({ ...previous, [current.id!]: { x: current.origin.x + dx / zoom, y: current.origin.y + dy / zoom } }));
  }
  async function saveLayout() {
    setSaving(true); setError('');
    try { await saveCampaign({ ...campaign, characters: campaign.characters.map(character => positions[character.id] ? { ...character, position: positions[character.id] } : character) }); }
    catch (failure) { setError(`${errorMessage(failure)} Your layout is still here; retry saving it.`); }
    finally { setSaving(false); }
  }
  function endDrag(event: ReactPointerEvent) {
    const current = drag.current;
    if (!current) return;
    drag.current = null;
    if (svgRef.current?.hasPointerCapture(event.pointerId)) svgRef.current.releasePointerCapture(event.pointerId);
    suppressClick.current = current.moved;
    if (current.moved && current.kind === 'node') void saveLayout();
    else if (current.kind === 'node' && current.id) onSelect({ kind: 'character', id: current.id });
  }
  function fit() {
    const points = Object.values(nodes);
    if (!points.length) { setZoom(1); setPan({ x: 0, y: 0 }); return; }
    const left = Math.min(...points.map(point => point.x)) - 90, right = Math.max(...points.map(point => point.x)) + 90;
    const top = Math.min(...points.map(point => point.y)) - 65, bottom = Math.max(...points.map(point => point.y)) + 100;
    const nextZoom = Math.max(.2, Math.min(1.5, 850 / (right - left), 480 / (bottom - top)));
    setZoom(nextZoom); setPan({ x: 450 - (left + right) / 2 * nextZoom, y: 270 - (top + bottom) / 2 * nextZoom });
  }
  function changeZoom(factor: number) {
    const next = Math.max(.2, Math.min(3, zoom * factor));
    setPan({ x: 450 - (450 - pan.x) * next / zoom, y: 270 - (270 - pan.y) * next / zoom }); setZoom(next);
  }
  return <div className="connections-workspace">
    <div className="mesh-toolbar"><div><span className="eyebrow">The ties that bind</span><p>Drag characters to arrange. Drag empty space to pan.</p></div><div className="mesh-controls"><button type="button" className="icon-button" aria-label="Zoom out connections" onClick={() => changeZoom(1 / 1.2)}>−</button><span aria-live="polite">{Math.round(zoom * 100)}%</span><button type="button" className="icon-button" aria-label="Zoom in connections" onClick={() => changeZoom(1.2)}>+</button><button type="button" className="button secondary" onClick={fit}>Fit view</button></div></div>
    <svg ref={svgRef} viewBox="0 0 900 540" className={`connection-mesh ${saving ? 'is-saving' : ''}`} role="group" aria-label="Character connection mesh" tabIndex={0} onPointerDown={event => startDrag(event)} onPointerMove={moveDrag} onPointerUp={endDrag} onPointerCancel={event => { drag.current = null; if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId); }} onKeyDown={event => {
      if (event.target !== event.currentTarget) return;
      const deltas: Record<string, Point> = { ArrowLeft: { x: 40, y: 0 }, ArrowRight: { x: -40, y: 0 }, ArrowUp: { x: 0, y: 40 }, ArrowDown: { x: 0, y: -40 } };
      if (deltas[event.key]) { event.preventDefault(); setPan({ x: pan.x + deltas[event.key].x, y: pan.y + deltas[event.key].y }); }
      else if (event.key === '+' || event.key === '=') { event.preventDefault(); changeZoom(1.2); }
      else if (event.key === '-') { event.preventDefault(); changeZoom(1 / 1.2); }
      else if (event.key === '0') fit();
    }}>
      <defs><pattern id="mesh-grid" width="32" height="32" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="currentColor" /></pattern></defs>
      <rect width="900" height="540" fill="url(#mesh-grid)" className="mesh-grid" />
      <g transform={`translate(${pan.x} ${pan.y}) scale(${zoom})`}>
        {campaign.relationships.map(relationship => {
          const from = nodes[relationship.fromId], to = nodes[relationship.toId];
          if (!from || !to) return null;
          const active = selected?.kind === 'relationship' && selected.id === relationship.id;
          return <g key={relationship.id} className={`mesh-edge ${active ? 'is-selected' : ''}`} tabIndex={0} role="button" aria-label={`Connection: ${relationship.label}`} onPointerDown={event => event.stopPropagation()} onClick={event => { event.stopPropagation(); onSelect({ kind: 'relationship', id: relationship.id }); }} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onSelect({ kind: 'relationship', id: relationship.id }); } }}>
            <line className="mesh-edge-hit" x1={from.x} y1={from.y} x2={to.x} y2={to.y} />
            <line className="mesh-edge-line" x1={from.x} y1={from.y} x2={to.x} y2={to.y} />
            <text x={(from.x + to.x) / 2} y={(from.y + to.y) / 2 - 9} className="mesh-edge-label">{relationship.label.length > 25 ? `${relationship.label.slice(0, 24)}…` : relationship.label}</text>
          </g>;
        })}
        {campaign.characters.map(character => <g key={character.id} role="button" aria-label={`Inspect ${character.name}`} tabIndex={0} className={`mesh-node ${selected?.kind === 'character' && selected.id === character.id ? 'is-selected' : ''}`} onPointerDown={event => startDrag(event, character.id)} onClick={event => { event.stopPropagation(); if (!suppressClick.current) onSelect({ kind: 'character', id: character.id }); suppressClick.current = false; }} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onSelect({ kind: 'character', id: character.id }); } }}><GraphPortrait character={character} position={nodes[character.id]} /></g>)}
      </g>
    </svg>
    <p className="mesh-help">Select a connection to reveal its story. Keyboard: focus the mesh, use arrow keys to pan, +/− to zoom, and 0 to fit.</p>
    {saving && <p className="field-hint" role="status">Saving character positions…</p>}
    {error && <div className="error" role="alert"><p>{error}</p><button type="button" className="button secondary" disabled={saving} onClick={() => void saveLayout()}>Retry saving layout</button></div>}
    <div className="relationship-list-heading"><h3>Connections <span className="count-badge">{campaign.relationships.length}</span></h3><button type="button" className="button secondary" onClick={onAdd} disabled={campaign.characters.length < 2}><Icon name="plus" size={16} />Add connection</button></div>
    {campaign.relationships.length ? <ul className="relationship-list" aria-label="Character relationships">{campaign.relationships.map(relationship => <li key={relationship.id}><button type="button" className={`relationship-list-item ${selected?.kind === 'relationship' && selected.id === relationship.id ? 'is-selected' : ''}`} onClick={() => onSelect({ kind: 'relationship', id: relationship.id })}><Icon name="mesh" size={18} /><span><strong>{relationship.label}</strong><small>{campaign.characters.find(character => character.id === relationship.fromId)?.name} <span aria-hidden="true">↔</span> {campaign.characters.find(character => character.id === relationship.toId)?.name}</small></span><Icon name="arrow" size={16} /></button></li>)}</ul> : <div className="relationship-empty"><Icon name="mesh" /><p>{campaign.characters.length < 2 ? 'Add a second character to start connecting your cast.' : 'Allies, rivals, debts, and secrets. Give your characters a shared history.'}</p></div>}
  </div>;
}

export default function CharactersPage({ campaign }: { campaign: Campaign }) {
  const { saveCampaign, notify } = useApp();
  const [view, setView] = useState<'cards' | 'mesh'>('cards');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'PC' | 'NPC'>('all');
  const [selected, setSelected] = useState<Selection>();
  const [preview, setPreview] = useState<Selection>();
  const [characterEditor, setCharacterEditor] = useState<{ character?: Character }>();
  const [relationshipEditor, setRelationshipEditor] = useState<{ relationship?: Relationship }>();
  const [deleting, setDeleting] = useState<Selection>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [narrow, setNarrow] = useState(() => window.matchMedia('(max-width: 1050px)').matches);
  useEffect(() => {
    const media = window.matchMedia('(max-width: 1050px)');
    const update = () => setNarrow(media.matches);
    media.addEventListener('change', update); return () => media.removeEventListener('change', update);
  }, []);
  const active = preview ?? selected;
  const character = active?.kind === 'character' ? campaign.characters.find(item => item.id === active.id) : undefined;
  const relationship = active?.kind === 'relationship' ? campaign.relationships.find(item => item.id === active.id) : undefined;
  const visibleCharacters = campaign.characters.filter(item => (filter === 'all' || item.kind === filter) && `${item.name} ${item.summary} ${item.tags.join(' ')}`.toLowerCase().includes(query.toLowerCase()));
  function select(next: Selection) { setSelected(next); setPreview(undefined); }
  function closeInspector() { setSelected(undefined); setPreview(undefined); }
  function confirmDelete(selection: Selection) { setError(''); setDeleting(selection); }
  async function remove() {
    if (!deleting) return;
    setBusy(true); setError('');
    try {
      const next = deleting.kind === 'character' ? { ...campaign, characters: campaign.characters.filter(item => item.id !== deleting.id), relationships: campaign.relationships.filter(item => item.fromId !== deleting.id && item.toId !== deleting.id) } : { ...campaign, relationships: campaign.relationships.filter(item => item.id !== deleting.id) };
      await saveCampaign(next);
      notify(deleting.kind === 'character' ? 'Character and their connections removed.' : 'Connection removed.');
      setDeleting(undefined); closeInspector();
    } catch (failure) { setError(errorMessage(failure)); }
    finally { setBusy(false); }
  }
  const inspectorContent = character ? <>
    <div className={`character-inspector-portrait ${character.portraitId ? 'has-portrait' : ''}`}><AssetImage id={character.portraitId} alt={character.name} />{!character.portraitId && <span className="character-monogram">{initials(character.name)}</span>}<span className="tag character-kind">{character.kind === 'PC' ? 'Player character' : 'Non-player character'}</span></div>
    <h2 className="character-inspector-name">{character.name}</h2>
    {character.summary && <p className="character-summary">{character.summary}</p>}
    {character.tags.length > 0 && <div className="character-tags">{character.tags.map(tag => <span key={tag} className="tag">{tag}</span>)}</div>}
    <section className="character-detail-section"><h3>GM notes</h3><p className="character-notes">{character.notes || 'Every character has a story. Add a few notes to tell theirs.'}</p></section>
    <section className="character-detail-section"><h3>Connections</h3>{campaign.relationships.some(item => item.fromId === character.id || item.toId === character.id) ? <ul className="character-quick-links">{campaign.relationships.filter(item => item.fromId === character.id || item.toId === character.id).map(item => <li key={item.id}><button type="button" onClick={() => select({ kind: 'relationship', id: item.id })}><span>{item.label}</span><small>{campaign.characters.find(other => other.id === (item.fromId === character.id ? item.toId : item.fromId))?.name}</small><Icon name="arrow" size={14} /></button></li>)}</ul> : <p className="field-hint">No connections yet.</p>}</section>
    <div className="inspector-actions"><button type="button" className="button secondary" onClick={() => { setCharacterEditor({ character }); }}>Edit character</button><button type="button" className="button character-danger" onClick={() => confirmDelete({ kind: 'character', id: character.id })}>Delete character</button></div>
    {!selected && <p className="character-pin-hint">Click a character to keep their details here.</p>}
  </> : relationship ? <>
    <div className="relationship-emblem"><Icon name="mesh" size={36} /></div><h2 className="character-inspector-name">{relationship.label}</h2>
    <div className="relationship-endpoints">{[relationship.fromId, relationship.toId].map((id, index) => { const endpoint = campaign.characters.find(item => item.id === id); return <div key={id}>{index > 0 && <span className="relationship-connector" aria-hidden="true">↕</span>}<button type="button" onClick={() => select({ kind: 'character', id })}><span className="relationship-avatar">{initials(endpoint?.name ?? '?')}</span><span>{endpoint?.name}</span><Icon name="arrow" size={16} /></button></div>; })}</div>
    <section className="character-detail-section"><h3>The connection</h3><p className="character-notes">{relationship.notes || 'Add notes to give this connection its history.'}</p></section>
    <div className="inspector-actions"><button type="button" className="button secondary" onClick={() => setRelationshipEditor({ relationship })}>Edit connection</button><button type="button" className="button character-danger" onClick={() => confirmDelete({ kind: 'relationship', id: relationship.id })}>Delete connection</button></div>
  </> : <div className="character-inspector-empty"><span className="inspector-empty-icon"><Icon name="users" size={32} /></span><h3>Every face has a story</h3><p>Hover over a character for a glimpse. Select one to explore their notes, secrets, and connections.</p><div className="inspector-ornament" aria-hidden="true">✧</div></div>;
  return <div className="characters-page">
    <div className="characters-page-heading"><div><div className="eyebrow">The people in your story</div><h2>Characters <span className="count-badge">{campaign.characters.length}</span></h2><p>Heroes, familiar faces, and the ones lurking in the shadows.</p></div><button type="button" className="button primary" onClick={() => setCharacterEditor({})}><Icon name="plus" size={18} />New character</button></div>
    <div className="characters-layout"><section className="characters-main" aria-label="Campaign characters">
      <div className="characters-toolbar"><div className="character-view-switch" role="group" aria-label="Character view"><button type="button" className={view === 'cards' ? 'is-active' : ''} aria-pressed={view === 'cards'} onClick={() => setView('cards')}><Icon name="users" size={17} />Cards</button><button type="button" className={view === 'mesh' ? 'is-active' : ''} aria-pressed={view === 'mesh'} onClick={() => setView('mesh')}><Icon name="mesh" size={17} />Connections</button></div>{view === 'cards' ? <><label className="character-search"><Icon name="search" size={17} /><input aria-label="Search characters" placeholder="Search characters…" value={query} onChange={event => setQuery(event.target.value)} /></label><label className="character-filter"><span className="sr-only">Filter character type</span><select value={filter} onChange={event => setFilter(event.target.value as typeof filter)}><option value="all">All characters</option><option value="PC">Player characters</option><option value="NPC">NPCs</option></select></label></> : <button type="button" className="button secondary" disabled={campaign.characters.length < 2} onClick={() => setRelationshipEditor({})}><Icon name="plus" size={16} />New connection</button>}</div>
      {!campaign.characters.length ? <EmptyState icon="users" title="Who will they meet?"><p>Bring your campaign to life with heroes, allies, and unforgettable adversaries.</p><button type="button" className="button primary" onClick={() => setCharacterEditor({})}><Icon name="plus" size={16} />Create your first character</button></EmptyState> : view === 'mesh' ? <ConnectionMesh campaign={campaign} selected={active} onSelect={select} onAdd={() => setRelationshipEditor({})} /> : visibleCharacters.length ? <div className="character-grid">{visibleCharacters.map((item, index) => <button key={item.id} type="button" className={`character-card character-tone-${index % 4} ${selected?.kind === 'character' && selected.id === item.id ? 'is-selected' : ''} ${item.portraitId ? 'has-portrait' : ''}`} aria-label={`View ${item.name}`} aria-pressed={selected?.kind === 'character' && selected.id === item.id} onPointerEnter={event => { if (event.pointerType !== 'touch') setPreview({ kind: 'character', id: item.id }); }} onPointerLeave={() => setPreview(undefined)} onFocus={() => setPreview({ kind: 'character', id: item.id })} onBlur={() => setPreview(undefined)} onClick={() => select({ kind: 'character', id: item.id })}>
        <AssetImage id={item.portraitId} className="character-card-art" />{!item.portraitId && <span className="character-card-symbol" aria-hidden="true"><Icon name={item.kind === 'PC' ? 'shield' : 'spark'} size={86} /></span>}<span className="character-card-shade" /><span className="character-card-top"><strong>{item.name}</strong><span className="character-card-kind">{item.kind}</span></span><span className="character-card-bottom"><span>{item.tags[0] || (item.kind === 'PC' ? 'A hero of this tale' : 'A face in the world')}</span><Icon name="arrow" size={18} /></span>
      </button>)}</div> : <EmptyState icon="search" title="No familiar faces here"><p>Try a different name, tag, or character type.</p><button type="button" className="button secondary" onClick={() => { setQuery(''); setFilter('all'); }}>Clear filters</button></EmptyState>}
      <div className="characters-footer"><Icon name="spark" size={14} /><span>Your cast, their secrets, your story.</span></div>
    </section>{!narrow && <div className="character-inspector-host"><Inspector title={relationship ? 'Connection details' : 'Character details'} onClose={active ? closeInspector : undefined}>{inspectorContent}</Inspector></div>}</div>
    {narrow && selected && (character || relationship) && !characterEditor && !relationshipEditor && !deleting && <Modal title={relationship ? 'Connection details' : 'Character details'} onClose={closeInspector}><div className="character-mobile-inspector">{inspectorContent}</div></Modal>}
    {characterEditor && <CharacterForm campaign={campaign} character={characterEditor.character} onClose={() => setCharacterEditor(undefined)} onSaved={next => { setCharacterEditor(undefined); select({ kind: 'character', id: next.id }); }} />}
    {relationshipEditor && <RelationshipForm campaign={campaign} relationship={relationshipEditor.relationship} onClose={() => setRelationshipEditor(undefined)} onSaved={next => { setRelationshipEditor(undefined); select({ kind: 'relationship', id: next.id }); }} />}
    {deleting && <Modal title={deleting.kind === 'character' ? 'Delete character?' : 'Delete connection?'} onClose={() => { if (!busy) setDeleting(undefined); }}><p>{deleting.kind === 'character' ? `“${campaign.characters.find(item => item.id === deleting.id)?.name}” and all their connections will be removed from this campaign.` : 'This connection and its notes will be removed from this campaign.'} This cannot be undone.</p>{error && <p className="error" role="alert">{error}</p>}<div className="form-actions"><button type="button" className="button secondary" disabled={busy} onClick={() => setDeleting(undefined)}>Cancel</button><button type="button" className="button character-danger" disabled={busy} onClick={() => void remove()}>{busy ? 'Deleting…' : deleting.kind === 'character' ? 'Delete character' : 'Delete connection'}</button></div></Modal>}
  </div>;
}
