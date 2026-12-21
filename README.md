# Production Order Dashboard

A shift manager can see what’s due, start a job and mark it complete in one place. Each order shows its number, product, quantity, due date, status and suggested priority.

[Run locally](#run-locally) · [Try an order](#try-an-order) · [How it works](#how-it-works) · [Tests](#testing-strategy) · [AI Usage Log](#ai-usage-log)

## Why this matters on the factory floor

At shift handover, a manager can select **Pending**, pick tomorrow’s date and sort by **Priority** to see which jobs need attention first. The dashboard calculates a score for each order and records every status change. That cuts down on manual ranking and follow-up calls while leaving the manager in charge of the schedule. It’s one step toward SuDu AI’s goal of automating 80% of routine operations. A pilot could track minutes spent checking orders and the number of follow-up calls per shift to see how much time the team saves.

## Run locally

Use **Node.js 24.x** (24.12 or newer) and **npm 11**. If you use nvm, run `nvm install` and `nvm use` in the project folder to select the version in [`.nvmrc`](.nvmrc).

### First run

Open a terminal in the project root, alongside `client/` and `server/`. Run these commands in Bash or Zsh.

```sh
npm ci
mkdir -p server/data
npm run setup -w server
npm run dev
```

1. Leave the terminal open. The last command starts both the dashboard and the API.
2. Find your sign-in details in `server/.env`. Setup generates this private file for you. There’s no need to copy the example files.
3. Open [the dashboard on port 5173](http://127.0.0.1:5173) and sign in with the values of `SEED_USERNAME` (normally `manager`) and `SEED_PASSWORD`.
4. Expect **No orders yet**. A fresh setup creates one manager and an empty order list in `server/data/database.sqlite`.

Press **Ctrl+C** to stop both processes. Next time, run just `npm run dev`. Repeating setup keeps existing orders and does not reset the manager’s password.

**Testing the API directly?** The dashboard forwards `/api` to port **3000**. When following the [standalone examples](docs/system/api.md#run-the-examples) with this setup, use `API=http://127.0.0.1:3000/api` in place of the example’s port 3100. See [troubleshooting](docs/system/setup.md#troubleshooting) for setup issues.

## Try an order

This walkthrough saves one order in your local database. Start with **All** selected and the due date filter clear.

1. Select **New order**. Enter **Valve**, a quantity of **100** and **tomorrow’s date** using the calendar. Choose **Create order**.
2. Find the new order number. Its status should be **Pending** and its priority **80**.
3. Choose **Start**. The status changes to **In Progress**. Choose **Complete** when the job is finished. A **Completed** order has no further action.
4. Reload the page and filter by **Completed**. The same order should still be there.

Select **Status**, **Due date** or **Priority** to sort the list. On a phone, use **Sort by**. If an order disappears after an update, check the filters. A job you just started leaves the **Pending** list.

**If the connection drops while saving**, choose **Retry saved order** when you reconnect. The server recognizes the original submission and avoids creating a second order. If your browser allows storage, you can reload the same tab and still retry. **Discard** clears the retry and leaves any saved order in place.

## What the dashboard assumes

- The prototype has one manager account and one shared order list. A new sign-in replaces the previous session.
- Product names need at least two characters after trimming spaces. Quantities must be positive and may include fractions.
- Due dates must be after today on the plant’s calendar. The server’s time zone defines the plant’s day. The API uses `YYYY-MM-DD`.
- Orders move forward one step at a time. The manager decides when work starts and finishes.
- [Priority](docs/system/architecture.md#priority-score) is a rule-based score from 0 to 100. Larger orders and closer deadlines raise the score. An order for 100 units scores **80** if due tomorrow and **50** if due in 15 days. The score stays fixed after creation. No external AI service is involved.

## How it works

**Vue 3 dashboard → Pinia stores → Axios → Express REST API → services → repositories → SQLite**

When a manager selects **Start**, the dashboard asks the server to move that order to **In Progress**. The server checks the session and the current status, then saves the change and its history together. If someone already started the order, the dashboard reports the conflict and reloads the list.

| Choice                                                                      | Why it fits                                                                                                                                                                                                                                                        |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [Vue 3 and Pinia](docs/system/frontend.md#architecture)                     | The form, filters and list share the same order data and loading state. Vue updates the screen without a page reload.                                                                                                                                              |
| [Node.js, Express and TypeScript](docs/system/architecture.md#request-flow) | Separating routes, order rules and database queries lets us test each decision independently. TypeScript checks the code and Zod validates incoming data.                                                                                                          |
| [SQLite](docs/system/database.md)                                           | A single file keeps setup simple. Transactions save an order and its history together or roll both back. SQLite handles one writer at a time.                                                                                                                      |
| [Authentication](docs/system/architecture.md#session-renewal)               | Argon2id protects stored passwords. An access token (JWT) expires within 15 minutes. The browser can renew access for up to seven days using an HTTP-only cookie. The API checks the session on every order request so it can reject signed-out users immediately. |

The protected order routes are [`GET /api/orders`](docs/system/api.md#3-list-orders), [`POST /api/orders`](docs/system/api.md#2-create-an-order) and [`PATCH /api/orders/:id`](docs/system/api.md#4-advance-production). The [database schema](server/src/db/schema.sql) and [manager seed](server/src/db/seed.ts) are included in the repository.

### Scaling to thousands of orders

The server filters and sorts the full list, then sends only the requested page (10 orders by default, up to 100). Order numbers break ties so equally ranked jobs appear in a consistent order.

A local check with 10,000 sample orders verified page boundaries and filtered totals. SQLite used indexes for due date and priority sorting. Sorting by workflow stage needed a temporary sort. A production load test should measure that query and later pages first. If skipping earlier rows gets slow, use the last sort value and order ID as a cursor.

If simultaneous writes become a bottleneck, move storage to PostgreSQL. Share sessions and login limits before adding more API servers behind a load balancer. If orders need to scale independently, move the order rules, storage and history into a separate service behind the existing `/api/orders` routes. The [growth plan](docs/system/architecture.md#growth-path) covers caching and service boundaries.

## Testing strategy

Run these checks from the project root after `npm ci`. The tests use their own data and require no running development server.

```sh
npm run typecheck
npm test
npm run build
```

| Tests                                                                                      | What they check                                                                                                                                                                     |
| ------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [3 backend unit tests](server/test/orders.service.test.ts) · Jest                          | The order service passes the right filters to storage, prevents skipped stages and reports a conflict if an order changes during an update.                                         |
| [33 API tests](docs/system/testing.md) · Jest                                              | Requests go through Express with a fresh in-memory SQLite database. The tests cover all six routes, including invalid orders, session renewal, duplicate retries and failed writes. |
| [12 dashboard tests](docs/system/frontend.md#testing-strategy) · Vitest and Vue Test Utils | The actual views and stores receive controlled API responses. Tests check what the manager sees during sign-in, creation, sorting, paging and recovery from errors.                 |

Run `npm test -w client` or `npm test -w server` to check one side. For a browser check, open **New order** with the keyboard, press **Escape** and confirm focus returns to the button. Then [try an order](#try-an-order) on a narrow screen. The [accessibility checklist](docs/system/frontend.md#accessibility) covers focus, labels and mobile layout.

### Known browser limitations

- In Brave, typing the day into the due date filter can apply a partial date. Use the calendar picker to select the full date.
- Signing out ends API access, but another open tab may still show previously loaded orders until its next request. Close other dashboard tabs on a shared computer.

## AI Usage Log

| Date       | Tool and exact prompt                                                     | Relevant output                                                                                                                                        | How it was used                                                                                                                                                                              |
| ---------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-21 | OpenAI Codex · [Project setup prompt](docs/agent/001-prompt.txt)          | [Setup record and review](docs/agent/001-project-setup.md) · [client](client/src) · [server](server/src) · [architecture](docs/system/architecture.md) | Adopted the two-workspace scaffold, empty routers, type contracts and verification steps. The developer retains all business logic.                                                          |
| 2026-12-21 | OpenAI Codex · [Backend test prompt](docs/agent/002-prompt.txt)           | [Test code](server/test) · [Phase 5 record](docs/agent/002-backend-tests.md)                                                                           | Added HTTP scenarios and isolated service tests against the developer’s backend. Updated Jest and the test instructions without changing application logic.                                  |
| 2026-12-21 | OpenAI Codex · [Backend documentation prompt](docs/agent/003-prompt.txt)  | [Backend guides](docs/system) · [Phase 6 record](docs/agent/003-backend-docs.md)                                                                       | Replaced the initial design proposals with the implemented behavior. Verified the setup, API walkthrough, database inspection and test commands in a disposable copy.                        |
| 2026-12-21 | OpenAI Codex · [Frontend UI prompt](docs/agent/004-prompt.txt)            | [Vue screens](client/src/views) · [Components](client/src/components) · [Phase 7 record](docs/agent/004-frontend-ui.md)                                | Built the responsive presentation and development previews. Checked layouts down to 320px, keyboard behavior and accessibility. Left API calls, stores and business rules for the developer. |
| 2026-12-22 | OpenAI Codex · [Frontend test prompt](docs/agent/005-prompt.txt)          | [Test code](client/test) · [Phase 12 record](docs/agent/005-frontend-tests.md)                                                                         | Added 12 scenarios for the integrated client, checked the compiled dashboard in Chrome and removed the empty-suite allowance. Application logic is unchanged.                                |
| 2026-12-22 | OpenAI Codex · [Frontend documentation prompt](docs/agent/006-prompt.txt) | [Frontend guide](docs/system/frontend.md) · [Phase 13 record](docs/agent/006-frontend-docs.md)                                                         | Documented the implemented views, stores, HTTP behavior and accessibility checks. Verified the setup and order recovery flow against a disposable database.                                  |

The [agent records](docs/agent) contain the prompt, relevant output, integration decisions and checks for each use. The developer reviews generated code, tests and documentation.
