import { randomBytes } from 'node:crypto'
import { existsSync, writeFileSync } from 'node:fs'

import { authConfig } from '../config/env.ts'

const file = new URL('../../.env', import.meta.url);
if (!existsSync(file) && !process.env.JWT_SECRET && process.env.NODE_ENV !== 'production') {
    const secret = randomBytes(32).toString('hex');
    const lines = ['JWT_SECRET=' + secret];

    if (!process.env.SEED_USERNAME && !process.env.SEED_PASSWORD) {
        lines.push('SEED_USERNAME=manager', 'SEED_PASSWORD=' + randomBytes(18).toString('base64url'))
    }

    writeFileSync(file, lines.join('\n') + '\n', { flag: 'wx', mode: 0o600 });
    console.log('Created a private root .env for local development. Keep it out of Git.');
    process.env.JWT_SECRET = secret;
}

authConfig(process.env);