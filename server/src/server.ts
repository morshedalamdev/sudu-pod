import { createApp } from './app.ts'
import { openDatabase } from './db/index.ts'
import { authConfig } from './config/env.ts'

const config = authConfig(process.env);
const db = openDatabase();
const port = Number(process.env.PORT || 3000);
const host = process.env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1';

const app = createApp(db, config);

const server = app.listen(port, host, () => {
    console.log(`API listening at http://${host}:${port}`);
});

function shutdown() {
    server.close(() => db.close());
}

process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);