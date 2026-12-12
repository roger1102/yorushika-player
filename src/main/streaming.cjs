const {execFile} = require('node:child_process');
const run = require('node:util').promisify(execFile);

const hosts = new Map([
  ['spotify','open.spotify.com'],
  ['apple','music.apple.com'],
  ['youtube','music.youtube.com'],
]);

function destination(provider, query) {
  const host = hosts.get(provider);
  if (!host || typeof query !== 'string' || query.length > 2048) throw Error('無效的音樂來源');
  const text = query.trim();
  if (/^https?:/i.test(text)) {
    const url = new URL(text);
    if (provider==='youtube' && ['www.youtube.com','youtube.com'].includes(url.hostname) && url.pathname==='/watch') url.hostname=host;
    if (url.protocol!=='https:' || url.host!==host || url.username || url.password) throw Error('請貼上所選平台的官方網址');
    return url.href;
  }
  const term = encodeURIComponent(text);
  const path = provider==='spotify' ? `search/${term}` : provider==='apple' ? `tw/search?term=${term}` : `search?q=${term}`;
  return `https://${host}/${text ? path : ''}`;
}

// Arguments are passed separately to a fixed JXA program. No song data becomes script.
const controller = `function run(args) {
  const spotify=args[0]==='spotify', app=Application(spotify?'Spotify':'Music');
  if (!app.running()) throw Error('請先開啟音樂 App');
  switch(args[1]){
    case 'toggle': app.playpause(); break;
    case 'pause': if(app.playerState()==='playing')app.pause(); break;
    case 'next': app.nextTrack(); break;
    case 'previous': app.previousTrack(); break;
    case 'seek': app.playerPosition=Number(args[2]); break;
    case 'volume': app.soundVolume=Number(args[2]); break;
    case 'track': app.playTrack('spotify:track:'+args[2]); break;
  }
  if(app.playerState()==='stopped')return 'null';
  let track;
  try{track=app.currentTrack();}catch(e){
    if(e.errorNumber===-1728)return 'null';
    throw e;
  }
  if(!track)return 'null';
  return JSON.stringify({title:track.name(),artist:track.artist(),duration:track.duration()/(spotify?1000:1),
    position:app.playerPosition(),playing:app.playerState()==='playing',volume:app.soundVolume()});
}`;

async function native(provider, action, value) {
  if(process.platform==='win32'){
    if(action==='volume')throw Error('請在 Windows 音量混音器調整音量');
    const helper=require('node:path').resolve(__dirname,'../../dist/windows-media.exe');
    const args=[provider,action];
    if(action==='seek')args.push(String(value));
    const {stdout}=await run(helper,args,{windowsHide:true,timeout:6500});
    return JSON.parse(stdout);
  }
  if(process.platform!=='darwin')return null;
  const {stdout}=await run('/usr/bin/osascript',['-l','JavaScript','-e',controller,'--',provider,action,String(value)],{timeout:15000});
  return JSON.parse(stdout);
}

function appLink(provider,url){
  const parsed=new URL(url);
  if(provider==='apple')return url.replace(/^https:/,'music:');
  const uri=/^\/(?:intl-[a-z-]+\/)?(album|artist|playlist|track)\/([A-Za-z0-9]{22})\/?$/.exec(parsed.pathname);
  if(uri)return `spotify:${uri[1]}:${uri[2]}`;
  if(parsed.pathname==='/')return 'spotify:';
  if(parsed.pathname.startsWith('/search/'))return `spotify:search:${parsed.pathname.slice(8)}`;
  return null;
}

