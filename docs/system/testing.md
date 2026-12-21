# Backend testing

[Setup](setup.md) · [Architecture](architecture.md) · [API examples](api.md) · [SQLite](database.md)

## Run the suite

Use Node.js 24.12 or later in the 24.x line and npm 11. Run these commands from the repository root on a fresh checkout.

```sh
npm ci
npm run typecheck -w server
npm test -w server
```

The tests need permission to bind a temporary port on `127.0.0.1`. No running API, environment file, manager password or database setup is required. Repeat `npm ci` after switching Node versions so the native dependencies match the runtime.

| Goal | Command |
| --- | --- |
| Run only the list and filter scenarios | `npm test -w server -- order-query` |
| Reproduce the competing refresh requests | `npm test -w server -- auth-session -t "two tabs"` |
| Check coverage and look for resources left open | `npm test -w server -- --coverage --coverageReporters=text-summary --detectOpenHandles` |

## What the tests establish

Jest runs **33 HTTP scenarios and three service unit tests**. The HTTP suites cover all six endpoints. They follow a manager’s actions through Express and check the response and resulting state. Service tests isolate decisions that are hard to observe over HTTP, such as a change between reading an order and committing an update.

| Suite | Risk covered |
| --- | --- |
| [Login](../../server/test/login.test.ts) | Failed sign-ins should give consistent feedback, preserve an existing session and trigger a temporary limit after ten failures. |
| [Auth session](../../server/test/auth-session.test.ts) | A write with expired access must fail. Retrying after refresh creates a single order. Two simultaneous renewals using the same cookie produce one winner. Logout and the seven-day deadline end access. |
| [Order flow](../../server/test/order-flow.test.ts) | A retried submission with the same key must preserve the original receipt and current status. Invalid input and competing actions must leave the correct order and audit history. |
| [Order query](../../server/test/order-query.test.ts) | Filtering must preserve the matching total across pages. Tied dates, reversed sorts and a priority score of zero must still select the right orders. |
| [Error handling](../../server/test/error-handling.test.ts) | Invalid requests should return useful JSON. A temporary SQLite trigger forces audit writes to fail so the suite can verify rollback and recovery for creation, status changes and session renewal. |
| [Order service](../../server/test/orders.service.test.ts) | Stubbed repository calls isolate query forwarding and totals, prove a skipped stage causes no write, and simulate a stale update between the read and write. |

## Isolation and limits

The [HTTP helper](../../server/test/api.ts) applies the real schema and manager seed to a fresh in-memory SQLite database per test. It generates test credentials, starts Express, sends requests with Node’s `fetch`, then closes the listener and database. The clock starts at local noon on 28 February 2032. Advancing it exercises leap day, throttling and expiry without waiting.

The server session tests send cookies and retry requests explicitly. The [frontend suite](../agent/005-frontend-tests.md) checks automatic retries with controlled responses. Browser cookie enforcement and Vite proxy behavior require a live dashboard check. The competing requests share one process and database connection. They do not measure load or cross-process contention.

[Jest coverage](../../server/jest.config.js) includes server startup and database CLI files, which the suite does not execute. See the [phase 5 verification record](../agent/002-backend-tests.md) for the recorded results.
