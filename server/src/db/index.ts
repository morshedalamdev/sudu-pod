import { existsSync, mkdirSync, realpathSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import Database from 'better-sqlite3'

const defaultFile = fileURLToPath(new URL('../../data/database.sqlite', import.meta.url));

export function openDatabase(
    filename = process.env.DATABASE_PATH || defaultFile
) {
    if (filename === defaultFile) {
        mkdirSync(dirname(filename), { recursive: true });
    }

    const db = new Database(
        filename === defaultFile && existsSync(filename)
            ? realpathSync(filename)
            : filename
    );

    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');

    return db;
}