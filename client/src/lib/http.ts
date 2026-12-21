import axios from 'axios'

type Fields = Record<string, string[]>
type ErrorBody = {
    message?: string
    fields?: Fields
}
type Options = {
    method?: 'GET' | 'POST' | 'PATCH'
    body?: unknown
    params?: Record<string, string | number | undefined>
    token?: string
    key?: string
}

export class ApiError extends Error {
    constructor(
        public readonly status: number,
        message: string,
        public readonly fields?: Fields,
    ) {
        super(message)
        this.name = 'ApiError'
    }
}

const http = axios.create({
    baseURL: '/api',
    allowAbsoluteUrls: false,
    withCredentials: true,
    timeout: 10000,
});

export async function request<T>(
    path: string,
    options: Options = {},
): Promise<T> {
    const {
        method = 'GET',
        body,
        params,
        token,
        key,
    } = options;

    const headers: Record<string, string> = {};

    if (body !== undefined) {
        headers['Content-Type'] = 'application/json';
    }
    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }
    if (key) {
        headers['Idempotency-Key'] = key;
    }

    try {
        const { status, data } = await http.request<T>({
            url: path,
            method,
            params,
            data: body,
            headers,
        })

        if (status === 204) return undefined as T;
        if (data === null || typeof data !== 'object') {
            throw new ApiError(502, 'Invalid response from server');
        }

        return data;
    } catch (error) {
        if (!axios.isAxiosError<ErrorBody>(error)) {
            throw error;
        }

        const { response, code } = error;
        const timedOut = code === 'ECONNABORTED' || code === 'ETIMEDOUT';

        throw new ApiError(
            response?.status ?? 0,
            response?.data?.message ||
            (timedOut ? 'Request timed out' : 'Could not reach the API'),
            response?.data?.fields,
        );
    }
}