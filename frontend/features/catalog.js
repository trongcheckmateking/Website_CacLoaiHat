import {locale} from './preferences.js';
const make = (id, name, type, description, theme, variants) => ({
  id, name, type, description, theme, image: '', active: true,
  variants: variants.map(([grams, price, stock]) => ({grams, price, stock}))
});
export const samples = [
  make('macca','Mắc ca nguyên vỏ','Mắc ca','Hạt tròn còn vỏ, tách từng hạt khi thưởng thức.',['#647451','#e1dfc5'],[[250,80000,18],[500,150000,8]]),
  make('nhan','Nhân mắc ca','Mắc ca','Nhân đã tách vỏ, tiện dùng để ăn nhẹ hoặc làm bánh.',['#a76440','#eee0ce'],[[250,115000,7],[500,220000,0]]),
  make('dieu','Hạt điều rang','Hạt điều','Nhân điều rang, đóng túi theo từng trọng lượng.',['#b29a56','#ece2bc'],[[250,65000,12],[500,120000,6]])
];
const currencyFormats=Object.fromEntries(['vi-VN','en-GB'].map(code=>[code,new Intl.NumberFormat(code)]));
export const money = n => currencyFormats[locale()].format(n) + ' ₫';
export const esc = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function art(p,{lazy=false}={}) {
  if (/^\/images\/[a-f0-9-]{36}\.jpg$/.test(p.image)) return '<img class="productPhoto" alt="" decoding="async" '+(lazy?'loading="lazy" ':'')+'src="'+p.image+'">';
  const colors = p.theme || samples[0].theme;
  return '<div class="photo" style="--pack:'+colors[0]+';--field:'+colors[1]+'" aria-hidden="true"><div class="halo"></div><div class="packet"><div class="seal"></div><div class="label"><small>HẠT MỘC</small><strong translate="no">'+esc(p.name)+'</strong><i class="kernel"></i></div></div><div class="scatter"><i></i><i></i><i></i></div></div>';
}
