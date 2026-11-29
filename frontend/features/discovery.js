import {translate} from './preferences.js';
import {art, esc, money} from './catalog.js';

export const defaultSearch = () => ({query:'', type:'', grams:'', inStock:false, sort:'name'});

function fold(value) {
  return value.normalize('NFD').replace(/\p{M}/gu,'').replace(/đ/gi,'d').toLocaleLowerCase('vi');
}

export function findBags(products, filters) {
  const words = fold(filters.query).trim().split(/\s+/).filter(Boolean);
  const results = [];
  for (const product of products) {
    if (!product.active || (filters.type && filters.type!==product.type)) continue;
    const text = fold([product.name,product.type,product.description].join(' '));
    if (!words.every(word=>text.includes(word))) continue;
    const variants = product.variants.filter(v =>
      (!filters.grams || v.grams===Number(filters.grams)) && (!filters.inStock || v.stock>0));
    if (!variants.length) continue;
    // Use the least expensive available bag of the selected size for the displayed and sorted price.
    const available = variants.filter(v=>v.stock>0);
    const offer = (available.length?available:variants).reduce((best,v)=>v.price<best.price?v:best);
    results.push({product,offer,available:available.length>0});
  }
  return results.sort((a,b)=>{
    const delta = a.offer.price-b.offer.price;
    if (filters.sort==='low' && delta) return delta;
    if (filters.sort==='high' && delta) return -delta;
    return a.product.name.localeCompare(b.product.name,'vi');
  });
}

export function searchControls(products, filters) {
  const weights=[...new Set(products.flatMap(p=>p.variants.map(v=>v.grams)))].sort((a,b)=>a-b);
  const option=(value,label,current)=>
    `<option value="${value}" ${String(value)===current?'selected':''}>${label}</option>`;
  return `<div class="discovery">
    <label>Tìm sản phẩm<input type="search" id="searchNuts" placeholder="Ví dụ: mắc ca rang" value="${esc(filters.query)}"></label>
    <label>Trọng lượng<select id="searchWeight">${option('','Mọi trọng lượng',filters.grams)}
      ${weights.map(n=>option(n,n+' g',filters.grams)).join('')}</select></label>
    <label>Sắp xếp<select id="sortNuts">${[['name','Tên A–Z'],['low','Giá tăng dần'],['high','Giá giảm dần']]
      .map(([key,label])=>option(key,label,filters.sort)).join('')}</select></label>
    <label class="check"><input id="availableOnly" type="checkbox" ${filters.inStock?'checked':''}> Chỉ còn hàng</label>
  </div>`;
}

export function resultsMarkup(products, filters, showCount=true) {
  const hits=findBags(products,filters);
  if (!hits.length) return '<p>Chưa có sản phẩm phù hợp.</p><button class="secondary" id="clearSearch">Xóa bộ lọc</button>';
  return `${showCount?`<p class="resultCount">${hits.length} sản phẩm</p>`:''}<div class="grid">${hits.map(({product:p,offer,available},index)=>
    `<article class="card"><button class="artBtn" aria-label="${translate('Xem')} ${esc(p.name)}" data-product="${p.id}" data-grams="${offer.grams}">${art(p,{lazy:index>=3})}</button>
      <h3 translate="no">${esc(p.name)}</h3><p translate="no">${esc(p.description)}</p>
      <div class="row"><span class="price">${money(offer.price)} · ${offer.grams} g</span>
      <button class="secondary" data-product="${p.id}" data-grams="${offer.grams}">${available?'Chọn túi':'Xem · hết hàng'}</button></div>
    </article>`).join('')}</div>`;
}

