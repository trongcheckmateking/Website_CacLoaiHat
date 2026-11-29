import {samples} from './catalog.js';
const key = 'hatmoc-demo-v1';
export const initial = () => ({products:structuredClone(samples), cart:[], orders:[]});
export function read() {
  const raw = localStorage.getItem(key);
  return raw ? JSON.parse(raw) : initial();
}
export const save = state => localStorage.setItem(key,JSON.stringify(state));
export function entries(state) {
  return state.cart.map(line => {
    const p = state.products.find(p => p.id === line.id);
    const v = p?.variants.find(v => v.grams === line.grams);
    return {...line,p,v,valid: Boolean(p?.active && v && v.stock >= line.qty && v.price === line.price)};
  });
}
export function changeCart(state, id, grams, qty) {
  const p = state.products.find(p => p.id === id);
  const v = p?.variants.find(v => v.grams === grams);
  if (qty > 0 && (!p?.active || !v || qty > v.stock)) throw Error('Số túi vượt quá lượng còn bán.');
  state.cart = state.cart.filter(l => l.id !== id || l.grams !== grams);
  if (qty > 0) state.cart.push({id,grams,qty,price:v.price,name:p.name});
}
export function place(state, recipient) {
  const lines = entries(state);
  if (!lines.length || lines.some(l => !l.valid)) throw Error('Giá hoặc số túi còn lại đã đổi. Hãy xem lại giỏ hàng.');
  const items = lines.map(l => ({name:l.p.name, grams:l.grams, qty:l.qty, price:l.v.price}));
  const order = {id:crypto.randomUUID(), created:new Date().toISOString(),recipient,items,
    total:items.reduce((n,l) => n+l.price*l.qty,0), status:'Mới nhận'};
  lines.forEach(l => { l.v.stock -= l.qty; });
  state.orders.unshift(order);
  state.cart=[];
  return order;
}
