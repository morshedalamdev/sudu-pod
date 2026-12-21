export function authConfig(env: NodeJS.ProcessEnv) {
    const secret = env.AUTH_SECRET;
    if (!secret || !/^[a-f0-9]{64}$/i.test(secret)) {
        throw new Error('Set JWT_SECRET to 32 random bytes encoded as 64 hex characters.')
    }

    const production = env.NODE_ENV === 'production';
    const port = env.PORT || '3000';
    const localOrigins = ['localhost', '127.0.0.1'].flatMap(host =>
        [`http://${host}:5173`, `http://${host}:${port}`]);
    const origins = env.APP_ORIGINS?.split(',').map(value => value.trim()) ??
        (production ? [] : localOrigins);

    const secure = origins.every(origin => {
        const url = URL.parse(origin);
        return url?.protocol === 'https:' && url.origin === origin;
    })
    const local = !production && origins.every(origin => localOrigins.includes(origin));

    if (!origins.length || (!secure && !local)) {
        throw new Error('Use HTTPS origins in production or the local Vite origins in development.')
    }

    return { key: Buffer.from(secret, 'hex'), origins, secure }
}

export type AuthConfig = ReturnType<typeof authConfig>;