import type { z } from 'zod'

import type { loginSchema } from '../schemas/auth.schema.ts'

export type Credentials = z.infer<typeof loginSchema>
export type User = { id: number, username: string }
export type Session = { userId: number, sessionId: string }
export type LoginResponse = { user: User, accessToken: string }