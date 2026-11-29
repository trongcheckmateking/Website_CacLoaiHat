ALTER TABLE orders ADD COLUMN shipping_fee INTEGER CHECK (shipping_fee IS NULL OR shipping_fee >= 0);
--> statement-breakpoint
CREATE INDEX orders_lookup ON orders(substr(id,1,8), phone);
--> statement-breakpoint
CREATE TABLE lookup_windows (
  window_key TEXT PRIMARY KEY,
  expires INTEGER NOT NULL,
  attempts INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX lookup_expiry ON lookup_windows(expires);

