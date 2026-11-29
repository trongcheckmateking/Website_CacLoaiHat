import {textField, integer, requireValue, uuidPattern} from './validation.mjs';

export async function catalog(db, owner) {
  const visibility = owner ? '' : 'WHERE p.active=1';
  const {results} = await db.prepare(`
    SELECT p.*, v.grams, v.price, v.stock FROM products p
    JOIN variants v ON v.product_id=p.id ${visibility}
    ORDER BY p.name, p.id, v.grams`).all();
  const products = new Map();
  for (const {grams,price,stock,...fields} of results) {
    if (!products.has(fields.id)) products.set(fields.id,{...fields,active:Boolean(fields.active),variants:[]});
    products.get(fields.id).variants.push({grams,price,stock});
  }
  return [...products.values()];
}

export async function saveProduct(db, id, data) {
  requireValue(uuidPattern.test(id), 'Mã sản phẩm không hợp lệ.');
  const fields = [textField(data.name,80,'tên'),textField(data.type,35,'loại hạt'),textField(data.description,400,'mô tả')];
  const image = data.image || '';
  requireValue(!image || /^\/images\/[a-f0-9-]{36}\.jpg$/.test(image), 'Ảnh không hợp lệ.');
  requireValue(typeof data.active === 'boolean', 'Chọn trạng thái hiển thị.');
  requireValue(Array.isArray(data.variants) && data.variants.length>0 && data.variants.length<=24, 'Cần từ 1 đến 24 quy cách.');
  const variants = data.variants.map(v => [integer(v.grams,1,100000),integer(v.price,1,99999999),integer(v.stock,0,99999)]);
  requireValue(new Set(variants.map(v=>v[0])).size===variants.length,'Các quy cách phải có trọng lượng khác nhau.');
  const statements = [];
  if (data.version == null) {
    statements.push(db.prepare('INSERT INTO products(name,type,description,image,active,id) VALUES(?,?,?,?,?,?)').bind(...fields,image,Number(data.active),id));
  } else {
    const version = integer(data.version,1,Number.MAX_SAFE_INTEGER);
    // Fail the entire batch if an order or a second edit changed stock since the editor opened.
    statements.push(db.prepare('INSERT INTO edit_guards SELECT EXISTS(SELECT 1 FROM products WHERE id=? AND version=?)').bind(id,version),
      db.prepare('DELETE FROM edit_guards'),
      db.prepare('UPDATE products SET name=?, type=?, description=?, image=?, active=?, version=version+1 WHERE id=?').bind(...fields,image,Number(data.active),id),
      db.prepare('DELETE FROM variants WHERE product_id=?').bind(id));
  }
  for (const row of variants) statements.push(db.prepare('INSERT INTO variants(product_id,grams,price,stock) VALUES(?,?,?,?)').bind(id,...row));
  await db.batch(statements);
}

