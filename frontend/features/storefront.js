import {art,esc,samples} from './catalog.js';
import {searchControls,resultsMarkup} from './discovery.js';

const empty='<p class="emptyShelf">Cửa hàng đang cập nhật danh mục. Vui lòng ghé lại sau.</p>';

export function storeDetails(){
  return `<section class="storeInfo" id="store"><h2>Về cửa hàng</h2><dl>
    <div><dt>Chọn quy cách</dt><dd>Giá và số túi còn lại được ghi riêng cho từng trọng lượng.</dd></div>
    <div><dt>Giao hàng</dt><dd>Cửa hàng gọi xác nhận địa chỉ và phí giao trước khi gửi.</dd></div>
    <div><dt>Thanh toán</dt><dd>Trả tiền khi nhận hàng (COD).</dd></div>
  </dl></section>`;
}

export function overview(products){
  const first=products.find(p=>p.type.toLocaleLowerCase('vi').includes('mắc ca'))??products[0];
  const heroArt=art(first??samples[0]);
  return `<section class="hero"><div class="heroText"><h1>Cửa hàng hạt</h1>
    <p>Chọn loại hạt yêu thích, xem giá theo trọng lượng và đặt giao tận nơi.</p><a class="heroButton" href="#catalog">Xem sản phẩm</a></div>
    <div class="heroArt">${heroArt}</div></section>
    <section class="previewShelf"><div class="sectionHead"><h2>Sản phẩm tại cửa hàng</h2><a class="textLink" href="#catalog">Xem tất cả</a></div>
    ${products.length?resultsMarkup(products.slice(0,3),{query:'',type:'',grams:'',inStock:false,sort:'name'},false):empty}</section>
    ${storeDetails()}`;
}
export function fullCatalog(active,filters){
  const types=[...new Set(active.map(p=>p.type))];
  if(!types.includes(filters.type))filters.type='';
  if(filters.grams&&!active.some(p=>p.variants.some(v=>v.grams===Number(filters.grams))))filters.grams='';
  return '<section id="catalog" class="catalogPage"><div class="sectionHead"><h1>Các loại hạt</h1><div class="filters">'+['',...types].map(f=>
    '<button class="chip" data-filter="'+esc(f)+'" aria-pressed="'+(filters.type===f)+'"'+(f?' translate="no"':'')+'>'+esc(f||'Tất cả')+'</button>').join('')+
    '</div></div>'+(active.length?searchControls(active,filters)+'<div id="catalogResults">'+resultsMarkup(active,filters)+'</div>':empty)+'</section>';
}
