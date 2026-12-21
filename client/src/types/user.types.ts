export interface Credentials {
    username: string
    password: string
}

export interface User {
    id: number
    username: string
}

export interface LoginResponse {
    user: User
    accessToken: string
}