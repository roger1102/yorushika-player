import type {Player} from './playback/player.js';

const names = {spotify:'Spotify',apple:'Apple Music',youtube:'YouTube Music'};
type Source = keyof typeof names;
const services=Object.keys(names) as Source[];
type Snapshot={title:string;artist:string;position:number;duration:number;playing:boolean;volume?:number;
  previous?:boolean;next?:boolean;toggle?:boolean;seek?:boolean};
declare global {
  interface Window {
    streaming:{
      mac:boolean;
      windows:boolean;
      catalog:(term:string,kind:'song'|'album')=>Promise<Array<{title:string;artist:string;album:string;url:string;cover:string}>>;
      command:(source:Source,action:string,value?:string|number)=>Promise<Snapshot|'browser'|null|undefined>;
    };
  }
}
const saved=globalThis.localStorage?.getItem('music-service') as Source;
let preferred:Source=services.includes(saved)?saved:'apple';
let active:Source|undefined;
let player:Player;
let notify:(message:string)=>void;
let bar:HTMLElement;
let revision=0;
let adjusting=false;
const command=(...args:Parameters<Window['streaming']['command']>)=>window.streaming.command(...args);
const clock=(n:number)=>`${Math.floor(n/60)}:${String(Math.floor(n%60)).padStart(2,'0')}`;

export const useAccountSources=()=>localStorage.getItem('catalog-source-mode')==='accounts';
let stopVideo:()=>void;
export function disconnect(){
  if(!active)return;
  const prior=active;
  revision++;
  active=undefined;
  document.body.classList.remove('external-playback');
  void command(prior,'pause').catch(()=>{});
}

async function control(action='state',value?:number){
  if(!active)return;
  const token=++revision;
  const source=active;
  const title=bar.querySelector('strong')!;
  const artist=bar.querySelector('small')!;
  try{
    const state=await command(source,action,value);
    if(token!==revision)return;
    if(state==='browser')throw Error();
    for(const key of ['seek','next','previous','toggle'] as const){
      const button=bar.querySelector<HTMLInputElement|HTMLButtonElement>(`[data-key=${key}]`)!;
      button.disabled=state?state[key]===false:key!=='toggle';
    }
    if(!state){
      title.textContent=names[source];
      artist.textContent=source==='youtube'?'請在音樂視窗選歌':`請在 ${names[source]} 選擇一首歌曲`;
      bar.querySelector('[data-key=toggle]')!.textContent='播放';
      bar.querySelector('output')!.textContent='';
      const seek=bar.querySelector<HTMLInputElement>('[data-key=seek]')!;
      seek.max='0';seek.value='0';
      return;
    }
    title.textContent=state.title;
    artist.textContent=[names[source],state.artist].filter(Boolean).join(' · ');
    bar.querySelector('[data-key=toggle]')!.textContent=state.playing?'暫停':'播放';
    bar.querySelector('output')!.textContent=`${clock(state.position)} / ${clock(state.duration)}`;
    if(!adjusting){
      const seek=bar.querySelector<HTMLInputElement>('[data-key=seek]')!;
      seek.max=String(state.duration);
      seek.value=String(state.position);
      if(state.volume!==undefined)bar.querySelector<HTMLInputElement>('[data-key=volume]')!.value=String(state.volume);
    }
  }catch{
    if(token!==revision)return;
    title.textContent=names[source];
    artist.textContent=source==='youtube'?'請在音樂視窗選歌':window.streaming.windows?
      '請先在桌面 App 播放歌曲，並確認支援系統媒體控制':'請在 App 播放歌曲並允許「自動化」';
    bar.querySelector('output')!.textContent='';
    if(action!=='state')notify(artist.textContent);
  }
}

let opening=0;
export async function openMusic(query='',source=preferred,mode:'open'|'web'|'connect'='open'){
  const ticket=++opening;
  try{
    if(mode==='web'||(!window.streaming.mac&&!window.streaming.windows&&source!=='youtube')){
      await command(source,'web',query);
      return;
    }
    if(active!==source)disconnect();
    if(mode!=='connect'&&await command(source,'open',query)==='browser'){
      notify(`已用瀏覽器開啟。可在 ${names[source]} 桌面版選曲，再連接播放中的 App。`);
      return;
    }
    if(ticket!==opening)return;
    stopVideo();
    player.audio.pause();
    player.video.pause();
    active=source;
    bar.querySelector<HTMLInputElement>('[data-key=volume]')!.hidden=window.streaming.windows&&source!=='youtube';
    document.body.classList.add('external-playback');
    bar.querySelector('strong')!.textContent=names[source];
    bar.querySelector('small')!.textContent='連線中…';
    void control();
  }catch{
    notify('無法開啟音樂服務，請確認網址或改用瀏覽器。');
  }
}

