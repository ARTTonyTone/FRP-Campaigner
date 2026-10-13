import { test, expect, type Page } from '@playwright/test';

async function seed(page:Page) {
  await page.goto('/');await expect(page.getByRole('heading',{name:/Worlds worth/})).toBeVisible();
  const id=await page.evaluate(async()=>{
    const dbPath='/src/data/db.ts',modelPath='/src/data/model.ts';
    const db=await import(dbPath),model=await import(modelPath);
    const campaign=model.newCampaign('The sound of adventure');
    campaign.cards=[
      {id:'video-cue',title:'YouTube atmosphere',notes:'A visible player',kind:'music',minute:5,order:1,source:{type:'youtube',url:'https://www.youtube.com/watch?v=M7lc1UVf-VE'}},
      {id:'playlist-cue',title:'YouTube playlist',notes:'Playlist support',kind:'music',minute:null,order:2,source:{type:'youtube',url:'https://www.youtube.com/playlist?list=PL12345678901234'}},
      {id:'spotify-cue',title:'Spotify soundtrack',notes:'Open manually',kind:'music',minute:15,order:3,source:{type:'spotify',url:'https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC'}},
      {id:'event-cue',title:'The abbey',notes:'Arrive at the abbey',kind:'event',minute:30,order:4},
    ];await db.putCampaign(campaign);return campaign.id;
  });
  await page.goto(`/#/campaigns/${id}/timeline`);await page.reload();await expect(page.getByRole('heading',{name:'Campaign timeline',exact:true})).toBeVisible();
}

test('YouTube blocked playback, visible controls, playlist, and Spotify source switching',async({page})=>{
  await page.route('https://www.youtube.com/iframe_api',route=>route.fulfill({contentType:'application/javascript',body:`
    window.__ytCalls=[];
    window.YT={Player: class {
      constructor(target, options) {
        this.options=options; this.frame=document.createElement('iframe'); this.frame.title='YouTube video player'; this.frame.src='about:blank'; target.replaceWith(this.frame); window.__ytPlayer=this;
        setTimeout(()=>options.events.onReady({target:this}),0);
      }
      loadVideoById(id){window.__ytCalls.push(['video',id]);this.options.events.onAutoplayBlocked();}
      loadPlaylist(options){window.__ytCalls.push(['playlist',options.list]);this.options.events.onStateChange({data:1});}
      cueVideoById(id){window.__ytCalls.push(['cue',id]);}
      cuePlaylist(options){window.__ytCalls.push(['cuePlaylist',options.list]);}
      playVideo(){this.options.events.onStateChange({data:1});}
      pauseVideo(){this.options.events.onStateChange({data:2});}
      stopVideo(){this.options.events.onStateChange({data:0});}
      setVolume(volume){window.__ytCalls.push(['volume',volume]);}
      destroy(){window.__ytCalls.push(['destroy']);this.frame.remove();}
    }};window.onYouTubeIframeAPIReady();
  `}));
  await seed(page);await page.getByRole('button',{name:'Advance time',exact:true}).click();
  const dock=page.getByRole('region',{name:'Music player'});
  await expect(dock).toContainText('Your browser blocked playback');
  const iframe=dock.locator('iframe');await expect(iframe).toBeVisible();const box=await iframe.boundingBox();expect(box!.width).toBeGreaterThanOrEqual(200);expect(box!.height).toBeGreaterThanOrEqual(200);
  await dock.getByRole('button',{name:'Play music',exact:true}).click();await expect(dock).toContainText('Playing on YouTube');
  await dock.getByRole('button',{name:'Pause music',exact:true}).click();await expect(dock).toContainText('Music paused');
  await page.evaluate(()=>(window as any).__ytPlayer.playVideo());await expect(dock).toContainText('Playing on YouTube');
  await page.getByRole('button',{name:/^The abbey, Event/}).click();await expect(iframe).toBeVisible();
  await page.getByRole('button',{name:/YouTube playlist/}).click();await page.getByRole('button',{name:'Play now',exact:true}).click();await expect(dock).toContainText('Playing on YouTube');
  expect(await page.evaluate(()=>(window as any).__ytCalls)).toContainEqual(['playlist','PL12345678901234']);
  let popups=0;page.on('popup',()=>popups++);
  await page.getByRole('button',{name:'Advance time',exact:true}).click();await expect(dock.getByRole('link',{name:/Open Spotify/})).toHaveAttribute('href','https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC');
  await expect(iframe).toHaveCount(0);expect(popups).toBe(0);
});

test('YouTube network failure gives a retry without advancing game time again',async({page})=>{
  await page.route('https://www.youtube.com/iframe_api',route=>route.abort('internetdisconnected'));
  await seed(page);await page.getByRole('button',{name:'Advance time',exact:true}).click();
  const dock=page.getByRole('region',{name:'Music player'});
  await expect(dock).toContainText('YouTube could not connect');await expect(dock.getByRole('button',{name:'Play music',exact:true})).toBeEnabled();
  await expect(page.getByRole('button',{name:/Set game time/})).toContainText('Day 1, 00:10');
});

test('live YouTube embedded-video smoke check',async({page},testInfo)=>{
  test.skip(process.env.CHECK_YOUTUBE!=='1','Enable CHECK_YOUTUBE=1 for the external-service smoke check.');
  const failures:string[]=[];page.on('requestfailed',request=>failures.push(`${request.url()}: ${request.failure()?.errorText}`));
  await seed(page);await page.getByRole('button',{name:'Advance time',exact:true}).click();
  const dock=page.getByRole('region',{name:'Music player'});
  await expect(dock.locator('.music-status')).not.toContainText('Loading music',{timeout:25000});
  if(await dock.getByRole('button',{name:'Play music',exact:true}).isVisible())await dock.getByRole('button',{name:'Play music',exact:true}).click();
  await expect(dock.locator('.music-status')).toContainText('Playing on YouTube',{timeout:20000});
  await testInfo.attach('network-failures',{body:JSON.stringify(failures,null,2),contentType:'application/json'});
  await page.screenshot({path:testInfo.outputPath('youtube-live.png'),fullPage:true});
});
