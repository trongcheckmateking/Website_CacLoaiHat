export const cartKey='hatmoc.cart.v2';
const requestKey='hatmoc.checkout.v2';
let shop={products:[],orders:[],isOwner:false};

export async function api(path,options) {
  const response=await fetch(path,{cache:'no-store',...options});
  const body=await response.json();
  if(!response.ok) throw Object.assign(new Error(body.message||'Thao tác chưa hoàn tất.'),{status:response.status});
  return body;
}
export const send=(method,body)=>({method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
export async function refresh(includeOrders=false) {
  const fresh=await api('/api/shop');
  const orders=fresh.isOwner && includeOrders ? await api('/api/owner/orders') : [];
  shop={...fresh,orders};
}
export function read(){
  let cart=[];
  try{const value=JSON.parse(localStorage.getItem(cartKey));if(Array.isArray(value)) cart=value;}catch{}
  return {...shop,cart};
}
export function save(state){localStorage.setItem(cartKey,JSON.stringify(state.cart));}
export function entries(state) {
  return state.cart.map(line=>{
    const p=state.products.find(p=>p.id===line.id);
    const v=p?.variants.find(v=>v.grams===line.grams);
    return {...line,p,v,valid:Boolean(p?.active && v && v.stock>=line.qty && v.price===line.price)};
  });
}
export function changeCart(state,id,grams,qty){
  const p=state.products.find(p=>p.id===id);
  const v=p?.variants.find(v=>v.grams===grams);
  if(!Number.isInteger(qty) || qty<0 || (qty>0 && (!p?.active || !v || qty>v.stock))) throw Error('Số túi vượt quá lượng còn bán.');
  const index = state.cart.findIndex(line=>line.id===id && line.grams===grams);
  if (!qty) {
    if (index>=0) state.cart.splice(index,1);
    return;
  }
  const line = {id,grams,qty,price:v.price,name:p.name};
  if (index<0) state.cart.push(line);
  else state.cart[index]=line;
}
export async function checkout(form){
  const state=read();
  const items=state.cart.map(({id,grams,qty,price})=>({id,grams,qty,price}));
  const payload={...Object.fromEntries(new FormData(form)),items};
  // Keep the same ID for a retry with identical details without storing the recipient locally.
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([state.username,payload])));
  const key=Array.from(new Uint8Array(digest)).join(',');
  const previous=JSON.parse(sessionStorage.getItem(requestKey)||'null');
  const id=previous?.key===key?previous.id:crypto.randomUUID();
  sessionStorage.setItem(requestKey,JSON.stringify({key,id}));
  const order=await api('/api/orders',send('POST',{...payload,id}));
  save({...state,cart:[]});
  sessionStorage.removeItem(requestKey);
  return order;
}
