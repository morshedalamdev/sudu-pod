# Production Order Dashboard

A production order tells a team what to make, how much to make and when it’s due. This prototype for SuDu AI gives a shift manager one place to create orders, decide what to start next and record when work finishes. Each row shows the order number, product, quantity, status, due date and suggested priority.

[Run locally](#run-locally) · [Try an order](#try-an-order) · [How it works](#how-it-works) · [Testing strategy](#testing-strategy) · [AI Usage Log](#ai-usage-log)

## Live demo

[Open the live dashboard](https://sudu-pod.vercel.app/)

- **Username** `manager`
- **Password** `123456789`

## Try an order

Sign in with your manager account. If this is your first visit, [set up the dashboard](#run-locally) first. This example saves one order in your local copy.

1. Select **All** and clear any due date filter. Choose **New order**.
2. Enter **Valve** as the product, **100** as the quantity and **tomorrow’s date** using the calendar. Choose **Create order**.
3. Look for a confirmation such as **Order PO-1 created successfully.** Your order number may differ. The new order starts as **Pending** with a priority of **80**.
4. Find your order number and select **Start** when work begins. The status changes to **In Progress**. Select **Complete** when the job is finished.
5. Reload the page and select **Completed**. Find the same order number. A completed order has no further action.

You can use the keyboard throughout. Press **Tab** to move between controls, **Shift+Tab** to go back and **Escape** to close the form before saving. [Keyboard and screen layout checks](docs/system/frontend.md#accessibility) explain what to expect on a phone or with a keyboard.

### Find the right work

Choose **Status**, **Due date** or **Priority** to sort the list. Select the same heading again to reverse the order. On a phone, use **Sort by** and the arrow beside it.

| What you want to do                       | How to do it                                                                                                                                                                                |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| See orders due on one day                 | Type a date or use the calendar, then choose **Apply** or press **Enter**. You can finish typing before the list changes.                                                                   |
| Show every order again                    | Select **All** to clear the status and use the **×** beside the date to clear the day. Each filter works independently.                                                                     |
| See the highest priorities first          | From the default view, select **Priority** twice. The first click sorts lowest first. On a phone, choose **Priority**, then press the arrow once.                                           |
| Find an order after saving or starting it | Saving takes you to page one and keeps your filters. A new **Pending** order stays hidden under **Completed**. Select **All**, filter by its due date and look for the confirmation number. |
| Browse a longer list                      | Use the page arrows or change **Rows** from 10 to 25, 50 or 100. The earliest due dates appear first by default.                                                                            |

### What the priority score means

A higher score suggests a job may need attention sooner. The [formula](docs/system/architecture.md#priority-score) combines order size and time until the deadline on a scale of 0 to 100. An order for 100 valves scores **80** if due tomorrow and **50** if due in 15 days. The score stays fixed after creation, so check the due date too. This prototype uses a simple rule and requires no external AI service.

### If a save is interrupted

If you see **Order unconfirmed**, reconnect and choose **Retry saved order**. The dashboard reuses the original request so the server can confirm an order it already saved without adding a duplicate. A successful retry shows the order number, for example **Order PO-1 confirmed successfully.**

Keep the same tab open. The browser usually remembers the order details if you reload. If you see **Retry before reloading this tab**, reconnect and retry first. **Discard** removes the reminder and the option to retry. It cannot undo an order already saved. Resolve any unconfirmed order before signing out.

## Run locally

Use **Node.js 24.x** (at least 24.12) and **npm 11**. If you use nvm, run `nvm install` and `nvm use` from the project folder to select the version in [`.nvmrc`](.nvmrc).

Download or clone this repository. Open a terminal in the folder containing `client/`, `server/` and `package-lock.json`. Run these commands in order to install the software, create the manager account and start the dashboard.

```sh
npm ci
npm run setup -w server
npm run dev
```

1. Leave the terminal open. The last command starts both the dashboard and the server.
2. Open [the local dashboard](http://127.0.0.1:5173). In your editor, open the private file `server/.env` that setup generated.
3. Enter the value of `SEED_USERNAME` (normally `manager`) and the generated `SEED_PASSWORD`. Keep this file private. A new database shows **No orders yet**.
4. [Try the valve order](#try-an-order). Press **Ctrl+C** in the terminal when you finish. Next time, just run `npm run dev`.

Setup creates `server/data/` and `server/data/database.sqlite` automatically. Running setup again preserves the existing account and orders. Changing `SEED_PASSWORD` in the file won’t reset an existing account.

The dashboard uses port **5173** and sends requests to the server on **3000**. No client environment file is needed with these defaults. If a port is busy or sign-in fails, see [setup and troubleshooting](docs/system/setup.md#troubleshooting).

## Scope and assumptions

- Setup creates one manager account and one shared order list. Signing in again replaces the previous session. In supported browsers, signing out also signs out other tabs open at the same dashboard address in the same browser profile. Those tabs lose any unconfirmed order details.
- A product name needs at least two characters after trimming spaces. Quantity must be greater than zero. Fractions such as `2.5` are allowed.
- Due dates must be later than today at the plant. The server’s time zone defines the plant calendar. The API uses `YYYY-MM-DD`.
- Orders move forward one step at a time. Check the product, quantity and due date before saving. After creation, only the status can change. Completed orders stay on the list.
- The list refreshes after changes you make. Reload to see changes from another tab. If the list fails to load, select **Retry**.

## How it works

When you choose **Start**, the server checks your session and confirms that the order is still pending. It records the change and a [log entry](docs/system/database.md) with the manager, action, order number and time. The dashboard shows the current status. If another request already started the order, you’ll see a conflict message and the dashboard will fetch the latest list.

**Vue dashboard → Pinia stores → Axios → Express REST API → order service → repository → SQLite**

| Technical choice                                                                 | Why it fits this project                                                                                                                                                                                                     |
| -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Vue 3, Pinia and Axios](docs/system/frontend.md#architecture)                   | Vue updates the screen in place. Pinia shares order and sign-in state across the page. Axios gives all requests the same timeout and error handling.                                                                         |
| [Node.js, Express, TypeScript and Zod](docs/system/architecture.md#request-flow) | Keeping web requests, production rules and database queries separate makes the rules easier to test. TypeScript checks the code and Zod checks incoming data.                                                                |
| [SQLite](docs/system/database.md)                                                | One file keeps installation simple. Each change and its activity record succeed or fail together. SQLite handles one writer at a time.                                                                                       |
| [Authentication](docs/system/architecture.md#session-renewal)                    | Argon2id protects stored passwords. The server limits failed sign-ins and checks every order request. Access tokens (JWTs) last up to 15 minutes. A browser-managed cookie allows renewal for up to seven days from sign-in. |

The [API walkthrough](docs/system/api.md) covers sign-in, renewal and sign-out, plus the three protected order operations. Use [`GET /api/orders`](docs/system/api.md#3-list-orders) to list, [`POST /api/orders`](docs/system/api.md#2-create-an-order) to create and [`PATCH /api/orders/:id`](docs/system/api.md#4-advance-production) to advance an order. The repository includes the [database schema](server/src/db/schema.sql) and [manager seed](server/src/db/seed.ts).

### Scaling to thousands of orders

The server filters and sorts before sending one page of up to 100 rows. Order numbers break ties. A local check with 10,000 sample orders verified page boundaries and filtered totals. SQLite used indexes for due date and priority sorting. Sorting by workflow stage required an extra sort. Production traffic and simultaneous users still need load testing.

If later pages slow down, use the last sort value and order number to fetch the next page. If simultaneous writes queue up, move storage to PostgreSQL. Share sessions and login limits before distributing requests across multiple servers. Cache frequent reads only if measurements justify it, and invalidate those entries after writes.

If order management needs to grow independently, move its rules, storage and activity records into a separate service behind the same `/api/orders` routes. The dashboard can keep its existing URLs. See the [growth plan](docs/system/architecture.md#growth-path).

## Testing strategy

The **48 automated tests** use their own data and can run with the development server stopped. After `npm ci`, run these checks from the project root.

```sh
npm run typecheck
npm test
npm run build
```

| Automated checks                                                                              | What they protect                                                                                                                                   |
| --------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| [3 order service unit tests](server/test/orders.service.test.ts) with Jest                    | Correct filters and totals, prevention of skipped stages and detection of conflicting updates.                                                      |
| [33 API tests](docs/system/testing.md) with Jest                                              | All six routes with a fresh in-memory database. These cover invalid orders, session renewal, duplicate submissions and recovery from failed writes. |
| [12 dashboard tests](docs/system/frontend.md#testing-strategy) with Vitest and Vue Test Utils | Real views and stores with simulated server replies. They check sign-in, confirmations, recovery, sorting, filters, paging and error messages.      |

Run `npm test -w client` or `npm test -w server` to check one side. The [browser checklist](docs/system/frontend.md#browser-checks) covers what the automated tests cannot fully reproduce, including keyboard entry, phone layouts and signing out across tabs.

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
