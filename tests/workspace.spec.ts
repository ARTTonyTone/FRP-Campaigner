import { test, expect, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const portrait = { name: 'portrait.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl6VQAAAABJRU5ErkJggg==', 'base64') };
function wave() {
  const sampleRate=8000, length=sampleRate*20;
  const buffer=Buffer.alloc(44+length*2);
  buffer.write('RIFF');buffer.writeUInt32LE(36+length*2,4);buffer.write('WAVE',8);buffer.write('fmt ',12);buffer.writeUInt32LE(16,16);buffer.writeUInt16LE(1,20);buffer.writeUInt16LE(1,22);buffer.writeUInt32LE(sampleRate,24);buffer.writeUInt32LE(sampleRate*2,28);buffer.writeUInt16LE(2,32);buffer.writeUInt16LE(16,34);buffer.write('data',36);buffer.writeUInt32LE(length*2,40);
  for(let i=0;i<length;i++)buffer.writeInt16LE(Math.round(Math.sin(i*2*Math.PI*220/sampleRate)*1000),44+i*2);
  return {name:'campfire.wav',mimeType:'audio/wav',buffer};
}
async function open(page:Page) {await page.goto('/');await expect(page.getByRole('heading',{name:/Worlds worth/})).toBeVisible();}
async function createCampaign(page:Page,name='Moonfall') {
  await page.getByRole('button',{name:'Create campaign',exact:true}).click();
  await page.getByLabel('Campaign name',{exact:true}).fill(name);
  await page.getByLabel('Short description',{exact:true}).fill('A story beneath the silver moon.');
  await page.getByLabel('Campaign cover image').setInputFiles(portrait);
  await page.getByRole('button',{name:'Save campaign',exact:true}).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('link',{name:`Open ${name}`,exact:true}).click();
}
async function character(page:Page,name:string) {
  await page.getByRole('button',{name:'New character',exact:true}).click();
  const dialog=page.getByRole('dialog');
  await dialog.getByLabel('Name',{exact:true}).fill(name);
  await dialog.getByLabel('Short summary',{exact:true}).fill(`${name} keeps a secret.`);
  await dialog.getByLabel('Portrait',{exact:true}).setInputFiles(portrait);
  await dialog.getByLabel('GM notes',{exact:true}).fill('Knows the way through the mountains.');
  await dialog.getByRole('button',{name:'Create character',exact:true}).click();
  await expect(dialog).toHaveCount(0);
}
async function library(page:Page){await page.getByRole('link',{name:'All campaigns',exact:true}).click();}
async function record(page:Page) {
  return page.evaluate(async()=>{const path='/src/data/db.ts';return (await import(path)).loadWorkspace();});
}
async function addCard(page:Page,title:string,kind='event',time?:string) {
  await page.getByRole('button',{name:'Create card',exact:true}).click();
  const dialog=page.getByRole('dialog');
  await dialog.getByLabel('Card type').selectOption(kind);
  await dialog.getByLabel('Title',{exact:true}).fill(title);
  await dialog.getByLabel('Notes',{exact:true}).fill('A moment to remember.');
  if(kind==='music')await dialog.getByLabel('Audio file').setInputFiles(wave());
  if(kind==='weather')await dialog.getByLabel('Weather conditions').fill('Silver rain');
  if(kind==='custom')await dialog.getByLabel('Category',{exact:true}).fill('Clue');
  if(time){await dialog.getByLabel('Schedule on the timeline').check();await dialog.getByLabel('Time',{exact:true}).fill(time);}
  await dialog.getByRole('button',{name:'Create card',exact:true}).click();
  await expect(dialog).toHaveCount(0);
}

