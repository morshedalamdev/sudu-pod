# sudo-pod

A production order dashboard for manufacturing managers at SuDu AI. The backend supports signing in, creating orders, listing work by priority or deadline and advancing orders from **Pending → In Progress → Completed**.

**Phase 13 is complete.** The [frontend guide](docs/system/frontend.md) covers the integrated Vue dashboard, from local setup through recovery of an unconfirmed order. The [delivery plan](docs/plan/phases.md) tracks the final project review.

## Run locally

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

Expect `401 Unauthorized` and `{"message":"Sign in again."}`. To use the dashboard with this API, run the following in the second terminal.

```sh
BACKEND_URL=http://127.0.0.1:3100 npm run dev -w client
```

Open [the dashboard](http://127.0.0.1:5173) and sign in with the local seed credentials. The [API walkthrough](docs/system/api.md) uses port 3100. Express and the [Vite proxy](docs/system/setup.md#other-run-modes) both default to port 3000.

## Project guides

| Guide | What to look up |
| --- | --- |
| [Vue dashboard](docs/system/frontend.md) | [Setup](docs/system/frontend.md#setup), [architecture](docs/system/frontend.md#architecture), [components](docs/system/frontend.md#components), [Pinia stores](docs/system/frontend.md#pinia-stores) and [API integration](docs/system/frontend.md#api-integration) |
| [Dashboard verification](docs/system/frontend.md#accessibility) | Keyboard and mobile behavior, [test strategy](docs/system/frontend.md#testing-strategy) and browser checks |
| [Backend setup](docs/system/setup.md) | Environment variables, seed behavior, local ports, builds and troubleshooting |
| [Backend architecture](docs/system/architecture.md) | Request flow, session renewal, priority calculation, decisions and scaling |
| [SQLite database](docs/system/database.md) | Tables, indexes, transaction boundaries, audit records and safe inspection |
| [REST API](docs/system/api.md) | All six endpoints, runnable requests, response examples, filters, retries and errors |
| [Backend testing](docs/system/testing.md) | Suite rationale, isolation, focused commands and coverage limits |

## Architecture and assumptions

The project uses npm workspaces for the Vue client and the TypeScript server. Vue 3 views use Pinia to share session, order and pending state across components. Axios sends requests to `/api`. The browser renders one server-sorted page at a time and keeps a retry key for an unconfirmed creation.

Express routes authenticate requests and validate input with Zod. Services apply session and order rules. Repositories use `better-sqlite3` to commit each successful write with its audit record. SQLite keeps local setup simple. Argon2id protects stored passwords and `jose` handles JWTs. Checking the session on protected requests makes logout effective immediately.

The initial deployment assumes one manager, one shared order queue and one plant time zone. The server calculates a mock priority from quantity and days until delivery when each order is created.

For thousands of orders, the API caps pages at 100 rows and uses indexes for common queries. If write contention grows, move persistence to a shared database before scaling the API horizontally. The [growth plan](docs/system/architecture.md#growth-path) covers shared rate limits, load balancing and extracting order management as a separate service.

## Testing strategy

After `npm ci`, run these commands at the repository root. The tests need no running server, seed credentials or persistent database.

```sh
npm run typecheck
npm test -w client
npm test -w server
```

Run `npm test` for both workspaces. Vitest and Vue Test Utils run [12 frontend scenarios](docs/system/frontend.md#testing-strategy) with the real Vue views, Pinia stores and Axios request handling. A test adapter supplies responses without network access. To focus on one suite, use `npm test -w client -- sorting` or replace `sorting` with `login`, `order` or `ui`.

Jest runs 33 HTTP scenarios and three isolated service tests. They cover all six endpoints, including session rotation, competing writes and rollback on audit failure. Every HTTP scenario gets its own loopback listener and in-memory SQLite database. See [backend testing](docs/system/testing.md) for coverage commands.

## Why this matters for manufacturing

Managers spend time asking which orders are open, checking deadlines and copying updates between lists. A shared queue with due dates, status changes and a suggested priority can cut those follow-ups and make urgent work easier to spot. That supports SuDu AI’s goal of automating 80% of routine operations. To measure this feature’s contribution, compare time spent on order checks and manual follow-ups per shift before and after rollout.

## AI Usage Log

| Date | Tool and exact prompt | Relevant output | How it was used |
| --- | --- | --- | --- |
| 2026-12-21 | OpenAI Codex · [Project setup prompt](docs/agent/001-prompt.txt) | [Setup record and review](docs/agent/001-project-setup.md) · [client](client/src) · [server](server/src) · [architecture](docs/system/architecture.md) | Adopted the two-workspace scaffold, empty routers, type contracts and verification steps. The developer retains all business logic. |
| 2026-12-21 | OpenAI Codex · [Backend test prompt](docs/agent/002-prompt.txt) | [Test code](server/test) · [Phase 5 record](docs/agent/002-backend-tests.md) | Added HTTP scenarios and isolated service tests against the developer’s backend. Updated Jest and the test instructions without changing application logic. |
| 2026-12-21 | OpenAI Codex · [Backend documentation prompt](docs/agent/003-prompt.txt) | [Backend guides](docs/system) · [Phase 6 record](docs/agent/003-backend-docs.md) | Replaced the initial design proposals with the implemented behavior. Verified the setup, API walkthrough, database inspection and test commands in a disposable copy. |
| 2026-12-21 | OpenAI Codex · [Frontend UI prompt](docs/agent/004-prompt.txt) | [Vue screens](client/src/views) · [Components](client/src/components) · [Phase 7 record](docs/agent/004-frontend-ui.md) | Built the responsive presentation and development previews. Checked layouts down to 320px, keyboard behavior and accessibility. Left API calls, stores and business rules for the developer. |
| 2026-12-22 | OpenAI Codex · [Frontend test prompt](docs/agent/005-prompt.txt) | [Test code](client/test) · [Phase 12 record](docs/agent/005-frontend-tests.md) | Added 12 scenarios for the integrated client, checked the compiled dashboard in Chrome and removed the empty-suite allowance. Application logic is unchanged. |
| 2026-12-22 | OpenAI Codex · [Frontend documentation prompt](docs/agent/006-prompt.txt) | [Frontend guide](docs/system/frontend.md) · [Phase 13 record](docs/agent/006-frontend-docs.md) | Documented the implemented views, stores, HTTP behavior and accessibility checks. Verified the setup and order recovery flow against a disposable database. |

The [agent records](docs/agent) contain the prompt, relevant output, integration decisions and checks for each use. The developer reviews generated code, tests and documentation.
