export class InvalidCredentialsError extends Error { }

export class InvalidSessionError extends Error {
    constructor(readonly kind: 'access' | 'refresh') {
        super('Sign in again.')
    }
}