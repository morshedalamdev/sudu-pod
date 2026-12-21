import { json, Router } from 'express'
import type { Database } from 'better-sqlite3'
import type { AuthConfig } from '../config/env.js'

import { authMiddleware } from '../middlewares/auth.middleware.ts'
import { AuthRepository } from '../repositories/users.repository.ts'
import { AuthService } from '../services/auth.service.ts'
import { authRouter } from './auth.routes.ts'
import { ordersRouter } from './orders.routes.ts'
import { OrdersService } from '../services/orders.service.ts'
import { OrdersRepository } from '../repositories/orders.repository.ts'

export function apiRouter(db: Database, config: AuthConfig) {
    const router = Router();
    const auth = new AuthService(new AuthRepository(db), config.key);
    const orders = new OrdersService(new OrdersRepository(db))
    const guards = authMiddleware(auth, config);

    router.use('/auth', guards.checkOrigin)
    router.use(json({ limit: '16kb' }))
    router.use('/auth', authRouter(auth, config, guards))
    router.use('/orders', ordersRouter(orders, guards.requireAccess))

    return router;
}