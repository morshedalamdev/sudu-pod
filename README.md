# sudo-pod

A production order dashboard for manufacturing managers at SuDu AI.

**Phase 1 is complete.** The Vue app shows a branded development screen. Express starts with empty auth and order routers. All six planned endpoints return 404. There is no database, seed user, authentication, order processing or connected dashboard yet.

## Run locally

Use Node.js 24.12 or newer within the 24.x line and npm 11. The setup was verified with Node 24.24.0 and npm 11.6.2. From the repository root, use the following commands. Skip the first two if you already have the matching Node version without nvm.

```sh
nvm install
nvm use
npm ci
npm run dev
```

Open [the Vue app](http://127.0.0.1:5180). Vite proxies `/api` to Express at `http://127.0.0.1:3100`. No environment file or credentials are needed. Stop both processes with Ctrl+C.

If port 3100 is busy, run `PORT=3101 npm run dev` in a POSIX shell to change both Express and the proxy target. For a different client port, run `npm run dev -w server` and `npm run dev -w client -- --port 5181` in separate terminals. Run `npm ci` again after changing Node versions to reinstall the native modules.

| Command from the root | Purpose |
| --- | --- |
| `npm run typecheck` | Check both workspaces, including test files |
| `npm run build` | Bundle Vue in `client/dist` and compile the server in `server/dist` |
| `npm start -w server` | Start the compiled server after a build |
| `npm run preview -w client` | Preview the built client locally |
| `npm test` | Run Vitest and Jest once |
| `npm test -w server` or `npm test -w client` | Run one workspace's suite |

## Architecture

One npm workspace per application keeps the browser and server builds separate while sharing TypeScript, test tooling and a lockfile. Node runs the server's erasable TypeScript in development. Use explicit `.ts` extensions for relative server imports. The build rewrites them to `.js` for Node.

The planned Vue 3 dashboard uses Pinia for shared order and session state. Axios carries REST requests to Express. An access guard protects the order module. Its handler translates HTTP, the service applies order rules and the repository owns SQLite operations. Auth is a separate module. Splitting [app composition](server/src/app.ts) from [the network listener](server/src/main.ts) lets tests import Express without opening a port.

The first version assumes one seeded manager and one application process. SQLite with `better-sqlite3` keeps the prototype local. For thousands of orders, bound page sizes and index common filters. If concurrent writes become a bottleneck, move the repository to a shared database before adding API replicas. The [architecture and design decisions](docs/system/architecture.md) cover the request flows, API assumptions, write history and a path to a separate order service.

## Testing strategy

Both runners currently allow an empty suite. A successful command at this stage verifies tooling only. Phase 5 adds at least two Jest unit tests around real order operations. Phase 12 adds a focused Vue Test Utils test with Vitest. See the [phase plan and test rationale](docs/plan/phases.md) for ownership and acceptance criteria.

## Why this matters for manufacturing

Managers spend time asking which orders are open, checking deadlines and copying updates between lists. A shared queue with due dates, status changes and a suggested priority can cut those follow-ups and make urgent work easier to spot. That supports SuDu AI’s goal of automating 80% of routine operations. To measure this feature’s contribution, compare time spent on order checks and manual follow-ups per shift before and after rollout.

## AI Usage Log

| Date | Tool and exact prompt | Relevant output | How it was used |
| --- | --- | --- | --- |
| 2026-12-21 | OpenAI Codex · [Project setup prompt](docs/agent/001-prompt.txt) | [Setup record and review](docs/agent/001-project-setup.md) · [client](client/src) · [server](server/src) · [architecture](docs/system/architecture.md) | Adopted the two-workspace scaffold, empty routers, type contracts and verification steps. The developer retains all business logic. |

The [agent records](docs/agent) contain the prompt, relevant output, integration decisions and checks for each use. The developer reviews generated code, tests and documentation.
