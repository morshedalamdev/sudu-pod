import { defineStore } from 'pinia'
import { computed, onScopeDispose, ref, shallowRef } from 'vue'

import { ApiError, request } from '../lib/http'
import { forgetDraft } from '../utils/draft'
import type { Credentials, LoginResponse } from '../types/user.types'

const is401 = (error: unknown): boolean => {
    return error instanceof ApiError && error.status === 401;
}

function withCookieLock<T>(send: () => Promise<T>): Promise<T> {
    return navigator.locks
        ? navigator.locks.request('sudu-session', send)
        : send()
}

async function getSession(body?: Credentials): Promise<LoginResponse> {
    const path = body ? '/auth/login' : '/auth/refresh';
    const data = await withCookieLock(() =>
        request<LoginResponse>(path, {
            method: 'POST',
            body,
        }));

    if (
        !Number.isSafeInteger(data?.user?.id) ||
        typeof data.user.username !== 'string' ||
        !data.user.username ||
        typeof data.accessToken !== 'string' ||
        !data.accessToken
    ) {
        throw new ApiError(502, 'Invalid response from server');
    }

    return data;
}

export const useAuthStore = defineStore('auth', () => {
    const session = shallowRef<LoginResponse | null>(null);

    const user = computed(() => session.value?.user ?? null);
    const isAuthenticated = computed(() => !!session.value);

    const initializing = ref(true);
    const busy = ref(false);
    const error = ref('');

    let refreshing: Promise<void> | undefined;

    const channel = typeof BroadcastChannel !== 'undefined'
        ? new BroadcastChannel('sudo-pod-auth')
        : null;

    if (channel) {
        channel.onmessage = (event) => {
            if (event.data !== 'logout') return;
            session.value = null;
            error.value = '';

            forgetDraft();
        };

        onScopeDispose(() => channel.close());
    }

    async function start(credentials?: Credentials) {
        if (busy.value || session.value) return;

        busy.value = true;
        error.value = '';

        try {
            session.value = await getSession(credentials);
        } catch (cause) {
            if (credentials || !is401(cause)) {
                error.value = cause instanceof ApiError
                    ? cause.message
                    : 'Sign-in failed'
            }
        } finally {
            initializing.value = false;
            busy.value = false;
        }
    }

    async function renew(current: LoginResponse) {
        try {
            const fresh = await getSession();
            if (fresh.user.id !== current.user.id) {
                throw new ApiError(401, 'Session changed.');
            }

            current.accessToken = fresh.accessToken;
        } catch (cause) {
            if (is401(cause) && session.value === current) {
                session.value = null;
            }

            throw cause;
        }
    }

    async function authorized<T>(
        send: (token: string) => Promise<T>
    ): Promise<T> {
        const current = session.value;
        if (!current || busy.value) {
            throw new ApiError(401, 'Sign in first');
        }

        const check = () => {
            if (session.value !== current || busy.value) {
                throw new Error('Session changed');
            }
        }

        if (refreshing) await refreshing;

        for (let attempt = 0; ; attempt++) {
            check();

            const token = current.accessToken;
            try {
                const result = await send(token);
                check();
                return result;
            } catch (cause) {
                check();

                if (!is401(cause)) throw cause;
                if (attempt === 1) {
                    session.value = null;
                    throw cause;
                }

                if (token === current.accessToken) {
                    refreshing ??= renew(current).finally(() => {
                        refreshing = undefined;
                    });
                    await refreshing;
                }
            }
        }
    }

    async function logout() {
        const current = session.value;
        if (!current || busy.value) return;

        busy.value = true;
        error.value = '';

        const revoke = () => withCookieLock(() =>
            request<void>('/auth/logout', {
                method: 'POST',
                token: current.accessToken,
            })
        );

        try {
            if (refreshing) await refreshing;

            try {
                await revoke();
            } catch (cause) {
                if (!is401(cause)) throw cause;

                await renew(current);
                await revoke();
            }

            session.value = null;
            channel?.postMessage('logout');
        } catch {
            if (session.value) {
                error.value = 'Could not confirm logout. Try again.'
            }
        } finally {
            if (!session.value) {
                forgetDraft();
            }

            busy.value = false;
        }
    }

    return {
        user,
        isAuthenticated,
        initializing,
        busy,
        error,
        authorized,
        logout,
        restore: () => start(),
        login: (credentials: Credentials) => start(credentials),
    }
})