import {locale} from './preferences.js';
import {esc,money} from './catalog.js';
export const orderCode = id => id.slice(0,8).toUpperCase();

export function lookupForm(code='') {
  return `<h2 id="dialogTitle">Tra cứu đơn hàng</h2><p>Dùng mã ghi trên xác nhận đơn và số điện thoại lúc đặt.</p>
    <form id="lookupOrder"><label class="field">Mã đơn<input name="code" required minlength="8" maxlength="8"
      autocapitalize="characters" spellcheck="false" value="${esc(code)}" placeholder="8 ký tự"></label>
    <label class="field">Số điện thoại<input name="phone" type="tel" autocomplete="tel" required maxlength="20"></label>
    <p class="error" role="alert"></p><button class="btn">Tra cứu</button></form>`;
}

export function amounts(subtotal, fee, status) {
  const feeText=fee==null?'Chưa ghi nhận':money(fee);
  const total=status==='Đã hủy'?'':fee==null?'':`<div><strong>Tổng COD</strong><strong>${money(subtotal+fee)}</strong></div>`;
  return `<div class="amounts"><div><span>Tiền hàng</span><span>${money(subtotal)}</span></div>
    <div><span>Phí giao</span><span>${feeText}</span></div>${total}</div>`;
}
export function orderReceipt(order) {
  const date=new Date(order.created).toLocaleString(locale());
  return `<h2 id="dialogTitle">Đơn ${esc(order.code)}</h2>
    <p class="orderState">${esc(order.status)}</p><p class="muted">Đặt lúc ${esc(date)}</p>
    ${order.items.map(l=>`<div class="rule"><b translate="no">${esc(l.name)}</b><div class="row"><span>${l.grams} g × ${l.qty} túi</span><span>${money(l.qty*l.price)}</span></div></div>`).join('')}
    ${amounts(order.subtotal,order.shippingFee,order.status)}
    <button class="secondary" id="anotherLookup">Tra đơn khác</button>`;
}
export function shippingForm(order) {
  return `<h2 id="dialogTitle">Xác nhận đơn ${orderCode(order.id)}</h2>
    <form id="confirmShipping" data-id="${order.id}" data-subtotal="${order.total}">
    <p>Tiền hàng <strong>${money(order.total)}</strong></p>
    <label class="field">Phí giao đã thống nhất (đồng)<input name="shippingFee" type="number"
      inputmode="numeric" min="0" max="10000000" step="1" required placeholder="Nhập 0 nếu miễn phí giao"></label>
    <p>Tổng COD <strong id="codPreview">—</strong></p><p class="error" role="alert"></p>
    <button class="btn">Xác nhận đơn và phí giao</button></form>`;
}

