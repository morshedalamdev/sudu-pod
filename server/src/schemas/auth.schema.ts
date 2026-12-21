import { z } from 'zod'

export const loginSchema = z.strictObject({
    username: z.string().trim().min(1),
    password: z.string().regex(/\S/, 'Enter a password'),
});