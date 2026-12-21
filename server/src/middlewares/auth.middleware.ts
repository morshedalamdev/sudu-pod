import { parseCookie } from 'cookie'
import type { NextFunction, Request, Response } from 'express'
import { rateLimit } from 'express-rate-limit'

import type { AuthConfig } from '../config/env.ts'
import type { AuthService } from '../services/auth.service.ts'

export const cookieName = 'sudu_refresh'

export function authMiddleware(service: AuthService, config: AuthConfig) {
    return {
        checkOrigin(req: Request, res: Response, next: NextFunction) {
            res.set('Cache-Control', 'no-store');
            const origin = req.get('Origin');
            if (origin && !config.origins.includes(origin)) {
                res.status(403).json({ message: 'Request origin not allowed.' });
                return;
            }
            next();
        },

        loginLimit: rateLimit({
            windowMs: 15 * 60 * 1000,
            limit: 10,
            skipSuccessfulRequests: true,
            standardHeaders: 'draft-8',
            legacyHeaders: false,
            message: { message: 'Too many login attempts. Try again later.' },
        }),

        async requireAccess(req: Request, res: Response, next: NextFunction) {
            res.set('Cache-Control', 'no-store');
            res.locals.session = await service.verifyAccess(req.headers.authorization);
            next();
        },

        async requireRefresh(req: Request, res: Response, next: NextFunction) {
            const token = parseCookie(req.headers.cookie || '')[cookieName];
            res.locals.refreshSession = await service.verifyRefresh(token);
            next();
        }
    }
}