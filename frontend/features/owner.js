import {locale} from './preferences.js';
import {amounts} from './tracking.js';
import {api} from './state.js';
import {money,esc} from './catalog.js';
const variantRow = v => '<div class="variant"><label>Trọng lượng (g)<input name="grams" type="number" min="1" max="100000" value="'+v.grams+'" required></label><label>Giá (đồng)<input name="price" type="number" min="1" max="99999999" value="'+v.price+'" required></label><label>Số túi<input name="stock" type="number" min="0" max="99999" value="'+v.stock+'" required></label><button class="link" type="button" data-remove-variant aria-label="Xóa quy cách">Xóa</button></div>';
export function editor(p) {
  return '<h2 id="dialogTitle">'+(p?'Sửa sản phẩm':'Thêm sản phẩm')+'</h2><form id="editor"><label class="field">Tên sản phẩm<input name="name" required maxlength="80" value="'+esc(p?.name??'')+'"></label><label class="field">Loại hạt<input name="type" required maxlength="35" placeholder="Ví dụ: Mắc ca" value="'+esc(p?.type??'')+'"></label><label class="field">Mô tả<textarea name="description" required maxlength="400">'+esc(p?.description??'')+'</textarea></label><label class="field">Ảnh sản phẩm<input name="photo" type="file" accept="image/jpeg,image/png,image/webp"></label><small>Ảnh mới sẽ thay ảnh đang dùng.</small><fieldset><legend>Quy cách bán</legend><div id="variants" class="stack">'+(p?.variants??[{grams:250,price:"",stock:0}]).map(variantRow).join('')+'</div></fieldset><button type="button" class="secondary" id="moreVariant">Thêm quy cách</button><label class="field">Hiển thị<select name="active"><option value="yes">Đang bán</option><option value="no" '+(p && !p.active?'selected':'')+'>Ẩn khỏi cửa hàng</option></select></label><p class="error" id="formError" role="alert"></p><button class="btn">Lưu sản phẩm</button></form>';
}
export function additionalRow() { return variantRow({grams:'',price:'',stock:0}); }
async function photo(file) {
  if (file.size > 12_000_000) throw Error('Hãy chọn ảnh dưới 12 MB.');
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1,650/Math.max(bitmap.width,bitmap.height));
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
  const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.8));
  if(!blob) throw Error('Chưa thể đọc ảnh này. Hãy thử ảnh khác.');
  const result=await api('/api/owner/images',{method:'POST',headers:{'Content-Type':'image/jpeg'},body:blob});
  return result.image;
}
export async function editedProduct(form,p) {
  const data = new FormData(form);
  const variants = [...form.querySelectorAll('.variant')].map(row => Object.fromEntries([...row.querySelectorAll('input')].map(el=>[el.name,Number(el.value)])));
  if (!variants.length || new Set(variants.map(v=>v.grams)).size!==variants.length) throw Error('Nhập ít nhất một quy cách và dùng trọng lượng khác nhau cho mỗi dòng.');
  const fields = {};
  for (const key of ['name','type','description']) { fields[key]=data.get(key).trim(); if (!fields[key]) throw Error('Điền tên, loại hạt và mô tả.'); }
  const file=data.get('photo');
  return {...p,...fields,id:p?.id??crypto.randomUUID(), active:data.get('active')==='yes', variants,
    image:file.size?await photo(file):p?.image??'',theme:p?.theme??['#65745b','#e0dfca']};
}
function actions(o) {
  const next=o.status==='Mới nhận'?['Đã xác nhận','Đã hủy']:o.status==='Đã xác nhận'?['Đang giao','Hoàn tất']:o.status==='Đang giao'?['Hoàn tất']:[];
  return next.map(status=>'<button class="secondary" data-order="'+o.id+'" data-status="'+status+'">'+({'Đã xác nhận':'Xác nhận','Đã hủy':'Hủy đơn','Đang giao':'Giao cho vận chuyển','Hoàn tất':'Hoàn tất'})[status]+'</button>').join('');
}
export function ownerView(state,tab) {
  const products=state.products.map(p=>'<div class="managerRow"><div><strong translate="no">'+esc(p.name)+'</strong><div>'+esc(p.variants.map(v=>v.grams+' g · '+v.stock+' túi').join(' / '))+(p.active?'':' · Đang ẩn')+'</div></div><button class="secondary" data-edit="'+p.id+'">Sửa</button></div>').join('');
  const orders=state.orders.map(o=>'<article class="order"><div class="row"><b>Đơn '+o.id.slice(0,8).toUpperCase()+'</b><span>'+o.status+'</span></div><p translate="no">'+esc(o.recipient)+' · <a href="tel:'+esc(o.phone)+'">'+esc(o.phone)+'</a><br>'+esc(o.address)+'<br>'+new Date(o.created).toLocaleString(locale())+'</p>'+o.items.map(l=>'<div><span translate="no">'+esc(l.name)+'</span> · '+l.grams+' g × '+l.qty+' · '+money(l.price*l.qty)+'</div>').join('')+amounts(o.total,o.shippingFee,o.status)+'<div class="actions">'+actions(o)+'</div></article>').join('');
  return '<div class="pad"><h2>Quản lý cửa hàng</h2><p class="muted">Cập nhật quy cách, giá bán và số túi còn lại.</p><div class="filters"><button class="secondary" data-feature="settings">Trợ lý AI</button><button class="secondary" data-feature="invite">Bàn giao</button><button class="chip" data-tab="products" aria-pressed="'+(tab==='products')+'">Sản phẩm</button><button class="chip" data-tab="orders" aria-pressed="'+(tab==='orders')+'">Đơn hàng ('+state.orders.length+')</button></div><div class="pad">'+(tab==='products'?'<div class="row"><h3>Sản phẩm ('+state.products.length+')</h3><button class="btn" id="newProduct">Thêm sản phẩm</button></div>'+products+(products?'':'<p>Đăng sản phẩm đầu tiên hoặc <button class="link" id="fromSample">điền từ mẫu mắc ca</button>. Kiểm tra giá và tồn trước khi bật bán.</p>'):'<h3>Đơn đã nhận</h3>'+(orders||'<p>Đơn mới sẽ xuất hiện tại đây.</p>'))+'</div></div>';
}
