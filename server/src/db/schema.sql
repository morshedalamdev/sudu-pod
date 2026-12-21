BEGIN;

CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY,
    username TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
) STRICT;

CREATE TABLE IF NOT EXISTS sessions(
    id TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id),
    refresh_token_hash TEXT NOT NULL UNIQUE,
    expires_at TEXT NOT NULL,
    revoked_at TEXT
) STRICT;

CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY,
  product_name TEXT NOT NULL,
  quantity REAL NOT NULL,
  due_date TEXT NOT NULL,
  status TEXT NOT NULL,
  priority_score INTEGER NOT NULL,
  created_by INTEGER NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
) STRICT;

CREATE INDEX IF NOT EXISTS orders_by_due_date ON orders(due_date, id);
CREATE INDEX IF NOT EXISTS orders_by_status_date ON orders(status, due_date, id);
CREATE INDEX IF NOT EXISTS orders_by_priority ON orders(priority_score, id);

CREATE TABLE IF NOT EXISTS order_creation_logs (
  actor_id INTEGER NOT NULL REFERENCES users(id),
  request_key TEXT NOT NULL,
  order_id INTEGER NOT NULL UNIQUE REFERENCES orders(id),
  PRIMARY KEY (actor_id, request_key)
) STRICT;

CREATE TABLE IF NOT EXISTS logs (
    id INTEGER PRIMARY KEY,
    actor_id INTEGER NOT NULL REFERENCES users(id),
    action TEXT NOT NULL,
    resource_type TEXT NOT NULL,
    resource_id TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
) STRICT;

COMMIT;