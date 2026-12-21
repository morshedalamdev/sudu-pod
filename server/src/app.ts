import express from 'express'
import type { Database } from 'better-sqlite3'

import type { AuthConfig } from './config/env.ts'
import { handleError } from './middlewares/error.middleware.ts'
import { apiRouter } from './routes/index.ts'

export function createApp(db: Database, config: AuthConfig) {
    const app = express();

    app.disable('x-powered-by');
    app.use('/api', apiRouter(db, config));
    app.use((_req, res) => {
        res.status(404).json({ message: 'Route not found.' })
    });
    app.use(handleError);

    return app;
}