# Production order dashboard

[Setup](#setup) · [Architecture](#architecture) · [Components](#components) · [Pinia stores](#pinia-stores) · [API integration](#api-integration) · [Accessibility](#accessibility) · [Testing strategy](#testing-strategy)

The Vue 3 single-page app lets a manufacturing manager find work, create a production order and move it from **Pending** to **In Progress** to **Completed**. The server owns the shared queue, plant calendar, priority score and permitted transitions. The browser holds the current session, one page of results and at most one unconfirmed creation per tab.

## Setup

Use Node.js 24.12 or later in the 24.x line, npm 11 and a modern browser. Run these commands from the repository root in a POSIX shell. If you use nvm, `nvm install` and `nvm use` select the version in [`.nvmrc`](../../.nvmrc).

```sh
npm ci
npm run setup -w server
npm run dev
```

The root [development script](../../package.json) starts Vite on 5173 and Express on 3000 by default. Open [the dashboard](http://127.0.0.1:5173). On a fresh local installation, setup creates `server/.env`, the default database directory and one manager account. Sign in using the values of `SEED_USERNAME` and `SEED_PASSWORD` from that file. Running setup again preserves the account. Keep credentials out of client files.

**First check.** A new browser session normally receives a 401 from `POST /api/auth/refresh` and shows **Welcome back**. Sign in to see **Production orders**. A newly seeded database shows **No orders yet**. Reloading the same tab should restore the session and fetch the list again.

| Situation | What to do |
| --- | --- |
| API already running separately on 3000 | Run `npm run dev -w client` in another terminal. If both services are running, open the existing dashboard. |
| Testing the API directly | Use the [API walkthrough](api.md) with the running server. Signing in again replaces the previous manager session. |
| Vite cannot start or proxy a request | [Vite](../../client/vite.config.ts) requires port 5173. Check that it is free and that `BACKEND_URL` matches the running API origin without `/api`. For a persistent development override, use [client/.env.example](../../client/.env.example) as a template for `client/.env` and restart Vite. |
| Sign-in returns 403 | Check the browser origin against [`APP_ORIGINS`](setup.md#configuration). Use the same host throughout a session. Cookies for `localhost` and `127.0.0.1` are separate. |
| Building for deployment | `npm run build -w client` runs `vue-tsc` and writes `client/dist/`. Serve those files over HTTPS and route `/api` on that origin to Express. Configure the server’s allowed HTTPS origin. The Vite development proxy is absent from the static files. |

## Architecture

```mermaid
flowchart TB
  root["App.vue · restore session"] --> login["LoginView"]
  root --> dashboard["OrdersView"]
  dashboard <-->|"props and events"| widgets["Filters · list · pagination · dialog"]
  login -->|"login"| auth["Auth store"]
  dashboard -->|"logout"| auth
  dashboard -->|"order actions"| orders["Orders store"]
  orders -->|"authorize"| auth
  orders <-->|"draft"| tab[("sessionStorage")]
  auth -->|"session requests"| http["Axios · request"]
  orders -->|"order requests"| http
  http --> api["/api · Express"]
  classDef store fill:#e1faf0,stroke:#239767,color:#06390c
  class auth,orders store
```

[main.ts](../../client/src/main.ts) registers Pinia and imports the [shared styles](../../client/src/assets/styles/main.css). [App.vue](../../client/src/App.vue) calls `auth.restore()` on startup. It renders a loading screen during initialization, then chooses the sign-in view or the dashboard from `auth.user`. There is no URL router. The API independently authorizes protected requests.

Vue components own local form and focus behavior. Pinia lets the list, dialog and toolbar share one query and one set of pending flags. Axios centralizes transport and error handling. TypeScript describes the [session](../../client/src/types/user.types.ts) and [order](../../client/src/types/order.types.ts) contracts. The API validates incoming data and decides whether a write is allowed.

**Example workflow.** Selecting **Start** emits the displayed order. `OrdersView` calls `orders.advance(order)`, which sends the next status through `auth.authorized`. The store reloads the active query after the attempt if the same manager is still signed in. A row that was visible under **Pending** drops out once it becomes **In Progress**. Choose **All** to find it again.

## Components

| Source | Responsibility and interface |
| --- | --- |
| [LoginView](../../client/src/views/auth/LoginView.vue) | Checks for blank inputs, trims the username and preserves the entered password. Calls `auth.login`, toggles password visibility and shows pending and error feedback. |
| [OrdersView](../../client/src/views/orders/OrdersView.vue) | Connects both stores to the dialog, order confirmation, retry banner, sign-out and focus behavior. |
| [OrderFilters](../../client/src/components/orders/OrderFilters.vue) | Applies status immediately. Keeps date edits local until **Apply** or **Enter**. Emits `status`, `dueDate` and compact `sort` events. |
| [OrderList](../../client/src/components/orders/OrderList.vue) | Displays order ID, product, quantity, status, due date, numeric priority and the available action. Emits `sort`, `action` and `retry`. Distinguishes loading, failure, an empty queue and no matches. |
| [OrderPagination](../../client/src/components/orders/OrderPagination.vue) | Uses `page`, `pageSize` and `total` for the range and button limits. Emits `page` and `pageSize`. Offers 10, 25, 50 or 100 rows. |
| [CreateOrderDialog](../../client/src/components/orders/CreateOrderDialog.vue) | Exposes `open()` and `close()`. Receives the plant zone, busy state and server errors. Emits `submit` with a typed `CreateOrder` and `close` on dismissal. |
| [LoadingScreen](../../client/src/components/common/LoadingScreen.vue) | Displays a descriptive status during session restoration, order loads and sign-out. |

### Finding an order

The initial list shows the earliest due dates first. Select a status to filter immediately. **All** clears only the status. To filter by one date, type it or use the calendar, then select **Apply** or press **Enter**. Until then the list still uses the last applied date. Submitting an unchanged date sends no request. **Clear due date** (×) removes the date filter immediately and keeps the status.

Select **Priority** twice from the default view to put the highest scores first. On narrow screens, select **Priority** under **Sort by**, then choose **Sort descending** with the arrow. Each filter or sort change returns the list to page one.

### Creating an order

Use **New order**, enter the three required fields and select **Create order**. The dialog resets on opening and checks the values again on submission.

- **Product name** needs at least two Unicode code points after trimming.
- **Quantity** becomes a finite positive number. Fractional quantities such as `2.5` are valid.
- **Due date** is a `YYYY-MM-DD` calendar date. The first allowed date is tomorrow in `plantTimeZone` from the list response. The list formats dates in UTC so a browser time zone change cannot shift the displayed day.

After a successful save, the dialog closes and a status message shows the order number, for example **Order PO-42 created successfully.** The message clears the next time you open **New order**. The list returns to page one and keeps the active filters and sort. A new order is **Pending**, so it will be hidden if **Completed** is selected. Use the confirmation number to identify it after clearing filters.

**If the first list request fails**, select **Retry** before opening **New order**. The dialog is available even when the plant time zone has yet to load. Until the first successful response, only the server enforces a future date.

## Pinia stores

### Session

[`useAuthStore`](../../client/src/stores/auth.store.ts) keeps the access token in memory and exposes `user`, `isAuthenticated`, `initializing`, `busy` and `error`. Startup calls `restore` and form submission calls `login`. Both validate the returned user ID, username and access token. An anonymous restore is silent on 401. Other restoration failures and rejected sign-ins show feedback.

The browser manages the HTTP-only refresh cookie. The app takes the `sudu-session` Web Lock around login, refresh and logout requests when the browser supports it. Otherwise those calls run directly. This lock serializes cookie changes across cooperating same-origin tabs. Each tab still has its own Pinia session.

After the server confirms sign-out, the initiating tab sends a `logout` message on the `sudo-pod-auth` BroadcastChannel. Other open tabs on the same origin in the same browser profile clear their local session and saved retry. The orders store drops the rows and the sign-in page appears. The message carries no tokens and the receiving tabs make no second logout request. Without BroadcastChannel, the server still revokes access, but another tab can keep showing its last page until it requests data or reloads.

### Orders

[`useOrdersStore`](../../client/src/stores/orders.store.ts) watches `auth.user` immediately. A change resets query, results, pending flags and errors. For a signed-in manager it restores any matching draft and loads page one. Responses for an earlier user cannot populate the new manager’s screen.

| State and actions | Behavior |
| --- | --- |
| `query`, `result`, `load` | Start on page 1 with 10 rows sorted by due date ascending. Keep the requested query separate from the last successful page. If the requested page disappears, fetch the last valid page once. |
| `sort`, `setStatus`, `setDueDate`, `setPageSize`, `setPage` | Changing a filter, sort or page size resets the page to 1. A new sort field starts ascending. Click the active column header again to reverse it. On compact screens use the direction button beside **Sort by**. Page changes keep active filters. |
| `loading`, `saving`, `updatingId`, `busy` | Combine the three pending order operations with `auth.busy` to disable conflicting controls. `updatingId` marks the affected row. |
| `submit`, `draft`, `retryCreate`, `discardDraft` | Save one unconfirmed submission per tab and block another creation until it is resolved or discarded. Successful submissions and retries return the saved order to the view for confirmation. |
| `advance`, `actionError` | Offer **Start** for Pending and **Complete** for In Progress. Completed orders have no further action. Report conflicts and reload the list to show the latest server state. |
| `error`, `createError`, `fields` | A list failure offers **Retry** with the current query. Creation errors appear in the dialog or draft banner. `fields` associates server messages with individual inputs. |

## API integration

[`request<T>`](../../client/src/lib/http.ts) sends same-origin requests under `/api` with credentials and a 10-second timeout. It adds JSON, bearer and idempotency headers when supplied. A 204 resolves without data. A null or non-object response body otherwise produces an `ApiError` with status 502. Axios failures retain the response status, message and optional field errors. Timeouts and unreachable servers use status 0 when no response arrived.

| Request | Client behavior |
| --- | --- |
| [POST /api/auth/login](api.md#1-sign-in) | Send username and password. Store the manager and access token in memory. |
| [POST /api/auth/refresh](api.md#5-renew-the-session) | Send the refresh cookie automatically. Restore the session on startup or renew access after an order request returns 401. |
| [POST /api/auth/logout](api.md#6-sign-out) | Send the access token. On 401, attempt renewal and revoke once more. A confirmed logout clears the session and draft and [notifies other tabs](#session). If the session remains after a failure, show a retry message. |
| [GET /api/orders](api.md#3-list-orders) | Send the query as parameters. Render `items` in server order and use `total` for pagination. The UI filters by status and exact due date and sorts by `status`, `dueDate` or `priorityScore`. An exact score filter is available through the API only. |
| [POST /api/orders](api.md#2-create-an-order) | Send `productName`, `quantity` and `dueDate` with an `Idempotency-Key`. The server assigns the ID, Pending status and [priority](architecture.md#priority-score). Reload page one with the current filters and sort, then show the ID from the save response. |
| [PATCH /api/orders/:id](api.md#4-advance-production) | Send only the next status, for example `{"status":"In Progress"}`. A stale transition can return 409. |

### Session renewal

Access lasts up to 15 minutes. Rotation keeps the original seven-day refresh deadline. For a protected order operation, `auth.authorized` waits for any renewal already in progress. On a 401 it reuses a newer token if one arrived, or starts a shared refresh. It retries the operation once. A rejected refresh with 401, a changed manager ID or a second order 401 ends the current session. A transport failure alone does not establish that the session expired. See the [renewal sequence](architecture.md#session-renewal).

### Recovering an unconfirmed order

A timeout can occur after the server commits a creation. [The draft helper](../../client/src/utils/draft.ts) tries to save the manager ID, input and a UUID in `sessionStorage` under `sudo-pod:order-draft:v1` before sending. Restoring a draft checks ownership and input shape.

- **Retry saved order** sends the same values and key. The server can return the original receipt without inserting another row. A successful retry shows a confirmation such as **Order PO-42 confirmed successfully.** If storage was unavailable, retry in the current tab before reloading.
- **Discard** removes the local retry. It cannot undo a write that already reached the database.
- Success or a definite rejection with 400, 409, 413 or 415 clears the pending draft. If a saved retry is rejected, the dashboard shows the error. Other uncertain outcomes retain a retry while the session is active.

## Accessibility

The [light theme](../../client/src/assets/styles/main.css) uses locally served Figtree, visible keyboard focus and a reduced-motion rule for spinners, shimmer and transitions. Status text accompanies colored dots. Lucide icons are decorative where button text or an accessible name already describes the action.

| Interaction | What to verify |
| --- | --- |
| Keyboard navigation | Tab to **Skip to orders** and press Enter to focus the main region. The next Tab reaches **New order** when enabled. Labels identify the inputs and icon-only buttons. |
| Dialog | The native modal starts on **Product name**. Tab and Shift+Tab stay within the modal. Escape closes an idle dialog and returns focus to its trigger. Busy operations prevent dismissal. An unconfirmed submission moves focus to **Retry saved order**. Resolving the draft returns focus to **New order**. |
| Feedback | `aria-invalid` and `aria-describedby` connect controls to errors. Alerts announce failures. A polite status region presents the saved order number. During loading and sign-out a separate status overlay appears and the dashboard becomes inert. |
| Table and filters | Row headers identify orders, `aria-sort` marks the active column, `aria-pressed` identifies the selected status and the page range uses a polite live region. |
| Narrow screens | At 54rem and below, rows use a labeled grid and sorting moves to the toolbar. At 36rem and below, order details use two columns. Check at 320 CSS pixels for horizontal scrolling, reachable controls and readable labels. |

## Testing strategy

Run these checks from the repository root after `npm ci`. They need no running API or seed credentials.

```sh
npm run typecheck -w client
npm test -w client
npm run build -w client
```

[The test helper](../../client/test/dashboard.ts) mounts the actual app with Vue Test Utils and fresh Pinia instances. A controlled Axios adapter lets Vitest pause a request, inspect the busy UI and supply success or failure. The tests check both the outgoing request and the resulting screen. A fixed clock puts Shanghai on leap day while UTC is still on February 28.

| Suite | Cases | Risk covered |
| --- | ---: | --- |
| [Login](../../client/test/login.test.ts) | 3 | Blank or rejected credentials, restoration, sign-out and bounded retries |
| [Orders](../../client/test/order.test.ts) | 4 | Save and retry confirmations, renewal during creation, status updates, conflict recovery, draft replay and manager isolation |
| [Sorting](../../client/test/sorting.test.ts) | 2 | Sort direction and row order, compact controls, explicit date submission and retained filters |
| [UI](../../client/test/ui.test.ts) | 3 | Loading, errors and empty states, no request during date edits, field validation, pagination recovery and zero priority |

Use `npm test -w client -- sorting` to run one suite. Substitute `login`, `order` or `ui` as needed. [Backend tests](testing.md) separately exercise authorization, SQL ordering and persistence.

### Browser checks

The automated tests simulate the page and supply missing dialog methods. Use a real browser to check cookies, keyboard focus, native date entry and communication between tabs. See the [original browser checks](../agent/006-frontend-docs.md) and [Phase 14.1 review](../agent/007-phase-14-1.md#verification-results) for the checks already performed.

For a repeatable smoke check, start with an empty development queue. Signing in replaces the manager’s prior session, and this check writes an order.

1. Sign in and reload. Confirm the dashboard returns and the list loads.
2. Type a complete date with a two-digit day. Confirm focus stays in the field and no order request runs while typing. Press Enter to apply it. Choose **Apply** again and verify there is no extra request. Clear the date.
3. Select **Completed**. Open **New order** with the keyboard, dismiss it with Escape and confirm focus returns to **New order**. Reopen it and save a uniquely named item with quantity `2.5` and tomorrow’s plant date.
4. Note the confirmation number. **Completed** should still be selected and the new order should be hidden. Select **Pending**, find the same number and choose **Start**. Select **All**, choose **Complete** for that order and confirm it has no further action.
5. At 320 CSS pixels, check the date field, Apply and clear controls, compact sorting, confirmation text and dialog. Check reduced motion and announcements with the appropriate accessibility settings and tools.
6. Resolve any saved retry first. Open the same dashboard address in a second tab in the same browser profile. Let it restore the session, then sign out there. In a browser with BroadcastChannel support, both tabs should show sign-in without reloading. Reload once to confirm the session has ended.

## Assumptions and scaling

The prototype assumes one seeded manager, a shared queue and one plant calendar. Filtering, sorting and pagination run on the server, so the browser renders at most 100 rows per page even with thousands of orders. The client reloads the list after writes. Sign-out travels between supported tabs, but order changes appear in another tab only when it next loads the list.

If the queue grows, measure deep-page latency before replacing numbered pages with cursors. Any page cache would need keys for the user and complete query, plus invalidation after writes and sign-out. A separate order service could sit behind the same `/api/orders` route so the browser keeps one origin. See the [backend growth plan](architecture.md#growth-path) for database and service changes.