function registerStreaming(entry) {
  const {ipcMain,shell,BrowserWindow,app}=require('electron');
  const albums=new Map();
  ipcMain.handle('music:catalog',async(e,term,kind)=>{
    if(e.senderFrame!==e.sender.mainFrame||e.senderFrame.url!==entry||typeof term!=='string'||!term.trim()||term.length>200||!['album','song'].includes(kind))throw Error('無效的查詢');
    if(kind==='album'&&albums.has(term))return albums.get(term);
    const query=new URLSearchParams({country:kind==='song'?'tw':'jp',lang:'ja_jp',entity:kind,limit:kind==='song'?'16':'100',term});
    const request=fetch(`https://itunes.apple.com/search?${query}`,{signal:AbortSignal.timeout(9000)}).then(async response=>{
      if(!response.ok)throw Error('Apple 目錄暫時無法連線');
      const {results}=await response.json();
      return results.filter(t=>t.artistName&&t.collectionName).map(t=>({
        title:t.trackName||t.collectionName,album:t.collectionName,artist:t.artistName,
        url:t.trackViewUrl||t.collectionViewUrl,cover:t.artworkUrl100?.replace('/100x100bb.', '/600x600bb.')||''
      }));
    });
    if(kind==='album'){
      if(albums.size>=20)albums.delete(albums.keys().next().value);
      albums.set(term,request);
      request.catch(()=>albums.delete(term));
    }
    return request;
  });
  let youtube;
  function musicWindow() {
    if(youtube && !youtube.isDestroyed()) return youtube;
    const win=new BrowserWindow({width:1070,height:760,title:'YouTube Music',
      webPreferences:{partition:'persist:youtube-music',sandbox:true,contextIsolation:true,nodeIntegration:false}});
    youtube=win;
    const allowed=url=>/^https:\/\/(music\.youtube\.com|accounts\.google\.com|consent\.youtube\.com|consent\.google\.com)\//.test(url);
    for(const event of ['will-navigate','will-redirect'])win.webContents.on(event,(e,url)=>{if(!allowed(url))e.preventDefault();});
    win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
    win.webContents.session.setPermissionRequestHandler((_wc,_permission,respond)=>respond(false));
    return win;
  }
  ipcMain.handle('music:command',async(e,provider,action,value)=>{
    if(e.senderFrame!==e.sender.mainFrame || e.senderFrame.url!==entry || !hosts.has(provider))throw Error('無效來源');
    if(action==='open'||action==='web'){
      const url=destination(provider,value);
      if(action==='open' && provider==='youtube'){
        const win=musicWindow();
        win.show();
        if(value || !win.webContents.getURL())await win.loadURL(url);
        return;
      }
      if(action==='open' && process.platform==='win32'){
        const link=appLink(provider,url);
        if(link&&app.getApplicationNameForProtocol(provider==='spotify'?'spotify:':'music:')){
          try{await shell.openExternal(link);return;}catch{/* Fall back to official site. */}
        }
      }
      if(action==='open' && process.platform==='darwin'){
        const parsed=new URL(url);
        if(provider==='spotify' && app.getApplicationNameForProtocol('spotify:')){
          const track=/^\/track\/([A-Za-z0-9]{22})$/.exec(parsed.pathname);
          if(track && await run('/usr/bin/open',['-b','com.spotify.client']).then(()=>true,()=>false)){
            try {return await native('spotify','track',track[1]);}catch{/* Fall back to opening the track. */}
          }
          const link=appLink(provider,url);
          if(link)return shell.openExternal(link);
        }
        if(provider==='apple')return run('/usr/bin/open',['-b','com.apple.Music',url.replace('https:','music:')]).then(()=>undefined);
      }
      await shell.openExternal(url);
      return 'browser';
    }
    if(!['state','pause','toggle','previous','next','seek','volume'].includes(action))throw Error('無效指令');
    if(['seek','volume'].includes(action) && (!Number.isFinite(value)||value<0||value>(action==='volume'?100:86400)))throw Error('無效數值');
    if(provider!=='youtube')return native(provider,action,value);
    if(!youtube || youtube.isDestroyed() || !youtube.webContents.getURL().startsWith('https://music.youtube.com/'))throw Error('請先開啟 YouTube Music');
    // Use the official visible player. Do not extract stream URLs or account data.
    const command={
      state:'',toggle:'if(m.paused) await m.play(); else m.pause();',pause:'m.pause();',
      next:`document.querySelector('ytmusic-player-bar .next-button')?.click();`,
      previous:`document.querySelector('ytmusic-player-bar .previous-button')?.click();`,
      seek:`m.currentTime=${Number(value)};`,volume:`m.volume=${Number(value)/100};m.muted=false;`
    }[action];
    return youtube.webContents.executeJavaScript(`(async()=>{
      const m=document.querySelector('video,audio');
      if(!m || !Number.isFinite(m.duration))return null;
      ${command}
      const info=navigator.mediaSession.metadata;
      return {title:info?.title||document.title,artist:info?.artist||'',position:m.currentTime,
        duration:m.duration,playing:!m.paused,volume:Math.round(m.volume*100)};
    })()`,action==='toggle');
  });
  app.on('before-quit',()=>{if(youtube&&!youtube.isDestroyed())youtube.destroy();});
}
module.exports={registerStreaming,destination,controller,appLink};
