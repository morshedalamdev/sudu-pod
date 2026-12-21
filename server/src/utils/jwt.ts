import { createHash, randomUUID } from 'node:crypto'
import { errors, jwtVerify, SignJWT } from 'jose'
import { z } from 'zod'

import { InvalidSessionError } from './api-error.ts'
import type { Session } from '../types/user.types.ts'

type Kind = 'access' | 'refresh';
export const accessSeconds = 15 * 60;
export const refreshSeconds = 7 * 24 * 60 * 60;
const issuer = 'sudu-auth';
const audience = { access: 'sudu-orders', refresh: 'sudu-refresh' };
const lifetime = { access: accessSeconds, refresh: refreshSeconds };
const algorithm = 'HS256';

const claims = z.object({
    sub: z.string().regex(/^[1-9]\d*$/).transform(Number).pipe(z.int().positive()),
    sid: z.uuid(),
    jti: z.uuid(),
});

export function refreshDigest(token: string) {
    return createHash('sha256').update(token).digest('hex');
}

export async function issueTokens(key: Buffer, session: Session, sessionEndsAt?: string) {
    const now = Math.floor(Date.now() / 1000);
    const deadline = !sessionEndsAt
        ? now + refreshSeconds
        : Math.min(now + refreshSeconds, Math.floor(Date.parse(sessionEndsAt) / 1000));

    if (!Number.isSafeInteger(deadline) || deadline <= now) {
        throw new InvalidSessionError('refresh');
    }

    function sign(kind: Kind) {
        return new SignJWT({ sid: session.sessionId })
            .setProtectedHeader({ alg: algorithm, typ: `${kind}+jwt` })
            .setIssuer(issuer)
            .setAudience(audience[kind])
            .setSubject(String(session.userId))
            .setJti(randomUUID())
            .setIssuedAt(now)
            .setExpirationTime(Math.min(now + lifetime[kind], deadline))
            .sign(key)
    }

    const [accessToken, refreshToken] = await Promise.all([sign('access'), sign('refresh')]);
    return {
        accessToken,
        refreshToken,
        refreshTokenHash: refreshDigest(refreshToken),
        expiresAt: new Date(deadline * 1000).toISOString(),
    }
}

export async function verifyToken(key: Buffer, token: string, kind: Kind) {
    try {
        const { payload } = await jwtVerify(token, key, {
            algorithms: [algorithm],
            typ: `${kind}+jwt`,
            issuer,
            audience: audience[kind],
            requiredClaims: ['sub', 'sid', 'jti', 'iat', 'exp'],
            maxTokenAge: lifetime[kind],
        });

        const result = claims.safeParse(payload);
        if (!result.success) return null;

        return { userId: result.data.sub, sessionId: result.data.sid }
    } catch (error) {
        if (error instanceof errors.JOSEError) return null;
        throw error;
    }
}