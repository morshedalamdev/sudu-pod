# Backend architecture

[Setup](setup.md) · [Frontend architecture](frontend.md#architecture) · [API walkthrough](api.md) · [SQLite](database.md) · [Testing](testing.md)

One Express process serves authentication and production orders under `/api`. It opens one SQLite connection and passes it to the application factory. The implementation groups files by layer, with separate auth and order routes, services and repositories. The [Vue app](../../client/src/App.vue) uses [Pinia stores](../../client/src/stores) and an [Axios client](../../client/src/lib/http.ts) to call the six endpoints.

## Request flow

```mermaid
flowchart TB
  caller["HTTP client"] --> router["Express · /api"]
  router -->|"/auth"| origin["Origin check"]
  origin --> auth["Auth routes and guards"]
  auth --> session["AuthService"]
  session --> users["AuthRepository"]
  router -->|"/orders"| guard["Bearer access guard"]
  guard --> handler["Order handlers and Zod"]
  handler --> orders["OrdersService"]
  orders --> storage["OrdersRepository"]
  users --> db[("SQLite")]
  storage --> db
  orders -.-> score["Priority calculation"]
  classDef layer fill:#fffbf5,stroke:#507b59,color:#06390c
  classDef service fill:#e1faf0,stroke:#239767,color:#06390c
  class caller,router,origin,auth,guard,handler,users,storage,db,score layer
  class session,orders service
```

The diagram shows the main calls. The order guard also uses `AuthService` to check the live session. Both branches use the same JSON parser and final error handler.

| Boundary | Code and responsibility |
| --- | --- |
| Startup | [server.ts](../../server/src/server.ts) validates configuration, opens the database and listens on loopback. SIGINT or SIGTERM closes the listener and then the database. [app.ts](../../server/src/app.ts) constructs Express without starting a listener, so tests can supply a private database. |
| Composition | [routes/index.ts](../../server/src/routes/index.ts) constructs the repositories, services and guards. Auth origin checks run before the shared 16 KiB JSON parser. The parser runs before route-specific guards. |
| HTTP | [Auth routes](../../server/src/routes/auth.routes.ts) translate credentials and cookies. [Order routes and handlers](../../server/src/routes/orders.routes.ts) validate headers, query, path and body. Writes take their actor ID from the verified session. |
| Domain rules | [AuthService](../../server/src/services/auth.service.ts) checks credentials, issues and verifies tokens, rotates sessions and signs out. [OrdersService](../../server/src/services/orders.service.ts) supplies the plant zone, enforces creation and transition rules and resolves duplicate requests. |
| Storage | [AuthRepository](../../server/src/repositories/users.repository.ts) reads users and persists sessions. [OrdersRepository](../../server/src/repositories/orders.repository.ts) owns filtering, pagination, conditional writes and duplicate detection. Each mutation and its audit entry commit together. |
| Errors | [Error middleware](../../server/src/middlewares/error.middleware.ts) maps validation, authentication, parser and order failures to HTTP status codes and JSON. Unmatched routes get an explicit 404. The [API reference](api.md#error-responses) lists client-visible outcomes. |

## Session renewal

The [login limiter](../../server/src/middlewares/auth.middleware.ts) tracks failed attempts in process memory. The service checks an Argon2id password hash and uses a fallback hash for unknown users. A successful login revokes previous sessions for that manager. The API returns the access JWT in JSON and sends the refresh JWT in an HTTP-only cookie scoped to `/api/auth`.

The [JWT helper](../../server/src/utils/jwt.ts) uses `jose` with HS256, issuer `sudu-auth`, distinct token types and separate audiences for orders and refresh. The access guard also looks up the session in SQLite. This lets logout or a newer login invalidate an otherwise unexpired token. Refresh rotation replaces the stored digest, so only one request can consume a given refresh cookie.

```mermaid
sequenceDiagram
  participant Client
  participant API as Order routes
  participant Auth as Auth routes
  participant DB as SQLite
  Client->>API: Request with expired access token
  API-->>Client: 401 and Bearer challenge
  Client->>Auth: POST /api/auth/refresh with cookie
  Auth->>DB: Check session and conditionally rotate digest
  alt Session active and rotation succeeds
    DB-->>Auth: Change and audit entry committed
    Auth-->>Client: 200, new access token and cookie
    Client->>API: Retry the original order request once
    API-->>Client: Order result or error
  else Session expired, revoked or already rotated
    Auth-->>Client: 401, sign in again
  end
```

Access lasts up to 15 minutes. Rotation preserves the original seven-day deadline. Both tokens are capped at that deadline. Rotation alone does not revoke an earlier access JWT for the same active session.

The [auth store](../../client/src/stores/auth.store.ts) shares a pending renewal across order requests in a tab and retries each operation at most once. Logout has its own renewal path. After a confirmed logout, the app [notifies other tabs](frontend.md#session) to clear their cached data. The server checks for revocation even in browsers without that notification feature.

The [client tests](../../client/test) check that retrying a create preserves the body and key, and that repeated unauthorized responses end the session. The [server tests](../../server/test/auth-session.test.ts) exercise cookie rotation and revocation independently.

## Order decisions

- **Validation.** [Zod schemas](../../server/src/schemas/orders.schema.ts) define accepted request shapes. [TypeScript types](../../server/src/types/order.types.ts) derive from those schemas. Product names are trimmed, positive fractional quantities are allowed and due dates are calendar dates in the server's local zone. The list response reports that zone as `plantTimeZone`.
- **Creation.** An immediate transaction first looks up an optional key for the actor. A matching retry returns the original Pending receipt. For a new request, the service checks that the due date is in the future, assigns Pending and computes priority. The repository inserts the order, optional key mapping and audit entry.
- **Transitions.** Only Pending → In Progress → Completed is allowed. The service checks the next step. The repository includes the previously read status in the update condition. If another request changed it, the caller receives 409 without a duplicate audit entry.
- **Listing.** The repository binds filter values and chooses sort expressions from a fixed mapping. It counts matches and fetches one page in the same read transaction. An ID tie-breaker keeps equal sort values in a consistent order.

### Priority score

The [mock priority function](../../server/src/services/priority.service.ts) is a deterministic ranking rule. No model or external AI service runs. Urgency contributes up to 60 points and volume approaches 40. The service rounds the sum once and stores it when the order is created.

```text
days    = max(1, calendar days until the due date)
urgency = 840 / (13 + days)
volume  = 40 × quantity / (quantity + 100)
score   = round(urgency + volume)
```

For 100 units due tomorrow the score is **80**. The same quantity due in 15 days scores **50**. Scores do not change as the deadline approaches. If managers need a live urgency ranking, the scoring policy and the stored priority index will need a coordinated update.

## Why these choices fit the prototype

Express keeps the REST surface small. TypeScript checks internal contracts while Zod checks untrusted input at runtime. SQLite with `better-sqlite3` removes the need for a separate database server and keeps multi-step writes transactional. The trade-off is synchronous database work on the Node process and one SQLite writer at a time. JWTs identify the session, while the database check makes revocation immediate at the cost of a lookup on protected requests.

The seed creates one manager. The order list is shared across authenticated users if more are added manually. Actor IDs provide attribution and scope creation keys. They do not partition the queue by tenant. The backend uses one plant calendar per server process.

## Growth path

1. **Thousands of orders.** Start with the existing 100-row limit and [indexes](database.md#listing-and-inspection). Inspect query plans and latency for combined filters, exact counts and the workflow-status `CASE` sort. If deep offsets become expensive, use a cursor carrying the sort value and ID.
2. **More writers.** Measure lock contention and event-loop delays. If writes become a bottleneck, move the repository implementations to PostgreSQL and adapt service calls for asynchronous queries. Preserve conditional transitions, unique creation keys and atomic audit writes.
3. **Multiple processes.** Share session state, signing configuration, plant time zone and login counters before load balancing. Cache only measured hot reads, with invalidation after committed changes.
4. **Independent order service.** Keep the public paths stable and move order handlers, rules, storage and audit writes together. Define how the service receives a verified actor and checks revocation. Replace cross-database user foreign keys with stable actor identifiers. If downstream systems need events, write an outbox entry in the order transaction and publish after commit.
