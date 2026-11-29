CREATE TABLE accounts (
 id TEXT PRIMARY KEY, username TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL, recovery_hash TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE shop_sessions (
 token_hash TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES accounts(id), expires INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX shop_sessions_account ON shop_sessions(account_id);
--> statement-breakpoint
CREATE TABLE shop_ownership (
 slot INTEGER PRIMARY KEY CHECK(slot=1), account_id TEXT NOT NULL REFERENCES accounts(id)
);
--> statement-breakpoint
CREATE TABLE owner_invitations (
 slot INTEGER PRIMARY KEY CHECK(slot=1), target TEXT NOT NULL REFERENCES accounts(id), token_hash TEXT NOT NULL, expires INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE chat_settings (
 slot INTEGER PRIMARY KEY CHECK(slot=1), provider TEXT NOT NULL, encrypted_key TEXT NOT NULL, iv TEXT NOT NULL
);
--> statement-breakpoint
ALTER TABLE orders ADD COLUMN account_id TEXT REFERENCES accounts(id);
--> statement-breakpoint
CREATE INDEX orders_account ON orders(account_id);
