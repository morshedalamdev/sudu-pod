import { existsSync, realpathSync } from 'node:fs'
import Database from 'better-sqlite3'
import { fileURLToPath } from 'node:url'

const defaultFile = fileURLToPath(new URL('../../data/database.sqlite', import.meta.url));

export function openDatabase(filename = process.env.DATABASE_PATH || defaultFile) {
    const db = new Database(filename === defaultFile && existsSync(filename) ? realpathSync(filename) : filename);
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
    return db;
}