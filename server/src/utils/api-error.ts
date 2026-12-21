export class InvalidCredentialsError extends Error { }

export class InvalidSessionError extends Error {
    readonly kind: 'access' | 'refresh'

    constructor(kind: 'access' | 'refresh') {
        super('Sign in again.')
        this.kind = kind
    }
}

export class OrderError extends Error {
    readonly status: 404 | 409
    constructor(status: 404 | 409, message: string) {
        super(message)
        this.status = status
    }
}