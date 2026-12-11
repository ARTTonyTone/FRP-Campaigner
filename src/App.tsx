import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import { AppContext, errorMessage, useAssetUrl, type AppStore } from './context';
import { loadWorkspace, putCampaign, deleteCampaign, putSettings } from './data/db';
import { resolveTheme } from './data/model';
import type { Campaign, PageKind, Settings, Workspace } from './types';
import CampaignsPage from './features/campaigns/CampaignsPage';
import SettingsPage from './features/settings/SettingsPage';
import CharactersPage from './features/characters/CharactersPage';
import TimelinePage from './features/timeline/TimelinePage';
import DicePanel from './features/dice/DicePanel';
import { AssetImage, Icon } from './components/ui';

export default function App() {
  const [workspace,setWorkspace] = useState<Workspace>();
  const [loadError,setLoadError] = useState('');
  const [toast,setToast] = useState('');
  const [clipboard,setClipboard] = useState<Campaign|null>(null);
  const reload=useCallback(async()=>{const data=await loadWorkspace();setWorkspace(data);setClipboard(null);setLoadError('');},[]);
  useEffect(()=>{void reload().catch(e=>setLoadError(errorMessage(e)));},[reload]);
  useEffect(()=>{if(toast){const timeout=setTimeout(()=>setToast(''),5000);return()=>clearTimeout(timeout);}},[toast]);
  const saveCampaign=useCallback(async(campaign:Campaign)=>{const next={...campaign,updatedAt:Date.now()};await putCampaign(next);setWorkspace(w=>w?{...w,campaigns:[...w.campaigns.filter(c=>c.id!==next.id),next]}:w);},[]);
  const removeCampaign=useCallback(async(id:string)=>{await deleteCampaign(id);setWorkspace(w=>w?{...w,campaigns:w.campaigns.filter(c=>c.id!==id)}:w);},[]);
  const saveSettings=useCallback(async(settings:Settings)=>{await putSettings(settings);setWorkspace(w=>w?{...w,settings}:w);},[]);
  if(loadError)return <main className="startup-error"><Icon name="shield" size={40}/><h1>Your workspace couldn’t open</h1><p role="alert">{loadError}</p><button className="button primary" onClick={()=>void reload().catch(e=>setLoadError(errorMessage(e)))}>Try again</button></main>;
  if(!workspace)return <main className="startup-error"><Icon name="book" size={40}/><p>Opening your storybook…</p></main>;
  const value:AppStore={...workspace,saveCampaign,removeCampaign,saveSettings,reload,notify:setToast,clipboard,setClipboard};
  return <AppContext.Provider value={value}><WorkspaceShell workspace={workspace}/><DicePanel onStorageError={setToast}/>{toast&&<div className="toast" role="status"><Icon name="spark" size={18}/>{toast}<button className="icon-button" aria-label="Dismiss notification" onClick={()=>setToast('')}><Icon name="close" size={16}/></button></div>}</AppContext.Provider>;
}

