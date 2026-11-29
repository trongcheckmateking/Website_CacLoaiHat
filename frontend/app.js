import {money,esc,art,samples} from './features/catalog.js';
import {read,save,entries,changeCart,place} from './features/state.js';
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
  if(owner){main.innerHTML=ownerView(s,tab);return;}
  const types=[...new Set(active.map(p=>p.type))];if(!types.includes(filter))filter='';
  const cards=active.filter(p=>!filter||p.type===filter).map(p=>'<article class="card"><button class="artBtn" aria-label="Xem '+esc(p.name)+'" data-product="'+p.id+'">'+art(p)+'</button><h3>'+esc(p.name)+'</h3><p>'+esc(p.description)+'</p><div class="row"><span class="price">Từ '+money(Math.min(...p.variants.map(v=>v.price)))+'</span><button class="secondary" data-product="'+p.id+'">'+(p.variants.some(v=>v.stock)?'Chọn túi':'Xem · hết hàng')+'</button></div></article>').join('');
  main.innerHTML='<section class="hero"><div class="heroText"><h1>Cửa hàng hạt</h1><p>Chọn loại hạt, trọng lượng và số túi theo ý bạn.</p><a href="#catalog">Xem sản phẩm</a></div><div class="heroArt">'+art(samples[0])+'</div></section><section id="catalog"><div class="sectionHead"><h2>Các loại hạt</h2><div class="filters">'+['',...types].map(f=>'<button class="chip" data-filter="'+esc(f)+'" aria-pressed="'+(filter===f)+'">'+esc(f||'Tất cả')+'</button>').join('')+'</div></div><div class="grid">'+cards+'</div>'+(active.length?'':'<p>Cửa hàng chưa đăng sản phẩm.</p>')+'</section>';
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
  show('<h2 id="dialogTitle">Giỏ hàng</h2>'+(lines.length?lines.map((l,i)=>'<div class="rule"><strong>'+esc(l.p?.name??l.name)+' · '+l.grams+' g</strong><div class="row"><span>'+money(l.price)+' / túi</span><div class="actions"><button class="chip" data-delta="-1" data-line="'+i+'" aria-label="Giảm số túi">−</button>'+l.qty+'<button class="chip" data-delta="1" data-line="'+i+'" aria-label="Tăng số túi" '+(l.p?.active && l.qty<l.v?.stock?'':'disabled')+'>+</button><button class="link" data-remove="'+i+'">Xóa</button></div></div>'+(!l.valid?'<p class="error">Giá hoặc tồn đã đổi. Xóa dòng này rồi chọn lại sản phẩm.</p>':'')+'</div>').join('')+'<div class="row rule"><b>Tạm tính tiền hàng</b><b>'+money(total)+'</b></div><p class="muted">Đơn thử trên thiết bị này, chưa tính phí giao.</p><form id="checkout"><label class="field">Tên người nhận thử<input name="recipient" value="Khách thử" required maxlength="60"></label><p class="error" role="alert"></p><button class="btn full" '+(lines.every(l=>l.valid)?'':'disabled')+'>Đặt đơn thử</button></form>':'<p>Giỏ đang trống. Chọn một loại hạt và trọng lượng để thêm túi đầu tiên.</p><button class="btn" id="continue">Xem sản phẩm</button>'),'cart');
}
function openEdit(id){editing=id;show(editor(read().products.find(p=>p.id===id)),'edit');}
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 try{
  if(b.id==='close'||b.id==='continue'){dialog.close();if(b.id==='continue')location.hash='catalog';return;}
  if(b.id==='cartBtn'||b.id==='floatingCart'){cart();return;}
  if(b.hasAttribute('data-filter')){filter=b.dataset.filter;draw();$('#catalog').scrollIntoView({block:'nearest'});return;}
  if(b.dataset.product){detail(b.dataset.product);return;}
  if(b.dataset.weight){detail(selected,Number(b.dataset.weight));return;}
  if(b.dataset.tab){tab=b.dataset.tab;draw();return;}
  if(b.id==='newProduct'||b.dataset.edit){openEdit(b.dataset.edit??null);return;}
  if(b.id==='moreVariant'){$('#variants').insertAdjacentHTML('beforeend',additionalRow());return;}
  if(b.hasAttribute('data-remove-variant')){b.closest('.variant').remove();return;}
  if(b.dataset.confirm){const s=read();const o=s.orders.find(o=>o.id===b.dataset.confirm);if(o){o.status='Đã xác nhận';save(s);draw();}return;}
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
   const name=f.elements.recipient.value.trim();if(!name)throw Error('Nhập tên người nhận thử.');
   const s=read(),o=place(s,name);save(s);draw();
   show('<h2 id="dialogTitle">Đã nhận đơn thử</h2><p>Mã đơn <strong>'+o.id.slice(0,8).toUpperCase()+'</strong></p><p>Tạm tính '+money(o.total)+'</p><button class="btn" id="viewOrders">Xem đơn phía chủ</button>','success');
  }else if(f.id==='editor'){
   f.querySelector('button.btn').disabled=true;const old=read().products.find(p=>p.id===editing),p=await editedProduct(f,old),s=read();
   const idx=s.products.findIndex(item=>item.id===p.id);if(idx<0)s.products.push(p);else s.products[idx]=p;
   save(s);dialog.close();draw();msg('Đã lưu sản phẩm.');
  }
 }catch(error){err(error);}finally{const btn=f.querySelector('button.btn');if(f.id==='editor'&&btn)btn.disabled=false;}
});
window.addEventListener('hashchange',()=>{if(dialog.open)dialog.close();draw();if(location.hash==='#catalog')$('#catalog')?.scrollIntoView();});
window.addEventListener('storage',()=>{draw();if(dialog.open&&mode==='product')detail(selected,grams);else if(dialog.open&&mode==='cart')cart();});
draw();

