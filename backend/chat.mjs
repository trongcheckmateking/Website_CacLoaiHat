import {guideAnswer,shopInstructions} from './store-guide.mjs';
import {ShopError,requireValue,textField} from './validation.mjs';
import {limitRequests,clientOf,ownershipGuard} from './accounts.mjs';

const gateways=new Map([
  ['groq',{url:'https://api.groq.com/openai/v1/chat/completions',model:'openai/gpt-oss-20b'}],
  ['gemini',{url:'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',model:'gemini-3.1-flash-lite'}]
]);
const base64=bytes=>btoa(String.fromCharCode(...bytes));
const bytes64=str=>Uint8Array.from(atob(str),ch=>ch.charCodeAt(0));
async function wrappingKey(env){
  requireValue(env.SHOP_CHAT_WRAP_KEY,'Chưa cấu hình khóa mã hóa tại máy chủ.',503);
  return crypto.subtle.importKey('raw',bytes64(env.SHOP_CHAT_WRAP_KEY),'AES-GCM',false,['encrypt','decrypt']);
}
async function completion(provider,key,messages){
  const gateway=gateways.get(provider);
  requireValue(gateway,'Chọn Groq hoặc Gemini.');
  let response;
  try {
    response=await fetch(gateway.url,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+key},
      redirect:'error',signal:AbortSignal.timeout(20000),body:JSON.stringify({model:gateway.model,messages,
        ...(provider==='groq'?{max_completion_tokens:750,reasoning_effort:'low'}:{max_tokens:750})})});
    if(response.ok){
      const body=await response.json();
      const answer=body.choices?.[0]?.message?.content;
      if(typeof answer==='string' && answer.trim())return answer.trim().slice(0,4000);
    }
  }catch{throw new ShopError(503,'Chưa kết nối được nhà cung cấp AI. Vui lòng thử lại.');}
  if(response.status===429)throw new ShopError(429,'Nhà cung cấp AI đang giới hạn lượt gọi hoặc tài khoản đã hết hạn mức.');
  throw new ShopError(502,'Nhà cung cấp AI chưa trả lời được. Chủ cửa hàng cần kiểm tra khóa và quyền dùng mô hình.');
}
export async function configureChat(env,data,actor){
  const commit=stmt=>env.DB.batch([ownershipGuard(env.DB,actor),env.DB.prepare('DELETE FROM edit_guards'),stmt]);
  if(data.disable===true){await commit(env.DB.prepare('DELETE FROM chat_settings'));return {enabled:false};}
  const provider=data.provider;
  requireValue(gateways.has(provider),'Chọn nhà cung cấp hợp lệ.');
  const key=textField(data.key,512,'API key');
  requireValue(!/\s/.test(key),'API key không hợp lệ.');
  const wrap=await wrappingKey(env);
  // Activate only after this specific provider accepts a probe. A failed replacement leaves the old config intact.
  await completion(provider,key,[{role:'user',content:'Reply OK.'}]);
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:new TextEncoder().encode(provider)},wrap,new TextEncoder().encode(key));
  await commit(env.DB.prepare(`INSERT INTO chat_settings VALUES(1,?,?,?) ON CONFLICT(slot) DO UPDATE SET
    provider=excluded.provider,encrypted_key=excluded.encrypted_key,iv=excluded.iv`).bind(provider,base64(new Uint8Array(cipher)),base64(iv)));
  return {enabled:true,provider};
}
export async function chatReply(req,env,data){
  const history=data.messages;
  requireValue(Array.isArray(history) && history.length>=1 && history.length<=7 && history.length%2===1,'Hội thoại không hợp lệ.');
  const messages=history.map((m,i)=>{
    const role=i%2?'assistant':'user';
    requireValue(m?.role===role,'Vai trò tin nhắn không hợp lệ.');
    return {role,content:textField(m.content,role==='user'?600:1800,'tin nhắn')};
  });
  await limitRequests(env.DB,'chat-client',clientOf(req),12,600);
  const settings=await env.DB.prepare('SELECT * FROM chat_settings WHERE slot=1').first();
  const language=data.language==='en'?'en':'vi';
  // A page displaying the built-in guide must not send its messages to a newly connected provider.
  const useProvider=settings && (data.provider===undefined||data.provider===settings.provider);
  if(useProvider)await limitRequests(env.DB,'chat-shop','all',200,86400);
  const {results}=await env.DB.prepare(`SELECT p.name,p.type,p.description,v.grams,v.price,v.stock FROM products p
    JOIN variants v ON p.id=v.product_id WHERE p.active=1 ORDER BY p.name,p.id,v.grams LIMIT 80`).all();
  const guide=()=>({answer:guideAnswer(messages.at(-1).content,language,results),mode:'guide'});
  if(!useProvider)return guide();
  const products=results.map(r=>[r.name,r.grams,r.price,r.stock,r.description.slice(0,120)]);
  const prompt=shopInstructions(language)+'\nDanh mục (tối đa 80 quy cách): '+JSON.stringify(products);
  const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes64(settings.iv),additionalData:new TextEncoder().encode(settings.provider)},await wrappingKey(env),bytes64(settings.encrypted_key));
  try{
    const answer=await completion(settings.provider,new TextDecoder().decode(raw),[{role:'system',content:prompt},...messages]);
    return {answer,mode:'ai'};
  }catch(error){
    if(error instanceof ShopError && [429,502,503].includes(error.status))return guide();
    throw error;
  }
}
