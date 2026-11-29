import {english} from './english.js';

const key='hatmoc.preferences.v1';
let current={language:'vi',theme:'light'};
const originalText=new WeakMap();
const originalAttributes=new WeakMap();

export const language=()=>current.language;
export const locale=()=>language()==='en'?'en-GB':'vi-VN';
export const theme=()=>current.theme;
function saved(){
  try{return JSON.parse(localStorage.getItem(key))||{};}catch{return {};}
}
export function applyPreferences(){
  const prefs=saved();
  current={language:prefs.language==='en'?'en':'vi',theme:prefs.theme==='dark'?'dark':'light'};
  document.documentElement.lang=language();
  document.documentElement.dataset.theme=theme();
  document.querySelector('meta[name="theme-color"]').content=theme()==='dark'?'#16231e':'#faf9f4';
}
export function updatePreference(field,value){
  const allowed={language:['vi','en'],theme:['light','dark']};
  if(allowed[field]?.includes(value))localStorage.setItem(key,JSON.stringify({...saved(),[field]:value}));
}
const rules=[
  [/^(\d+) sản phẩm$/,(_,n)=>n+(n==='1'?' product':' products')],
  [/^Đã thêm (\d+) túi vào giỏ\.$/,(_,n)=>'Added '+n+(n==='1'?' bag':' bags')+' to your cart.'],
  [/^Còn (\d+) túi( · (\d+) trong giỏ)?$/,(_,n,part,qty)=>n+' in stock'+(qty?' · '+qty+' in cart':'')],
  [/^Hết hàng · (\d+) trong giỏ$/,'Sold out · $1 in cart'],
  [/^(.*₫) \/ túi$/,'$1 / bag'],
  [/^Đặt lúc (.+)$/,'Placed on $1'],
  [/^(Đơn|Xác nhận đơn) ([A-F0-9]{8})$/,(_,label,code)=>(label==='Đơn'?'Order ':'Confirm order ')+code],
  [/^(Sản phẩm|Đơn hàng) \((\d+)\)$/,(_,label,n)=>(label==='Sản phẩm'?'Products':'Orders')+' ('+n+')'],
  [/^(\d+ g × \d+) túi$/,'$1 bags'],
  [/^(\d+ g · .*)$/,value=>value.replaceAll('túi','bags').replace('Đang ẩn','Hidden')],
  [/^Tiền hàng (.+)\. Cửa hàng sẽ liên hệ để xác nhận phí giao\.$/,'Subtotal $1. We will call to confirm the delivery fee.'],
  [/^Tiền hàng (.+) · Chưa chốt phí giao$/,'Subtotal $1 · Delivery fee pending'],
  [/^Tiền hàng (.+) · Phí giao (.+)$/,'Subtotal $1 · Delivery $2'],
  [/^([A-F0-9]{8}) · (.+)$/,(_,code,status)=>code+' · '+(english[status]??status)],
  [/^Đang dùng (Groq|Gemini)\.$/,'Connected to $1.'],
  [/^Tin nhắn gửi tới (Groq|Gemini) để tư vấn theo danh mục cửa hàng\. Dùng mục Tra đơn cho thông tin đơn hàng\.$/,'Your messages go to $1 for answers about our products. Use order tracking for order details.'],
  [/^Gửi riêng cho (.+)\. Mã có hiệu lực 30 phút và chỉ dành cho tài khoản này\.$/,'Send privately to $1. This code is valid for 30 minutes and only works for this account.']
];
export function translate(source){
  if(language()!=='en')return source;
  const key=source.trim();
  let value=Object.hasOwn(english,key)?english[key]:undefined;
  if(value===undefined){
    const match=rules.find(([re])=>re.test(key));
    if(!match)return source;
    value=key.replace(match[0],match[1]);
  }
  return source.replace(key,()=>value);
}
// Remember the source for controls that stay mounted across language changes.
// Re-rendered nodes acquire their own source without touching input values.
function translated(source,record){
  const original=record?.rendered===source?record.original:source;
  return {original,rendered:translate(original)};
}
export function localize(root){
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
  while(walker.nextNode()){
    const node=walker.currentNode;
    if(!node.data.trim() || node.parentElement.closest('[translate=no],textarea,script,style'))continue;
    const record=translated(node.data,originalText.get(node));
    if(node.data!==record.rendered)node.data=record.rendered;
    originalText.set(node,record);
  }
  for(const el of root.querySelectorAll('[aria-label],[title],[placeholder]')){
    if(el.closest('[translate=no]'))continue;
    const records=originalAttributes.get(el)??{};
    for(const name of ['aria-label','title','placeholder']){
      if(!el.hasAttribute(name))continue;
      records[name]=translated(el.getAttribute(name),records[name]);
      el.setAttribute(name,records[name].rendered);
    }
    originalAttributes.set(el,records);
  }
}
