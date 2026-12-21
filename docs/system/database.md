# SQLite storage

[Setup](setup.md) · [Architecture](architecture.md) · [API examples](api.md) · [Tests](testing.md)

## Initialize a local database

After installing dependencies, run this command from the repository root.

```sh
npm run setup -w server
```

The [connection](../../server/src/db/index.ts) creates `server/data/` automatically for the default database, then opens `server/data/database.sqlite` with `better-sqlite3`. It enables foreign keys and requests write-ahead logging (WAL). Data persists across restarts. Git ignores the database and its `-wal` and `-shm` files.

For a custom database, create the parent directory first and set `DATABASE_PATH` consistently for setup and runtime. Under npm workspace commands, relative paths resolve from `server/`.

The [setup script](../../server/src/db/setup.ts) checks auth configuration before the [workspace scripts](../../server/package.json) run these two steps in separate processes.

1. `npm run db:init -w server` applies [schema.sql](../../server/src/db/schema.sql) in one transaction. Repeating it creates any missing tables and indexes. Changes to existing definitions require a migration.
2. `npm run db:seed -w server` reads `SEED_USERNAME` and `SEED_PASSWORD` from the environment or `server/.env`. The [seed](../../server/src/db/seed.ts) trims the username, hashes the password with Argon2id and inserts one manager only if the users table is empty. Running it again leaves existing credentials unchanged. It creates no orders.

## Tables and constraints

All five tables use SQLite `STRICT` mode. Only `sessions.revoked_at` is nullable. SQLite assigns integer IDs and supplies `CURRENT_TIMESTAMP` defaults for creation times and the initial order update time. Session expiry and revocation use UTC ISO strings. A due date is a calendar date without a time of day.

| Table | Columns | Keys and purpose |
| --- | --- | --- |
| `users` | `id`, `username`, `password_hash`, `created_at` | Integer primary key and unique username. Stores the Argon2id password hash. |
| `sessions` | `id`, `user_id`, `refresh_token_hash`, `expires_at`, `revoked_at` | Text primary key and user foreign key. The [token helper](../../server/src/utils/jwt.ts) computes the unique SHA-256 digest. The table stores no raw tokens. |
| `orders` | `id`, `product_name`, `quantity`, `due_date`, `status`, `priority_score`, `created_by`, `created_at`, `updated_at` | Integer primary key and creator referencing `users`. Quantity is `REAL`, the due date is `YYYY-MM-DD` text and the score is an integer. |
| `order_logs` | `actor_id`, `request_key`, `order_id` | One creation key per keyed order. The primary key is `(actor_id, request_key)` and `order_id` is unique. The actor and order reference `users` and `orders`. |
| `logs` | `id`, `actor_id`, `action`, `resource_type`, `resource_id`, `created_at` | Integer primary key and actor referencing `users`. The type distinguishes `session` from `order`. The resource ID is text, without a foreign key. |

The [request schemas](../../server/src/schemas/orders.schema.ts) and [order service](../../server/src/services/orders.service.ts) enforce product, quantity, date and transition rules. The service calculates priority on creation. Later reads and status changes preserve that score.

## Transactions and retries

Each successful API mutation writes one audit entry in `logs` within the same transaction. If the audit insert fails, SQLite rolls back the change. Reads, rejected writes and replayed creates add no audit entries. The [failure tests](../../server/test/error-handling.test.ts) cover rollback and retry.

| Operation | What commits together |
| --- | --- |
| `auth.login` | Revoke the user's previous unrevoked sessions, create the new session and record the login. |
| `auth.refresh` | Replace the digest only if the active session still matches the previous digest and expiry. Record the rotation and keep the original seven-day deadline. |
| `auth.logout` | Set the active session's revocation time and record the logout. |
| `order.create` | Check for an existing request key in an immediate transaction. For a new order, insert the order, optional key mapping and audit entry. |
| `order.update` | Update status and timestamp only if the stored status still matches the one read by the service. Record the successful transition. A concurrent change returns 409. |

The [auth repository](../../server/src/repositories/users.repository.ts) and [order repository](../../server/src/repositories/orders.repository.ts) implement these transactions. Audit entries identify the action and resource. They contain no before-and-after snapshots.

For a retry of `POST /api/orders`, send the same UUID in `Idempotency-Key` with the same trimmed product name, quantity and due date. The same actor receives the original 201 response with **Pending**, even if production has advanced. The stored status stays unchanged. Reusing that key for a different valid payload returns 409. Without a key, each successful submission creates a new order.

## Listing and inspection

The repository counts matching rows and reads the requested page in one transaction. It breaks sort ties by ID in the requested direction. Indexes on `(due_date, id)`, `(status, due_date, id)` and `(priority_score, id)` support date ordering, status-filtered date queries and priority ordering. Sorting by workflow status uses a SQL `CASE` expression.

With the SQLite CLI installed, run this read-only check from the repository root to inspect recent order activity. Substitute the configured database path if needed. The status column shows the current order status, even for an older event.

```sh
sqlite3 -readonly -header -column server/data/database.sqlite <<'SQL'
SELECT l.created_at, l.action, l.actor_id, o.id AS order_id, o.status AS current_status
FROM logs AS l
JOIN orders AS o ON o.id = CAST(l.resource_id AS INTEGER)
WHERE l.resource_type = 'order'
ORDER BY l.id DESC
LIMIT 10;
SQL
```
