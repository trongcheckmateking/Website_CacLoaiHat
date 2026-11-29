import test from 'node:test';
import assert from 'node:assert/strict';
import {openLocalDatabase} from './local-db.mjs';
import worker from '../dist/server/index.js';

test('a single owner publishes stock shared by guests and purchased by authenticated customers',async t=>{
  const db=openLocalDatabase(':memory:');
  t.after(()=>db.close());
  const files=new Map();
  const env={DB:db,SHOP_OWNER_EMAIL:'owner@example.test',BUCKET:{
    async put(k,b){files.set(k,b);},async get(k){return files.has(k)?{body:files.get(k)}:null;}
  }};
  function call(path,method='GET',body,owner=false,cookie){
    const headers={'content-type':'application/json'};
    if(cookie)headers.cookie=cookie;
    if(owner){headers['oai-authenticated-user-id']='shopowner';headers['oai-authenticated-user-email']=env.SHOP_OWNER_EMAIL;}
    return worker.fetch(new Request('https://store.test'+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body)}),env);
  }
  const id=crypto.randomUUID(),path='/api/owner/products/'+id;
  const draft={name:'Mắc ca',type:'Hạt',description:'Mắc ca rang',active:false,variants:[{grams:250,price:80000,stock:3},{grams:500,price:150000,stock:1}]};
  assert.equal((await call(path,'PUT',draft)).status,403);
  assert.equal((await call(path,'PUT',draft,true)).status,200);
  assert.equal((await (await call('/api/shop')).json()).products.length,0);
  assert.equal((await call(path,'PUT',{...draft,active:true,version:1},true)).status,200);
  let payload={id:crypto.randomUUID(),recipient:'Khách kiểm thử',phone:'0900000000',address:'Địa chỉ thử',
    items:[{id,grams:250,qty:1,price:80000},{id,grams:500,qty:1,price:150000}]};
  const register=async username=>(await call('/api/account/register','POST',{username,password:'Test account passphrase'})).headers.get('set-cookie').split(';')[0];
  const buyer=await register('buyer'),otherBuyer=await register('another-buyer');
  assert.equal((await call('/api/orders','POST',payload)).status,401);
  assert.equal((await call('/api/orders/lookup','POST',{})).status,401);
  const place=p=>call('/api/orders','POST',p,false,buyer);
  const stock=async()=> (await (await call('/api/shop')).json()).products[0].variants.map(v=>v.stock);
  assert.equal((await place({...payload,phone:'invalid'})).status,400);
  const other={...payload,id:crypto.randomUUID()};
  const [first,second]=await Promise.all([place(payload),place(other)]);
  assert.deepEqual([first.status,second.status].sort(),[201,409]);
  if(second.status===201)payload=other;
  assert.equal((await (await place(payload)).json()).total,230000);
  assert.equal((await call('/api/orders','POST',payload,false,otherBuyer)).status,409);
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
  const code=next.id.slice(0,8).toUpperCase();
  const lookup=(phone,orderCode=code,cookie=buyer)=>call('/api/orders/lookup','POST',{code:orderCode,phone},false,cookie);
  assert.equal((await lookup(payload.phone,code,otherBuyer)).status,404);
  assert.equal((await lookup('0900001000')).status,404);
  const before=await (await lookup('+84900000000')).json();
  assert.equal(before.shippingFee,null);
  assert.equal(before.subtotal,230000);
  assert.equal(before.status,'Mới nhận');
  assert.deepEqual(Object.keys(before).sort(),['code','created','items','shippingFee','status','subtotal']);
  const change=(status,shippingFee)=>call('/api/owner/orders/'+next.id,'PATCH',{status,shippingFee},true);
  assert.equal((await change('Đã xác nhận',-100)).status,400);
  assert.equal((await change('Đã xác nhận',25000)).status,200);
  assert.equal((await change('Đã xác nhận',0)).status,409);
  assert.equal((await change('Đang giao')).status,200);
  const inTransit=await (await lookup(payload.phone)).json();
  assert.equal(inTransit.status,'Đang giao');assert.equal(inTransit.shippingFee+inTransit.subtotal,255000);
  assert.equal((await change('Hoàn tất')).status,200);
  // Older clients may have confirmed an order without entering a fee. Never interpret NULL as free shipping.
  assert.equal((await (await lookup(payload.phone,payload.id.slice(0,8))).json()).shippingFee,null);
  const free={...payload,id:crypto.randomUUID(),items:[{id,grams:250,qty:1,price:80000}]};
  await place(free);
  const freePath='/api/owner/orders/'+free.id;
  assert.equal((await call(freePath,'PATCH',{status:'Đã xác nhận',shippingFee:0},true)).status,200);
  assert.equal((await (await lookup(payload.phone,free.id.slice(0,8))).json()).shippingFee,0);
  let limited;
  for(let n=0;n<31;n++)limited=await lookup('0900001000');
  assert.equal(limited.status,429);
  const photo=await worker.fetch(new Request('https://store.test/api/owner/images',{method:'POST',headers:{'content-type':'image/jpeg','oai-authenticated-user-id':'owner','oai-authenticated-user-email':env.SHOP_OWNER_EMAIL},body:new Uint8Array([255,216,255,224])}),env);
  assert.equal(photo.status,201);
  const {image}=await photo.json();assert.equal((await call(image)).headers.get('content-type'),'image/jpeg');
});