function WorkspaceShell({workspace}:{workspace:Workspace}) {
  const [route,setRoute]=useState(location.hash||'#/campaigns');
  const [mobileMenu,setMobileMenu]=useState(false);
  useEffect(()=>{const onHash=()=>{setRoute(location.hash||'#/campaigns');setMobileMenu(false);window.scrollTo(0,0);};window.addEventListener('hashchange',onHash);return()=>window.removeEventListener('hashchange',onHash);},[]);
  const match=route.match(/^#\/campaigns\/([^/]+)\/(characters|timeline)$/);
  const campaign=match?workspace.campaigns.find(c=>c.id===match[1]):undefined;
  const page:PageKind=(match?.[2] as PageKind)||'campaigns';
  const isSettings=route==='#/settings';
  const theme=resolveTheme(workspace.settings,page,campaign);
  const backgroundUrl=useAssetUrl(theme.backgroundAssetId);
  const font=theme.font==='serif'?'Georgia, "Times New Roman", serif':theme.font==='mono'?'"Courier New", monospace':'"Segoe UI", Arial, sans-serif';
  const style={ '--page-bg':theme.backgroundColor||'#151717','--body-font':font,backgroundImage:backgroundUrl?`linear-gradient(#101515a6,#101515a6),url("${backgroundUrl}")`:undefined } as CSSProperties;
  return <div className="app-shell" style={style}>
    <a className="skip-link" href="#main-content" onClick={e=>{e.preventDefault();document.getElementById('main-content')?.focus();}}>Skip to content</a>
    {mobileMenu&&<button aria-label="Close navigation" className="nav-backdrop" onClick={()=>setMobileMenu(false)}/>}
    <aside className={`sidebar ${mobileMenu?'sidebar-open':''}`} aria-label="Main navigation"><a className="brand" href="#/campaigns"><span className="brand-mark"><Icon name="book" size={26}/></span><span>FRP <b>Campaigner</b><small>THE GAME MASTER’S COMPANION</small></span></a><div className="workspace-label"><span className="workspace-dot"/>Personal workspace</div><div className="nav-group"><span className="nav-label">WORKSPACE</span><a href="#/campaigns" className={!isSettings?'nav-link active':'nav-link'} aria-current={!isSettings?'page':undefined}><Icon name="book"/>Campaigns<span className="nav-count">{workspace.campaigns.length}</span></a><a href="#/settings" className={isSettings?'nav-link active':'nav-link'} aria-current={isSettings?'page':undefined}><Icon name="settings"/>Settings & backups</a></div>{workspace.campaigns.length>0&&<div className="nav-group recent-worlds"><span className="nav-label">YOUR WORLDS</span>{[...workspace.campaigns].sort((a,b)=>b.updatedAt-a.updatedAt).slice(0,5).map(c=><a href={`#/campaigns/${c.id}/characters`} className={`recent-campaign ${c.id===campaign?.id?'selected':''}`} key={c.id}><span className="world-dot"/>{c.name}</a>)}</div>}<div className="sidebar-bottom"><div className="sidebar-quote"><span>“</span><p>The world is a story.<br/>Make yours a good one.</p><div className="little-line"/></div><a href="#/settings" className="gm-profile"><div className="profile-avatar">{workspace.settings.avatarId?<AssetImage id={workspace.settings.avatarId}/>:<Icon name="shield" size={20}/>}</div><div><strong>{workspace.settings.gmName||'Game Master'}</strong><span>Keeper of the story</span></div><Icon name="settings" size={17}/></a></div></aside>
    <div className="main-shell"><header className="topbar"><button className="icon-button mobile-nav-toggle" aria-label="Open navigation" onClick={()=>setMobileMenu(true)}><Icon name="more"/></button><nav className="breadcrumbs" aria-label="Breadcrumb"><a href="#/campaigns">Workspace</a><span>/</span>{campaign?<><a href="#/campaigns">Campaigns</a><span>/</span><strong>{campaign.name}</strong></>:<strong>{isSettings?'Settings':'Campaigns'}</strong>}</nav><span className="local-status"><span/>Local workspace</span></header>
      <main id="main-content" tabIndex={-1}>{isSettings?<SettingsPage/>:match&&!campaign?<div className="startup-error"><h1>Campaign not found</h1><p>This campaign may have been deleted or replaced by a backup.</p><a className="button primary" href="#/campaigns">Back to campaigns</a></div>:campaign?<><section className="campaign-page-header"><a className="back-link" href="#/campaigns"><Icon name="back" size={16}/>All campaigns</a><div className="eyebrow">YOUR CAMPAIGN</div><h1>{campaign.name}</h1><p>{campaign.description||'Your story is waiting to be told.'}</p><nav className="campaign-tabs" aria-label="Campaign sections"><a aria-current={page==='characters'?'page':undefined} className={page==='characters'?'active':''} href={`#/campaigns/${campaign.id}/characters`}><Icon name="users" size={18}/>Characters<span>{campaign.characters.length}</span></a><a aria-current={page==='timeline'?'page':undefined} className={page==='timeline'?'active':''} href={`#/campaigns/${campaign.id}/timeline`}><Icon name="clock" size={18}/>Timeline<span>{campaign.cards.length}</span></a></nav></section>{page==='timeline'?<TimelinePage key={campaign.id} campaign={campaign}/>:<CharactersPage key={campaign.id} campaign={campaign}/>}</>:<CampaignsPage/>}</main>
    </div>
  </div>;
}
