const {Tray,Menu,nativeImage}=require('electron');
class PlayerTray {
 constructor(icon,window,quit,restart){
  this.tray=new Tray(process.platform==='darwin'?nativeImage.createFromPath(icon).resize({width:18,height:18}):icon);
  this.tray.setToolTip('Yorushika Player');
  const show=()=>{if(window.isMinimized())window.restore();window.show();window.focus();};
  this.tray.on('click',show);
  this.tray.setContextMenu(Menu.buildFromTemplate([
   {label:'顯示播放器',click:show},
   {label:'隱藏視窗',click:()=>window.hide()},
   {type:'separator'},
   {label:'重新啟動',click:restart},
   {label:'結束播放器',click:quit}
  ]));
  window.once('closed',()=>this.destroy());
 }
 destroy(){if(!this.tray.isDestroyed())this.tray.destroy();}
}
module.exports={PlayerTray};