test('campaigns, portraits, keyboard relationships, clipboard navigation, and independent copies',async({page},testInfo)=>{
  const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
  await open(page);
  await page.screenshot({path:testInfo.outputPath('library-empty.png'),fullPage:true});
  await createCampaign(page);
  await character(page,'Elara');await character(page,'Alden');
  await page.getByRole('button',{name:'Connections',exact:true}).click();
  await page.getByRole('button',{name:'New connection',exact:true}).click();
  await page.getByLabel('Connection label').fill('Old allies');
  await page.getByLabel('Connection notes').fill('They fought at the northern gate.');
  await page.getByRole('button',{name:'Create connection',exact:true}).click();
  const edge=page.getByRole('button',{name:'Connection: Old allies',exact:true});
  await edge.focus();await page.keyboard.press('Enter');
  await expect(page.getByLabel('Connection details')).toContainText('They fought at the northern gate.');
  const node=page.getByRole('button',{name:'Inspect Elara',exact:true});
  const bounds=await node.boundingBox();if(!bounds)throw new Error('No mesh node');
  await page.mouse.move(bounds.x+bounds.width/2,bounds.y+20);await page.mouse.down();await page.mouse.move(bounds.x+bounds.width/2+70,bounds.y+70,{steps:8});await page.mouse.up();
  await expect.poll(async()=>(await record(page)).campaigns[0].characters[0].position).toBeTruthy();
  await page.screenshot({path:testInfo.outputPath('connections.png'),fullPage:true});
  await library(page);
  const original=page.locator('.campaign-card').filter({has:page.getByRole('link',{name:'Open Moonfall',exact:true})});
  await original.getByLabel('Actions for Moonfall',{exact:true}).click();await original.getByRole('button',{name:'Copy campaign',exact:true}).click();
  await page.getByRole('link',{name:'Open Moonfall',exact:true}).click();await library(page);
  await page.getByRole('button',{name:'Paste campaign',exact:true}).click();
  await expect(page.getByRole('link',{name:'Open Moonfall (copy)',exact:true})).toBeVisible();
  const data=await record(page);const first=data.campaigns.find((c:any)=>c.name==='Moonfall');const second=data.campaigns.find((c:any)=>c.name==='Moonfall (copy)');
  expect(first.characters[0].id).not.toBe(second.characters[0].id);expect(first.relationships[0].id).not.toBe(second.relationships[0].id);expect(second.relationships[0].fromId).toBe(second.characters[0].id);
  await page.getByRole('link',{name:'Open Moonfall (copy)',exact:true}).click();
  await page.getByRole('button',{name:'View Elara',exact:true}).click();await page.getByRole('button',{name:'Edit character',exact:true}).click();
  await page.getByLabel('Name',{exact:true}).fill('Elara the Brave');await page.getByRole('button',{name:'Save character',exact:true}).click();
  await library(page);await original.getByLabel('Actions for Moonfall',{exact:true}).click();await original.getByRole('button',{name:'Delete campaign',exact:true}).click();
  await page.getByRole('dialog').getByRole('button',{name:'Delete campaign',exact:true}).click();
  await page.reload();await page.getByRole('link',{name:'Open Moonfall (copy)',exact:true}).click();
  await expect(page.getByRole('button',{name:'View Elara the Brave',exact:true})).toBeVisible();
  await expect.poll(()=>page.locator('.character-card-art').first().evaluate((img:HTMLImageElement)=>img.naturalWidth)).toBe(1);
  await page.getByRole('button',{name:'Connections',exact:true}).click();await expect(page.getByRole('button',{name:'Connection: Old allies'})).toBeVisible();
  expect(errors).toEqual([]);
});

