import {requireValue, ShopError} from './validation.mjs';

async function limitLookups(db, client) {
  const now = Math.floor(Date.now() / 1000);
  const window = Math.floor(now / 600);
  const bytes = new TextEncoder().encode(window + '/' + client);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  const key = Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2,'0')).join('');
  const count = await db.prepare(`INSERT INTO lookup_windows(window_key,expires,attempts) VALUES(?,?,1)
    ON CONFLICT(window_key) DO UPDATE SET attempts=attempts+1
    WHERE attempts < 30 RETURNING attempts`).bind(key,(window+1)*600).first();
  if (!count) throw new ShopError(429,'Bạn đã tra cứu nhiều lần. Vui lòng thử lại sau 10 phút.');
  if (count.attempts===1) await db.prepare('DELETE FROM lookup_windows WHERE expires<=?').bind(now).run();
}

export async function lookupOrder(db, data, client, accountId) {
  await limitLookups(db, client);
  const code = String(data.code ?? '').trim().toLowerCase();
  const phone = String(data.phone ?? '').replace(/[ .()-]/g,'').replace(/^\+84/,'0');
  requireValue(/^[0-9a-f]{8}$/.test(code) && /^0\d{9}$/.test(phone),'Nhập mã 8 ký tự và số điện thoại khi đặt hàng.');
  const {results} = await db.prepare(`SELECT id,created,status,shipping_fee AS shippingFee FROM orders
    WHERE account_id=? AND substr(id,1,8)=? AND phone IN (?,?) LIMIT 2`).bind(accountId, code, phone, '+84'+phone.slice(1)).all();
  if (results.length!==1) throw new ShopError(404,'Chưa tra được đơn. Kiểm tra lại mã và số điện thoại hoặc liên hệ cửa hàng.');
  const {id,created,status,shippingFee} = results[0];
  const lines = await db.prepare('SELECT name,grams,qty,price FROM order_lines WHERE order_id=? ORDER BY product_id,grams').bind(id).all();
  const subtotal = lines.results.reduce((total,line)=>total+line.qty*line.price,0);
  return {code:code.toUpperCase(),created,status,shippingFee,subtotal,items:lines.results};
}

