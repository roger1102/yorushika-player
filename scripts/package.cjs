const fs=require('node:fs');
const path=require('node:path');
const {execFileSync:run}=require('node:child_process');
const {version}=require('../package.json');

async function build(){
  if(process.platform!=='win32'||process.arch!=='x64')throw Error('Build on Windows x64');
  const {packager}=await import('@electron/packager');
  run('cmd.exe',['/d','/c','scripts\\build-media.cmd'],{stdio:'inherit'});
  const [dir]=await packager({
    name:'Yorushika',dir:'.',out:'release',platform:'win32',arch:'x64',overwrite:true,
    icon:path.resolve('src/desktop/assets/elma.ico'),prune:true,asar:false,
    ignore:[/^\/(?!src(?:\/|$)|dist(?:\/|$)|node_modules(?:\/|$)|package\.json$|LICENSE$)/,
      /^\/node_modules\/@ffmpeg-installer/,/\.obj$/]
  });
  const resources=path.join(dir,'resources');
  const ffmpeg=path.join(resources,'ffmpeg');
  fs.mkdirSync(ffmpeg,{recursive:true});
  const binary=process.env.YORUSHIKA_FFMPEG||'node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe';
  fs.copyFileSync(binary,path.join(ffmpeg,'ffmpeg.exe'));
  const licenses=path.join(resources,'licenses');
  fs.mkdirSync(licenses,{recursive:true});
  for(const file of ['LICENSE','LICENSES','THIRD_PARTY_LICENSES.md'])
    fs.cpSync(path.join('node_modules/opencc-js',file),path.join(licenses,'OpenCC-'+file),{recursive:true});
  fs.copyFileSync('node_modules/@ffmpeg-installer/win32-x64/README.md',path.join(licenses,'FFmpeg.md'));
  for(const file of ['dist/windows-media.exe','dist/cn2t.js','src/renderer/yorushika-official-mark.svg'])
    fs.accessSync(path.join(resources,'app',file));
  const iscc=process.env.ISCC||path.join(process.env['ProgramFiles(x86)'],'Inno Setup 6','ISCC.exe');
  run(iscc,['/Qp',`/DAppVersion=${version}`,'scripts/installer.iss'],{stdio:'inherit'});
  const zip=path.resolve(`release/Yorushika-${version}-win-x64-portable.zip`);
  fs.rmSync(zip,{force:true});
  run('7z',['a','-tzip','-mx=5',zip,'.'],{cwd:dir,stdio:'inherit'});
}
build().catch(error=>{console.error(error);process.exitCode=1;});
