import type { CreateOrder } from '../types/order.types'

export type DraftOrder = { key: string; input: CreateOrder }

const storageKey = 'sudo-pod:order-draft:v1';
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function persistDraft(managerId: number, { key, input }: DraftOrder) {
    try {
        sessionStorage.setItem(storageKey, JSON.stringify({
            managerId,
            key,
            input,
        }));

        return true;
    } catch {
        return false;
    }
}

export function forgetDraft(key?: string) {
    try {
        if (key) {
            const saved = JSON.parse(
                sessionStorage.getItem(storageKey) ?? 'null'
            );

            if (saved?.key !== key) return;
        }

        sessionStorage.removeItem(storageKey);
    } catch { }
}

export function restoreDraft(managerId: number): DraftOrder | null {
    try {
        const raw = sessionStorage.getItem(storageKey);
        if (!raw) return null;

        const saved = JSON.parse(raw);
        const { productName, quantity, dueDate } = saved.input ?? {};

        if (
            saved?.managerId === managerId &&
            typeof saved.key === 'string' &&
            uuid.test(saved.key) &&
            typeof productName === 'string' &&
            [...productName.trim()].length >= 2 &&
            Number.isFinite(quantity) && quantity > 0 &&
            typeof dueDate === 'string' &&
            /^\d{4}-\d{2}-\d{2}$/.test(dueDate) &&
            new Date(dueDate).toISOString().slice(0, 10) === dueDate
        ) {
            return {
                key: saved.key,
                input: {
                    productName,
                    quantity,
                    dueDate,
                }
            }
        }
    } catch { }

    forgetDraft();
    return null;
}