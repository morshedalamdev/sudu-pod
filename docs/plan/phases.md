# Delivery plan

The developer owns all business logic and reviews the generated work. The agent owns scaffolding, presentation, selected tests and documentation. Phases 1–7 are complete. Phase 8 connects the API client.

| Phase | Owner | Deliverable |
| --- | --- | --- |
| 1 | Agent | Local Git, npm workspaces, build and test tooling, app entry points, order contracts, architecture and usage log |
| 2 | Developer | SQLite initialization, one seeded manager, login throttling, password checks, JWT lifecycle and route protection |
| 3 | Developer | Order persistence, list/create/status operations, validation, mock priority and transactional release records |
| 4 | Developer | Exercise the six HTTP paths, including authorization, invalid input, filtering and persistence |
| 5 | Agent | Exercise all six API endpoints from a manager's perspective and isolate the core order service decisions in Jest |
| 6 | Agent | [Setup](../system/setup.md), [architecture](../system/architecture.md), [database](../system/database.md), [API examples](../system/api.md) and [testing strategy](../system/testing.md) |
| 7 | Agent | [Responsive login, order dashboard and creation dialog](../agent/004-frontend-ui.md) with development previews down to 320px |
| 8 | Developer | Implement Axios requests, token renewal and one retry |
| 9 | Developer | Implement session and order state in Pinia |
| 10 | Developer | Connect login, dashboard access, order actions, form validation and pending states |
| 11 | Developer | Exercise the integrated dashboard with keyboard, narrow screens and session expiry |
| 12 | Agent | Write a Vue component test against the working dashboard |
| 13 | Agent | Document client components, store interactions, accessibility and test commands |
| 14 | Agent | Recheck the README, architecture, assumptions, AI usage records and clean setup against the finished application |

## Dashboard acceptance criteria

- Follow the [visual references](../ref-ui) with the supplied logo, artwork, Figtree and light palette. Keep the single-manager login simple. Omit search and third-party sign-in controls.
- Show order ID, product name, quantity, status, due date, priority and available actions. Keep the list usable on narrow screens. Provide pagination, status and due-date filters, and sorting by status, due date or priority score.
- Open a creation dialog with a product name, numeric quantity and date picker. Associate errors with their inputs. Support keyboard operation, visible focus, dialog focus containment, Escape and focus return.
- Show a loading screen on initial load, page changes and blocking requests. Disable controls whose actions conflict with a pending request. Announce progress, distinguish an empty result from a failed request and provide a retry on failure.
- Offer only the next status action. Completed orders have no forward action. Keep the dashboard behind authentication.

## Focused test strategy

| Check | Why it matters |
| --- | --- |
| [Login](../../server/test/login.test.ts) | Verify the returned manager profile, cookie settings, form feedback, indistinguishable credential errors and recovery after throttling. |
| [Order flow](../../server/test/order-flow.test.ts) | Show that retries and competing actions cannot create duplicate orders or skip production stages. Check persisted results and audit records. |
| [Order query](../../server/test/order-query.test.ts) | Keep filtered totals and page boundaries stable, including tied dates, zero priority, empty results and reversed sorting. |
| [Auth session](../../server/test/auth-session.test.ts) | Exercise the 15-minute access boundary, rotation, concurrent refreshes, the seven-day deadline, session replacement and logout. |
| [Error handling](../../server/test/error-handling.test.ts) | Confirm useful JSON errors for bad requests and verify that failed audit writes leave orders and sessions recoverable. |
| [Order service units](../../server/test/orders.service.test.ts) | Stub repository calls to check query forwarding and totals, reject a skipped step before writing, and surface a concurrent change between reading and updating. |
| Vitest and Vue Test Utils · render a known order page | Proves the manager can identify an order and its available action. Use controlled state so the component test needs no live API. |

The session suite sends the refresh and retry requests explicitly. Automatic Axios retry and browser cookie behavior remain part of the integrated dashboard check in phase 11. Remove the client's temporary `--passWithNoTests` flag when its first tests land in phase 12.
