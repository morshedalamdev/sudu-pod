# 005 · Frontend tests

**2026-12-22 · OpenAI Codex · Phase 12**

[Exact request](005-prompt.txt) · [Initial requirements](001-prompt.txt) · [README usage entry](../../README.md#ai-usage-log) · [Delivery plan](../plan/phases.md)

## Output and rationale

The tests exercise the developer’s integrated client at `0eb5c37`. They mount [App.vue](../../client/src/App.vue) and interact through forms, buttons and list controls. They check the resulting screen and the requests that left the client.

| Suite | Cases | What a failure would mean for a manager |
| --- | ---: | --- |
| [Login](../../client/test/login.test.ts) | 3 | A private screen appears during restoration, blank or rejected credentials prevent recovery, a valid login or logout fails, or repeated unauthorized responses keep retrying. |
| [Orders](../../client/test/order.test.ts) | 4 | A retry changes the order or its key, a draft vanishes after a reload or appears for another manager, the wrong status is sent, or a conflict leaves a stale action on screen. |
| [Sorting](../../client/test/sorting.test.ts) | 2 | The active sort indicator disagrees with the query or returned rows, changing fields keeps the wrong direction, or compact controls lose filters or the page reset. |
| [UI](../../client/test/ui.test.ts) | 3 | Pending controls permit conflicting actions, a failed list looks empty, validation messages lose their field associations, or a shrinking result set strands the manager on a missing page. |

The [test helper](../../client/test/dashboard.ts) installs an Axios adapter while the app creates its HTTP client. Requests remain pending until the test supplies a response. Every reply verifies the expected method and path. An unexpected request fails the test. This exercises the real Vue components, Pinia stores, JSON serialization, headers and error mapping without a server, a database or real credentials.

Each mount uses a fresh Pinia instance. A remount within a test keeps the same tab storage for draft recovery. Teardown unmounts the app, disposes the store, clears session storage and restores the clock. The fixed instant is February 29 in Shanghai and February 28 in UTC, so the expected first valid due date is March 1, 2032. Only the missing native dialog methods are supplied on the mounted jsdom element.

Removed `--passWithNoTests` from the [client script](../../client/package.json). Updated the README, plan and existing system guide references to match the integrated client, retry handling and Vite proxy. No production code, dependencies, lockfile, server data or credentials changed.

## Reproduce

Use Node 24.12 or later in the 24.x line and npm 11. Run `npm ci` at the repository root on a fresh checkout.

```sh
npm test -w client
npm test -w client -- login
npm test -w client -- order
npm test -w client -- sorting
npm test -w client -- ui
npm run typecheck
npm run build -w client
npm test
```

## Verification and limits

- On Node 24.24.0 and npm 11.6.2, all four focused commands passed individually. Workspace type checking and the Vite production build passed.
- All 12 frontend cases also passed in shuffled order with `TZ=America/Los_Angeles` and seed 1201, and with `TZ=UTC` and seed 1202. Use `TZ=UTC npm test -w client -- --sequence.shuffle --sequence.seed=1202` to repeat the second run.
- The sandbox blocked temporary loopback listeners during the first workspace run. With loopback access, `npm test` passed all 12 Vitest cases and all 36 Jest cases. The frontend suite itself needs no listener.
- A separate headless Chrome check used the compiled client and intercepted API responses at widths of 320, 768 and 1366 CSS pixels. Keyboard login, the inert loading state, opening and dismissing the native dialog with Escape, focus return, sorting and horizontal overflow checks passed. This was a one-time browser check. The committed suite runs in jsdom and cannot verify layout or native browser focus behavior.
- Checked the README’s Vite port and proxy target using the resolved configuration. Live cookies, the real proxy connection, backend persistence and cross-tab behavior remain outside the frontend suite. The developer owns the integrated dashboard check.

## Finding for developer review

In the compiled client, restore a session and return 500 for the first order list. Open **New order** and submit a valid name and quantity with a past date. Chrome sent the date to the intercepted endpoint. A simulated 400 response displayed the server error. The [dialog](../../client/src/components/orders/CreateOrderDialog.vue) only calculates a minimum date when the [order store](../../client/src/stores/orders.store.ts) has received the plant time zone. The server still enforces the date rule. Consider disabling creation until the plant time zone is available. No business rule was changed.

## Supporting Codex reviews

> Phase 12 read-only review. Inspect current frontend integration and suggest the highest-value focused login/order/sorting/UI test cases or concrete risks. No edits or test runs. I am implementing and logging the tests.

The review guided the session, saved draft, calendar, pagination and loading cases. It also raised the missing time zone after an initial load failure, which the Chrome check reproduced.

> Review the new client/test files read-only for material gaps or brittle assertions against this app. No edits, commands running tests or other changes. Return up to three concrete suggestions.

The follow-up review led to a successful retry on the same login form, distinct ID, date and priority ordering, and a rejected renewal followed by a different manager signing in.
