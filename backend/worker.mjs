import {catalog, saveProduct} from './catalog.mjs';
import {placeOrder, listOrders, updateStatus} from './orders.mjs';
import {jsonBody, requireValue, ShopError} from './validation.mjs';
import {lookupOrder} from './tracking.mjs';
import {actorOf,accountAction,claimOwner,inviteOwner,limitRequests,clientOf} from './accounts.mjs';
import {configureChat,chatReply} from './chat.mjs';
import {assets} from './assets.mjs';

const json = (data,status=200) => Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
async function serve(request,env) {
  const url=new URL(request.url), path=url.pathname, method=request.method;
  if (['POST','PUT','PATCH'].includes(method)) {
    const origin=request.headers.get('origin');
    requireValue(!origin || origin===url.origin,'Nguồn gửi không hợp lệ.',403);
  }
  const actor=path.startsWith('/api/')?await actorOf(request,env):{};
  const {isOwner}=actor;
  if (path.startsWith('/api/owner/')) requireValue(isOwner,'Chỉ chủ cửa hàng được thao tác.',403);
  if (path==='/api/shop' && method==='GET') {
    const config=await env.DB.prepare('SELECT provider FROM chat_settings WHERE slot=1').first();
    return json({products:await catalog(env.DB,isOwner),isOwner,username:actor.account?.username??null,chatProvider:config?.provider??null});
  }
  if (path.startsWith('/api/account/') && method==='POST'){
    const action=path.slice('/api/account/'.length);
    const data=await jsonBody(request);
    if(action==='claim'){
      await limitRequests(env.DB,'claim',clientOf(request),15,600);
      return json(await claimOwner(env.DB,actor,data));
    }
    const result=await accountAction(env.DB,request,actor,action,data);
    const response=json(result.body);
    response.headers.set('Set-Cookie',result.cookie);
    return response;
  }
  if (path==='/api/owner/invite' && method==='POST'){
    await limitRequests(env.DB,'invite-owner',clientOf(request),10,600);
    return json(await inviteOwner(env.DB,actor,await jsonBody(request)));
  }
  if (path==='/api/owner/chat-settings' && method==='POST'){
    await limitRequests(env.DB,'configure-ai',clientOf(request),12,600);
    return json(await configureChat(env,await jsonBody(request),actor));
  }
  if (path==='/api/chat' && method==='POST')return json(await chatReply(request,env,await jsonBody(request)));
  if (path==='/api/account/orders' && method==='GET'){
    requireValue(actor.account,'Vui lòng đăng nhập.',401);
    return json(await listOrders(env.DB,actor.account.id));
  }
  if (path==='/api/owner/orders' && method==='GET') return json(await listOrders(env.DB));
  if (path==='/api/orders' && method==='POST') return json(await placeOrder(env.DB,await jsonBody(request),actor.account?.id??null),201);
  if (path==='/api/orders/lookup' && method==='POST') {
    const client=request.headers.get('cf-connecting-ip') || request.headers.get('oai-authenticated-user-id') || 'shared';
    return json(await lookupOrder(env.DB,await jsonBody(request),client));
  }
  const product=path.match(/^\/api\/owner\/products\/([a-f0-9-]+)$/);
  if(product && method==='PUT'){await saveProduct(env.DB,product[1],await jsonBody(request));return json({saved:true});}
  const order=path.match(/^\/api\/owner\/orders\/([a-f0-9-]+)$/);
  if(order && method==='PATCH'){
    const {status,shippingFee}=await jsonBody(request);
    await updateStatus(env.DB,order[1],status,shippingFee);
    return json({saved:true});
  }
  if(path==='/api/owner/images' && method==='POST'){
    requireValue(request.headers.get('content-type')==='image/jpeg','Chọn ảnh JPEG.',415);
    const bytes=new Uint8Array(await request.arrayBuffer());
    requireValue(bytes.length>3 && bytes.length<=600000 && bytes[0]===255 && bytes[1]===216 && bytes[2]===255,'Ảnh JPEG không hợp lệ hoặc quá lớn.');
    const key=crypto.randomUUID()+'.jpg';
    await env.BUCKET.put(key,bytes);
    return json({image:'/images/'+key},201);
  }
  const image=path.match(/^\/images\/([a-f0-9-]{36}\.jpg)$/);
  if(image && method==='GET'){
    const object=await env.BUCKET.get(image[1]); if(object)return new Response(object.body,{headers:{'Content-Type':'image/jpeg','Cache-Control':'public,max-age=86400','X-Content-Type-Options':'nosniff'}});
  }
  const asset=assets[path==='/'?'/index.html':path];
  if(method==='GET' && Array.isArray(asset)) return new Response(asset[1],{headers:{'Content-Type':asset[0]+'; charset=utf-8','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; form-action 'self'; object-src 'none'; base-uri 'none'" }});
  throw new ShopError(404,'Không tìm thấy.');
}
export default {async fetch(request,env) {
  try { return await serve(request,env); }
  catch(error) {
    if (error instanceof ShopError) return json({message:error.message},error.status);
    const detail = [error.message,error.cause?.message].join(' ');
    if (/cart_changed/.test(detail)) return json({message:'Giá hoặc số túi còn lại đã đổi. Kiểm tra giỏ rồi đặt lại.'},409);
    if (/CHECK constraint failed|UNIQUE constraint failed/.test(detail)) return json({message:'Dữ liệu đã thay đổi. Tải lại trước khi tiếp tục.'},409);
    console.error('shop_request_failed',request.method,new URL(request.url).pathname);
    return json({message:'Cửa hàng tạm thời chưa xử lý được. Vui lòng thử lại.'},503);
  }
}};

