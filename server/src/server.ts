import { fileURLToPath } from 'node:url'

import { createApp } from './app.ts'
import { openDatabase } from './db/index.ts'
import { authConfig } from './config/env.ts'

const config = authConfig(process.env);
const db = openDatabase();
const port = Number(process.env.PORT || 3000);

const app = createApp(db, config);

const server = app.listen(port, '127.0.0.1', () => {
    console.log(`API listening at http://127.0.0.1:${port}`);
});

function shutdown() {
    server.close(() => db.close());
}

process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);