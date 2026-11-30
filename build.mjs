import {readdir,readFile,writeFile,mkdir,copyFile} from 'node:fs/promises';
import {join,relative,extname} from 'node:path';
const assets = {};
const types = {'.html':'text/html','.css':'text/css','.js':'text/javascript'};
async function collect(dir) {
  for (const entry of await readdir(dir,{withFileTypes:true})) {
    const path = join(dir,entry.name);
    if(entry.isDirectory()) await collect(path);
    else if(types[extname(path)]) assets['/'+relative('frontend',path)] = [types[extname(path)],await readFile(path,'utf8')];
  }
}
await collect('frontend');
await mkdir('dist/server',{recursive:true});
await mkdir('dist/.openai',{recursive:true});
await copyFile('.openai/hosting.json','dist/.openai/hosting.json');
const modules=['validation','catalog','orders','tracking','accounts','store-guide','chat','worker'];
let bundle='const assets = '+JSON.stringify(assets)+';\n';
// The upstream bcrypt module prefers Web Crypto. Drop its Node-only fallback in the Worker build.
const bcryptSource=await readFile('backend/vendor/bcryptjs/index.js','utf8');
bundle+='const bcrypt = (()=>{\n'+bcryptSource.replace('import nodeCrypto from "crypto";','const nodeCrypto=null;')
  .replace(/^export default /m,'return ').replace(/^export /gm,'')+'\n})();\n';
for (const name of modules) {
  const source=await readFile('backend/'+name+'.mjs','utf8');
  bundle+=source.replace(/^import .*?;\n/gm,'').replace(/^export (?!default)/gm,'')+'\n';
}
await writeFile('dist/server/index.js',bundle);

