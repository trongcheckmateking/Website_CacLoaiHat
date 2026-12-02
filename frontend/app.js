import {syncChat} from './features/shop-chat.js';
import {applyPreferences,localize,translate,updatePreference} from './features/preferences.js';
import {setupNavigation,updateNav,updateCartBadge,preferencesView,closeDrawer} from './features/navigation.js';
import {overview,fullCatalog,storeDetails} from './features/storefront.js';
import {cartView} from './features/cart.js';
import {featureClick,featureSubmit,togglePassword} from './features/account-chat.js';
import {money,esc,art} from './features/catalog.js';
import {read,save,cartKey,entries,changeCart,checkout,refresh,api,send} from './features/state.js';
import {defaultSearch, resultsMarkup} from './features/discovery.js';
import {lookupForm, orderReceipt, shippingForm, orderCode} from './features/tracking.js';
import {editor,macadamiaTemplate,setupProductPreview,additionalRow,editedProduct,ownerView} from './features/owner.js';
const $=s=>document.querySelector(s), main=$('#main'), panel=$('#panel'), dialog=$('#dialog');
let checkoutPending=false;
let filters=defaultSearch(), tab='products', mode='', editing=null, selected=null, grams=0, timer;
const msg=t=>{ $('#toast').textContent=translate(t);clearTimeout(timer);timer=setTimeout(()=>$('#toast').textContent='',2600); };
function show(content,view) { mode=view;panel.innerHTML=content;localize(panel);if(!dialog.open)dialog.showModal();dialog.scrollTop=0; }
function err(e) { const friendly=e.name==='QuotaExceededError'?'Bộ nhớ trình duyệt đã đầy. Hãy dùng ảnh nhỏ hơn.':e.message; const el=dialog.open?panel.querySelector('.error'):null;if(el)el.textContent=translate(friendly);else msg(friendly); }
function draw(){
  const s=read(), route=location.hash||'#shop';
  const active=s.products.filter(p=>p.active);
  updateNav(s,route);syncChat(s);
  if(route==='#owner'){
    main.innerHTML=s.isOwner?ownerView(s,tab):'<div class="pad"><h1>Quản lý cửa hàng</h1><button class="btn" data-feature="'+(s.username?'account':'owner-login')+'">'+(s.username?'Tài khoản của bạn':'Đăng nhập chủ cửa hàng')+'</button></div>';
  }else if(route==='#catalog')main.innerHTML=fullCatalog(active,filters);
  else if(route==='#store')main.innerHTML=storeDetails().replace('<h2>','<h1>').replace('</h2>','</h1>');
  else main.innerHTML=overview(active);
  localize(main);
}
function detail(id,weight){
  const s=read(),p=s.products.find(p=>p.id===id&&p.active);
  if(!p){dialog.close();draw();return;}
  selected=id;const v=p.variants.find(v=>v.grams===weight)??p.variants.find(v=>v.stock>0)??p.variants[0];grams=v.grams;
  const inCart=s.cart.find(l=>l.id===id&&l.grams===grams)?.qty??0, available=Math.max(0,v.stock-inCart);
  show('<div class="detailArt">'+art(p)+'</div><h2 id="dialogTitle" translate="no">'+esc(p.name)+'</h2><p translate="no">'+esc(p.description)+'</p><fieldset><legend>Trọng lượng</legend><div class="filters">'+p.variants.map(w=>'<button class="chip" data-weight="'+w.grams+'" aria-pressed="'+(w.grams===grams)+'">'+w.grams+' g</button>').join('')+'</div></fieldset><div class="row"><strong>'+money(v.price)+' / túi</strong><span>'+(v.stock?'Còn '+v.stock+' túi':'Hết hàng')+(inCart?' · '+inCart+' trong giỏ':'')+'</span></div><form id="pick"><label class="field">Số túi<input class="qty" type="number" min="1" max="'+available+'" value="'+(available?1:0)+'" '+(available?'':'disabled')+' required></label><p class="error" role="alert"></p><div class="actions"><button class="btn" '+(available?'':'disabled')+'>Thêm vào giỏ</button><button class="secondary" name="buy" '+(available?'':'disabled')+'>Mua ngay</button></div></form>','product');
}
function cart(){
  const state = read();
  const previous = dialog.open && mode==='cart' ? $('#checkout') : null;
  const draft = previous && previous.dataset.username===state.username ? new FormData(previous) : null;
  show(cartView(state),'cart');
  const form = $('#checkout');
  if (draft && form) {
    for (const [name,value] of draft) form.elements.namedItem(name).value=value;
  }
}
function openEdit(id,template=false){
  const current=read().products.find(p=>p.id===id);
  editing=current?structuredClone(current):null;
  show(editor(current??(template?macadamiaTemplate():null)),'edit');
  setupProductPreview($('#editor'),current);
}
function resumeCheckout(){
  if(!checkoutPending || !read().username)return false;
  checkoutPending=false;cart();return true;
}
const featureContext={resumeCheckout,show,open:()=>dialog.open,close:()=>dialog.close(),refresh:reload,msg};
document.addEventListener('click',async e=>{
 const b=e.target.closest('button');if(!b)return;
 try{
  if(b.classList.contains('passwordEye')){togglePassword(b);return;}
  if(b.id==='preferencesBtn'){show(preferencesView(),'preferences');return;}
  if(b.id==='checkoutLogin'){checkoutPending=true;await featureClick('customer-login',featureContext);return;}
  if(b.dataset.feature){await featureClick(b.dataset.feature,featureContext);return;}
  if(b.id==='backHome'){dialog.close();location.hash='shop';return;}
  if(b.id==='close'||b.id==='continue'){dialog.close();if(b.id==='continue')location.hash='catalog';return;}
  if(b.id==='cartBtn'){cart();return;}
  if(b.hasAttribute('data-filter')){filters.type=b.dataset.filter;draw();$('#catalog').scrollIntoView({block:'nearest'});return;}
  if(b.id==='clearSearch'){filters=defaultSearch();draw();return;}
  if(b.id==='trackBtn'||b.id==='anotherLookup'||b.dataset.lookup){
    if(!read().username)return;
    show(lookupForm(b.dataset.lookup||''),'lookup');return;
  }
  if(b.dataset.product){detail(b.dataset.product,Number(b.dataset.grams));return;}
  if(b.dataset.weight){detail(selected,Number(b.dataset.weight));return;}
  if(b.dataset.tab){tab=b.dataset.tab;await reload();return;}
  if(b.id==='fromSample'){openEdit(null,true);return;}
  if(b.id==='newProduct'||b.dataset.edit){openEdit(b.dataset.edit??null);return;}
  if(b.id==='moreVariant'){$('#variants').insertAdjacentHTML('beforeend',additionalRow());localize($('#variants'));b.form.dispatchEvent(new Event('input'));return;}
  if(b.hasAttribute('data-remove-variant')){const form=b.form;b.closest('.variant').remove();form.dispatchEvent(new Event('input'));return;}
  if(b.dataset.order){
    if(b.dataset.status==='Đã xác nhận'){
      const order=read().orders.find(o=>o.id===b.dataset.order);
      if(order)show(shippingForm(order),'shipping');
      return;
    }
    if(b.dataset.status==='Đã hủy' && !window.confirm(translate('Hủy đơn này và hoàn lại số túi vào kho?')))return;
    b.disabled=true;
    try{await api('/api/owner/orders/'+b.dataset.order,send('PATCH',{status:b.dataset.status}));}
    finally{await reload();}
    return;
  }
  if(b.id==='viewOrders'){dialog.close();tab='orders';location.hash='owner';draw();return;}
  const key=b.dataset.line ?? b.dataset.remove ?? b.dataset.accept;
  if(key!==undefined){
   if ($('#checkout')?.dataset.busy) return;
   const state=read();
   const line=entries(state).find(item=>item.id+':'+item.grams===key);
   if (!line) { cart(); return; }
   let qty;
   if (b.hasAttribute('data-remove')) qty=0;
   else if (b.hasAttribute('data-accept')) {
     qty=Number(b.dataset.qty);
     if (!line.p?.active || line.v?.price!==Number(b.dataset.price) ||
         qty!==Math.min(line.qty,line.v.stock)) { cart(); return; }
   } else {
     if (!line.valid) { cart(); return; }
     qty=line.qty+Number(b.dataset.delta);
   }
   changeCart(state,line.id,line.grams,qty);
   save(state);updateCartBadge(state.cart);cart();
  }
 }catch(error){err(error);}
});
document.addEventListener('submit',async e=>{
 e.preventDefault();const f=e.target;
 try{
  if(f.dataset.featureForm){await featureSubmit(f,featureContext);return;}
  if(f.id==='pick'){
   const s=read(),qty=Number(f.querySelector('input').value),old=s.cart.find(l=>l.id===selected&&l.grams===grams);
   changeCart(s,selected,grams,qty+(old?.qty??0));save(s);updateCartBadge(s.cart);
   if(e.submitter?.name==='buy')cart();else{dialog.close();msg('Đã thêm '+qty+' túi vào giỏ.');}
  }else if(f.id==='checkout'){
   if(f.dataset.busy)return;
   f.dataset.busy='1'; f.querySelector('button.btn').disabled=true;
   const order=await checkout(f);
   draw();
   show('<h2 id="dialogTitle">Đã nhận đơn hàng</h2><p>Mã đơn <strong>'+orderCode(order.id)+'</strong></p><p>Tiền hàng '+money(order.total)+'. Cửa hàng sẽ liên hệ để xác nhận phí giao.</p><p>Lưu mã để tra cứu bằng số điện thoại đã đặt.</p><button class="btn" data-lookup="'+orderCode(order.id)+'">Tra cứu đơn này</button> <button class="secondary" id="backHome">Trở về trang chủ</button>','success');
   await reload();
  }else if(f.id==='lookupOrder'){
   f.querySelector('.btn').disabled=true;
   const receipt=await api('/api/orders/lookup',send('POST',Object.fromEntries(new FormData(f))));
   if(f.isConnected && dialog.open)show(orderReceipt(receipt),'receipt');
  }else if(f.id==='confirmShipping'){
   f.querySelector('.btn').disabled=true;
   await api('/api/owner/orders/'+f.dataset.id,send('PATCH',{status:'Đã xác nhận',shippingFee:Number(f.elements.shippingFee.value)}));
   dialog.close();await reload();msg('Đã xác nhận đơn và ghi phí giao.');
  }else if(f.id==='editor'){
   f.querySelector('button.btn').disabled=true;
   const product=await editedProduct(f,editing);
   await api('/api/owner/products/'+product.id,send('PUT',product));
   dialog.close();await reload();msg('Đã lưu sản phẩm.');
  }
 }catch(error){
   if(error.status===401 && (f.id==='checkout'||f.id==='lookupOrder')){
     await reload();checkoutPending=f.id==='checkout';await featureClick('customer-login',featureContext);
   }
   if(error.status===409 && f.id==='checkout'){await reload();cart();}
   err(error);
 }finally{delete f.dataset.busy;const btn=f.querySelector('button.btn');if(btn&&f.isConnected)btn.disabled=false;}

});
function updateResults(){
  const target=$('#catalogResults');
  if(target){target.innerHTML=resultsMarkup(read().products,filters);localize(target);}
}
document.addEventListener('input',event=>{
  const el=event.target;
  if(el.id==='searchNuts'){filters.query=el.value;updateResults();}
  if(el.name==='shippingFee'){
    $('#codPreview').textContent=el.value!=='' && el.validity.valid
      ? money(Number(el.form.dataset.subtotal)+Number(el.value)):'—';
  }
});
document.addEventListener('change',event=>{
  const el=event.target;
  if(el.id==='language'||el.id==='theme'){
    updatePreference(el.id,el.value);applyPreferences();
    if(el.id==='language'){draw();localize(document.body);localize(document.head);}
    return;
  }
  if(el.id==='searchWeight')filters.grams=el.value;
  else if(el.id==='sortNuts')filters.sort=el.value;
  else if(el.id==='availableOnly')filters.inStock=el.checked;
  else return;
  updateResults();
});
async function reload(){
  await refresh(location.hash==='#owner');draw();
}
async function navigate(){
  if(dialog.open)dialog.close();
  closeDrawer();window.scrollTo(0,0);
  try{await reload();}
  catch(error){main.innerHTML='<div class="pad"><p>Chưa tải được cửa hàng.</p><button id="retry" class="btn">Thử lại</button></div>';localize(main);$('#retry').onclick=navigate;}
}
if(new URLSearchParams(location.search).get('view')==='owner')history.replaceState(null,'','#owner');
window.addEventListener('hashchange',navigate);
window.addEventListener('storage',event=>{
  if(event.key==='hatmoc.preferences.v1'||event.key===null){
    const previousLanguage=document.documentElement.lang;
    applyPreferences();
    if(previousLanguage!==document.documentElement.lang){
      draw();localize(document.body);localize(document.head);
      if(dialog.open&&mode==='cart')cart();
    }
    if(dialog.open&&mode==='preferences')show(preferencesView(),mode);
  }
  if(event.key===cartKey||event.key===null){
    updateCartBadge(read().cart);
    if(dialog.open&&mode==='cart')cart();
  }
});
dialog.addEventListener('close',()=>{if(!dialog.open)checkoutPending=false;});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!dialog.open)reload().catch(err);});
setInterval(()=>{if(!document.hidden&&!dialog.open&&location.hash==='#owner')reload().catch(err);},30000);
applyPreferences();setupNavigation();localize(document.body);localize(document.head);navigate();
