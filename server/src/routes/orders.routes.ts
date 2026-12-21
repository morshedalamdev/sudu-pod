import { Router, type Request, type RequestHandler, type Response } from 'express'

import { requireJson } from '../middlewares/validate.middleware.ts'
import type { Session } from '../types/user.types.ts'
import { createBodySchema, createKeySchema, listQuerySchema, orderParamsSchema, updateBodySchema } from '../schemas/orders.schema.ts'
import type { OrdersService } from '../services/orders.service.ts'

type ProtectedResponse = Response<unknown, { session: Session }>

export function ordersHandler(service: Pick<OrdersService, 'list' | 'create' | 'updateStatus'>) {
    return {
        async list(req: Request, res: ProtectedResponse) {
            const query = listQuerySchema.parse(req.query);
            res.json(await service.list(query));
        },

        async create(req: Request, res: ProtectedResponse) {
            const key = createKeySchema.safeParse(req.get('Idempotency-Key'));
            if (!key.success) {
                res.status(400).json({ message: 'Invalid Idempotency-Key header.' });
                return;
            }

            const order = createBodySchema.parse(req.body);
            const result = await service.create(res.locals.session.userId, order, key.data);
            res.status(201).json(result);
        },

        async updateStatus(req: Request, res: ProtectedResponse) {
            const { id } = orderParamsSchema.parse(req.params);
            const { status } = updateBodySchema.parse(req.body);

            res.json(await service.updateStatus(res.locals.session.userId, id, status));
        },
    }
}

export function ordersRouter(service: OrdersService, requireAccess: RequestHandler) {
    const router = Router();
    const handler = ordersHandler(service);

    router.get('/', requireAccess, handler.list);
    router.post('/', requireAccess, requireJson, handler.create);
    router.patch('/:id', requireAccess, requireJson, handler.updateStatus);

    return router;
}