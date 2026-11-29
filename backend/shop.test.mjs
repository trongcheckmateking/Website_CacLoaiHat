import test from 'node:test';
import assert from 'node:assert/strict';
import {openLocalDatabase} from './local-db.mjs';
import worker from '../dist/server/index.js';

test('a single owner publishes stock shared by independent guest browsers',async t=>{
  const db=openLocalDatabase(':memory:');
  t.after(()=>db.close());
  const files=new Map();
  const env={DB:db,SHOP_OWNER_EMAIL:'owner@example.test',BUCKET:{
    async put(k,b){files.set(k,b);},async get(k){return files.has(k)?{body:files.get(k)}:null;}
  }};
  function call(path,method='GET',body,owner=false){
    const headers={'content-type':'application/json'};
    if(owner){headers['oai-authenticated-user-id']='shopowner';headers['oai-authenticated-user-email']=env.SHOP_OWNER_EMAIL;}
    return worker.fetch(new Request('https://store.test'+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body)}),env);
  }
  const id=crypto.randomUUID(),path='/api/owner/products/'+id;
  const draft={name:'Mắc ca',type:'Hạt',description:'Mắc ca rang',active:false,variants:[{grams:250,price:80000,stock:3},{grams:500,price:150000,stock:1}]};
  assert.equal((await call(path,'PUT',draft)).status,403);
  assert.equal((await call(path,'PUT',draft,true)).status,200);
  assert.equal((await (await call('/api/shop')).json()).products.length,0);
  assert.equal((await call(path,'PUT',{...draft,active:true,version:1},true)).status,200);
  const payload={id:crypto.randomUUID(),recipient:'Khách kiểm thử',phone:'0900000000',address:'Địa chỉ thử',
    items:[{id,grams:250,qty:1,price:80000},{id,grams:500,qty:1,price:150000}]};
  const place=p=>call('/api/orders','POST',p);
  const stock=async()=> (await (await call('/api/shop')).json()).products[0].variants.map(v=>v.stock);
  assert.equal((await place({...payload,phone:'invalid'})).status,400);
  const [first,second]=await Promise.all([place(payload),place({...payload,id:crypto.randomUUID()})]);
  assert.deepEqual([first.status,second.status].sort(),[201,409]);
  assert.equal((await (await place(payload)).json()).total,230000);
  assert.deepEqual(await stock(),[2,0]);
  assert.equal((await call(path,'PUT',{...draft,active:true,version:2},true)).status,409);
  assert.equal((await call('/api/owner/orders')).status,403);
  const orders=await (await call('/api/owner/orders','GET',undefined,true)).json();
  assert.equal(orders.length,1);assert.equal(orders[0].phone,payload.phone);
  const status=value=>call('/api/owner/orders/'+payload.id,'PATCH',{status:value},true);
  assert.equal((await status('Đã hủy')).status,200);assert.deepEqual(await stock(),[3,1]);
  assert.equal((await status('Đã hủy')).status,409);assert.deepEqual(await stock(),[3,1]);
  assert.equal((await place({...payload,id:crypto.randomUUID(),items:[{id,grams:500,qty:1,price:1}]})).status,409);
  assert.deepEqual(await stock(),[3,1]);
  const next={...payload,id:crypto.randomUUID()};await place(next);
  for(const value of ['Đã xác nhận','Hoàn tất'])assert.equal((await call('/api/owner/orders/'+next.id,'PATCH',{status:value},true)).status,200);
  const photo=await worker.fetch(new Request('https://store.test/api/owner/images',{method:'POST',headers:{'content-type':'image/jpeg','oai-authenticated-user-id':'owner','oai-authenticated-user-email':env.SHOP_OWNER_EMAIL},body:new Uint8Array([255,216,255,224])}),env);
  assert.equal(photo.status,201);
  const {image}=await photo.json();assert.equal((await call(image)).headers.get('content-type'),'image/jpeg');
});
