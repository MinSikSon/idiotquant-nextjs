import type { ResearchAccess } from '@/lib/researchAccess';

export const RESET_LIMITS = { guest: 1, member: 3, paid: 5 } as const;

export const resetLimit = (access: ResearchAccess) =>
    access === 'signed-out' ? RESET_LIMITS.guest : access === 'granted' ? RESET_LIMITS.paid : RESET_LIMITS.member;

const KST_OFFSET = 9 * 60 * 60 * 1000;

export const kstDay = (now: number) => new Date(now + KST_OFFSET).toISOString().slice(0, 10);

export function guestResetsUsed(raw: string | null, day: string): number {
    try {
        const saved = JSON.parse(raw ?? 'null') as { day?: unknown; used?: unknown } | null;
        return saved?.day === day && Number.isInteger(saved.used) ? Math.max(0, saved.used as number) : 0;
    } catch {
        return 0;
    }
}
