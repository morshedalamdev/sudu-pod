import type { RequestHandler } from 'express'

export const requireJson: RequestHandler = (req, res, next) => {
    if (!req.is('application/json')) {
        res.status(415).json({ message: 'Send the request body as application/json.' });
        return;
    }
    next();
}
