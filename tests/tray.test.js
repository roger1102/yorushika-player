import test from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';import {EventEmitter} from 'node:events';
const require=createRequire(import.meta.url),Module=require('node:module');
test('選單列保留重新啟動與結束入口',()=>{
 let template,restarts=0,quits=0;
 class Tray extends EventEmitter{setToolTip(){}setContextMenu(value){template=value}isDestroyed(){return false}destroy(){}}
 const old=Module._load;
 const nativeImage={createFromPath:()=>({resize:size=>{assert.deepEqual(size,{width:18,height:18});return 'icon';}})};
 Module._load=function(name,...args){return name==='electron'?{Tray,nativeImage,Menu:{buildFromTemplate:x=>x}}:old.call(this,name,...args)};
 try{
  const {PlayerTray}=require('../src/main/window/tray.cjs');
  new PlayerTray('icon',new EventEmitter(),()=>quits++,()=>restarts++);
  template.find(item=>item.label==='重新啟動').click();
  assert.equal(restarts,1);assert.equal(quits,0);
  template.find(item=>item.label==='結束播放器').click();assert.equal(quits,1);
 }finally{Module._load=old;}
});
