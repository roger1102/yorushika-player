const fs=require('node:fs');
const path=require('node:path');
const {execFileSync:run}=require('node:child_process');

async function build(){
  if(process.platform!=='darwin'||process.arch!=='arm64')throw Error('請在 Apple Silicon Mac 上打包');
  const {packager}=await import('@electron/packager');
  const name='Yorushika';
  const out=path.resolve('release');
  const stage=fs.mkdtempSync(path.resolve('.mac-stage-'));
  try{
    const icons=path.join(stage,'Yorushika.iconset');
    fs.mkdirSync(icons);
    for(const size of [16,32,128,256,512]){
      for(const scale of [1,2]){
        const dest=path.join(icons,`icon_${size}x${size}${scale===1?'':'@2x'}.png`);
        run('sips',['-z',String(size*scale),String(size*scale),'src/desktop/assets/elma.png','--out',dest]);
      }
    }
    const icon=path.join(stage,name+'.icns');
    run('iconutil',['-c','icns',icons,'-o',icon]);
    const ffmpeg=path.join(stage,'ffmpeg');
    fs.mkdirSync(ffmpeg);
    fs.copyFileSync(process.env.YORUSHIKA_FFMPEG||'node_modules/@ffmpeg-installer/darwin-arm64/ffmpeg',path.join(ffmpeg,'ffmpeg'));
    fs.chmodSync(path.join(ffmpeg,'ffmpeg'),0o755);
    const licenses=path.join(stage,'licenses');
    fs.mkdirSync(licenses);
    for(const file of ['LICENSE','LICENSES','THIRD_PARTY_LICENSES.md'])
      fs.cpSync(path.join('node_modules/opencc-js',file),path.join(licenses,'OpenCC-'+file),{recursive:true});
    fs.copyFileSync('node_modules/@ffmpeg-installer/darwin-arm64/README.md',path.join(licenses,'FFmpeg.md'));
    const [dir]=await packager({
      name,dir:'.',out,icon,platform:'darwin',arch:'arm64',overwrite:true,
      appBundleId:'music.yorushika.desktop',prune:true,asar:false,
      ignore:[/^\/(?!src(?:\/|$)|dist(?:\/|$)|node_modules(?:\/|$)|package\.json$|LICENSE$)/,/^\/node_modules\/@ffmpeg-installer/],
      extraResource:[ffmpeg,licenses],
      extendInfo:{NSAppleEventsUsageDescription:'控制 Spotify 與音樂 App 的播放，顯示歌曲與進度。'}
    });
    const app=path.join(dir,name+'.app');
    run('codesign',['--force','--deep','--sign','-',app],{stdio:'inherit'});
    run('codesign',['--verify','--deep','--strict',app]);
    const dmg=path.join(out,`${name}-arm64.dmg`);
    run('hdiutil',['create','-ov','-format','UDZO','-volname',name,'-srcfolder',app,dmg],{stdio:'inherit'});
    console.log(app,dmg);
  }finally{fs.rmSync(stage,{recursive:true,force:true});}
}
build().catch(e=>{console.error(e);process.exitCode=1;});
