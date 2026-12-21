import { Router, type Response } from 'express'

import type { AuthConfig } from '../config/env.ts'
import { cookieName, type authMiddleware } from '../middlewares/auth.middleware.ts'
import { loginSchema } from '../schemas/auth.schema.ts'
import type { AuthService } from '../services/auth.service.ts'

export function authRouter(service: AuthService, config: AuthConfig, guards: ReturnType<typeof authMiddleware>) {
    const router = Router();
    const cookie = {
        httpOnly: true,
        sameSite: 'strict' as const,
        secure: config.secure,
        path: '/api/auth',
    };

    function sendSession(res: Response, session: Awaited<ReturnType<AuthService['login']>>) {
        res.cookie(cookieName, session.refreshToken, {
            ...cookie,
            expires: new Date(session.expiresAt),
        });
        res.json(session.response);
    }

    router.post('/login', guards.loginLimit, async (req, res) => {
        if (!req.is('application/json')) {
            res.status(400).json({ message: 'Send the login form as JSON.' });
            return;
        }

        sendSession(res, await service.login(loginSchema.parse(req.body)));
    })

    router.post('/refresh', guards.requireRefresh, async (_req, res) => {
        sendSession(res, await service.refresh(res.locals.refreshSession));
    })

    router.post('/logout', guards.requireAccess, async (_req, res) => {
        await service.logout(res.locals.session);

        res.clearCookie(cookieName, cookie);
        res.status(204).end();
    })

    return router;
}