export function installStreaming(local:Player,message:typeof notify,onExternal:()=>void){
  stopVideo=onExternal;
  player=local;
  notify=message;
  document.body.classList.toggle('mac',window.streaming.mac);
  bar=document.createElement('footer');
  bar.className='music-bar';
  bar.innerHTML=`<button data-key="show"><strong></strong><small></small></button>
    <button data-key="previous">上一首</button><button data-key="toggle">播放</button><button data-key="next">下一首</button>
    <input aria-label="播放位置" type="range" min="0" max="0" data-key="seek"><output></output>
    <input aria-label="音量" type="range" data-key="volume"><button data-key="local">返回本機</button>`;
  document.body.append(bar);
  if('mediaSession' in navigator){
    for(const [action,key] of [['nexttrack','next'],['previoustrack','previous']] as const){
      navigator.mediaSession.setActionHandler(action,()=>{
        if(active)void control(key);else document.getElementById(key)?.click();
      });
    }
    for(const media of [player.audio,player.video])media.addEventListener('playing',()=>{
      if(player.current)navigator.mediaSession.metadata=new MediaMetadata({title:player.current.name,album:'Yorushika Player'});
    });
  }
  bar.onclick=e=>{
    const key=(e.target as Element).closest('button')?.dataset.key;
    if(key==='local')disconnect();
    else if(key==='show')void openMusic('',active);
    else if(key)void control(key);
  };
  for(const input of bar.querySelectorAll('input')){
    input.oninput=()=>adjusting=true;
    input.onchange=()=>{adjusting=false;void control(input.dataset.key,Number(input.value));};
    input.onblur=()=>adjusting=false;
  }
  for(const media of [player.audio,player.video])media.addEventListener('play',()=>{opening++;disconnect();});
  let pending=false;
  setInterval(async()=>{
    if(!active||pending||document.hidden)return;
    pending=true;
    try{await control();}finally{pending=false;}
  },2000);
  window.addEventListener('keydown',event=>{
    if(!(window.streaming.mac?event.metaKey:event.ctrlKey)||!['ArrowLeft','ArrowRight','Enter'].includes(event.key))return;
    if((event.target as Element)?.closest('input,textarea,[contenteditable]'))return;
    event.preventDefault();
    const key=event.key==='Enter'?'toggle':event.key==='ArrowLeft'?'previous':'next';
    if(active)void control(key);else document.getElementById(key)?.click();
  });
}

export function serviceButtons(query:string,close:()=>void){
  return services.map(source=>{
    const button=document.createElement('button');
    button.className='search-hit';
    button.textContent=`在 ${names[source]} 搜尋 ↗`;
    button.onclick=()=>{close();void openMusic(query,source);};
    return button;
  });
}