test('timeline cue playback, stacking, native audio, backward movement, and refresh',async({page},testInfo)=>{
  await page.addInitScript(()=>{const native=HTMLMediaElement.prototype.play;Object.assign(window,{__played:[]});HTMLMediaElement.prototype.play=function(){(window as any).__played.push(this);return native.call(this);};});
  await open(page);await createCampaign(page,'Soundscape');await page.getByRole('link',{name:/^Timeline/}).click();
  await addCard(page,'At the gate','event','00:02');await addCard(page,'A second event','event','00:02');await addCard(page,'Silver rain','weather','00:05');await addCard(page,'Hidden clue','custom');
  const clue=page.getByRole('region',{name:'Unscheduled cards'}).getByRole('button',{name:/Hidden clue/});
  await clue.dragTo(page.locator('.timeline-canvas'),{targetPosition:{x:230,y:75}});
  await expect.poll(async()=>(await record(page)).campaigns[0].cards.find((c:any)=>c.title==='Hidden clue').minute).toBe(250);
  await page.getByRole('button',{name:/^Hidden clue, Custom/}).dragTo(page.getByRole('region',{name:'Unscheduled cards'}));
  await expect.poll(async()=>(await record(page)).campaigns[0].cards.find((c:any)=>c.title==='Hidden clue').minute).toBeNull();
  await addCard(page,'First song','music','00:02');await addCard(page,'Latest song','music','00:05');
  const a=await page.getByRole('button',{name:/^At the gate, Event/}).boundingBox(),b=await page.getByRole('button',{name:/^A second event, Event/}).boundingBox();
  expect(Math.abs(a!.y-b!.y)).toBeGreaterThan(96);
  await page.getByRole('button',{name:'Advance time',exact:true}).click();
  const player=page.getByRole('region',{name:'Music player'});
  await expect(player).toContainText('Latest song');await expect(player).toContainText('Playing uploaded audio');
  await expect.poll(()=>page.evaluate(()=>(window as any).__played.at(-1)?.currentTime??0)).toBeGreaterThan(.2);
  expect(await page.evaluate(()=>(window as any).__played.length)).toBe(1);
  await page.getByRole('button',{name:/^First song, Music/}).click();await page.getByRole('button',{name:'Play now',exact:true}).click();
  await expect(player).toContainText('First song');
  await expect.poll(()=>page.evaluate(()=>(window as any).__played.filter((audio:HTMLAudioElement)=>!audio.paused).length)).toBe(1);
  await page.getByRole('button',{name:'Step backward'}).click();await expect(player).toContainText('Music stopped');
  expect(await page.evaluate(()=>(window as any).__played.every((audio:HTMLAudioElement)=>audio.paused))).toBe(true);
  await page.getByRole('button',{name:'Advance time',exact:true}).click();await expect(player).toContainText('Playing uploaded audio');
  await page.screenshot({path:testInfo.outputPath('timeline.png'),fullPage:true});
  await page.reload();await expect(player).toContainText('Choose a music card');
  expect(await page.evaluate(()=>(window as any).__played.length)).toBe(0);
  await page.getByRole('button',{name:/Set game time/}).click();await page.getByRole('dialog').getByLabel('Time',{exact:true}).fill('23:55');await page.getByRole('button',{name:'Set time',exact:true}).click();
  await page.getByRole('button',{name:'Advance time',exact:true}).click();await expect(page.getByRole('button',{name:/Set game time/})).toContainText('Day 2, 00:05');
});

test('failed media playback offers a working retry',async({page})=>{
  await open(page);await createCampaign(page);await page.getByRole('link',{name:/^Timeline/}).click();await addCard(page,'Blocked song','music','00:05');
  await page.evaluate(()=>{const native=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){HTMLMediaElement.prototype.play=native;return Promise.reject(new DOMException('Gesture required','NotAllowedError'));};});
  await page.getByRole('button',{name:'Advance time',exact:true}).click();
  const player=page.getByRole('region',{name:'Music player'});await expect(player).toContainText('Your browser needs a click');
  await player.getByRole('button',{name:'Play music',exact:true}).click();await expect(player).toContainText('Playing uploaded audio');
});

test('portable ZIP restores media, settings, relationships, and rejects corrupt input',async({page,browser})=>{
  await open(page);await page.getByRole('button',{name:/Explore a sample/}).click();await page.getByRole('link',{name:'Open The Hollow Marches',exact:true}).click();await character(page,'Backup portrait');await page.getByRole('link',{name:/^Timeline/}).click();await addCard(page,'Portable music','music','00:05');
  await page.goto('/#/settings');await page.getByLabel('GM name',{exact:true}).fill('Keeper Arin');await page.getByLabel('Profile photo',{exact:true}).setInputFiles(portrait);await page.getByRole('button',{name:'Save profile'}).click();await expect(page.getByRole('status')).toContainText('GM profile saved');
  await page.getByRole('combobox',{name:'Font',exact:true}).selectOption('serif');await page.getByRole('button',{name:'Save appearance'}).click();await expect(page.getByRole('status')).toContainText('Appearance saved');
  const before=await record(page);const downloading=page.waitForEvent('download');await page.getByRole('button',{name:'Export backup',exact:true}).click();const download=await downloading;const filename=await download.path();expect(filename).toBeTruthy();
  const archive=await readFile(filename!);expect(archive.byteLength).toBeGreaterThan(1000);
  const otherContext=await browser.newContext();const other=await otherContext.newPage();await other.goto('http://127.0.0.1:5173/#/settings');
  await other.getByLabel('Restore backup',{exact:true}).setInputFiles({name:'worlds.zip',mimeType:'application/zip',buffer:archive});
  await other.getByRole('button',{name:'Replace workspace',exact:true}).click();await expect(other.getByRole('dialog')).toHaveCount(0);
  const after=await record(other);expect(after).toEqual(before);
  const bytes=await other.evaluate(async()=>{const path='/src/data/db.ts';const assets=await (await import(path)).listAssets();return assets.map((a:any)=>({name:a.name,size:a.blob.size,type:a.blob.type}));});
  expect(bytes).toEqual(expect.arrayContaining([expect.objectContaining({name:'campfire.wav',size:wave().buffer.length}),expect.objectContaining({name:'portrait.png',size:portrait.buffer.length})]));
  await other.getByLabel('Restore backup',{exact:true}).setInputFiles({name:'broken.zip',mimeType:'application/zip',buffer:Buffer.from('bad zip')});await expect(other.getByRole('alert')).toContainText('Invalid backup');expect(await record(other)).toEqual(before);
  await otherContext.close();
});

