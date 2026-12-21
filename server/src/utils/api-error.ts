export class InvalidCredentialsError extends Error { }

export class InvalidSessionError extends Error {
    readonly kind: 'access' | 'refresh'

    constructor(kind: 'access' | 'refresh') {
        super('Sign in again.')
        this.kind = kind
    }
}