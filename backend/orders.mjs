import {integer, textField, requireValue, uuidPattern, ShopError} from './validation.mjs';

async function fingerprint(data) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(data)));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2,'0')).join('');
}

export async function placeOrder(db, input, accountId) {
  requireValue(accountId,'Vui lòng đăng nhập.',401);
  const id = input.id;
  requireValue(uuidPattern.test(id), 'Mã gửi đơn không hợp lệ.');
  const recipient = textField(input.recipient,80,'tên người nhận');
  const phone = textField(input.phone,20,'số điện thoại').replace(/[ .()-]/g,'');
  requireValue(/^(?:0|\+84)\d{9}$/.test(phone),'Nhập số điện thoại Việt Nam hợp lệ.');
  const address = textField(input.address,350,'địa chỉ nhận hàng');
  requireValue(Array.isArray(input.items) && input.items.length>0 && input.items.length<=60,'Kiểm tra lại giỏ hàng.');
  const keys = new Set();
  const items = input.items.map(item => {
    requireValue(uuidPattern.test(item.id),'Sản phẩm không hợp lệ.');
    const grams = integer(item.grams,1,100000);
    const key = item.id + ':' + grams;
    requireValue(!keys.has(key),'Quy cách bị lặp trong đơn.'); keys.add(key);
    return {id:item.id, grams, qty:integer(item.qty,1,99999), price:integer(item.price,1,99999999)};
  });
  const total = items.reduce((n,item)=>n+item.qty*item.price,0);
  const hash = await fingerprint({recipient,phone,address,items});
  const statements = [db.prepare('INSERT INTO orders(id,request_hash,recipient,phone,address,created,account_id) VALUES(?,?,?,?,?,?,?)')
    .bind(id,hash,recipient,phone,address,new Date().toISOString(),accountId)];
  for (const item of items) {
    statements.push(db.prepare(`INSERT INTO order_lines(order_id,product_id,grams,qty,price,name)
      VALUES(?,?,?,?,?,COALESCE((SELECT name FROM products WHERE id=?),''))`)
      .bind(id,item.id,item.grams,item.qty,item.price,item.id));
  }
  try { await db.batch(statements); }
  catch(error) {
    const existing = await db.prepare('SELECT account_id,request_hash FROM orders WHERE id=?').bind(id).first();
    if (existing?.account_id === accountId && existing.request_hash === hash) return {id,total};
    if (existing) throw new ShopError(409,'Yêu cầu này đã được dùng cho một đơn khác.');
    throw error;
  }
  return {id,total};
}

export async function listOrders(db,accountId=null) {
  const query = db.prepare(`SELECT o.id,o.created,o.recipient,o.phone,o.address,o.status,o.shipping_fee AS shippingFee,
    l.name,l.qty,l.grams,l.price FROM orders o JOIN order_lines l ON o.id=l.order_id
    ${accountId?'WHERE o.account_id=?':''}
    ORDER BY o.created DESC,o.id,l.product_id,l.grams`);
  const {results}=await (accountId?query.bind(accountId):query).all();
  const orders = new Map();
  for (const {name,qty,grams,price,...fields} of results) {
    if (!orders.has(fields.id)) orders.set(fields.id,{...fields,total:0,items:[]});
    const order = orders.get(fields.id);
    order.items.push({name,qty,grams,price}); order.total += qty*price;
  }
  return [...orders.values()];
}

export async function updateStatus(db,id,status,shippingFee) {
  const allowed = new Map([
    ['Đã xác nhận',['Mới nhận']], ['Đang giao',['Đã xác nhận']],
    ['Hoàn tất',['Đã xác nhận','Đang giao']], ['Đã hủy',['Mới nhận']]
  ]);
  const previous = allowed.get(status);
  requireValue(previous,'Trạng thái không hợp lệ.');
  if (shippingFee !== undefined) {
    requireValue(status==='Đã xác nhận','Chỉ chốt phí giao khi xác nhận đơn.');
    integer(shippingFee,0,10000000);
  }
  const placeholders = previous.map(()=>'?').join(',');
  const guard = db.prepare(`INSERT INTO edit_guards SELECT EXISTS(
    SELECT 1 FROM orders WHERE id=? AND status IN (${placeholders}))`).bind(id,...previous);
  const statements = [guard, db.prepare('DELETE FROM edit_guards')];
  if (status==='Đã hủy') {
    // Restore a removed bag size as well. New product pricing wins if the size still exists.
    statements.push(db.prepare(`INSERT INTO variants(product_id,grams,price,stock)
      SELECT product_id,grams,price,qty FROM order_lines WHERE order_id=?
      ON CONFLICT(product_id,grams) DO UPDATE SET stock=stock+excluded.stock`).bind(id),
      db.prepare('UPDATE products SET version=version+1 WHERE id IN (SELECT product_id FROM order_lines WHERE order_id=?)').bind(id));
  }
  statements.push(db.prepare('UPDATE orders SET status=?, shipping_fee=COALESCE(?,shipping_fee) WHERE id=?').bind(status,shippingFee??null,id));
  await db.batch(statements);
}

