import type { ErrorRequestHandler } from 'express'
import { flattenError, ZodError } from 'zod'

import { InvalidCredentialsError, InvalidSessionError, OrderError } from '../utils/api-error.ts'

function validationResponse(error: ZodError, creatingOrder: boolean) {
    const root = error.issues.find(issue => issue.path.length === 0);
    let message = 'Validation failed.';

    if (root?.code === 'unrecognized_keys') {
        message = creatingOrder && root.keys.includes('status')
            ? 'Omit status when creating an order. New orders start as Pending.'
            : 'Unexpected request fields.';
    } else if (root?.code === 'invalid_type') {
        message = 'Expected a JSON object.'
    }
    const fields = flattenError(error).fieldErrors;
    return Object.keys(fields).length ? { message, fields } : { message };
}

export const handleError: ErrorRequestHandler = (error, req, res, next) => {
    if (res.headersSent) return next(error);

    switch (true) {
        case error instanceof InvalidCredentialsError:
            res.status(401).json({ message: 'Invalid username or password.' });
            break;
        case error instanceof InvalidSessionError:
            if (error.kind === 'access') res.set('WWW-Authenticate', 'Bearer');
            res.status(401).json({ message: error.message });
            break;
        case error instanceof OrderError:
            res.status(error.status).json({ message: error.message });
            break;
        case error instanceof ZodError:
            res.status(400).json(validationResponse(error, req.method === 'POST' && /^\/api\/orders\/?(?:\?|$)/i.test(req.originalUrl)));
            break;
        case error.type === 'entity.parse.failed':
            res.status(400).json({ message: 'Invalid JSON.' })
            break;
        case error.type === 'entity.too.large':
            res.status(413).json({ message: 'Request too large.' })
            break;
        case error.type === 'charset.unsupported' || error.type === 'encoding.unsupported':
            res.status(415).json({ message: 'Unsupported request encoding.' })
            break;
        case error instanceof URIError && 'status' in error && error.status === 400:
            res.status(400).json({ message: 'Malformed URL parameter.' })
            break;
        case error.type === 'request.aborted' || error.type === 'request.size.invalid':
            res.status(400).json({ message: 'Incomplete request body.' })
            break;
        default:
            res.status(500).json({ message: 'Unexpected server error.' })
    }
}