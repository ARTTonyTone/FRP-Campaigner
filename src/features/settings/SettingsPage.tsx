import { useState, type FormEvent } from 'react';
import type { Backup, Campaign, Settings, Theme } from '../../types';
import { useApp, uploadAsset, errorMessage } from '../../context';
import { exportBackup, parseBackup } from '../../data/backup';
import { replaceWorkspace } from '../../data/db';
import { AssetImage, Icon, Modal } from '../../components/ui';

export default function SettingsPage() {
  const {settings,campaigns,saveSettings,saveCampaign,reload,notify} = useApp();
  const [draft,setDraft] = useState<Settings>(structuredClone(settings));
  const [avatar,setAvatar] = useState<File>();
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [backup,setBackup] = useState<Backup>();
  const [target,setTarget] = useState('global');
  const [theme,setTheme] = useState<Theme>({...settings.theme});
  const [background,setBackground] = useState<File>();
  const [campaignDraft,setCampaignDraft] = useState<Campaign>();
  const [persistent,setPersistent] = useState<string>('');
  const [confirmReset,setConfirmReset] = useState(false);
  function chooseTarget(value:string) {
    setTarget(value);setBackground(undefined);setError('');
    if(value==='global') setTheme({...settings.theme});
    else if(value.startsWith('campaign:')) {const c=campaigns.find(c=>c.id===value.slice(9));setCampaignDraft(c);setTheme({...c?.theme});}
    else setTheme({...settings.pageThemes[value as keyof Settings['pageThemes']]});
  }
  async function profile(e:FormEvent) {
    e.preventDefault();setBusy(true);setError('');
    try {const avatarId=avatar?await uploadAsset(avatar,'image'):draft.avatarId;const next={...settings,gmName:draft.gmName.trim(),avatarId};await saveSettings(next);setDraft(next);setAvatar(undefined);notify('GM profile saved.');}
    catch(e){setError(errorMessage(e));}finally{setBusy(false);}
  }
  async function appearance(e?:FormEvent, reset=false) {
    e?.preventDefault();setBusy(true);setError('');
    try {
      const nextTheme:Theme=reset?{}:{...theme,...(background?{backgroundAssetId:await uploadAsset(background,'image')}:{})};
      if(target.startsWith('campaign:')) {
        const current=campaigns.find(c=>c.id===campaignDraft?.id); if(!current)throw new Error('This campaign no longer exists.');
        await saveCampaign({...current,theme:nextTheme});
      } else {
        const next=target==='global'?{...settings,theme:nextTheme}:{...settings,pageThemes:{...settings.pageThemes,[target]:nextTheme}};
        await saveSettings(next);
      }
      setTheme(nextTheme);setBackground(undefined);setConfirmReset(false);notify(reset?'Appearance reset to inherited defaults.':'Appearance saved.');
    }catch(e){setError(errorMessage(e));}finally{setBusy(false);}
  }
  async function download() {
    setBusy(true);setError('');
    try {const blob=await exportBackup();const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=`frp-campaigner-${new Date().toISOString().slice(0,10)}.zip`;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);notify('Backup exported, including uploaded images and music.');}
    catch(e){setError(errorMessage(e));}finally{setBusy(false);}
  }
  return <div className="settings-page"><div className="page-heading"><div className="eyebrow">MAKE YOURSELF AT HOME</div><h1>Your workspace</h1><p>Your identity, your atmosphere, your stories. All in your hands.</p></div>
    {error&&<p className="error" role="alert">{error}</p>}
    <section className="settings-section"><div className="settings-section-intro"><span className="settings-icon"><Icon name="users"/></span><h2>The game master</h2><p>A familiar face at the head of the table.</p></div><form className="settings-form" onSubmit={profile}><div className="profile-edit"><div className="profile-avatar large">{draft.avatarId?<AssetImage id={draft.avatarId} alt="GM portrait"/>:<Icon name="shield" size={28}/>}</div><label className="field">Profile photo<input aria-label="Profile photo" type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" onChange={e=>setAvatar(e.target.files?.[0])}/></label>{draft.avatarId&&<button className="text-button" type="button" onClick={()=>{setDraft({...draft,avatarId:undefined});setAvatar(undefined);}}>Remove photo</button>}</div><label className="field">GM name<input required maxLength={100} value={draft.gmName} onChange={e=>setDraft({...draft,gmName:e.target.value})}/></label><div><button className="button secondary" disabled={busy||!draft.gmName.trim()}>Save profile</button></div></form></section>
    <section className="settings-section"><div className="settings-section-intro"><span className="settings-icon"><Icon name="sun"/></span><h2>Set the atmosphere</h2><p>Give every world its own feeling. Campaign choices take priority over page and app defaults.</p></div><form className="settings-form" onSubmit={appearance}><label className="field">Customize<select value={target} onChange={e=>chooseTarget(e.target.value)}><option value="global">Application defaults</option><option value="campaigns">Campaign library page</option><option value="characters">Characters pages</option><option value="timeline">Timeline pages</option>{campaigns.map(c=><option key={c.id} value={`campaign:${c.id}`}>{c.name} — campaign override</option>)}</select></label><div className="form-grid"><label className="field">Background color<div className="color-input"><input aria-label="Background color" type="color" value={theme.backgroundColor||'#151717'} onChange={e=>setTheme({...theme,backgroundColor:e.target.value,backgroundAssetId:null})}/><span>{theme.backgroundColor||'Inherited'}</span></div></label><label className="field">Font<select value={theme.font||''} onChange={e=>{const next={...theme};if(e.target.value)next.font=e.target.value as Theme['font'];else delete next.font;setTheme(next);}}><option value="">Inherited</option><option value="sans">Sans-serif · Clear & modern</option><option value="serif">Serif · A storyteller’s journal</option><option value="mono">Monospace · Field notes</option></select></label></div><label className="field">Background image<input aria-label="Background image" type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" onChange={e=>setBackground(e.target.files?.[0])}/></label>{theme.backgroundAssetId&&<div className="image-preview"><AssetImage id={theme.backgroundAssetId}/></div>}<div className="appearance-actions"><button className="text-button" type="button" onClick={()=>{setTheme({...theme,backgroundAssetId:null});setBackground(undefined);}}>Use color only</button><button className="text-button" type="button" onClick={()=>setConfirmReset(true)}>Reset to inherited</button></div><div><button className="button secondary" disabled={busy}>Save appearance</button></div></form></section>
    <section className="settings-section"><div className="settings-section-intro"><span className="settings-icon"><Icon name="shield"/></span><h2>Keep your worlds safe</h2><p>A little preparation for the unexpected.</p></div><div className="settings-form"><div className="storage-notice"><Icon name="shield"/><div><strong>Saved on this browser</strong><p>Your campaigns, images, and music stay in this browser at this address. Clearing site data removes them. Export a backup before changing browsers or devices.</p></div></div><div className="backup-actions"><button className="button primary" disabled={busy} onClick={()=>void download()}><Icon name="upload"/>Export backup</button><label className={`button secondary file-button ${busy?'disabled':''}`}><Icon name="book"/>Restore backup<input aria-label="Restore backup" disabled={busy} type="file" accept=".zip,application/zip" onChange={async e=>{const file=e.target.files?.[0];e.target.value='';if(!file)return;setBusy(true);setError('');try{setBackup(await parseBackup(file));}catch(e){setError(errorMessage(e));}finally{setBusy(false);}}}/></label></div><p className="small muted">Backups include every campaign, connection, timeline card, profile setting, and uploaded file.</p><button className="text-button" disabled={busy} onClick={async()=>{try{const ok=await navigator.storage?.persist?.();setPersistent(ok?'Persistent storage is enabled for this browser.':'This browser did not grant persistent storage. Keep regular backups.');}catch{setPersistent('Persistent storage is unavailable. Keep regular backups.');}}}>Request persistent storage <Icon name="arrow" size={15}/></button>{persistent&&<p role="status" className="small muted">{persistent}</p>}</div></section>
    {backup&&<Modal title="Restore your workspace?" onClose={()=>!busy&&setBackup(undefined)}><p>This backup contains <strong>{backup.campaigns.length} campaigns</strong> and <strong>{backup.assets.length} uploaded files</strong>.</p><p>Restoring replaces all campaigns, files, and settings currently saved in this browser. Export your current workspace first if you want to keep it.</p>{error&&<p className="error" role="alert">{error}</p>}<div className="form-actions"><button className="button secondary" disabled={busy} onClick={()=>setBackup(undefined)}>Cancel</button><button className="button danger" disabled={busy} onClick={async()=>{setBusy(true);setError('');try{await replaceWorkspace(backup);await reload();setBackup(undefined);setDraft(backup.settings);setTarget('global');setTheme({...backup.settings.theme});setBackground(undefined);setAvatar(undefined);notify('Backup restored. Welcome back to your worlds.');}catch(e){setError(errorMessage(e));}finally{setBusy(false);}}}>{busy?'Restoring…':'Replace workspace'}</button></div></Modal>}
    {confirmReset&&<Modal title="Reset this appearance?" onClose={()=>!busy&&setConfirmReset(false)}><p>Remove custom appearance choices for this selection and return to the inherited theme.</p><div className="form-actions"><button className="button secondary" onClick={()=>setConfirmReset(false)}>Cancel</button><button className="button primary" disabled={busy} onClick={()=>void appearance(undefined,true)}>Reset appearance</button></div></Modal>}
  </div>;
}
