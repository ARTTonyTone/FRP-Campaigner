import { useEffect, useState, type FormEvent } from 'react';
import { useApp, uploadAsset, errorMessage } from '../../context';
import { cloneCampaign, newCampaign } from '../../data/model';
import type { Campaign } from '../../types';
import { AssetImage, Icon, Modal } from '../../components/ui';
import Scenery from '../../components/Scenery';

export default function CampaignsPage() {
  const { campaigns, saveCampaign, removeCampaign, notify, clipboard, setClipboard } = useApp();
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('recent');
  const [editing, setEditing] = useState<Campaign | null>(null);
  const [deleting, setDeleting] = useState<Campaign | null>(null);
  const [selected, setSelected] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function paste(source = clipboard) {
    if (!source || busy) return;
    setBusy(true);
    try { await saveCampaign(cloneCampaign(source)); notify('Campaign copied. A new chapter awaits.'); }
    catch (e) { notify(errorMessage(e)); }
    finally { setBusy(false); }
  }
  function copy(campaign: Campaign) { setClipboard(structuredClone(campaign)); notify('Campaign copied. Use Paste campaign to create a separate copy.'); }
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (!(e.metaKey || e.ctrlKey) || e.altKey || (e.target instanceof HTMLElement && (e.target.closest('input, textarea, select, [contenteditable="true"], dialog')))) return;
      const campaign = campaigns.find(c => c.id === selected);
      if (e.key.toLowerCase() === 'c' && campaign && document.activeElement?.closest('.campaign-card')) { e.preventDefault(); copy(campaign); }
      if (e.key.toLowerCase() === 'v' && clipboard) { e.preventDefault(); void paste(); }
    }
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  });
  async function addSample() {
    const campaign = newCampaign('The Hollow Marches', 'Beyond the old king’s road, a quiet valley keeps a restless secret. Gather your companions. The lanterns are going out.');
    const ids = Array.from({length: 3}, () => crypto.randomUUID());
    campaign.characters = [
      { id: ids[0], name: 'Elara Ashwood', kind: 'PC', summary: 'A wandering ranger following a trail of silver leaves.', notes: 'Once a keeper of the northern watch. Knows a hidden route through the Hollow.', tags: ['Ranger', 'The Watch'] },
      { id: ids[1], name: 'Brother Alden', kind: 'NPC', summary: 'The last caretaker of the abbey. He remembers every name.', notes: 'Offers shelter in exchange for news of his missing apprentice.', tags: ['Ally', 'Abbey'] },
      { id: ids[2], name: 'The Pale Regent', kind: 'NPC', summary: 'A name whispered where the lantern light cannot reach.', notes: 'An unseen presence beyond the marsh. Their intentions remain unclear.', tags: ['Unknown', 'Marsh'] },
    ];
    campaign.relationships = [
      { id: crypto.randomUUID(), fromId: ids[0], toId: ids[1], label: 'Old companions', notes: 'Alden sheltered Elara after the fall of the northern watch.' },
      { id: crypto.randomUUID(), fromId: ids[1], toId: ids[2], label: 'A hidden debt', notes: 'The abbey’s protection may have come at a price.' },
    ];
    campaign.cards = [
      { id: crypto.randomUUID(), kind: 'event', title: 'A light at the crossroads', notes: 'The party arrives at the abandoned tollhouse. One window is lit.', minute: 10, order: 0 },
      { id: crypto.randomUUID(), kind: 'weather', title: 'Mist over the Marches', notes: 'Visibility falls. Distant bells sound from the abbey.', condition: 'Heavy mist', minute: 30, order: 1 },
      { id: crypto.randomUUID(), kind: 'custom', title: 'The silver leaf', notes: 'A clue to use when the party searches the old road.', category: 'Clue', minute: null, order: 2 },
    ];
    setBusy(true);
    try { await saveCampaign(campaign); notify('Sample campaign added. Make it your own.'); }
    catch(e) { notify(errorMessage(e)); }
    finally { setBusy(false); }
  }
  const filtered = campaigns.filter(c => `${c.name} ${c.description}`.toLowerCase().includes(query.toLowerCase())).sort((a,b) => sort === 'name' ? a.name.localeCompare(b.name) : b.updatedAt - a.updatedAt);
  return <div className="library-page">
    <section className="library-hero">
      <div className="hero-copy"><div className="eyebrow"><span className="little-line"/> YOUR NEXT CHAPTER</div><h1>Worlds worth<br/><em>getting lost in.</em></h1><p>A place for your stories, your characters, and the moments<br className="desktop-break"/> your table will remember.</p><button className="button primary" onClick={() => setEditing(newCampaign(''))}><Icon name="plus" size={18}/> Create campaign</button></div>
      <div className="hero-art"><Scenery/><div className="art-frame"/><span className="art-caption">THE ADVENTURE IS YOURS TO WRITE</span><span className="art-star">✧</span></div>
    </section>
    <section className="campaign-library" aria-labelledby="campaigns-heading">
      <div className="section-heading"><div><div className="eyebrow">YOUR WORLDS</div><h2 id="campaigns-heading">Campaigns <span className="count-pill">{campaigns.length}</span></h2></div><div className="library-actions">{clipboard && <button className="button secondary" disabled={busy} onClick={() => void paste()}><Icon name="copy" size={16}/> Paste campaign</button>}<label className="search-field"><Icon name="search" size={17}/><input aria-label="Search campaigns" placeholder="Find a campaign…" value={query} onChange={e => setQuery(e.target.value)}/></label><select className="sort-select" aria-label="Sort campaigns" value={sort} onChange={e => setSort(e.target.value)}><option value="recent">Recently edited</option><option value="name">Name A–Z</option></select></div></div>
      {campaigns.length === 0 ? <div className="welcome-grid"><div className="welcome-card"><span className="empty-icon"><Icon name="book" size={30}/></span><h3>Your first adventure starts here.</h3><p>Create a world, bring its people to life,<br/>and let the story unfold at your pace.</p><button className="button secondary" onClick={() => setEditing(newCampaign(''))}>Create your first campaign <Icon name="arrow" size={16}/></button></div><button className="sample-card" disabled={busy} onClick={() => void addSample()}><Scenery variant={2}/><span className="sample-copy"><span className="eyebrow">NEED A LITTLE INSPIRATION?</span><strong>The Hollow Marches</strong><span>Open a sample world and make it your own.</span><span className="text-link">Explore a sample <Icon name="arrow" size={16}/></span></span></button></div> : <div className="campaign-grid">{filtered.map((campaign,i) => <article className="campaign-card" key={campaign.id} onFocus={() => setSelected(campaign.id)}>
        <a className="campaign-cover" href={`#/campaigns/${campaign.id}/characters`} aria-label={`Open ${campaign.name}`}>
          {campaign.coverId ? <AssetImage id={campaign.coverId} className="cover-image"/> : <Scenery variant={i}/>}
          <div className="cover-shade"/><div className="campaign-cover-title"><span className="eyebrow">CAMPAIGN {String(i+1).padStart(2,'0')}</span><h3>{campaign.name}</h3></div>
          <div className="campaign-description"><p>{campaign.description || 'An unwritten world, full of possibility.'}</p><span>Enter campaign <Icon name="arrow" size={16}/></span></div>
        </a><div className="campaign-footer"><div><span><Icon name="users" size={15}/>{campaign.characters.length} characters</span><span><Icon name="clock" size={15}/>{campaign.cards.length} moments</span></div><details className="card-menu"><summary aria-label={`Actions for ${campaign.name}`}><Icon name="more"/></summary><div className="menu-popover"><button onClick={() => setEditing(structuredClone(campaign))}>Edit campaign</button><button disabled={busy} onClick={() => void paste(campaign)}>Duplicate campaign</button><button onClick={() => copy(campaign)}>Copy campaign</button><button className="danger-text" onClick={() => {setError('');setDeleting(campaign);}}>Delete campaign</button></div></details></div>
      </article>)}<button className="new-campaign-card" onClick={() => setEditing(newCampaign(''))}><span className="new-card-icon"><Icon name="plus" size={26}/></span><strong>A new beginning</strong><span>Create another campaign</span></button></div>}
      {query && !filtered.length && campaigns.length > 0 && <p className="muted">No campaigns match “{query}”.</p>}
    </section>
    <footer className="library-footnote"><Icon name="shield" size={15}/><span>Your worlds stay with you. Saved in this browser.</span><a href="#/settings">Manage backups <Icon name="arrow" size={14}/></a></footer>
    {editing && <CampaignEditor campaign={editing} onClose={() => setEditing(null)}/>}
    {deleting && <Modal title="Close this chapter?" onClose={() => !busy && setDeleting(null)}><p>Delete <strong>{deleting.name}</strong> and its characters, connections, and timeline? Other copies will stay intact.</p>{error && <p role="alert" className="error">{error}</p>}<div className="form-actions"><button className="button secondary" disabled={busy} onClick={() => setDeleting(null)}>Keep campaign</button><button className="button danger" disabled={busy} onClick={async () => {setBusy(true); try {await removeCampaign(deleting.id);setDeleting(null);notify('Campaign deleted.');}catch(e){setError(errorMessage(e));}finally{setBusy(false);}}}>Delete campaign</button></div></Modal>}
  </div>;
}

