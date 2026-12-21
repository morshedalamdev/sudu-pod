# Production order architecture

## Scope and boundaries

Start with one Vue application and one modular Express process. A manager can eventually create an order, find it in a filtered page and advance its status. A single SQLite file lets the server commit an order change and its history together.

Phase 1 runs the Vue shell and the Express listener. The order contracts describe the proposed interfaces. All business behavior in the diagram is planned.

```mermaid
flowchart TB
  subgraph client["Browser · Vue 3"]
    views["Login and production orders"]
    stores["Pinia session and order stores"]
    http["Axios client"]
    views -->|actions| stores
    stores -->|reactive state| views
    stores -->|operations| http
  end
  subgraph server[" "]
    routes["Node.js · Express router"]
    auth["Auth module · login, refresh, logout"]
    guard["Access token guard"]
    errors["HTTP error mapping"]
    subgraph orders[" "]
      handler["Order handler"]
      service["Order service"]
      repo["Order repository"]
      handler --> service --> repo
    end
    routes -->|auth routes| auth
    routes -->|order routes| guard
    guard -->|actor and request| handler
    guard -.->|rejected| errors
    handler -.->|failure| errors
    auth -.->|failure| errors
  end
  http -->|REST under /api| routes
  auth -->|manager and sessions| db[("SQLite")]
  repo -->|orders and release records| db
  style client fill:#fffbf5,stroke:#9ab4a1,color:#06390c
  style server fill:#fffbf5,stroke:#9ab4a1
  style orders fill:#e1faf0,stroke:#35e5a2
  classDef layer fill:#fff,stroke:#507b59,color:#06390c
  class views,stores,http,routes,auth,guard,handler,service,repo,errors,db layer
```

The arrows show calls and dependencies. Results return through the caller. The browser never imports server modules. The handler owns the HTTP boundary, so changing storage leaves Vue and the HTTP payloads alone.

| Location | Responsibility |
| --- | --- |
| [client/src/features](../../client/src/features) | Present login and dashboard state, handle accessible controls and emit user intent. |
| [client/src/store](../../client/src/store) | Pinia owns session state, the current page, query, totals, pending actions and errors. Components can share that state without duplicating requests. |
| [client/src/api](../../client/src/api) | One Axios client carries credentials, serializes query parameters and coordinates refresh. Vite forwards relative `/api` requests locally. |
| [server/src/app.ts](../../server/src/app.ts) | Compose middleware and mount the routers. Install the order access guard before attaching any operations. Centralize HTTP error responses here. |
| [Auth module](../../server/src/modules/auth) | Own the manager identity and session lifecycle. Use Argon2 for passwords, jose for JWTs, cookie for the refresh cookie and express-rate-limit for login attempts. |
| [Order handler](../../server/src/modules/orders/orders.handler.ts) | Use Zod to parse path, body and query input. Take the actor ID from the authenticated request. Pass typed values to the service. |
| [Order service](../../server/src/modules/orders/orders.service.ts) | Enforce business rules, choose initial status, check transitions and determine priority. Accept a repository dependency so tests can substitute storage. |
| [Order repository](../../server/src/modules/orders/orders.repository.ts) | Query and count matching rows, bind values, map allowed sort keys to columns, and commit a mutation with its release record. |
| [database.ts](../../server/src/database.ts) and [db/seed](../../server/db/seed) | Own connection setup and the one-manager seed respectively. Only a type export and the seed directory exist today. |

## Proposed HTTP contract

The paths and token lifetimes come from the project brief. The payload shapes, status codes and storage choices below are proposals for phases 2–4.

| Method and path | Required credential | Intended success |
| --- | --- | --- |
| `POST /api/auth/login` | Public, with login throttling | 200 with an access token and a refresh cookie |
| `POST /api/auth/refresh` | Valid refresh credential | 200 with a replacement access token and rotated refresh cookie |
| `POST /api/auth/logout` | Valid access token | 204 after revoking the session and clearing the cookie |
| `GET /api/orders` | Bearer access token | 200 with `items` and the total matching count before pagination |
| `POST /api/orders` | Bearer access token | 201 with the created order |
| `PATCH /api/orders/:id` | Bearer access token | 200 with the updated order |

