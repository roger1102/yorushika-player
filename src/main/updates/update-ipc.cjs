const {app,ipcMain,BrowserWindow,net}=require('electron'),path=require('node:path'),fs=require('node:fs'),{spawn}=require('node:child_process');
const {createUpdateService}=require('./update-service.cjs');
function registerUpdates(root,entry){let installing=false;
 const portable=process.platform==='win32'&&!fs.existsSync(path.join(path.dirname(app.getPath('exe')),'unins000.exe'));
 const service=createUpdateService({currentVersion:app.getVersion(),platform:process.platform,portable,directory:path.join(root,'updates'),onState:state=>{for(const win of BrowserWindow.getAllWindows())if(!win.isDestroyed()&&win.webContents.getURL()===entry)win.webContents.send('updates:state',state);},install:async file=>{
  if(portable||process.platform==='darwin'){
   const error=await require('electron').shell.openPath(file);
   if(error)throw Error(error);
   return;
  }
  if(!app.isPackaged)throw Error('开发版不能覆盖安装，请在安装版中更新');if(installing)throw Error('正在准备安装');installing=true;
  try{await new Promise((resolve,reject)=>{const env={...process.env,ELECTRON_RUN_AS_NODE:'1'};const child=spawn(process.execPath,[path.join(__dirname,'install-update.cjs'),String(process.pid),file,path.dirname(app.getPath('exe'))],{env,detached:true,stdio:'ignore',windowsHide:true,shell:false});child.once('error',reject);child.once('spawn',()=>{child.unref();resolve();});});app.quit();}catch(e){installing=false;throw e;}
 }});
 const auth=e=>{if(e.senderFrame!==e.sender.mainFrame||e.senderFrame.url!==entry)throw Error('不允许的调用来源');};
 for(const [name,fn]of Object.entries({state:()=>service.state(),check:channel=>service.check(channel),download:()=>service.download(),cancel:()=>service.cancel(),install:()=>service.install()}))ipcMain.handle('updates:'+name,(e,...args)=>{auth(e);return fn(...args);});
 app.on('before-quit',()=>{void service.cancel();});return service;
}
module.exports={registerUpdates};
