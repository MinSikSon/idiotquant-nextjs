export const ATTENDANCE_XP = 10;
export const MAX_LEVEL = 99;
export const BONUS_EVERY = 10;
export const BONUS_POINTS = 5;

const xpToNext = (level: number) => ATTENDANCE_XP * (2 + Math.floor(level / BONUS_EVERY));
export const levelReward = (level: number) => level % BONUS_EVERY === 0 ? BONUS_POINTS : 1;

export type AttendanceLevel = {
    level: number;
    xp: number;
    need: number;
    points: number;
    nextBonus: number | null;
};

export function attendanceLevel(totalXp: number): AttendanceLevel {
    let level = 1;
    let xp = Math.max(0, Math.floor(totalXp));
    let points = 0;
    while (level < MAX_LEVEL && xp >= xpToNext(level)) {
        xp -= xpToNext(level);
        level += 1;
        points += levelReward(level);
    }
    if (level === MAX_LEVEL) return { level, xp: 0, need: 0, points, nextBonus: null };
    const bonus = Math.ceil((level + 1) / BONUS_EVERY) * BONUS_EVERY;
    return { level, xp, need: xpToNext(level), points, nextBonus: bonus <= MAX_LEVEL ? bonus : null };
}

export const daysToNextLevel = ({ xp, need }: AttendanceLevel) => Math.ceil((need - xp) / ATTENDANCE_XP);

export const MAX_ATTENDANCE_POINTS = attendanceLevel(Number.MAX_SAFE_INTEGER).points;

const KST_OFFSET = 9 * 60 * 60 * 1000;

export const kstDay = (now: number) => new Date(now + KST_OFFSET).toISOString().slice(0, 10);