### Session renewal

Plan for one manager created by the seed. The dashboard waits for an authenticated session. The server independently checks the access token before any order operation. The proposed client keeps the 15-minute access JWT in memory and the 7-day refresh token in an HTTP-only cookie. Protect refresh with the refresh credential itself so it can work after access expires.

```mermaid
sequenceDiagram
  participant UI as Pinia
  participant API as Axios
  participant Auth as Auth module
  participant Orders as Protected order routes
  UI->>API: Request an order operation
  API->>Orders: Send bearer access token
  alt Access accepted
    Orders-->>API: Order result
    API-->>UI: Update state
  else Access rejected before the handler
    Orders-->>API: 401
    API->>Auth: POST /api/auth/refresh with refresh cookie
    alt Refresh accepted
      Auth-->>API: New access JWT and replacement cookie
      API->>Orders: Retry original operation once
      Orders-->>API: Result or final error
      API-->>UI: Settle original action
    else Refresh rejected
      Auth-->>API: 401
      API-->>UI: Clear session and show login
    end
  end
```

Concurrent 401 responses should share one refresh request. Preserve each original method, path, query and body. Retry only order requests rejected by the guard and stop after one replay. A second 401 ends the session. Login, refresh and logout do not enter this loop. A timeout on a write can leave its outcome unknown, so the client must avoid automatically replaying it.

### Order operations

The [draft types](../../server/src/modules/orders/orders.types.ts) assume numeric IDs, calendar dates in `YYYY-MM-DD`, one-based pages and synchronous repository calls for `better-sqlite3`.

- **List.** Accept `page`, `pageSize`, `status`, `dueDate`, `priorityScore`, `sortBy` and `sortDirection` as URL query parameters. Propose exact-match filters. Sort by `status`, `dueDate` or `priorityScore` in `asc` or `desc` order, using ID to break ties. Status order follows the production cycle. Apply filters before counting and paging. An empty page is a successful result.
- **Create.** Require a trimmed product name of at least two characters, a positive numeric quantity and a valid due date after today. Start at **Pending**. The server determines the mock priority from quantity and due date. Larger quantities and closer due dates should increase urgency. The client supplies neither status nor score on creation.
- **Change status.** Accept only a target status. Allow **Pending → In Progress → Completed** one step at a time. Check the current status when writing so a stale action cannot duplicate a change.
- **Release records.** Interpret the requested record as an audit entry for each successful database-changing API action, including persisted session changes. Record the actor, action, affected ID and timestamp in the same transaction. Exclude credentials and token values. Reads, validation failures and rolled-back changes produce no entry.
- **Errors.** Use a consistent JSON error with a code, message and optional field errors. Proposed outcomes are 400 for invalid input, 401 for rejected credentials, 404 for an unknown order, 409 for a conflicting transition, 429 for login throttling and 500 for unexpected failures.

### Decisions left to implementation

Confirm the business time zone for “today”, fractional quantity handling, pagination limits, login rate window, score range, scoring formula and whether scores change with time. The UI only needs status and date filters. The API also supports filtering by score in the design. These choices can be adjusted before wiring the client.

## Growth path

1. **Thousands of orders.** Limit page sizes and request only the visible page. Inspect query plans for common filters before adding indexes such as `(status, due_date, id)`. Consider cursor pagination if deep offsets become expensive.
2. **Concurrent writes.** Keep SQLite transactions short and measure write contention. If it becomes a constraint, replace the repository with a PostgreSQL adapter and migrate session data to shared storage. An asynchronous driver will require async service and repository signatures.
3. **Multiple instances.** Share session revocation and rate-limit state before distributing traffic across processes. Add a load balancer when one instance cannot keep up. Cache only measured hot reads with an invalidation plan for writes.
4. **Independent order service.** If orders need independent releases or scaling, move the module and its owned data behind a service boundary. Keep the public routes stable, forward verified identity, and let the order service own its release records. Publish committed changes to downstream systems through a transactional outbox if needed.
