# Run the backend

[Project overview](../../README.md) · [API examples](api.md) · [Database](database.md) · [Testing](testing.md)

The API runs independently of the Vue client. Commands below use a POSIX shell from the repository root. Use Node.js 24.12 or later within the 24.x line and npm 11. The server runs TypeScript directly in development and uses native SQLite and Argon2 modules.

## First start

For the full dashboard, follow [Run locally](../../README.md#run-locally). The steps below start the API on its own. If the root `npm run dev` command is already running, skip straight to the curl check in a second terminal.

Start in a fresh checkout with no preconfigured authentication or database variables. If you use nvm, run `nvm install` and `nvm use` first.

```sh
npm ci
npm run setup -w server
npm run dev -w server
```

The server listens on `127.0.0.1` and defaults to port 3000. Keep that terminal open. In another terminal, request the order list without credentials.

```sh
curl -i http://127.0.0.1:3000/api/orders
```

Expect `401 Unauthorized`, `WWW-Authenticate: Bearer` and `{"message":"Sign in again."}`. This confirms the access guard is reachable. Continue with the [authenticated API walkthrough](api.md) to exercise the database. Stop the server with Ctrl+C.

## What setup creates

1. [Environment setup](../../server/src/db/setup.ts) generates `server/.env` when the file is absent, no `JWT_SECRET` is supplied and the runtime is outside production. On a clean setup the file contains a random signing secret, `SEED_USERNAME=manager` and a random `SEED_PASSWORD`. Read the credentials locally. Keep the file private.
2. `npm run db:init -w server` creates the default `server/data/` directory, opens `server/data/database.sqlite` and applies the tables and indexes in [schema.sql](../../server/src/db/schema.sql). For a custom database location, create its parent directory first.
3. `npm run db:seed -w server` adds a [single manager](../../server/src/db/seed.ts) to an empty users table. It inserts no orders. A second setup reports `Manager already exists.` and preserves existing credentials and orders.

The setup script leaves an existing `server/.env` untouched. If you provide your own signing secret, supply both seed variables for the first manager. If you provide either seed variable, supply the other as well. Changing these variables after seeding does not update the stored account.

## Configuration

The [server scripts](../../server/package.json) read `server/.env`. Variables already set in the shell take precedence. Keep server settings inside the server workspace. The default local setup generates the required values, so you can leave both example files alone.

| Variable | Behavior |
| --- | --- |
| `JWT_SECRET` | Required for startup. Use 32 random bytes encoded as 64 hexadecimal characters. Keep it stable across restarts. Replacing it invalidates previously signed tokens. |
| `SEED_USERNAME`, `SEED_PASSWORD` | Required for the first insert. The seed trims the username and rejects blank values. Runtime login checks the stored account. |
| `DATABASE_PATH` | Optional SQLite file path. Relative paths resolve from `server/` under npm workspace commands. Use the same path for setup and startup. |
| `PORT` | Express port, default `3000`. Set the client’s `BACKEND_URL` to the matching URL if you change this port. |
| `NODE_ENV` | The exact value `production` disables local secret generation and requires HTTPS origins. `npm start` alone does not set it. |
| `APP_ORIGINS` | Comma-separated, exact origins without paths or trailing slashes. In development the default allows HTTP on `localhost` and `127.0.0.1` at port 5173 and the server port. An explicit list replaces these defaults. |
| `TZ` | Optional Node process time zone, for example `Asia/Shanghai`. The server uses its local calendar for “today” and reports the resolved zone as `plantTimeZone`. |

[Origin validation](../../server/src/config/env.ts) accepts a list consisting entirely of canonical HTTPS origins, or, outside production, a list drawn entirely from the allowed local HTTP origins. The auth routes reject a supplied, unlisted `Origin` with 403. Requests without that header are accepted by the origin check. HTTPS configuration sets `Secure` on the refresh cookie.

For production, supply the signing secret and explicit origins such as `https://dashboard.example.com` through the environment. The process binds to loopback. Put the UI and `/api` behind the same HTTPS origin with a reverse proxy. The origin check does not add CORS headers. Express currently uses the connecting IP for login limits, so users behind one proxy can share the same quota. Run database initialization from the checkout because the TypeScript build alone does not copy `schema.sql`.

## Other run modes

**Compiled server.** Stop your development server with Ctrl+C before starting the compiled entry point. It uses the same database and environment file.

```sh
npm run typecheck -w server
npm run build -w server
npm start -w server
```

**Start the client separately.** With the API already running on port 3000, start only the client in a second terminal at the repository root.

```sh
npm run dev -w client
```

Open [the Vue client](http://127.0.0.1:5173). The [Vite config](../../client/vite.config.ts) forwards `/api` to `BACKEND_URL`, which defaults to `http://127.0.0.1:3000`. The [frontend tests](../../README.md#testing-strategy) use a local test adapter and run without either server.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| SQLite cannot open the file or reports a missing table | Check write permissions and run `npm run setup -w server` with the same `DATABASE_PATH` used at runtime. Only custom locations need their parent directory created manually. |
| Vite reports another process or an occupied port | Use the running dashboard if it belongs to this project. Otherwise stop your previous development command with Ctrl+C before restarting. The default setup uses 5173 for Vite and 3000 for Express. |
| Sign-in fails after changing the seed password | Use the credentials from the original seed. For a separate local trial, choose a new database file for both setup and runtime. |
| Native module version mismatch | Switch to the project's Node 24 runtime and repeat `npm ci` at the repository root. |
| Auth returns 403 through the browser | Compare the exact scheme, hostname and port with `APP_ORIGINS`. Use the local 5173 origin for the default configuration. |
| Proxy connection refused | Check the running Express port and the `BACKEND_URL` passed to Vite. Setting only `server/.env` does not configure Vite. |
