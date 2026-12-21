# sudo-pod

A production order dashboard for manufacturing managers at SuDu AI. The backend supports signing in, creating orders, listing work by priority or deadline and advancing orders from **Pending → In Progress → Completed**.

**Phase 7 is complete.** All six API endpoints are available, and the responsive Vue screens are ready for integration. The [delivery plan](docs/plan/phases.md) assigns API calls, stores and functional UI wiring to the developer.

## Preview the UI

With Node 24 and the workspace dependencies installed (`npm ci` from the repository root), run `npm run dev -w client`. The development preview uses static orders and works without the server.

Open [sign in](http://127.0.0.1:5180/), [production orders](http://127.0.0.1:5180/?preview=orders) or [new order](http://127.0.0.1:5180/?preview=create). Choose **Preview dashboard** to explore the list without credentials. The form and list controls emit events. No session or order is saved. Only the sign-in screen ships in the production build until authentication is connected.

The [UI handoff](docs/agent/004-frontend-ui.md#preview-states) lists the loading, empty and error previews and the component inputs and events.

## Run the backend locally

Use Node.js 24.12 or later in the 24.x line and npm 11. From a fresh checkout, run these commands at the repository root in a POSIX shell. Skip the first two if you already have the required Node version.

```sh
nvm install
nvm use
npm ci
mkdir -p server/data
npm run setup -w server
PORT=3100 npm run dev -w server
```

With the default local configuration, setup creates `server/.env` with a signing secret, a `manager` username and a generated password. It initializes `server/data/database.sqlite` and seeds that manager once. Keep the environment file private. Repeating setup preserves an existing account.

In another terminal, confirm that the API rejects an anonymous request.

```sh
curl -i http://127.0.0.1:3100/api/orders
```

Expect `401 Unauthorized` and `{"message":"Sign in again."}`. Follow the [API walkthrough](docs/system/api.md) to sign in, create an order and start production. The examples use port 3100 to match Vite’s proxy target. Express defaults to 3000. See [run modes](docs/system/setup.md#other-run-modes) for the compiled server and Vite proxy settings.

## Backend guides

| Guide | What to look up |
| --- | --- |
| [Setup and configuration](docs/system/setup.md) | Environment variables, seed behavior, local ports, builds and troubleshooting |
| [Architecture](docs/system/architecture.md) | Request flow, session renewal, priority calculation, decisions and scaling |
| [SQLite database](docs/system/database.md) | Tables, indexes, transaction boundaries, audit records and safe inspection |
| [REST API](docs/system/api.md) | All six endpoints, runnable requests, response examples, filters, retries and errors |
| [Testing strategy](docs/system/testing.md) | Suite rationale, isolation, focused commands and coverage limits |

## Architecture and assumptions

The project uses npm workspaces for the Vue client and the TypeScript server. Express routes authenticate requests and validate input with Zod. Services apply session and order rules. Repositories use `better-sqlite3` to commit each successful write with its audit record. SQLite keeps local setup simple. Argon2id protects stored passwords and `jose` handles JWTs. Checking the session on protected requests makes logout effective immediately.

The initial deployment assumes one manager, one shared order queue and one plant time zone. The server calculates a mock priority from quantity and days until delivery when each order is created. The Vue 3 dashboard will use Pinia for shared state and Axios for requests.

For thousands of orders, the API caps pages at 100 rows and uses indexes for common queries. If write contention grows, move persistence to a shared database before scaling the API horizontally. The [growth plan](docs/system/architecture.md#growth-path) covers shared rate limits, load balancing and extracting order management as a separate service.

## Testing strategy

```sh
npm run typecheck -w server
npm test -w server
npm test -w server -- --coverage
```

Jest runs 33 HTTP scenarios and three isolated service tests. They cover all six endpoints, including session rotation, competing writes and rollback on audit failure. Every HTTP scenario gets its own in-memory SQLite database. After `npm ci`, the tests run independently of the local server, manager credentials and persistent data.

## Why this matters for manufacturing

Managers spend time asking which orders are open, checking deadlines and copying updates between lists. A shared queue with due dates, status changes and a suggested priority can cut those follow-ups and make urgent work easier to spot. That supports SuDu AI’s goal of automating 80% of routine operations. To measure this feature’s contribution, compare time spent on order checks and manual follow-ups per shift before and after rollout.

## AI Usage Log

| Date | Tool and exact prompt | Relevant output | How it was used |
| --- | --- | --- | --- |
| 2026-12-21 | OpenAI Codex · [Project setup prompt](docs/agent/001-prompt.txt) | [Setup record and review](docs/agent/001-project-setup.md) · [client](client/src) · [server](server/src) · [architecture](docs/system/architecture.md) | Adopted the two-workspace scaffold, empty routers, type contracts and verification steps. The developer retains all business logic. |
| 2026-12-21 | OpenAI Codex · [Backend test prompt](docs/agent/002-prompt.txt) | [Test code](server/test) · [Phase 5 record](docs/agent/002-backend-tests.md) | Added HTTP scenarios and isolated service tests against the developer’s backend. Updated Jest and the test instructions without changing application logic. |
| 2026-12-21 | OpenAI Codex · [Backend documentation prompt](docs/agent/003-prompt.txt) | [Backend guides](docs/system) · [Phase 6 record](docs/agent/003-backend-docs.md) | Replaced the initial design proposals with the implemented behavior. Verified the setup, API walkthrough, database inspection and test commands in a disposable copy. |
| 2026-12-21 | OpenAI Codex · [Frontend UI prompt](docs/agent/004-prompt.txt) | [Vue screens](client/src/views) · [Components](client/src/components) · [Phase 7 record](docs/agent/004-frontend-ui.md) | Built the responsive presentation and development previews. Checked layouts down to 320px, keyboard behavior and accessibility. Left API calls, stores and business rules for the developer. |

The [agent records](docs/agent) contain the prompt, relevant output, integration decisions and checks for each use. The developer reviews generated code, tests and documentation.
