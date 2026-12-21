import { argon2id, hash } from 'argon2'
import type { Database } from 'better-sqlite3'

export async function seed(
    db: Database,
    username: string,
    password: string
) {
    if (db.prepare('SELECT 1 FROM users LIMIT 1').get()) return false;

    const name = username.trim();
    if (!name || !password.trim()) {
        throw new Error('Set SEED_USERNAME and SEED_PASSWORD for the first manager in the root .env or environment.')
    }

    const hashedPassword = await hash(password, { type: argon2id });
    const result = db.prepare(`
    INSERT INTO users (username, password_hash)
    SELECT ?, ?
    WHERE NOT EXISTS (SELECT 1 FROM users)
    `).run(name, hashedPassword);

    return result.changes === 1;
}