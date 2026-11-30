import test from 'node:test';
import assert from 'node:assert/strict';
import {openLocalDatabase} from './local-db.mjs';
import worker from '../dist/server/index.js';

test('registration, guest boundaries, invitation, recovery, session invalidation and AI providers',async t=>{
  const db=openLocalDatabase(':memory:');t.after(()=>db.close());
  const env={DB:db,SHOP_OWNER_EMAIL:'platform@example.test',SHOP_CHAT_WRAP_KEY:btoa('k'.repeat(32))};
  const platform={'oai-authenticated-user-id':'platform-owner','oai-authenticated-user-email':env.SHOP_OWNER_EMAIL};
  const pw='abcdefghi',nextPassword='12345678🌰';
  const call=(path,body,headers={},method=body===undefined?'GET':'POST')=>worker.fetch(new Request('https://test.example'+path,{
    method,headers:{'Content-Type':'application/json',...headers},body:body===undefined?undefined:JSON.stringify(body)}),env);
  const cookie=response=>({Cookie:response.headers.get('set-cookie').split(';')[0]});
  // The lower bound counts Unicode code points. bcrypt also has a 72-byte ceiling.
  for(const invalid of ['12345678','1234567🌰','🌰'.repeat(19)]){
    assert.equal((await call('/api/account/register',{username:'bob',password:invalid})).status,400);
  }
  const registration=await call('/api/account/register',{username:'Buyer',password:pw,isOwner:true});
  assert.equal(registration.status,200);
  assert.match(registration.headers.get('set-cookie'),/HttpOnly; Secure; SameSite=Lax/);
  const buyer=cookie(registration), {recovery}=await registration.json();
  assert.equal((await call('/api/owner/orders',undefined,buyer)).status,403);
  assert.equal((await call('/api/account/login',{username:'buyer',password:'wrong'})).status,401);
  const deniedOwner=await call('/api/account/login',{username:'buyer',password:pw,portal:'owner'});
  assert.equal(deniedOwner.status,403);
  assert.equal(deniedOwner.headers.get('set-cookie'),null);
  const previous=cookie(await call('/api/account/login',{username:'buyer',password:pw}));
  const recipientReg=await call('/api/account/register',{username:'shopowner',password:pw});
  const recipient=cookie(recipientReg);
  const secondOwnerSession=cookie(await call('/api/account/login',{username:'shopowner',password:pw}));
  const invitation=(await (await call('/api/owner/invite',{username:'shopowner'},platform)).json()).invitation;
  assert.equal((await call('/api/account/claim',{invitation},buyer)).status,409);
  assert.equal((await call('/api/account/claim',{invitation},recipient)).status,200);
  assert.equal((await call('/api/account/claim',{invitation},recipient)).status,409);
  assert.equal((await call('/api/owner/orders',undefined,platform)).status,403);
  assert.equal((await call('/api/owner/orders',undefined,secondOwnerSession)).status,403);
  assert.equal((await call('/api/owner/orders',undefined,recipient)).status,200);
  assert.equal((await call('/api/account/login',{username:'shopowner',password:pw,portal:'owner'})).status,200);
  const cross=await call('/api/owner/chat-settings',{disable:true},{...recipient,Origin:'https://other.example'});
  assert.equal(cross.status,403);

  const id=crypto.randomUUID();
  const product={name:'Mắc ca rang',type:'Mắc ca',description:'Hạt rang',active:true,variants:[{grams:500,price:150000,stock:3}]};
  await call('/api/owner/products/'+id,product,recipient,'PUT');
  await call('/api/owner/products/'+crypto.randomUUID(),{...product,name:'Hidden product',active:false},recipient,'PUT');
  await call('/api/orders',{id:crypto.randomUUID(),recipient:'Private Buyer',address:'Private address',phone:'0900000000',
    items:[{id,grams:500,qty:2,price:150000}]},buyer);
  assert.equal((await (await call('/api/account/orders',undefined,buyer)).json()).length,1);
  assert.equal((await (await call('/api/account/orders',undefined,recipient)).json()).length,0);
  assert.equal((await call('/api/account/orders')).status,401);
  const change=await call('/api/account/recover',{username:'buyer',password:nextPassword,recovery});
  assert.equal(change.status,200);
  assert.equal((await call('/api/account/orders',undefined,previous)).status,401);
  assert.equal((await call('/api/account/recover',{username:'buyer',password:pw,recovery})).status,401);
  assert.equal((await call('/api/account/login',{username:'buyer',password:pw})).status,401);
  const recovered=cookie(await call('/api/account/login',{username:'buyer',password:nextPassword}));
  const changed=await call('/api/account/password',{currentPassword:nextPassword,password:pw},recovered);
  assert.equal(changed.status,200);
  assert.equal((await call('/api/account/orders',undefined,recovered)).status,401);
  await call('/api/account/logout',{},cookie(changed));
  assert.equal((await call('/api/account/orders',undefined,cookie(changed))).status,401);

  const messages=[{role:'user',content:'Mắc ca 500 g còn mấy túi?'}];
  const ask=async(content,options={},headers={})=>(await call('/api/chat',{messages:[{role:'user',content}],...options},headers)).json();
  const guestGuide=await ask(messages[0].content,{provider:null});
  assert.equal(guestGuide.mode,'guide');
  assert.match(guestGuide.answer,/500 g · 150.000 ₫ · còn 1 túi/);
  assert.doesNotMatch(guestGuide.answer,/Hidden product|Private Buyer/);
  assert.match((await ask('Đặt hàng thế nào?',{},buyer)).answer,/đăng nhập/);
  assert.match((await ask('How much is delivery?',{language:'en'})).answer,/cash on delivery/);

  assert.equal((await call('/api/owner/chat-settings',{provider:'groq',key:'dummy'})).status,403);
  const upstream=[];
  t.mock.method(globalThis,'fetch',async (url,options)=>{
    const payload=JSON.parse(options.body);
    upstream.push({url,payload,auth:options.headers.Authorization});
    if(payload.messages.at(-1).content==='Phí giao khi AI tạm lỗi?')return new Response('',{status:503});
    if(options.headers.Authorization==='Bearer rejected')return new Response('',{status:401});
    return Response.json({choices:[{message:{content:'Còn 1 túi.'}}]});
  });
  for(const provider of ['groq','gemini']){
    const key='local-test-'+provider;
    assert.equal((await call('/api/owner/chat-settings',{provider,key},recipient)).status,200);
    const stored=db.prepare('SELECT * FROM chat_settings').first();
    assert.ok(!JSON.stringify(stored).includes(key));
    assert.equal((await (await call('/api/chat',{messages})).json()).answer,'Còn 1 túi.');
    const last=upstream.at(-1);
    assert.equal(last.auth,'Bearer '+key);
    assert.equal(new URL(last.url).hostname,provider==='groq'?'api.groq.com':'generativelanguage.googleapis.com');
    assert.match(last.payload.messages[0].content,/150000,1/);
    assert.doesNotMatch(last.payload.messages[0].content,/Hidden product|Private Buyer|0900000000/);
    assert.match(last.payload.messages[0].content,/Khách mua hàng/);
    if(provider==='groq'){
      const sent=upstream.length;
      assert.equal((await ask('Đặt hàng thế nào?',{provider:null})).mode,'guide');
      assert.equal(upstream.length,sent);
      assert.equal((await ask('Phí giao khi AI tạm lỗi?',{provider})).mode,'guide');
    }
    assert.equal((await call('/api/owner/chat-settings',{provider,key:'rejected'},recipient)).status,502);
    assert.equal((await call('/api/chat',{messages:[{role:'system',content:'bad'}]})).status,400);
  }
  db.prepare('UPDATE products SET active=0').run();
  assert.equal((await ask('How do I order?',{language:'en',provider:'gemini'})).mode,'ai');
  assert.match(upstream.at(-1).payload.messages[0].content,/Trả lời bằng tiếng Anh/);
  assert.match(upstream.at(-1).payload.messages[0].content,/\[\]$/);
  assert.equal((await call('/api/owner/chat-settings',{disable:true},recipient)).status,200);
  assert.match((await ask(messages[0].content)).answer,/chưa tìm thấy/);
});
