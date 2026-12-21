import { z } from 'zod'

export const status = z.enum(['Pending', 'In Progress', 'Completed']);
const digits = z.string().regex(/^\d+$/).transform(Number);

export function daysUntil(dueDate: string, today = new Date()) {
    const start = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
    return (Date.parse(dueDate) - start) / 86_400_000;
}

export const listQuerySchema = z.strictObject({
    page: digits.pipe(z.int32().positive()).default(1),
    pageSize: digits.pipe(z.int().min(1).max(100)).default(10),
    status: status.optional(),
    dueDate: z.iso.date().optional(),
    priorityScore: digits.pipe(z.int().min(0).max(100)).optional(),
    sortBy: z.enum(['status', 'dueDate', 'priorityScore']).default('dueDate'),
    direction: z.enum(['asc', 'desc']).default('asc'),
});

export const createKeySchema = z.uuid().optional();
export const createBodySchema = z.strictObject({
    productName: z.string().trim()
        .refine(name => !/\p{Surrogate}/u.test(name), 'Enter a product name with valid Unicode characters.')
        .refine(name => [...name].length >= 2, 'Enter a product name with at least two characters.'),
    quantity: z.number().positive('Enter a quantity greater than zero.'),
    dueDate: z.iso.date('Choose a valid date.'),
});

export const newOrderDateSchema = z.object({
    dueDate: z.string().refine(date => daysUntil(date) > 0, 'Choose a due date after today.'),
})
export const orderParamsSchema = z.object({ id: digits.pipe(z.int().positive()) })
export const updateBodySchema = z.strictObject({ status })