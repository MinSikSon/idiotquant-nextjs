import type { ResearchAccess } from '@/lib/researchAccess';

/** 하루에 쓸 수 있는 빌드 초기화 횟수. 비로그인은 브라우저에, 회원은 D1 에 센다. */
export const RESET_LIMITS = { guest: 1, member: 3, paid: 5 } as const;

export const resetLimit = (access: ResearchAccess) =>
    access === 'signed-out' ? RESET_LIMITS.guest : access === 'granted' ? RESET_LIMITS.paid : RESET_LIMITS.member;

const KST_OFFSET = 9 * 60 * 60 * 1000;

/** 한국 시간 날짜(YYYY-MM-DD). 횟수는 이 날짜가 바뀌면, 곧 한국 자정에 다시 찬다. */
export const kstDay = (now: number) => new Date(now + KST_OFFSET).toISOString().slice(0, 10);

/** 브라우저에 남긴 비로그인 사용 기록에서 오늘 쓴 횟수를 읽는다. 날짜가 다르거나 깨졌으면 0. */
export function guestResetsUsed(raw: string | null, day: string): number {
    try {
        const saved = JSON.parse(raw ?? 'null') as { day?: unknown; used?: unknown } | null;
        return saved?.day === day && Number.isInteger(saved.used) ? Math.max(0, saved.used as number) : 0;
    } catch {
        return 0;
    }
}
