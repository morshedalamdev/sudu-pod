import { readFileSync } from 'node:fs'

import { openDatabase } from './index.ts'

const db = openDatabase();
try {
    db.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'))
    console.log('Schema ready at', db.name);
} finally {
    db.close();
}