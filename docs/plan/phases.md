# Delivery plan

The developer owns all business logic and reviews the generated work. The agent owns scaffolding, presentation, selected tests and documentation. Only phase 1 is complete.

| Phase | Owner | Deliverable |
| --- | --- | --- |
| 1 | Agent | Local Git, npm workspaces, build and test tooling, app entry points, order contracts, architecture and usage log |
| 2 | Developer | SQLite initialization, one seeded manager, login throttling, password checks, JWT lifecycle and route protection |
| 3 | Developer | Order persistence, list/create/status operations, validation, mock priority and transactional release records |
| 4 | Developer | Exercise the six HTTP paths, including authorization, invalid input, filtering and persistence |
| 5 | Agent | Write the focused Jest unit tests below against the implemented order module |
| 6 | Agent | Document actual API payloads, errors, configuration, database setup and seed procedure |
| 7 | Agent | Build responsive login and dashboard presentation against the approved contracts |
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

| Planned check | Why it matters |
| --- | --- |
| Jest unit 1 · list production orders with a filtered page and a fake repository | Proves the operation passes the requested page, filters and sort to storage and preserves the matching total used for pagination. |
| Jest unit 2 · reject an invalid status transition | Proves a skipped step cannot change an order or produce a release record. Exercise the service with a known current state and assert no write. |
| Vitest and Vue Test Utils · render a known order page | Proves the manager can identify an order and its available action. Use controlled state so the component test needs no live API. |

Keep API and dashboard checks in phases 4 and 11 for behavior that crosses layers, such as refreshing an expired token during a write. Remove each workspace's temporary `--passWithNoTests` flag when its first tests land. The two required backend tests remain outstanding until phase 5.
