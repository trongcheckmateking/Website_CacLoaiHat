import {esc,money} from './catalog.js';
import {entries} from './state.js';

function reviewLine(line, key) {
  if (!line.p?.active || !line.v || !line.v.stock) {
    const reason = line.p?.active && line.v ? 'Quy cách này đã hết hàng.' : 'Quy cách này đã ngừng bán.';
    return `<p class="notice">${reason} <span>Xóa túi này để tiếp tục đặt hàng.</span></p>`;
  }

  const qty = Math.min(line.qty, line.v.stock);
  const priceChange = line.v.price !== line.price
    ? `<div><span>Giá mới mỗi túi</span> <strong>${money(line.v.price)}</strong></div>` : '';
  const stockChange = qty !== line.qty
    ? `<div><span>Số túi có thể đặt</span> <strong>${qty}</strong></div>` : '';
  return `<div class="notice">${priceChange}${stockChange}
    <button type="button" class="secondary" data-accept="${key}" data-price="${line.v.price}" data-qty="${qty}">Cập nhật túi này</button></div>`;
}

function cartLine(line) {
  const key = esc(line.id + ':' + line.grams);
  return `<div class="rule"><strong><span translate="no">${esc(line.p?.name??line.name)}</span> · ${line.grams} g</strong>
    <div class="row"><span>${money(line.price)} / túi</span><div class="actions">
      <button class="chip" data-delta="-1" data-line="${key}" aria-label="Giảm số túi" ${line.valid?'':'disabled'}>−</button>${line.qty}
      <button class="chip" data-delta="1" data-line="${key}" aria-label="Tăng số túi" ${line.valid && line.qty<line.v.stock?'':'disabled'}>+</button>
      <button class="link" data-remove="${key}">Xóa</button></div></div>
    ${line.valid?'':reviewLine(line,key)}</div>`;
}

function checkoutForm(valid, username){
  return `<form id="checkout" data-username="${esc(username)}">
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
    (state.username?checkoutForm(lines.every(line=>line.valid),state.username):'<button class="btn full" id="checkoutLogin">Đăng nhập để thanh toán</button>');
}
