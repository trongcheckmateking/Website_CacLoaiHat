CREATE TABLE products (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, type TEXT NOT NULL, description TEXT NOT NULL,
  image TEXT NOT NULL, active INTEGER NOT NULL, version INTEGER NOT NULL DEFAULT 1
);
--> statement-breakpoint
CREATE TABLE variants (
  product_id TEXT NOT NULL REFERENCES products(id), grams INTEGER NOT NULL CHECK(grams>0),
  price INTEGER NOT NULL CHECK(price>0), stock INTEGER NOT NULL CHECK(stock>=0),
  PRIMARY KEY(product_id,grams)
);
--> statement-breakpoint
CREATE TABLE orders (
  id TEXT PRIMARY KEY, request_hash TEXT NOT NULL, recipient TEXT NOT NULL, phone TEXT NOT NULL,
  address TEXT NOT NULL, created TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'Mới nhận'
);
--> statement-breakpoint
CREATE TABLE order_lines (
  order_id TEXT NOT NULL REFERENCES orders(id), product_id TEXT NOT NULL,
  grams INTEGER NOT NULL, qty INTEGER NOT NULL CHECK(qty>0), price INTEGER NOT NULL, name TEXT NOT NULL,
  PRIMARY KEY(order_id,product_id,grams)
);
--> statement-breakpoint
CREATE TRIGGER reserve_variant BEFORE INSERT ON order_lines BEGIN
  UPDATE variants SET stock = stock - NEW.qty
    WHERE product_id=NEW.product_id AND grams=NEW.grams AND price=NEW.price AND stock>=NEW.qty
    AND EXISTS(SELECT 1 FROM products WHERE id=NEW.product_id AND active=1);
  SELECT CASE WHEN changes()!=1 THEN RAISE(ABORT,'cart_changed') END;
  UPDATE products SET version=version+1 WHERE id=NEW.product_id;
END;
--> statement-breakpoint
CREATE TABLE edit_guards (
  ok INTEGER NOT NULL CHECK(ok=1)
);
