# Delivery plan

The developer owns the application logic and reviews generated work. The agent provides scaffolding, presentation, selected tests and documentation. The integrated dashboard includes the Phase 14.1 refinements. See the [current setup](../../README.md#run-locally) and [browser checklist](../system/frontend.md#browser-checks).

| Phase | Owner     | Deliverable                                                                                                                                                                              |
| ----- | --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1     | Agent     | Local Git, npm workspaces, build and test tooling, app entry points, order contracts, architecture and usage log                                                                         |
| 2     | Developer | SQLite initialization, one seeded manager, login throttling, password checks, JWT lifecycle and route protection                                                                         |
| 3     | Developer | Order persistence, list/create/status operations, validation, mock priority and transactional release records                                                                            |
| 4     | Developer | Exercise the six HTTP paths, including authorization, invalid input, filtering and persistence                                                                                           |
| 5     | Agent     | Exercise all six API endpoints from a manager's perspective and isolate the core order service decisions in Jest                                                                         |
| 6     | Agent     | [Setup](../system/setup.md), [architecture](../system/architecture.md), [database](../system/database.md), [API examples](../system/api.md) and [testing strategy](../system/testing.md) |
| 7     | Agent     | [Responsive login, order dashboard and creation dialog](../agent/004-frontend-ui.md) with development previews down to 320px                                                             |
| 8     | Developer | Implement Axios requests, token renewal and one retry                                                                                                                                    |
| 9     | Developer | Implement session and order state in Pinia                                                                                                                                               |
| 10    | Developer | Connect login, dashboard access, order actions, form validation and pending states                                                                                                       |
| 11    | Developer | Exercise the integrated dashboard with keyboard, narrow screens and session expiry                                                                                                       |
| 12    | Agent     | [Test login, orders, sorting and UI behavior](../agent/005-frontend-tests.md) with Vitest and Vue Test Utils                                                                             |
| 13    | Agent     | [Document the frontend](../system/frontend.md), including setup, stores, API integration, accessibility and testing                                                                      |
| 14    | Developer | Recheck the README, architecture, assumptions, AI usage records and clean setup against the finished application                                                                         |

## Dashboard acceptance criteria

- Follow the [visual references](../ref-ui) with the supplied logo, artwork, Figtree and light palette. Keep the single-manager login simple. Omit search and third-party sign-in controls.
- Show order ID, product name, quantity, status, due date, priority and available actions. Keep the list usable on narrow screens. Provide pagination, status and due-date filters, and sorting by status, due date or priority score.
- Open a creation dialog with a product name, numeric quantity and date picker. Associate errors with their inputs. Support keyboard operation, visible focus, dialog focus containment, Escape and focus return.
- Show a loading screen on initial load, page changes and blocking requests. Disable controls whose actions conflict with a pending request. Announce progress, distinguish an empty result from a failed request and provide a retry on failure.
- Offer only the next status action. Completed orders have no forward action. Keep the dashboard behind authentication.

## Focused test strategy

| Check                                                           | Why it matters                                                                                                                                                  |
| --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Login](../../server/test/login.test.ts)                        | Verify the returned manager profile, cookie settings, form feedback, indistinguishable credential errors and recovery after throttling.                         |
| [Order flow](../../server/test/order-flow.test.ts)              | Show that retries and competing actions cannot create duplicate orders or skip production stages. Check persisted results and audit records.                    |
| [Order query](../../server/test/order-query.test.ts)            | Keep filtered totals and page boundaries stable, including tied dates, zero priority, empty results and reversed sorting.                                       |
| [Auth session](../../server/test/auth-session.test.ts)          | Exercise the 15-minute access boundary, rotation, concurrent refreshes, the seven-day deadline, session replacement and logout.                                 |
| [Error handling](../../server/test/error-handling.test.ts)      | Confirm useful JSON errors for bad requests and verify that failed audit writes leave orders and sessions recoverable.                                          |
| [Order service units](../../server/test/orders.service.test.ts) | Stub repository calls to check query forwarding and totals, reject a skipped step before writing, and surface a concurrent change between reading and updating. |
| [Frontend login](../../client/test/login.test.ts)               | Keep the dashboard private, recover from rejected credentials and stop retrying after a second 401.                                                             |
| [Frontend orders](../../client/test/order.test.ts)              | Protect the creation key across retries, recover an unconfirmed draft and show the authoritative production stage after updates or conflicts.                   |
| [Sorting](../../client/test/sorting.test.ts)                    | Check the actual list parameters, sort indicators and rendered rows when switching columns or using compact controls with filters.                              |
| [UI](../../client/test/ui.test.ts)                              | Check pending controls, retry and empty states, field errors, plant dates, pagination and zero priority.                                                        |

The server session suite sends refresh and retry requests explicitly. The frontend suite exercises automatic retries through the real stores with controlled HTTP responses. The [browser checks](../system/frontend.md#browser-checks) cover the live proxy, cookies, keyboard date entry, creation under a restrictive filter and cross-tab sign-out.
