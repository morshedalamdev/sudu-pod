import express from 'express'
import { authRouter } from './modules/auth/auth.routes.ts'
import { ordersRouter } from './modules/orders/orders.routes.ts'

export const app = express()

app.disable('x-powered-by')
app.use(express.json())
app.use('/api/auth', authRouter)
// Phase 2 adds the access-token guard here before any order routes exist.
app.use('/api/orders', ordersRouter)
