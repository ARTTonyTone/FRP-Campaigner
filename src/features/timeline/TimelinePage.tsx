import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { Campaign, MusicSource, TimelineCard } from '../../types';
import { errorMessage, uploadAsset, useApp } from '../../context';
import { AssetImage, EmptyState, Icon, Inspector, Modal } from '../../components/ui';
import { crossedCards, formatTime, latestMusicCue } from '../../data/model';
import { parseSpotifyUrl, parseYouTubeUrl } from './music';
import { useMusicController } from './useMusicController';
import './timeline.css';
import { layoutTimeline } from './layout';

const kinds = ['event', 'music', 'weather', 'custom'] as const;
const kindIcon = { event: 'spark', music: 'music', weather: 'sun', custom: 'book' };
const kindLabel = { event: 'Event', music: 'Music', weather: 'Weather', custom: 'Custom' };
const timeParts = (minute: number) => ({ day: Math.floor(minute / 1440) + 1, time: `${String(Math.floor(minute % 1440 / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}` });
function parseTime(day: string, time: string): number {
  const parsedDay = Number(day);
  if (!Number.isSafeInteger(parsedDay) || parsedDay < 1 || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new Error('Enter a day of 1 or later and a valid 24-hour time.');
  const [hour, minute] = time.split(':').map(Number);
  const value = (parsedDay - 1) * 1440 + hour * 60 + minute;
  if (!Number.isSafeInteger(value)) throw new Error('That day is too far in the future.');
  return value;
}

export default function TimelinePage({ campaign }: { campaign: Campaign }) {
  const { saveCampaign, notify } = useApp();
  const [selectedId, setSelectedId] = useState<string>();
  const [narrow, setNarrow] = useState(() => window.matchMedia('(max-width: 1050px)').matches);
  useEffect(() => { const media=window.matchMedia('(max-width: 1050px)'); const update=()=>setNarrow(media.matches); media.addEventListener('change',update); return()=>media.removeEventListener('change',update); }, []);
  const [editing, setEditing] = useState<TimelineCard | 'new'>();
  const [deleting, setDeleting] = useState<TimelineCard>();
  const [saving, setSaving] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [viewStart, setViewStart] = useState(Math.floor(campaign.currentMinute / 1440) * 1440);
  const [crossed, setCrossed] = useState<TimelineCard[]>([]);
  const [clockOpen, setClockOpen] = useState(false);
  const [stepValue, setStepValue] = useState(String(campaign.stepMinutes));
  const [stepUnit, setStepUnit] = useState(1);
  const [stepError, setStepError] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const mounted = useRef(true);
  const music = useMusicController();
  const selected = campaign.cards.find(card => card.id === selectedId);
  const scheduled = campaign.cards.filter(card => card.minute !== null);
  const unscheduled = campaign.cards.filter(card => card.minute === null).sort((a, b) => a.order - b.order);
  const scale = .8 * zoom;
  const canvasWidth = 1440 * scale + 190;
  const visibleCards = scheduled.filter(card => card.minute! >= viewStart && card.minute! < viewStart + 1440);
  const layout = layoutTimeline(visibleCards, viewStart, scale);
  const currentVisible = campaign.currentMinute >= viewStart && campaign.currentMinute < viewStart + 1440;
  const spotifyUrl = music.current?.source.type === 'spotify' ? parseSpotifyUrl(music.current.source.url) : undefined;

  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  async function commit(next: Campaign) {
    setSaving(true);
    try { await saveCampaign(next); }
    finally { if (mounted.current) setSaving(false); }
  }

  async function moveClock(next: number) {
    if (saving || next === campaign.currentMinute || next < 0 || !Number.isSafeInteger(next)) return;
    try {
      const previous = campaign.currentMinute;
      const encountered = crossedCards(campaign.cards, previous, next);
      const cue = latestMusicCue(campaign.cards, previous, next);
      await commit({ ...campaign, currentMinute: next });
      if (!mounted.current) return;
      setCrossed(encountered);
      if (next < previous) music.stop();
      else if (cue) music.play(cue);
      if (next < viewStart || next >= viewStart + 1440) setViewStart(Math.floor(next / 1440) * 1440);
      setClockOpen(false);
    } catch (error) { notify(errorMessage(error)); }
  }

  async function saveStep(event: FormEvent) {
    event.preventDefault();
    const next = Number(stepValue) * stepUnit;
    if (!Number.isSafeInteger(next) || next < 1 || !Number.isSafeInteger(Number(stepValue))) { setStepError('Use a whole number of at least one.'); return; }
    setStepError('');
    try { await commit({ ...campaign, stepMinutes: next }); notify('Time step updated.'); }
    catch (error) { setStepError(errorMessage(error)); }
  }

  async function reschedule(id: string, minute: number | null) {
    if (saving || !campaign.cards.some(card => card.id === id)) return;
    try {
      await commit({ ...campaign, cards: campaign.cards.map(card => card.id === id ? { ...card, minute } : card) });
      setSelectedId(id);
    } catch (error) { notify(errorMessage(error)); }
  }

  function focusClock() {
    setViewStart(Math.floor(campaign.currentMinute / 1440) * 1440);
    requestAnimationFrame(() => scroller.current?.scrollTo({ left: Math.max(0, campaign.currentMinute % 1440 * scale - 150), behavior: 'smooth' }));
  }

  const inspectorContent = <> {selected ? <><AssetImage id={selected.imageId} alt={selected.title} className="inspector-card-image"/><span className={`tag kind-${selected.kind}`}>{kindLabel[selected.kind]}</span><h3>{selected.title}</h3><p className="inspector-time"><Icon name="clock" size={16}/>{selected.minute === null ? 'Not yet scheduled' : formatTime(selected.minute)}</p>{selected.kind === 'weather' && <p><strong>Conditions</strong><br/>{selected.condition || 'No conditions specified'}</p>}{selected.kind === 'custom' && selected.category && <p><strong>Category</strong><br/>{selected.category}</p>}<p className="card-notes">{selected.notes || 'Every detail begins with an idea. Add notes to this card.'}</p>{selected.kind === 'music' && <div className="inspector-music-source"><span className="eyebrow">MUSIC SOURCE</span><p>{selected.source.type === 'file' ? 'Uploaded audio' : selected.source.type === 'youtube' ? 'YouTube video / playlist' : 'Spotify · manual link'}</p><button className="button primary" onClick={() => { music.play(selected); if(narrow) setSelectedId(undefined); }}><Icon name="music" size={16}/>{selected.source.type === 'spotify' ? 'Show Spotify link' : 'Play now'}</button></div>}<div className="inspector-card-actions"><button className="button secondary" onClick={() => setEditing(selected)}>Edit card</button>{selected.minute !== null && <button className="button secondary" disabled={saving} onClick={() => void reschedule(selected.id, null)}>Unschedule</button>}<button className="text-button danger-text" onClick={() => setDeleting(selected)}>Delete card</button></div></> : <EmptyState icon="spark" title="A moment, in detail"><p>Select a card to see its notes, set its time, or change the scene.</p></EmptyState>} </>;

  return <div className="timeline-page">
    <div className="section-heading timeline-heading"><div><span className="eyebrow">THE STORY UNFOLDS</span><h2>Campaign timeline</h2><p>Set the scene. Let the adventure find its own pace.</p></div><button className="button primary" onClick={() => setEditing('new')}><Icon name="plus" size={17} /> Create card</button></div>
    <div className="timeline-layout">
      <div className="timeline-main">
        <section className="game-clock" aria-label="Game time">
          <div className="clock-face"><span className="eyebrow"><Icon name="clock" size={14} /> IN-GAME TIME</span><button className="clock-value" onClick={() => setClockOpen(true)} aria-label={`Set game time, currently ${formatTime(campaign.currentMinute)}`}>{formatTime(campaign.currentMinute)}<span>Edit time</span></button><small>Time moves only when you say so.</small></div>
          <div className="time-actions"><div className="step-buttons"><button className="button secondary" disabled={saving || campaign.currentMinute === 0} aria-label="Step backward" onClick={() => void moveClock(Math.max(0, campaign.currentMinute - campaign.stepMinutes))}>−</button><button className="button primary advance-button" disabled={saving} onClick={() => void moveClock(campaign.currentMinute + campaign.stepMinutes)}><Icon name="arrow" size={16} /> Advance time</button></div><form className="step-form" onSubmit={saveStep}><label htmlFor="step-value">Step by</label><input id="step-value" aria-label="Step value" type="number" min="1" step="1" value={stepValue} onChange={event => setStepValue(event.target.value)} required /><select aria-label="Step unit" value={stepUnit} onChange={event => setStepUnit(Number(event.target.value))}><option value="1">minutes</option><option value="60">hours</option><option value="1440">days</option></select><button className="button secondary" type="submit" disabled={saving} aria-label="Apply time step">Set</button></form><small className={stepError ? 'error' : 'step-current'}>{stepError || `Current step: ${campaign.stepMinutes} minute${campaign.stepMinutes === 1 ? '' : 's'}`}</small></div>
        </section>

        <section className="timeline-board" aria-label="Timeline schedule">
          <div className="timeline-toolbar"><div className="timeline-date"><button className="icon-button" aria-label="Previous timeline day" disabled={viewStart === 0} onClick={() => setViewStart(value => Math.max(0, value - 1440))}><Icon name="back" size={17} /></button><strong>Day {Math.floor(viewStart / 1440) + 1}</strong><button className="icon-button" aria-label="Next timeline day" onClick={() => setViewStart(value => value + 1440)}><Icon name="arrow" size={17} /></button></div><div className="timeline-tools"><button className="text-button" onClick={focusClock}>Focus clock</button><div className="zoom-controls"><button className="icon-button" aria-label="Zoom out timeline" disabled={zoom <= .5} onClick={() => setZoom(value => Math.max(.5, value / 1.5))}>−</button><span aria-live="polite">{Math.round(zoom * 100)}%</span><button className="icon-button" aria-label="Zoom in timeline" disabled={zoom >= 4} onClick={() => setZoom(value => Math.min(4, value * 1.5))}>+</button></div></div></div>
          <div className="timeline-scroll" ref={scroller} tabIndex={0} aria-label="Scrollable timeline. Drag cards to change their time, or use Edit card.">
            <div className="timeline-canvas" style={{ width: canvasWidth, height: layout.height }} onDragOver={event => { event.preventDefault(); event.dataTransfer.dropEffect = 'move'; }} onDrop={event => { event.preventDefault(); const id = event.dataTransfer.getData('text/plain'); const x = event.clientX - event.currentTarget.getBoundingClientRect().left - 30; void reschedule(id, viewStart + Math.max(0, Math.min(1439, Math.round(x / scale)))); }}>
              <div className="timeline-ruler">{Array.from({ length: 25 }, (_, hour) => <span className="time-tick" key={hour} style={{ left: hour * 60 * scale + 30, height: layout.height - 10 }}><span>{hour === 24 ? '00:00' : `${String(hour).padStart(2, '0')}:00`}</span></span>)}</div>
              {layout.lanes.map(({kind,top,height}) => <div className={`timeline-lane lane-${kind}`} key={kind} style={{ top, height }}><span className="lane-label"><Icon name={kindIcon[kind]} size={13} />{kindLabel[kind]}</span></div>)}
              {currentVisible && <div className="current-time-line" style={{ left: (campaign.currentMinute - viewStart) * scale + 30 }}><span>NOW</span></div>}
              {visibleCards.map(card => <button key={card.id} draggable={!saving} onDragStart={event => { event.dataTransfer.setData('text/plain', card.id); event.dataTransfer.effectAllowed = 'move'; }} onClick={() => setSelectedId(card.id)} className={`timeline-card kind-${card.kind} ${selectedId === card.id ? 'selected' : ''}`} style={{ left: (card.minute! - viewStart) * scale + 30, top: layout.cardTops[card.id] }} aria-label={`${card.title}, ${kindLabel[card.kind]}, ${formatTime(card.minute!)}`}><AssetImage id={card.imageId} className="timeline-card-image" /><span className="timeline-card-content"><span className="timeline-card-type"><Icon name={kindIcon[card.kind]} size={13} />{kindLabel[card.kind]}</span><strong>{card.title}</strong><span className="timeline-card-time">{timeParts(card.minute!).time}</span></span></button>)}
              {visibleCards.length === 0 && <div className="timeline-day-empty">A blank page in the story.<br/><span>Drag a card here, or set its day and time in the editor.</span></div>}
            </div>
          </div><div className="timeline-footer"><span><span className="now-dot" /> Current time</span><span>{visibleCards.length} cards this day · Drag to reschedule</span></div>
        </section>

        {crossed.length > 0 && <section className="crossed-cards" aria-label="Cards crossed by the last time step"><span className="eyebrow">THIS TIME STEP</span><div>{crossed.map(card => <button key={card.id} className={`crossed-card kind-${card.kind}`} onClick={() => setSelectedId(card.id)}><Icon name={kindIcon[card.kind]} size={14}/><span>{card.title}</span><small>{formatTime(card.minute!)}</small></button>)}</div>{crossed.filter(card => card.kind === 'music').length > 1 && <small>Several music cues were crossed. The latest cue takes over.</small>}</section>}

        <section className={`card-tray ${dragOver ? 'drag-over' : ''}`} aria-label="Unscheduled cards" onDragOver={event => { event.preventDefault(); setDragOver(true); }} onDragLeave={() => setDragOver(false)} onDrop={event => { event.preventDefault(); setDragOver(false); void reschedule(event.dataTransfer.getData('text/plain'), null); }}><div className="tray-heading"><div><h3>Waiting in the wings <span>{unscheduled.length}</span></h3><p>Unscheduled cards, ready for their moment.</p></div><button className="icon-button" aria-label="Create an unscheduled card" onClick={() => setEditing('new')}><Icon name="plus" size={18}/></button></div>{unscheduled.length ? <div className="tray-cards">{unscheduled.map(card => <button key={card.id} draggable={!saving} onDragStart={event => { event.dataTransfer.setData('text/plain', card.id); event.dataTransfer.effectAllowed = 'move'; }} onClick={() => setSelectedId(card.id)} className={`tray-card kind-${card.kind} ${selectedId === card.id ? 'selected' : ''}`}><span className="tray-card-icon"><Icon name={kindIcon[card.kind]} size={20}/></span><span><small>{kindLabel[card.kind]}</small><strong>{card.title}</strong></span><Icon name="more" size={16}/></button>)}</div> : <p className="tray-empty">Create a card to keep it here, or drag a scheduled card back to the tray.</p>}</section>
      </div>

      <div className="timeline-sidebar">
        {!narrow && <Inspector title="CARD DETAILS" onClose={selected ? () => setSelectedId(undefined) : undefined}>{inspectorContent}</Inspector>}

        <section className="music-dock" aria-label="Music player"><div className="music-dock-heading"><span className="eyebrow"><Icon name="music" size={14}/> THE SOUNDSCAPE</span><span className={`playback-dot ${music.status}`} /></div><h3>{music.current?.title || 'Make the moment yours'}</h3><p className={`music-status ${['error', 'blocked', 'unavailable'].includes(music.status) ? 'music-status-warning' : ''}`} role="status">{music.message}</p><div className="youtube-player-host" ref={music.youtubeHost} hidden={!music.youtubeVisible} />{spotifyUrl ? <a className="button primary" href={spotifyUrl} target="_blank" rel="noopener noreferrer">Open Spotify <Icon name="arrow" size={15}/></a> : <><div className="music-controls"><button className="button secondary" aria-label={music.status === 'playing' || music.status === 'loading' ? 'Pause music' : 'Play music'} disabled={!music.current || music.current.source.type === 'spotify'} onClick={music.status === 'playing' || music.status === 'loading' ? music.pause : music.resume}>{music.status === 'playing' || music.status === 'loading' ? 'Pause' : 'Play'}</button><button className="button secondary" disabled={!music.current} onClick={music.stop}>Stop</button><span className="playback-state">{music.status}</span></div><label className="volume-control"><span>Volume</span><input aria-label="Music volume" type="range" min="0" max="100" value={music.volume} onChange={event => music.setVolume(Number(event.target.value))}/><span>{music.volume}%</span></label></>}</section>
      </div>
    </div>

    {narrow && selected && !editing && !deleting && <Modal title="Card details" onClose={() => setSelectedId(undefined)}><div className="timeline-mobile-inspector">{inspectorContent}</div></Modal>}
    {editing && <CardEditor card={editing === 'new' ? undefined : editing} campaign={campaign} onClose={() => setEditing(undefined)} onSave={async card => { await commit({ ...campaign, cards: editing === 'new' ? [...campaign.cards, card] : campaign.cards.map(existing => existing.id === card.id ? card : existing) }); setEditing(undefined); setSelectedId(card.id); if (card.minute !== null) setViewStart(Math.floor(card.minute / 1440) * 1440); }} />}
    {clockOpen && <ClockEditor minute={campaign.currentMinute} busy={saving} onClose={() => setClockOpen(false)} onSave={moveClock}/>}
    {deleting && <Modal title="Delete this card?" onClose={() => setDeleting(undefined)}><p>“{deleting.title}” will be removed from this campaign.</p><div className="form-actions"><button className="button secondary" onClick={() => setDeleting(undefined)}>Keep card</button><button className="button primary" disabled={saving} onClick={() => { void commit({ ...campaign, cards: campaign.cards.filter(card => card.id !== deleting.id) }).then(() => { if (music.current?.id === deleting.id) music.stop(); setSelectedId(undefined); setDeleting(undefined); }).catch(error => notify(errorMessage(error))); }}>Delete card</button></div></Modal>}
  </div>;
}

function ClockEditor({ minute, busy, onClose, onSave }: { minute: number; busy: boolean; onClose: () => void; onSave: (minute: number) => Promise<void> }) {
  const initial = timeParts(minute);
  const [day, setDay] = useState(String(initial.day));
  const [time, setTime] = useState(initial.time);
  const [error, setError] = useState('');
  return <Modal title="Set game time" onClose={onClose}><form onSubmit={event => { event.preventDefault(); try { const next = parseTime(day, time); setError(''); if (next === minute) onClose(); else void onSave(next); } catch (failure) { setError(errorMessage(failure)); } }}><div className="form-grid"><label className="field">Day<input type="number" min="1" step="1" required value={day} onChange={event => setDay(event.target.value)}/></label><label className="field">Time<input type="time" required value={time} onChange={event => setTime(event.target.value)}/></label></div><p className="field-hint">Moving forward activates the latest music cue you cross. Moving backward stops music.</p>{error && <p className="error" role="alert">{error}</p>}<div className="form-actions"><button type="button" className="button secondary" onClick={onClose}>Cancel</button><button className="button primary" disabled={busy}>Set time</button></div></form></Modal>;
}

function CardEditor({ card, campaign, onSave, onClose }: { card?: TimelineCard; campaign: Campaign; onSave: (card: TimelineCard) => Promise<void>; onClose: () => void }) {
  const [kind, setKind] = useState<TimelineCard['kind']>(card?.kind ?? 'event');
  const [title, setTitle] = useState(card?.title ?? '');
  const [notes, setNotes] = useState(card?.notes ?? '');
  const [scheduled, setScheduled] = useState(card ? card.minute !== null : false);
  const initialTime = timeParts(card?.minute ?? campaign.currentMinute);
  const [day, setDay] = useState(String(initialTime.day));
  const [time, setTime] = useState(initialTime.time);
  const [condition, setCondition] = useState(card?.kind === 'weather' ? card.condition : '');
  const [category, setCategory] = useState(card?.kind === 'custom' ? card.category : '');
  const [sourceType, setSourceType] = useState<MusicSource['type']>(card?.kind === 'music' ? card.source.type : 'file');
  const [sourceUrl, setSourceUrl] = useState(card?.kind === 'music' && card.source.type !== 'file' ? card.source.url : '');
  const [audioFile, setAudioFile] = useState<File>();
  const [imageFile, setImageFile] = useState<File>();
  const [removeImage, setRemoveImage] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError('');
    if (!title.trim()) { setError('Give this card a title.'); return; }
    setBusy(true);
    try {
      const minute = scheduled ? parseTime(day, time) : null;
      let source: MusicSource | undefined;
      if (kind === 'music') {
        if (sourceType === 'file') {
          const existingId = card?.kind === 'music' && card.source.type === 'file' ? card.source.assetId : undefined;
          if (!audioFile && !existingId) throw new Error('Upload an audio file for this music card.');
          source = { type: 'file', assetId: audioFile ? await uploadAsset(audioFile, 'audio') : existingId! };
        } else if (sourceType === 'youtube') {
          if (!parseYouTubeUrl(sourceUrl)) throw new Error('Enter an HTTPS YouTube video or playlist link, such as https://www.youtube.com/watch?v=dQw4w9WgXcQ.');
          source = { type: 'youtube', url: sourceUrl.trim() };
        } else {
          const url = parseSpotifyUrl(sourceUrl);
          if (!url) throw new Error('Enter an HTTPS open.spotify.com link to a track, album, playlist, episode, or show.');
          source = { type: 'spotify', url };
        }
      }
      const imageId = imageFile ? await uploadAsset(imageFile, 'image') : removeImage ? undefined : card?.imageId;
      const base = { id: card?.id ?? crypto.randomUUID(), title: title.trim(), notes: notes.trim(), imageId, minute, order: card?.order ?? Math.max(0, ...campaign.cards.map(existing => existing.order)) + 1 };
      const updated: TimelineCard = kind === 'music' ? { ...base, kind, source: source! } : kind === 'weather' ? { ...base, kind, condition: condition.trim() } : kind === 'custom' ? { ...base, kind, category: category.trim() } : { ...base, kind };
      await onSave(updated);
    } catch (failure) { setError(errorMessage(failure)); setBusy(false); }
  }

  return <Modal title={card ? 'Edit timeline card' : 'Create a timeline card'} onClose={() => { if (!busy) onClose(); }}><form onSubmit={event => void submit(event)}><div className="form-grid"><label className="field">Card type<select value={kind} onChange={event => setKind(event.target.value as TimelineCard['kind'])}>{kinds.map(value => <option key={value} value={value}>{kindLabel[value]}</option>)}</select></label><label className="field">Title<input required autoFocus maxLength={120} value={title} placeholder="A meeting at the old watchtower" onChange={event => setTitle(event.target.value)}/></label></div><label className="field">Notes<textarea rows={4} maxLength={20000} value={notes} placeholder="What should happen? What should the players feel?" onChange={event => setNotes(event.target.value)}/></label>{kind === 'weather' && <label className="field">Weather conditions<input maxLength={250} value={condition} placeholder="A cold rain, with thunder in the distance" onChange={event => setCondition(event.target.value)}/></label>}{kind === 'custom' && <label className="field">Category<input maxLength={80} value={category} placeholder="Encounter, reminder, ambience…" onChange={event => setCategory(event.target.value)}/></label>}{kind === 'music' && <div className="music-source-fields"><label className="field">Music source<select value={sourceType} onChange={event => { setSourceType(event.target.value as MusicSource['type']); setSourceUrl(''); }}><option value="file">Uploaded audio</option><option value="youtube">YouTube video or playlist</option><option value="spotify">Spotify link · manual playback</option></select></label>{sourceType === 'file' ? <label className="field">Audio file<input type="file" accept="audio/*" onChange={event => setAudioFile(event.target.files?.[0])}/>{card?.kind === 'music' && card.source.type === 'file' && !audioFile && <small>Existing audio is kept unless you choose a new file.</small>}</label> : <label className="field">{sourceType === 'youtube' ? 'YouTube' : 'Spotify'} URL<input type="url" required value={sourceUrl} placeholder={sourceType === 'youtube' ? 'https://www.youtube.com/watch?v=…' : 'https://open.spotify.com/track/…'} onChange={event => setSourceUrl(event.target.value)}/><small>{sourceType === 'youtube' ? 'Plays in a visible YouTube player. Requires an internet connection.' : 'Shows a link when this cue is reached. Open Spotify manually to play.'}</small></label>}</div>}<label className="field">Card image <span className="optional-label">optional</span><input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={event => { setImageFile(event.target.files?.[0]); setRemoveImage(false); }}/></label>{card?.imageId && !imageFile && <label className="checkbox-field"><input type="checkbox" checked={removeImage} onChange={event => setRemoveImage(event.target.checked)}/> Remove current image</label>}<label className="checkbox-field schedule-toggle"><input type="checkbox" checked={scheduled} onChange={event => setScheduled(event.target.checked)}/> Schedule on the timeline</label>{scheduled ? <div className="form-grid"><label className="field">Day<input type="number" min="1" step="1" required value={day} onChange={event => setDay(event.target.value)}/></label><label className="field">Time<input type="time" required value={time} onChange={event => setTime(event.target.value)}/></label></div> : <p className="field-hint">This card will wait in the unscheduled tray.</p>}{error && <p role="alert" className="error">{error}</p>}<div className="form-actions"><button type="button" className="button secondary" disabled={busy} onClick={onClose}>Cancel</button><button className="button primary" disabled={busy}>{busy ? 'Saving…' : card ? 'Save card' : 'Create card'}</button></div></form></Modal>;
}
