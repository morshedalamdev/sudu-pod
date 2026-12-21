# 004 · Frontend UI

**2026-12-21 · OpenAI Codex · Phase 7**

[Exact request](004-prompt.txt) · [Initial requirements](001-prompt.txt) · [Visual references](../ref-ui) · [README usage entry](../../README.md#ai-usage-log) · [Delivery plan](../plan/phases.md)

## Preview states

Run `npm run dev -w client` from the repository root after `npm ci`. No backend or credentials are needed. Use **Preview dashboard** on the sign-in screen or open a link below. Each link selects a fixed example. Return to the dashboard link to leave a pending state.

| View | Development links |
| --- | --- |
| Sign in | [Ready](http://127.0.0.1:5180/) · [Submitting](http://127.0.0.1:5180/?preview=signing-in) · [Invalid credentials](http://127.0.0.1:5180/?preview=login-error) |
| Production orders | [List](http://127.0.0.1:5180/?preview=orders) · [Initial or blocking load](http://127.0.0.1:5180/?preview=initial) · [Loading a page](http://127.0.0.1:5180/?preview=loading) · [Updating a row](http://127.0.0.1:5180/?preview=updating) |
| List feedback | [No orders](http://127.0.0.1:5180/?preview=empty) · [No matches](http://127.0.0.1:5180/?preview=no-results) · [Request failed](http://127.0.0.1:5180/?preview=error) |
| New production order | [Ready](http://127.0.0.1:5180/?preview=create) · [Field errors](http://127.0.0.1:5180/?preview=form-error) · [Saving](http://127.0.0.1:5180/?preview=saving) |

[App.vue](../../client/src/App.vue) loads [UiPreview.vue](../../client/src/preview/UiPreview.vue) and [example orders](../../client/src/preview/orders.ts) only in development. Preview notices acknowledge events without creating a session, filtering records or changing orders. Production renders sign-in only until the developer connects session handling and dashboard access.

## Output and integration

| Output | How the references and requirements shaped it |
| --- | --- |
| [Entry page](../../client/index.html), [main.ts](../../client/src/main.ts) and [theme](../../client/src/assets/styles/main.css) | Fixed the favicon and stylesheet references. Applied the supplied palette, local Figtree subsets and visible focus styles. Added startup feedback before Vue mounts. |
| [LoginView](../../client/src/views/auth/LoginView.vue) | Used the supplied logo and artwork in the split layout. The panel becomes a compact banner on phones. Included username, password visibility, errors and pending feedback for the single-manager workflow. |
| [OrdersView](../../client/src/views/orders/OrdersView.vue), [filters](../../client/src/components/orders/OrderFilters.vue), [list](../../client/src/components/orders/OrderList.vue) and [pagination](../../client/src/components/orders/OrderPagination.vue) | Adapted the reference table, filter pills, status dots, sortable headers, range and page controls. Omitted search. At 864 CSS pixels and below, each row becomes a labeled grid and sorting moves to the toolbar. Completed rows have no action. |
| [Loading screen](../../client/src/components/common/LoadingScreen.vue) and list feedback | Used the recording's alternating skeleton widths and shimmer for page loads. Reduced motion suppresses animation. A blocking overlay makes the dashboard inert. Empty and filtered results have distinct messages. A failed request offers Retry. |
| [Creation dialog](../../client/src/components/orders/CreateOrderDialog.vue) | A native modal provides keyboard focus containment and Escape dismissal. It opens on product name, resets before reopening and returns focus to New order. Short screens scroll inside the dialog. Busy controls prevent conflicting actions. |

## Developer handoff

- Replace the development preview in the app entry with the authenticated flow during integration. Keep the [order types](../../client/src/types/orders.ts) aligned with the [API](../system/api.md). No server, HTTP client, Pinia store, token handling or order mutations were added in phase 7.
- `LoginView` accepts `busy`, `error` and `fields`. Its `submit` event provides native `FormData` with `username` and `password`.
- `OrdersView` takes `username`, an `orders` page and `filters`. Handle `status`, `dueDate`, `sort`, `page`, `pageSize`, `action`, `retry` and `logout`. Clearing status emits no value. Clearing the date emits an empty string. Sorting emits a field, including a repeated field for a direction change. The row action emits the displayed order. The developer chooses the next status and handles requests.
- Pass `blockingLabel` for initial load, blocking page changes or any full-screen wait. Use `loading` for skeleton rows and `updatingId` for row progress. `error` replaces the list with Retry. `actionError` leaves the list visible.
- The `create` event carries `productName`, `quantity` and `dueDate` as form strings. The browser provides required fields, name length, numeric input and positive fractional quantity feedback. Pass the first valid plant date as `minimumDueDate` in `YYYY-MM-DD` format. The preview leaves this unset. The developer handles date calculation, normalization, numeric conversion, validation, idempotency and persistence.
- Set `saving` while a create request is pending. Pass field message arrays via `fields` and a general failure via `createError`. Use the view's exposed `closeDialog()` after successful creation. Handle `close` to clear external errors. `openDialog()` is also exposed.

## Checks performed

- Ran `npm run typecheck` for both workspaces and `npm run build -w client` on Node 24.22.3. Inspected the generated bundle and opened the production preview with `?preview=orders`. It showed only sign-in and excluded the development fixtures.
- Used headless Chrome with Playwright to check 13 states at 21 widths from 320 to 1440 CSS pixels. All 273 layouts passed horizontal overflow checks. Also checked long product names, usernames and quantities, a 320 × 400 viewport, and the supplied date minimum.
- At widths 320, 768 and 1366, exercised password reveal, keyboard navigation, the skip link, opening the dialog, Tab and Shift+Tab, dismissal, immediate reopening, native constraints, event feedback, disabled controls and retry. Fixed a close-event timing issue by resetting before opening. Confirmed reduced motion stops the shimmer and a blocking operation disables an already open modal. The checks observed no API requests or page errors.
- Ran axe-core against the WCAG 2.0 and 2.1 A and AA rules on all 13 states at 320 and 1280 pixels. No violations were reported. These checks used temporary tooling outside the workspace. They do not establish full accessibility conformance or cover other browser engines, physical devices or assistive technology.
- Captured the three main screens at 320 and 1366 pixels for review outside the repository. Checked local links in the updated guides and ran `git diff --check`. The [README](../../README.md#preview-the-ui), [plan](../plan/phases.md), [setup](../system/setup.md) and [architecture](../system/architecture.md) now distinguish the development preview from the planned integration.
- No frontend test suite was added. The integrated dashboard check and Vue component tests remain in phases 11 and 12.

## Supporting Codex reviews

> Phase 7 UI. Give a concise independent checklist for staying within presentational scope and verifying keyboard and 320px usability against the user's original requirements. Read-only, no edits or external tools.

The review informed the props and events boundary, fixed development examples, keyboard checks and narrow-screen checks.

> Read-only review of the current Phase 7 Vue files. Look for actionable issues in responsive/accessibility behavior or integration contracts. Skip tool-driven browser checks as I am doing those. No edits. Prioritize any 2 important findings.

The review identified native modal behavior during a blocking request and missing column context when table headers are hidden. Added busy feedback inside the dialog and mobile screen-reader labels for order ID, product name and status.
