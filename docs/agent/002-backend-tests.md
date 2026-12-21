# 002 · Backend tests

**2026-12-21 · OpenAI Codex · Phase 5**

[Exact user prompt](002-prompt.txt) · [AI Usage Log](../../README.md#ai-usage-log) · [Test rationale](../plan/phases.md#focused-test-strategy)

## Relevant output

Against the backend at `92aa1a8`, the suite exercises all six API paths through the real Express router, validation, authentication, services and SQLite repositories. It contains 33 HTTP scenarios and three isolated order service tests.

| Suite | Tests | Behavior verified |
| --- | ---: | --- |
| [Login](../../server/test/login.test.ts) | 4 | Manager profile and production cookie, invalid credentials, malformed forms and the ten-failure limit with recovery after 15 minutes |
| [Order flow](../../server/test/order-flow.test.ts) | 10 | Creation, valid and invalid transitions, repeated submissions, competing actions, field validation, next-day retries, write history and missing IDs |
| [Order query](../../server/test/order-query.test.ts) | 6 | Defaults, filtered counts, tied and empty pages, combined filters, score boundaries, sorting and invalid parameters |
| [Auth session](../../server/test/auth-session.test.ts) | 7 | Access expiry, manual refresh and retry, one-time rotation under contention, absolute expiry, revocation, protected operations and origin checks |
| [Error handling](../../server/test/error-handling.test.ts) | 6 | Request parsing, unsupported inputs, invalid URLs, unknown routes and rollback of order creation, status updates and refresh on audit failure |
| [Order service](../../server/test/orders.service.test.ts) | 3 | Forwarding a filtered query, blocking a skipped stage before any write, and reporting a stale update without retrying |

## How the output was used

- [The HTTP helper](../../server/test/api.ts) starts a fresh app on a temporary loopback port for each test. It applies the real schema and seed to `:memory:` with generated credentials and a fresh signing key. It closes the listener and database after each case. No test reads the development environment file or opens the user's SQLite file.
- Requests use Node's built-in `fetch`. A controlled plant clock begins at local noon on 28 February 2032 so the tests can exercise leap day, token expiry and login throttling without sleeping. Production login checks use an allowed HTTPS origin. Development scenarios use the local origin on port 5173. The helper forwards cookie values explicitly.
- Assertions use public responses wherever available. Database checks cover audit history and creation keys with no public read path. Temporary SQLite triggers simulate a failure after a mutation, then the tests verify rollback and recovery through HTTP.
- The first next-day retry correctly received 401 from an expired access token. The revised test signs in again and resends the same request key. It verifies the original creation receipt and the order's current status independently.
- Updated [Jest](../../server/jest.config.js) to include all server TypeScript source files in coverage and [removed the empty-suite exemption](../../server/package.json). Updated the README and phase plan. No application code or dependencies changed.

## Verification

| Check | Result |
| --- | --- |
| `npm test -w server` | 36 passed across six suites |
| `npm test -w server -- order-query` | Six query tests passed independently |
| `npm test -w server -- --coverage --coverageReporters=text-summary --detectOpenHandles` | 87.98% lines, 78.44% branches, 95.89% functions and 86.96% statements. No open handles reported. |
| `npm run typecheck` and `npm run build -w server` | Both workspaces type-checked and the backend compiled |
| Runtime and time zones | The working installation used Node 25.1.0 in Asia/Shanghai. A separate clean install on the declared Node 24 line (24.22.3) passed both type checking and build. All tests passed with randomized order under America/Los_Angeles and Pacific/Kiritimati. |
| Setup check | In the disposable copy, created the data directory and ran the setup command twice. The first run created a manager and the second recognized the existing manager. |

Coverage includes the standalone server and database CLI entry points, which Jest does not execute. The tests exercise the backend responses needed for refresh and retry. Browser cookie enforcement, automatic Axios retries and the Vite proxy remain outside these tests.

**Integration finding.** The Vite defaults use 5180 and proxy to 3100. The server defaults to 3000 and accepts the local Vite origin on 5173. The [README](../../README.md#run-locally) gives compatible launch arguments. Runtime configuration remains unchanged.

## Supporting Codex work

> Implement only server/test/orders.service.test.ts with focused Jest unit tests for the two phase-plan order service behaviors and the stale-write conflict branch if useful. Use real OrdersService, typed mock calls via jest.spyOn on an OrdersRepository instance with a harmless in-memory SQLite handle, no changes to production code. Keep it concise. Leave running tests, docs and commits to me.

The three generated service cases were incorporated into the suite and verified with the HTTP tests.

> Independently review the supplied backend source and project goals read-only for high-value API behavior, edge cases and integration pitfalls in phase 5. Give a short priority list. No changes or test runs.

The review identified session boundaries, idempotency after a status change, filtering by zero, sorting with `direction`, audit failures and incompatible development port defaults. These informed the tests and the integration note.
