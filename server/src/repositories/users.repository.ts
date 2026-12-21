import type { Database } from 'better-sqlite3'

import type { Session, User } from '../types/user.types.js';

type StoredSession = Session & { refreshTokenHash: string; expiresAt: string };
type ActiveUser = { username: string; expiresAt: string }

export class AuthRepository {
    private readonly db: Database

    constructor(db: Database) {
        this.db = db
    }

    findUser(username: string) {
        return this.db.prepare<[string], User & { passwordHash: string }>(`
            SELECT id, username, password_hash AS passwordHash
            FROM users
            WHERE username = ?
        `).get(username.trim());
    }

    findActive(session: Session, digest: string | null = null) {
        return this.db.prepare<[string, number, string, string | null, string | null], ActiveUser>(`
            SELECT u.username, s.expires_at AS expiresAt
            FROM sessions s JOIN users u ON u.id = s.user_id
            WHERE s.id = ? AND s.user_id = ? AND s.revoked_at IS NULL
                AND julianday(s.expires_at) > julianday(?)
                AND (? IS NULL OR s.refresh_token_hash = ?)
        `).get(session.sessionId, session.userId, new Date().toISOString(), digest, digest);
    }

    private record(session: Session, action: 'auth.login' | 'auth.refresh' | 'auth.logout') {
        this.db.prepare(`
            INSERT INTO change_log (actor_id, action, resource_type, resource_id)
            VALUES (?, ?, 'session', ?)
        `).run(session.userId, action, session.sessionId);
    }

    createSession(session: StoredSession): void {
        this.db.transaction(() => {
            this.db.prepare(`
                UPDATE sessions SET revoked_at = ?
                WHERE user_id = ? AND revoked_at IS NULL
            `).run(new Date().toISOString(), session.userId);
            this.db.prepare(`
                INSERT INTO sessions (id, user_id, refresh_token_hash, expires_at)
                VALUES (?, ?, ?, ?)
            `).run(session.sessionId, session.userId, session.refreshTokenHash, session.expiresAt);
            this.record(session, 'auth.login');
        })()
    }

    rotate(session: StoredSession, nextHash: string): boolean {
        return this.db.transaction(() => {
            const result = this.db.prepare(`
                UPDATE sessions SET refresh_token_hash = ?
                WHERE id = ? AND user_id = ? AND revoked_at IS NULL
                    AND refresh_token_hash = ? AND expires_at = ?
                    AND julianday(expires_at) > julianday(?)
            `).run(nextHash, session.sessionId, session.userId, session.refreshTokenHash,
                session.expiresAt, new Date().toISOString());

            if (result.changes !== 1) return false;
            this.record(session, 'auth.refresh');
            return true;
        })()
    }

    revoke(session: Session): boolean {
        return this.db.transaction(() => {
            const now = new Date().toISOString()
            const result = this.db.prepare(`
                UPDATE sessions SET revoked_at = ?
                WHERE id = ? AND user_id = ? AND revoked_at IS NULL
                    AND julianday(expires_at) > julianday(?)
            `).run(now, session.sessionId, session.userId, now);

            if (result.changes !== 1) return false;
            this.record(session, 'auth.logout');
            return true;
        })()
    }
}