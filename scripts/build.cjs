const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
// 复用本机已有工具链；缺失时明确停止，不自动安装。
let modules = path.join(root, 'node_modules');
if (!fs.existsSync(path.join(modules, 'typescript'))) {
  const local = JSON.parse(fs.readFileSync(path.join(root, '.local-electron.json'), 'utf8'));
  modules = path.resolve(path.dirname(local.electronBinary), '../..');
}
const ts = require(path.join(modules, 'typescript'));
fs.mkdirSync(path.join(root,'dist'),{recursive:true});
fs.copyFileSync(path.join(modules,'opencc-js/dist/umd/cn2t.js'),path.join(root,'dist/cn2t.js'));
// Recover the missing standalone intro asset from the vector already embedded in the title bar.
const mark=path.join(root,'src/renderer/yorushika-official-mark.svg');
if(!fs.existsSync(mark)){
  const html=fs.readFileSync(path.join(root,'src/desktop/index.html'),'utf8');
  const paths=html.match(/<path id="パス_1[5678]"[^>]*><\/path>/g);
  if(paths?.length===4)fs.writeFileSync(mark,`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 206.27 138.26">${paths.join('')}</svg>`,{flag:'wx'});
}
const files = ['online/online-sources-ipc', 'collection/collection-store', 'collection/collection-ipc', 'library/library-store', 'library/library-service', 'library/library-ipc', 'preload'].map(name => path.join(root, 'src/main', name + '.ts'));
const options = {
  target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS,
  moduleResolution: ts.ModuleResolutionKind.Node10, ignoreDeprecations: '6.0',
  strict: true, noEmitOnError: true, skipLibCheck: true,
  rootDir: path.join(root, 'src'), outDir: path.join(root, 'dist'),
  typeRoots: [path.join(modules, '@types')], types: ['node'],
  paths: { electron: [path.join(modules, 'electron/electron.d.ts')] },
};
const testBuild=process.argv.includes('--tests');
if(testBuild){
  fs.mkdirSync(path.join(root,'.runtime'),{recursive:true});
  files.push(path.join(root,'src/main/online/platform-chorus.ts'));
}
const program = ts.createProgram(files, options);
const result = program.emit();
const diagnostics = ts.getPreEmitDiagnostics(program).concat(result.diagnostics);
if (diagnostics.length) {
  console.error(ts.formatDiagnosticsWithColorAndContext(diagnostics, {
    getCanonicalFileName: f => f, getCurrentDirectory: () => root, getNewLine: () => '\n',
  }));
  process.exitCode = 1;
} else {
  fs.writeFileSync(path.join(root, 'dist/package.json'), '{"type":"commonjs"}');
  console.log('TypeScript 编译与严格类型检查通过');
}

// Preserve imported zero-dependency browser JS partners alongside the TS renderer graph.
const uiOptions = { ...options, allowJs: true, checkJs: false, module: ts.ModuleKind.ES2022, outDir: path.join(root, 'dist/browser') };
const entries=['app'];
if(testBuild) entries.push('online/official-video','online/together-ready','online/together-operation','settings/update-notice');
const ui = ts.createProgram(entries.map(name=>path.join(root,`src/desktop/${name}.ts`)), uiOptions);
const uiResult = ui.emit();
const uiErrors = ts.getPreEmitDiagnostics(ui).concat(uiResult.diagnostics);
if (uiErrors.length) { console.error(ts.formatDiagnosticsWithColorAndContext(uiErrors, {getCanonicalFileName:f=>f,getCurrentDirectory:()=>root,getNewLine:()=> '\n'})); process.exitCode=1; }
else fs.writeFileSync(path.join(root, 'dist/browser/package.json'), '{"type":"module"}');