test('failed writes retain editor content, and an aborted restore preserves old records',async({page})=>{
  await open(page);await page.getByRole('button',{name:'Create campaign',exact:true}).click();await page.getByLabel('Campaign name',{exact:true}).fill('Unsaved world');
  await page.evaluate(()=>{const native=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(...args:Parameters<IDBObjectStore['put']>){if(this.name==='campaigns'){IDBObjectStore.prototype.put=native;throw new DOMException('Storage is full; retry saving.','QuotaExceededError');}return native.apply(this,args);};});
  await page.getByRole('button',{name:'Save campaign',exact:true}).click();await expect(page.getByRole('alert')).toContainText('Storage is full');await expect(page.getByLabel('Campaign name',{exact:true})).toHaveValue('Unsaved world');expect((await record(page)).campaigns).toHaveLength(0);
  await page.getByRole('button',{name:'Save campaign',exact:true}).click();await expect(page.getByRole('dialog')).toHaveCount(0);
  const result=await page.evaluate(async()=>{const path='/src/data/db.ts';const db=await import(path);const before=await db.readBackup();let failed=false;try{await db.replaceWorkspace({...before,campaigns:[before.campaigns[0],before.campaigns[0]]});}catch{failed=true;}return{failed,before,after:await db.readBackup()};});
  expect(result.failed).toBe(true);expect(result.after).toEqual(result.before);
});

test('mobile inspectors, theme inheritance, and keyboard navigation',async({page},testInfo)=>{
  await open(page);await page.getByRole('button',{name:/Explore a sample/}).click();
  await page.goto('/#/settings');await page.getByRole('combobox',{name:'Font',exact:true}).selectOption('mono');await page.getByRole('button',{name:'Save appearance'}).click();await expect(page.getByRole('status')).toContainText('Appearance saved');
  await page.getByRole('combobox',{name:'Customize',exact:true}).selectOption({label:'The Hollow Marches — campaign override'});await page.getByRole('combobox',{name:'Font',exact:true}).selectOption('serif');await page.getByRole('button',{name:'Save appearance'}).click();await expect(page.getByRole('status')).toContainText('Appearance saved');
  await page.getByRole('link',{name:'Campaigns',exact:false}).first().click();await page.getByRole('link',{name:'Open The Hollow Marches',exact:true}).click();
  expect(await page.locator('.app-shell').evaluate(el=>getComputedStyle(el).fontFamily)).toContain('Georgia');
  await page.setViewportSize({width:390,height:844});
  await page.getByRole('button',{name:'View Elara Ashwood',exact:true}).click();await expect(page.getByRole('dialog')).toBeVisible();await expect(page.getByRole('dialog')).toContainText('A wandering ranger');
  await page.keyboard.press('Escape');await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('link',{name:/^Timeline/}).click();await page.getByRole('button',{name:/^A light at the crossroads, Event/}).click();await expect(page.getByRole('dialog')).toContainText('The party arrives');await page.keyboard.press('Escape');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.screenshot({path:testInfo.outputPath('mobile-timeline.png'),fullPage:true});
  await page.getByRole('button',{name:'Open navigation'}).click();await page.getByRole('link',{name:'Settings & backups',exact:true}).click();await expect(page.getByRole('heading',{name:'Your workspace',exact:true})).toBeVisible();
  await page.screenshot({path:testInfo.outputPath('mobile-settings.png'),fullPage:true});
});