export function mountMusic(host:HTMLElement,profile:()=>void){
  host.className='music-services';
  host.innerHTML=`<h1>串流音樂</h1>
    <p>專輯曲目優先播放本機檔案，沒有檔案時使用以下來源：</p>
    <div class="music-mode"><label><input type="radio" name="catalog-mode" value="external"> 下方預設平台</label>
    <label><input type="radio" name="catalog-mode" value="accounts"> 網易雲、QQ 音樂、酷狗</label>
    <button type="button">帳號與音源順序 →</button></div>
    <form><input type="search" aria-label="歌曲或連結" placeholder="歌曲、藝人或官方歌曲／歌單連結" maxlength="2048">
    <button>在預設平台搜尋</button><button type="button" class="find-apple">查詢 Apple Music 曲目</button></form>
    <div class="music-results" aria-live="polite"></div><div class="music-grid"></div>
    <p>${window.streaming.windows?'Spotify、Apple Music 請先在桌面版播放，再連接播放中的 App。可用控制依 Windows 媒體工作階段而定，音量請在系統混音器調整。':'Spotify 與 Apple Music 使用 Mac 上的 App，第一次控制時請允許「自動化」。'}YouTube Music 使用獨立視窗。瀏覽器模式不提供遙控。</p>`;
  for(const radio of host.querySelectorAll<HTMLInputElement>('.music-mode input')){
    radio.checked=radio.value===(useAccountSources()?'accounts':'external');
    radio.onchange=()=>localStorage.setItem('catalog-source-mode',radio.value);
  }
  host.querySelector<HTMLButtonElement>('.music-mode button')!.onclick=profile;
  const field=host.querySelector<HTMLInputElement>('form input')!;
  const query=()=>field.value.trim()||'ヨルシカ';
  const results=host.querySelector<HTMLElement>('.music-results')!;
  let ticket=0;
  host.querySelector<HTMLButtonElement>('.find-apple')!.onclick=async()=>{
    const current=++ticket;
    results.textContent='查詢台灣音樂目錄中…';
    try{
      const rows=await window.streaming.catalog(query(),'song');
      if(current!==ticket)return;
      results.textContent=rows.length?'':'查無歌曲，請試試日文歌名。';
      for(const row of rows){
        const button=document.createElement('button');
        button.textContent=`${row.title} · ${row.artist} — ${row.album} ↗`;
        button.onclick=()=>void openMusic(row.url,'apple');
        results.append(button);
      }
    }catch{if(current===ticket)results.textContent='無法查詢，請直接開啟 Apple Music 搜尋。';}
  };
  host.querySelector('form')!.onsubmit=e=>{e.preventDefault();void openMusic(query());};
  for(const source of services){
    const card=document.createElement('section');
    card.innerHTML=`<h2>${names[source]}</h2><label><input type="radio" name="preferred"> 預設平台</label>
      <button>搜尋或開啟連結</button><button>${source==='youtube'?'開啟音樂視窗':'連接播放中的 App'}</button><button>用瀏覽器開啟 ↗</button>`;
    const radio=card.querySelector('input')!;
    radio.checked=preferred===source;
    radio.onchange=()=>{preferred=source;localStorage.setItem('music-service',source);};
    const [search,connect,web]=card.querySelectorAll('button');
    search.onclick=()=>void openMusic(query(),source);
    connect.onclick=()=>void openMusic('',source,source==='youtube'?'open':'connect');
    web.onclick=()=>void openMusic(query(),source,'web');
    host.querySelector('.music-grid')!.append(card);
  }
  mountSavedLinks(host,field);
}

type Shortcut={source:Source;url:string;name:string};
function mountSavedLinks(host:HTMLElement,field:HTMLInputElement){
  const section=document.createElement('section');
  section.innerHTML=`<h2>歌曲與歌單捷徑</h2><form><input type="search" required maxlength="80" placeholder="捷徑名稱" aria-label="捷徑名稱">
    <button>儲存上方的官方連結</button></form><div class="music-links"></div>`;
  const name=section.querySelector('input')!;
  const list=section.querySelector('div')!;
  let links:Shortcut[]=[];
  try{
    const saved=JSON.parse(localStorage.getItem('music-shortcuts')||'[]');
    if(Array.isArray(saved))links=saved.filter(row=>row&&services.includes(row.source)&&typeof row.url==='string'&&typeof row.name==='string');
  }catch{/* Ignore unreadable settings. */}
  const render=()=>{
    list.replaceChildren();
    for(const link of links){
      const play=document.createElement('button');
      play.textContent=`${link.name} · ${names[link.source]}`;
      play.onclick=()=>void openMusic(link.url,link.source);
      const remove=document.createElement('button');
      remove.textContent='移除';
      remove.onclick=()=>save(links.filter(item=>item!==link));
      list.append(play,remove);
    }
  };
  const save=(next:Shortcut[])=>{
    localStorage.setItem('music-shortcuts',JSON.stringify(next));
    links=next;render();
  };
  section.querySelector('form')!.onsubmit=event=>{
    event.preventDefault();
    try{
      const url=new URL(field.value.trim());
      const domains=new Map<string,Source>([['open.spotify.com','spotify'],['music.apple.com','apple'],['music.youtube.com','youtube']]);
      const source=domains.get(url.host);
      if(!source||url.protocol!=='https:'||url.username||url.password||!name.value.trim())throw Error();
      save([{source,url:url.href,name:name.value.trim()},...links.filter(link=>link.url!==url.href)]);
      name.value='';
    }catch{notify('請在上方搜尋欄貼上 Spotify、Apple Music 或 YouTube Music 官方連結，並填寫捷徑名稱。');}
  };
  render();host.append(section);
}
