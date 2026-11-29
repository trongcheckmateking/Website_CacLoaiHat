import {randomBytes} from 'node:crypto';
import {createServer} from 'node:http';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {openLocalDatabase} from './local-db.mjs';
import worker from '../dist/server/index.js';

const dir=resolve(process.env.SHOP_DATA_DIR||'.shop-data');
await mkdir(dir+'/images',{recursive:true});
const ownerMode=process.argv.includes('--owner');
const portIndex=process.argv.indexOf('--port');
const port=Number((portIndex>=0 && process.argv[portIndex+1]) || process.env.PORT || (ownerMode?8001:8000));
const email='owner@localhost';
const keyFile=dir+'/chat-key';
try {await writeFile(keyFile,randomBytes(32).toString('base64'),{mode:0o600,flag:'wx'});}
catch(error){if(error.code!=='EEXIST')throw error;}
const env={SHOP_CHAT_WRAP_KEY:await readFile(keyFile,'utf8'),DB:openLocalDatabase(dir+'/shop.sqlite'),SHOP_OWNER_EMAIL:email,BUCKET:{
  put:(key,data)=>writeFile(dir+'/images/'+key,data),
  async get(key){try{return {body:await readFile(dir+'/images/'+key)};}catch(error){if(error.code==='ENOENT')return null;throw error;}}
}};
createServer(async(req,res)=>{
  try{
    const headers=new Headers();
    for(const key of ['content-type','origin','cookie']) if(req.headers[key])headers.set(key,req.headers[key]);
    if(ownerMode){headers.set('oai-authenticated-user-id','local-owner');headers.set('oai-authenticated-user-email',email);}
    const chunks=[];let size=0;
    for await(const chunk of req){size+=chunk.length;if(size>650000){res.writeHead(413);res.end();return;}chunks.push(chunk);}
    const body=chunks.length?Buffer.concat(chunks):undefined;
    const url=new URL(req.url,'http://127.0.0.1:'+port);
    const response=await worker.fetch(new Request(url,{method:req.method,headers,body}),env);
    res.writeHead(response.status,Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  }catch{res.writeHead(500);res.end();}
}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port+(ownerMode?'/#owner':'')));

