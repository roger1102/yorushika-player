// Run with node_modules/.bin/electron scripts/smoke-mac.cjs
const {app,ipcMain}=require('electron');
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {setTimeout:delay}=require('node:timers/promises');
fs.mkdirSync('.runtime',{recursive:true});
process.env.YORUSHIKA_DATA_DIR=fs.mkdtempSync(path.resolve('.runtime/smoke-'));
const bundle=path.resolve(process.platform==='win32'?'release/Yorushika-win32-x64/resources':'release/Yorushika-darwin-arm64/Yorushika.app/Contents/Resources');
if(process.argv.includes('--bundle')){
  if(process.env.CI)app.commandLine.appendSwitch('disable-audio-output');
  const {LibraryStore}=require(path.join(bundle,'app/dist/main/library/library-store.js'));
  const root=process.env.YORUSHIKA_DATA_DIR;
  const audio=path.join(root,'smoke.wav');
  require('node:child_process').execFileSync(path.join(bundle,process.platform==='win32'?'ffmpeg/ffmpeg.exe':'ffmpeg/ffmpeg'),
    ['-loglevel','error','-f','lavfi','-i','anullsrc=r=44100:cl=stereo','-t','8',audio]);
  const db=new LibraryStore(path.join(root,'library.sqlite'));
  db.add(audio,'SmokeTrack','audio');
  db.close();
}
setTimeout(()=>app.exit(2),process.argv.includes('--playback')?110000:30000);
async function verifyStream(js){
  const ytWindow=new Promise(resolve=>app.once('browser-window-created',(_,win)=>{
    win.webContents.setAudioMuted(true);
    resolve(win);
  }));
  await js(`import('../../dist/browser/desktop/streaming.js').then(m=>m.openMusic('ヨルシカ 晴る','youtube'))`);
  const yt=(await ytWindow).webContents;
  const web=code=>yt.executeJavaScript(code,true);
  const state=()=>js(`window.streaming.command('youtube','state')`);
  const click=key=>js(`document.querySelector('.music-bar [data-key=${key}]').click()`);
  async function until(label,check,timeout=14000){
    const end=Date.now()+timeout;
    while(Date.now()<end){
      const result=await check();
      if(result){console.log(label,result);return result;}
      await delay(400);
    }
    const status=await web(`({url:location.href,title:document.title,
      error:document.querySelector('.ytp-error-content,ytmusic-player-error-message-renderer,ytmusic-you-there-renderer')?.innerText,
      dialog:document.querySelector('tp-yt-paper-dialog:not([aria-hidden=true])')?.innerText?.slice(0,180),
      media:[...document.querySelectorAll('audio,video')].map(m=>[m.tagName,m.readyState,m.currentTime,m.duration,m.error?.message]),
      bar:document.querySelector('ytmusic-player-bar')?.innerText?.slice(0,140)})`);
    console.log('Player diagnostics:',status);
    throw Error(`Timed out: ${label}`);
  }
  await until('Selected public song:',()=>web(`(()=>{
    const rows=[...document.querySelectorAll('ytmusic-responsive-list-item-renderer')];
    const row=rows.find(r=>/晴る|Sunny/i.test(r.innerText)&&r.querySelector('a[href*="watch?v="]'));
    if(!row)return null;
    const link=row.querySelector('a[href*="watch?v="]');
    const info=[row.innerText.trim().replace(/\\s+/g,' ').slice(0,100),link.href];
    link.click();return info;
  })()`));
  let started=false;
  const first=await until('Playback advancing:',async()=>{
    const s=await state();
    if(s&&!started&&!s.playing){started=true;await click('toggle');}
    return s?.playing&&s.position>1&&s.duration>100&&s;
  },30000);
  await click('toggle');
  const paused=await until('Paused:',async()=>{const s=await state();return s&&!s.playing&&s;});
  await delay(1300);
  assert.ok(Math.abs((await state()).position-paused.position)<0.15);
  await click('toggle');
  await until('Resumed:',async()=>{const s=await state();return s?.playing&&s.position>paused.position+1&&s;});
  await js(`(()=>{const slider=document.querySelector('.music-bar [data-key=seek]');slider.value='35';slider.dispatchEvent(new Event('change'));})()`);
  await until('Seek and UI sync:',async()=>{
    const s=await state();
    const ui=await js(`({title:document.querySelector('.music-bar strong').textContent,position:+document.querySelector('.music-bar [data-key=seek]').value})`);
    return s?.playing&&ui.position>35&&s.position<47&&ui.title===s.title&&Math.abs(ui.position-s.position)<2.5&&{ui,actual:s.position};
  });
  await click('next');
  await until('Next track:',async()=>{
    const s=await state();
    return s?.playing&&s.title&&s.title!==first.title&&s.position>0.5&&s.position<30&&s.duration>60&&s;
  },30000);
  await click('toggle');
}
const errors=[];
app.once('browser-window-created',(_,win)=>{
  const wc=win.webContents;
  wc.on('console-message',info=>{
    if(info.level==='error'||info.level===3)console.log('Renderer:',info.message,info.sourceId,info.lineNumber);
    if(info.level==='error'&&!info.message.includes('Failed to load resource'))errors.push(info.message);
  });
  wc.once('did-finish-load',async()=>{
    try{
      const js=code=>wc.executeJavaScript(code);
      console.log('Loaded',wc.getURL(),win.isVisible(),await js(`({appearance:typeof window.appearance,nav:document.querySelector('nav').textContent,classes:document.body.className})`));
      console.log('Visibility handshake:',await js(`window.appearance.whenVisible().then(()=>true)`));
      const requests=[];
      if(process.argv.includes('--native')){
        const source=process.argv.includes('--spotify')?'spotify':'apple';
        console.log('Native target:',source);
        if(source==='spotify'&&!app.getApplicationNameForProtocol('spotify:')){
          throw Error('Spotify desktop app not installed');
        }
        if(process.argv.includes('--open-song')&&source==='apple'){
          await js(`window.streaming.command('apple','open','https://music.apple.com/tw/album/sunny/1721450220?i=1721450223')`);
          await delay(3200);
        }
        const send=action=>js(`window.streaming.command('${source}','${action}')`);
        const before=await send('state');
        console.log('Native initial:',before?.playing?'playing':before?'paused':'stopped');
        let initial=before;
        if(!before?.playing&&process.argv.includes('--start')){
          if(source==='spotify'&&!before){
            await js(`window.streaming.command('spotify','open','https://open.spotify.com/track/5eY7692tmgHB9dbmq6wa2M')`);
          }else if(source==='apple'&&!before){
            const launch=`const music=Application('com.apple.Music');
              const tracks=music.libraryPlaylists[0].tracks;
              const status=tracks.cloudStatus(),duration=tracks.duration();
              const index=status.findIndex((s,i)=>s==='subscription'&&duration[i]>120&&tracks[i].class()==='sharedTrack');
              if(index===-1)throw Error('No streaming track available');
              if(music.playerState()==='stopped')music.play(tracks[index]);`;
            require('node:child_process').execFileSync('osascript',['-l','JavaScript','-e',launch],{timeout:10000});
            console.log('Apple Music: selected subscription sharedTrack');
          }else await send('toggle');
          for(let n=0;n<10;n++){
            await delay(650);
            initial=await send('state');
            if(initial?.playing&&initial.position>0.2)break;
          }
        }
        if(!initial?.playing)throw Error('Start a streaming track in the desktop app first');
        console.log('Native playback state:',{duration:initial.duration,playing:initial.playing,position:initial.position});
        try{
          await send('pause');
          await delay(350);
          const paused=await send('state');
          await delay(1100);
          const still=await send('state');
          assert.ok(!still.playing&&Math.abs(still.position-paused.position)<0.25);
          console.log('Native pause:',still.position);
        }finally{
          const current=await send('state');
          if(current&&!current.playing&&current.title===initial.title)await send('toggle');
        }
        await delay(1600);
        const resumed=await send('state');
        if(!before?.playing&&resumed?.title===initial.title)await send('pause');
        assert.ok(resumed.playing&&resumed.position>initial.position+0.5);
        console.log('Native resume:',resumed.position);
        app.exit(0);return;
      }
      if(process.argv.includes('--playback')){
        await verifyStream(js);
        app.exit(0);return;
      }
      if(process.argv.includes('--youtube')){
        const rows=await js(`window.streaming.catalog('ヨルシカ 晴る','song')`);
        assert.ok(rows.length>0);
        console.log('Apple Music TW:',rows.length,rows[0].artist,rows[0].title,rows[0].url);
        await js(`window.streaming.command('youtube','open','ヨルシカ')`);
        const yt=require('electron').BrowserWindow.getAllWindows().find(w=>w!==win);
        assert.ok(yt);
        await delay(2500);
        const page=await yt.webContents.executeJavaScript(`({title:document.title,url:location.href,player:!!document.querySelector('ytmusic-player-bar'),results:document.querySelectorAll('ytmusic-responsive-list-item-renderer').length,next:!!document.querySelector('ytmusic-player-bar .next-button'),previous:!!document.querySelector('ytmusic-player-bar .previous-button')})`);
        console.log('YouTube Music live:',page);
        assert.ok(page.player && page.results>0);
        app.exit(0);return;
      }
      ipcMain.removeHandler('music:command');
      ipcMain.handle('music:command',(_,source,action,value)=>{
        requests.push([source,action,value]);
        return {title:'花に亡霊',artist:'ヨルシカ',duration:243,position:21,playing:true,volume:60};
      });
      await js(`new Promise((resolve,reject)=>{
        const deadline=performance.now()+12000;
        function ready(){
          if(document.querySelector('nav').innerText.length)return resolve(true);
          if(performance.now()>deadline)return reject(Error('Navigation hidden: '+document.body.className));
          requestAnimationFrame(ready);
        }
        ready();
      })`);
      assert.ok(await js(`document.querySelector('nav').innerText.includes('串流音樂')`));
      console.log('Navigation:',await js(`document.querySelector('nav').innerText`));
      if(process.argv.includes('--bundle')){
        await js(`document.querySelector('#search-toggle').click();
          const input=document.querySelector('#title-search-field');
          input.value='SmokeTrack';input.dispatchEvent(new Event('input'));`);
        await js(`document.querySelector('#title-search-results .search-hit').click()`);
        const track=await js(`new Promise(resolve=>{
          const deadline=performance.now()+8000;
          function check(){
            const title=document.querySelector('#track-title').textContent;
            const elapsed=document.querySelector('#elapsed').textContent;
            const duration=document.querySelector('#duration').textContent;
            if((title.includes('SmokeTrack')&&/^0:0[1-7]$/.test(elapsed))||performance.now()>deadline)
              resolve({title,elapsed,duration});
            else setTimeout(check,100);
          }
          check();
        })`);
        console.log('Bundled local playback:',track);
        assert.match(track.title,/SmokeTrack/);
        assert.equal(track.duration,'0:08');
        assert.match(track.elapsed,/^0:0[1-7]$/);
      }
      for(const route of ['catalog','imports','playlists','videos','online']){
        await js(`document.querySelector('nav [data-route="${route}"]').click()`);
        await delay(140);
        console.log(route,await js(`document.querySelector('#page').innerText.slice(0,95)`));
      }
      assert.equal(await js(`document.querySelectorAll('.music-grid section').length`),3);
      if(process.argv.includes('--screenshot')){
        wc.debugger.attach();
        await wc.debugger.sendCommand('Emulation.setDeviceMetricsOverride',{
          width:1200,height:820,deviceScaleFactor:2,mobile:false
        });
        await js(`(async()=>{
          await document.fonts.ready;
          while(document.querySelector('.intro'))await new Promise(requestAnimationFrame);
          await Promise.allSettled(document.getAnimations()
            .filter(a=>Number.isFinite(a.effect.getComputedTiming().endTime))
            .map(a=>a.finished));
        })()`);
        await delay(1500);
        const {data}=await wc.debugger.sendCommand('Page.captureScreenshot',{format:'png'});
        wc.debugger.detach();
        fs.writeFileSync('docs/macos-streaming@2x.png',Buffer.from(data,'base64'));
      }
      const sessions=await js(`Promise.all([window.netease.hasSession(),window.platformAccounts.hasSession('qq'),window.platformAccounts.hasSession('kugou')])`);
      assert.deepEqual(sessions,[false,false,false]);
      console.log('NetEase / QQ / Kugou IPC (fresh profile):',sessions);
      await js(`document.querySelector('.music-mode input[value=accounts]').click();document.querySelector('.music-mode button').click()`);
      await delay(300);
      const platforms=await js(`[...document.querySelectorAll('.profile-platform-tabs button')].map(b=>b.dataset.platform)`);
      console.log('Account tabs:',platforms);
      assert.deepEqual(platforms,['liked','netease','qq','kugou']);
      await js(`document.querySelector('nav [data-route=online]').click()`);
      await delay(250);
      assert.equal(await js(`document.querySelector('.music-mode input:checked').value`),'accounts');
      await js(`document.querySelector('.music-mode input[value=external]').click();document.querySelector('.music-services form input').value='https://open.spotify.com/playlist/abc';document.querySelector('[aria-label=捷徑名稱]').value='清單';document.querySelector('.music-services section form button').click()`);
      assert.equal(await js(`document.querySelector('.music-links button').textContent`),'清單 · Spotify');
      await js(`document.querySelector('.music-links button').click()`);
      await delay(120);
      assert.ok(requests.some(r=>r[2]==='https://open.spotify.com/playlist/abc'));
      for(const [i,source] of ['spotify','apple','youtube'].entries()){
        await js(`document.querySelector('.music-services form input').value='晴る';document.querySelectorAll('.music-grid section')[${i}].querySelector('button').click()`);
        await delay(120);
        assert.ok(requests.some(r=>r[0]===source&&r[1]==='open'&&r[2]==='晴る'));
        assert.equal(await js(`document.querySelector('.music-bar strong').textContent`),'花に亡霊');
        await js(`document.querySelector('.music-bar [data-key=next]').click()`);
        await delay(50);
        assert.ok(requests.some(r=>r[0]===source&&r[1]==='next'));
      }
      console.log('Mock IPC:',requests.map(r=>r.slice(0,2).join(':')).join(' '));
      await js(`document.querySelector('[data-key=local]').click();document.querySelector('#settings').click()`);
      await delay(250);
      const settings=await js(`document.querySelector('#page').innerText.slice(0,120)`);
      console.log('Settings:',settings);
      assert.match(settings,/繁體中文/);
      const update=await js('window.updates.state()');
      assert.equal(update.format,process.platform==='darwin'?'dmg':'zip');
      assert.deepEqual(errors,[]);
      console.log('Electron smoke passed');
      app.exit(0);
    }catch(e){console.error(e,errors);app.exit(1);}
  });
});
require(process.argv.includes('--bundle')?
  path.join(bundle,'app/src/main/main.cjs'):
  '../src/main/main.cjs');
