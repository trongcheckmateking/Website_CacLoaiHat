import {money,esc,art,samples} from './features/catalog.js';
import {read,save,entries,changeCart,checkout,refresh,api,send} from './features/state.js';
import {editor,additionalRow,editedProduct,ownerView} from './features/owner.js';
const $=s=>document.querySelector(s), main=$('#main'), panel=$('#panel'), dialog=$('#dialog');
let filter='', tab='products', mode='', editing=null, selected=null, grams=0, timer;
const msg=t=>{ $('#toast').textContent=t;clearTimeout(timer);timer=setTimeout(()=>$('#toast').textContent='',2600); };
function show(content,view) { mode=view;panel.innerHTML=content;if(!dialog.open)dialog.showModal();dialog.scrollTop=0; }
function err(e) { const friendly=e.name==='QuotaExceededError'?'Bộ nhớ trình duyệt đã đầy. Hãy dùng ảnh nhỏ hơn.':e.message; const el=dialog.open?panel.querySelector('.error'):null;if(el)el.textContent=friendly;else msg(friendly); }
function draw(){
  const s=read(),owner=location.hash==='#owner', active=s.products.filter(p=>p.active);
  const totalQty=s.cart.reduce((n,l)=>n+l.qty,0);
  $('#count').textContent=totalQty;
  $('#floatingCart').hidden=owner||!totalQty;
  $('#floatingCart').textContent='Xem giỏ hàng · '+totalQty+' túi';
  $('#shopLink').setAttribute('aria-current',owner?'false':'page');$('#ownerLink').setAttribute('aria-current',owner?'page':'false');
  if(owner){
    main.innerHTML=s.isOwner?ownerView(s,tab):'<div class="pad"><h2>Đăng nhập chủ cửa hàng</h2><p>Dùng tài khoản ChatGPT được chỉ định để đăng sản phẩm và xử lý đơn.</p><a class="btn" target="_top" href="/signin-with-chatgpt?return_to=%2F%3Fview%3Downer">Đăng nhập</a></div>';
    return;
  }
  const types=[...new Set(active.map(p=>p.type))];if(!types.includes(filter))filter='';
  const cards=active.filter(p=>!filter||p.type===filter).map(p=>'<article class="card"><button class="artBtn" aria-label="Xem '+esc(p.name)+'" data-product="'+p.id+'">'+art(p)+'</button><h3>'+esc(p.name)+'</h3><p>'+esc(p.description)+'</p><div class="row"><span class="price">Từ '+money(Math.min(...p.variants.map(v=>v.price)))+'</span><button class="secondary" data-product="'+p.id+'">'+(p.variants.some(v=>v.stock)?'Chọn túi':'Xem · hết hàng')+'</button></div></article>').join('');
  main.innerHTML='<section class="hero"><div class="heroText"><h1>Cửa hàng hạt</h1><p>Chọn loại hạt, trọng lượng và số túi theo ý bạn.</p><a href="#catalog">Xem sản phẩm</a></div><div class="heroArt">'+art(samples[0])+'</div></section><section id="catalog"><div class="sectionHead"><h2>Các loại hạt</h2><div class="filters">'+['',...types].map(f=>'<button class="chip" data-filter="'+esc(f)+'" aria-pressed="'+(filter===f)+'">'+esc(f||'Tất cả')+'</button>').join('')+'</div></div><div class="grid">'+cards+'</div>'+(active.length?'':'<p>Cửa hàng đang cập nhật danh mục. Vui lòng ghé lại sau.</p>')+'</section>';
}
function detail(id,weight){
  const s=read(),p=s.products.find(p=>p.id===id&&p.active);
  if(!p){dialog.close();draw();return;}
  selected=id;const v=p.variants.find(v=>v.grams===weight)??p.variants.find(v=>v.stock>0)??p.variants[0];grams=v.grams;
  const inCart=s.cart.find(l=>l.id===id&&l.grams===grams)?.qty??0, available=Math.max(0,v.stock-inCart);
  show('<div class="detailArt">'+art(p)+'</div><h2 id="dialogTitle">'+esc(p.name)+'</h2><p>'+esc(p.description)+'</p><fieldset><legend>Trọng lượng</legend><div class="filters">'+p.variants.map(w=>'<button class="chip" data-weight="'+w.grams+'" aria-pressed="'+(w.grams===grams)+'">'+w.grams+' g</button>').join('')+'</div></fieldset><div class="row"><strong>'+money(v.price)+' / túi</strong><span>'+(v.stock?'Còn '+v.stock+' túi':'Hết hàng')+(inCart?' · '+inCart+' trong giỏ':'')+'</span></div><form id="pick"><label class="field">Số túi<input class="qty" type="number" min="1" max="'+available+'" value="'+(available?1:0)+'" '+(available?'':'disabled')+' required></label><p class="error" role="alert"></p><div class="actions"><button class="btn" '+(available?'':'disabled')+'>Thêm vào giỏ</button><button class="secondary" name="buy" '+(available?'':'disabled')+'>Mua ngay</button></div></form>','product');
}
function cart(){
  const lines=entries(read()),total=lines.reduce((n,l)=>n+l.price*l.qty,0);
  show('<h2 id="dialogTitle">Giỏ hàng</h2>'+(lines.length?lines.map((l,i)=>'<div class="rule"><strong>'+esc(l.p?.name??l.name)+' · '+l.grams+' g</strong><div class="row"><span>'+money(l.price)+' / túi</span><div class="actions"><button class="chip" data-delta="-1" data-line="'+i+'" aria-label="Giảm số túi">−</button>'+l.qty+'<button class="chip" data-delta="1" data-line="'+i+'" aria-label="Tăng số túi" '+(l.p?.active && l.qty<l.v?.stock?'':'disabled')+'>+</button><button class="link" data-remove="'+i+'">Xóa</button></div></div>'+(!l.valid?'<p class="error">Giá hoặc tồn đã đổi. Xóa dòng này rồi chọn lại sản phẩm.</p>':'')+'</div>').join('')+'<div class="row rule"><b>Tạm tính tiền hàng</b><b>'+money(total)+'</b></div><p class="muted">Thanh toán khi nhận hàng. Cửa hàng sẽ gọi báo phí giao để bạn xác nhận trước khi gửi.</p><form id="checkout"><label class="field">Tên người nhận<input name="recipient" autocomplete="name" required maxlength="80"></label><label class="field">Điện thoại<input name="phone" type="tel" autocomplete="tel" required maxlength="20"></label><label class="field">Địa chỉ nhận hàng<textarea name="address" autocomplete="street-address" required maxlength="350"></textarea></label><p class="error" role="alert"></p><button class="btn full" '+(lines.every(l=>l.valid)?'':'disabled')+'>Đặt hàng COD</button></form>':'<p>Giỏ đang trống. Chọn một loại hạt và trọng lượng để thêm túi đầu tiên.</p><button class="btn" id="continue">Xem sản phẩm</button>'),'cart');
}
function openEdit(id,template=false){
  const current=read().products.find(p=>p.id===id);
  editing=current?structuredClone(current):null;
  const draft=template?{...samples[0],active:false,variants:samples[0].variants.map(v=>({...v,stock:0}))}:null;
  show(editor(current??draft),'edit');
}
document.addEventListener('click',async e=>{
 const b=e.target.closest('button');if(!b)return;
 try{
  if(b.id==='close'||b.id==='continue'){dialog.close();if(b.id==='continue')location.hash='catalog';return;}
  if(b.id==='cartBtn'||b.id==='floatingCart'){cart();return;}
  if(b.hasAttribute('data-filter')){filter=b.dataset.filter;draw();$('#catalog').scrollIntoView({block:'nearest'});return;}
  if(b.dataset.product){detail(b.dataset.product);return;}
  if(b.dataset.weight){detail(selected,Number(b.dataset.weight));return;}
  if(b.dataset.tab){tab=b.dataset.tab;await reload();return;}
  if(b.id==='fromSample'){openEdit(null,true);return;}
  if(b.id==='newProduct'||b.dataset.edit){openEdit(b.dataset.edit??null);return;}
  if(b.id==='moreVariant'){$('#variants').insertAdjacentHTML('beforeend',additionalRow());return;}
  if(b.hasAttribute('data-remove-variant')){b.closest('.variant').remove();return;}
  if(b.dataset.order){
    if(b.dataset.status==='Đã hủy' && !window.confirm('Hủy đơn này và hoàn lại số túi vào kho?'))return;
    b.disabled=true;
    try{await api('/api/owner/orders/'+b.dataset.order,send('PATCH',{status:b.dataset.status}));}
    finally{await reload();}
    return;
  }
  if(b.id==='viewOrders'){dialog.close();tab='orders';location.hash='owner';draw();return;}
  if(b.dataset.line!==undefined||b.dataset.remove!==undefined){
   const s=read(),l=s.cart[Number(b.dataset.line??b.dataset.remove)];if(l)changeCart(s,l.id,l.grams,b.dataset.remove!==undefined?0:l.qty+Number(b.dataset.delta));save(s);draw();cart();
  }
 }catch(error){err(error);}
});
document.addEventListener('submit',async e=>{
 e.preventDefault();const f=e.target;
 try{
  if(f.id==='pick'){
   const s=read(),qty=Number(f.querySelector('input').value),old=s.cart.find(l=>l.id===selected&&l.grams===grams);
   changeCart(s,selected,grams,qty+(old?.qty??0));save(s);draw();
   if(e.submitter?.name==='buy')cart();else{dialog.close();msg('Đã thêm '+qty+' túi vào giỏ.');}
  }else if(f.id==='checkout'){
   if(f.dataset.busy)return;
   f.dataset.busy='1'; f.querySelector('button.btn').disabled=true;
   const order=await checkout(f);
   draw();
   show('<h2 id="dialogTitle">Đã nhận đơn hàng</h2><p>Mã đơn <strong>'+order.id.slice(0,8).toUpperCase()+'</strong></p><p>Tiền hàng '+money(order.total)+'. Cửa hàng sẽ liên hệ để xác nhận phí giao.</p><button class="btn" id="continue">Về cửa hàng</button>','success');
   await reload();
  }else if(f.id==='editor'){
   f.querySelector('button.btn').disabled=true;
   const product=await editedProduct(f,editing);
   await api('/api/owner/products/'+product.id,send('PUT',product));
   dialog.close();await reload();msg('Đã lưu sản phẩm.');
  }
 }catch(error){
   if(error.status===409 && f.id==='checkout'){await reload();cart();}
   err(error);
 }finally{delete f.dataset.busy;const btn=f.querySelector('button.btn');if(btn&&f.isConnected)btn.disabled=false;}

});
async function reload(){
  await refresh(location.hash==='#owner');draw();
}
async function navigate(){
  if(dialog.open)dialog.close();
  try{await reload();if(location.hash==='#catalog')$('#catalog')?.scrollIntoView();}
  catch(error){main.innerHTML='<div class="pad"><p>Chưa tải được cửa hàng.</p><button id="retry" class="btn">Thử lại</button></div>';$('#retry').onclick=navigate;}
}
if(new URLSearchParams(location.search).get('view')==='owner')history.replaceState(null,'','#owner');
window.addEventListener('hashchange',navigate);
window.addEventListener('storage',()=>{draw();if(dialog.open&&mode==='cart')cart();});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!dialog.open)reload().catch(err);});
setInterval(()=>{if(!document.hidden&&!dialog.open&&location.hash==='#owner')reload().catch(err);},30000);
navigate();