function CampaignEditor({ campaign, onClose }: { campaign: Campaign; onClose: () => void }) {
  const { saveCampaign, notify } = useApp();
  const [draft, setDraft] = useState(campaign);
  const [file, setFile] = useState<File>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true);setError('');
    try { const coverId = file ? await uploadAsset(file, 'image') : draft.coverId; await saveCampaign({...draft,name:draft.name.trim(),coverId}); notify('Campaign saved.');onClose(); }
    catch(e) {setError(errorMessage(e));} finally {setBusy(false);}
  }
  return <Modal title={campaign.name ? 'Edit campaign' : 'Create a campaign'} onClose={() => !busy && onClose()}><form onSubmit={submit} className="editor-form"><p className="form-intro">Every world begins with a name. The rest is yours to discover.</p><label className="field">Campaign name<input autoFocus required maxLength={120} value={draft.name} placeholder="The name of your next adventure" onChange={e => setDraft({...draft,name:e.target.value})}/></label><label className="field">Short description<textarea rows={3} maxLength={2000} value={draft.description} placeholder="What awaits beyond the first page?" onChange={e => setDraft({...draft,description:e.target.value})}/></label><label className="field">Cover image<span className="upload-area"><Icon name="image"/><span>{file?.name || 'Choose an image from your device'}</span><input aria-label="Campaign cover image" type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" onChange={e => setFile(e.target.files?.[0])}/></span></label>{draft.coverId && <div className="image-preview"><AssetImage id={draft.coverId}/><button type="button" className="text-button" onClick={() => {setDraft({...draft,coverId:undefined});setFile(undefined);}}>Remove cover</button></div>}{error && <p className="error" role="alert">{error}</p>}<div className="form-actions"><button type="button" className="button secondary" disabled={busy} onClick={onClose}>Cancel</button><button className="button primary" disabled={busy || !draft.name.trim()}>{busy ? 'Saving…' : 'Save campaign'}</button></div></form></Modal>;
}
