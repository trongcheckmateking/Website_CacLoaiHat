import {esc,money} from './catalog.js';
import {entries} from './state.js';

function cartLine(line,index){
  const available=line.p?.active && line.qty<line.v?.stock;
  return `<div class="rule"><strong><span translate="no">${esc(line.p?.name??line.name)}</span> · ${line.grams} g</strong>
    <div class="row"><span>${money(line.price)} / túi</span><div class="actions">
      <button class="chip" data-delta="-1" data-line="${index}" aria-label="Giảm số túi">−</button>${line.qty}
      <button class="chip" data-delta="1" data-line="${index}" aria-label="Tăng số túi" ${available?'':'disabled'}>+</button>
      <button class="link" data-remove="${index}">Xóa</button></div></div>
    ${line.valid?'':'<p class="error">Giá hoặc tồn đã đổi. Xóa dòng này rồi chọn lại sản phẩm.</p>'}</div>`;
}
function checkoutForm(valid){
  return `<form id="checkout">
    <label class="field">Tên người nhận<input name="recipient" autocomplete="name" required maxlength="80"></label>
    <label class="field">Điện thoại<input name="phone" type="tel" autocomplete="tel" required maxlength="20"></label>
    <label class="field">Địa chỉ nhận hàng<textarea name="address" autocomplete="street-address" required maxlength="350"></textarea></label>
    <p class="error" role="alert"></p><button class="btn full" ${valid?'':'disabled'}>Đặt hàng COD</button></form>`;
}
export function cartView(state){
  const title='<h2 id="dialogTitle">Giỏ hàng</h2>';
  const lines=entries(state);
  if(!lines.length)return title+'<p>Giỏ đang trống. Chọn một loại hạt và trọng lượng để thêm túi đầu tiên.</p><button class="btn" id="continue">Xem sản phẩm</button>';
  const total=lines.reduce((sum,line)=>sum+line.price*line.qty,0);
  return title+lines.map(cartLine).join('')+
    `<div class="row rule"><b>Tạm tính tiền hàng</b><b>${money(total)}</b></div>
    <p class="muted">Thanh toán khi nhận hàng. Cửa hàng sẽ gọi báo phí giao để bạn xác nhận trước khi gửi.</p>`+
    (state.username?checkoutForm(lines.every(line=>line.valid)):'<button class="btn full" id="checkoutLogin">Đăng nhập để thanh toán</button>');
}
