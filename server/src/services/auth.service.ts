import { randomUUID } from 'node:crypto'
import { argon2id, hash, verify } from 'argon2'

import { InvalidCredentialsError, InvalidSessionError } from '../utils/api-error.ts'
import type { AuthRepository } from '../repositories/users.repository.ts'
import type { Credentials, LoginResponse, Session, User } from '../types/user.types.ts'
import type { AuthConfig } from '../config/env.ts'
import { issueTokens, refreshDigest, verifyToken } from '../utils/jwt.ts'

type TokenPair = Awaited<ReturnType<typeof issueTokens>>;
type RefreshSession = Session & {
    username: string
    expiresAt: string
    refreshTokenHash: string
};

const fallbackHash = await hash(randomUUID(), { type: argon2id });

function issuedSession(user: User, tokens: TokenPair) {
    const response: LoginResponse = {
        user: { id: user.id, username: user.username },
        accessToken: tokens.accessToken,
    };
    return {
        response,
        refreshToken: tokens.refreshToken,
        expiresAt: tokens.expiresAt,
    }
}

export class AuthService {
    private readonly repository: AuthRepository
    private readonly key: AuthConfig['key']

    constructor(
        repository: AuthRepository,
        key: AuthConfig['key']
    ) {
        this.repository = repository
        this.key = key
    }

    async login(credentials: Credentials) {
        const user = this.repository.findUser(credentials.username);
        const valid = await verify(user?.passwordHash ?? fallbackHash, credentials.password)
        if (!user || !valid) throw new InvalidCredentialsError();

        const session = { userId: user.id, sessionId: randomUUID() };
        const tokens = await issueTokens(this.key, session);
        this.repository.createSession({
            ...session,
            refreshTokenHash: tokens.refreshTokenHash,
            expiresAt: tokens.expiresAt,
        });

        return issuedSession(user, tokens);
    }

    async verifyAccess(authorization?: string): Promise<Session> {
        const token = /^Bearer +([^\s]+)$/i.exec(authorization ?? '')?.[1];
        if (!token) throw new InvalidSessionError('access');

        const session = await verifyToken(this.key, token, 'access');
        if (!session || !this.repository.findActive(session)) {
            throw new InvalidSessionError('access');
        }

        return session;
    }

    async verifyRefresh(token?: string): Promise<RefreshSession> {
        if (!token) throw new InvalidSessionError('refresh');

        const session = await verifyToken(this.key, token, 'refresh');
        if (!session) throw new InvalidSessionError('refresh');

        const refreshTokenHash = refreshDigest(token);
        const active = this.repository.findActive(session, refreshTokenHash);
        if (!active) throw new InvalidSessionError('refresh');

        return { ...session, ...active, refreshTokenHash };
    }

    async refresh(session: RefreshSession) {
        const tokens = await issueTokens(this.key, session, session.expiresAt);
        if (!this.repository.rotate(session, tokens.refreshTokenHash)) {
            throw new InvalidSessionError('refresh');
        }

        return issuedSession({ id: session.userId, username: session.username }, tokens);
    }

    async logout(session: Session) {
        if (!this.repository.revoke(session)) {
            throw new InvalidSessionError('access');
        }
    }
}