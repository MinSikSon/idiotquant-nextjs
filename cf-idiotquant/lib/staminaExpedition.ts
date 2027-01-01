import { SWORD_POWERS } from "@/app/(screener)/screener/land/skills";

export const STAMINA_RECOVERY_MS = 12 * 60 * 1000;
export const EXPEDITION_DAILY_XP = 10;

export const LOCATIONS = {
    forest: { cost: 5, safeGold: 5, winGold: 10, loseGold: 2, enemyPower: 2, xp: 2, logs: 0 },
    camp: { cost: 10, safeGold: 15, winGold: 30, loseGold: 5, enemyPower: 10, xp: 3, logs: 0 },
    mine: { cost: 15, safeGold: 20, winGold: 40, loseGold: 7, enemyPower: 25, xp: 4, logs: 1 },
    castle: { cost: 20, safeGold: 30, winGold: 70, loseGold: 10, enemyPower: 55, xp: 5, logs: 0 },
    dragon: { cost: 30, safeGold: 45, winGold: 120, loseGold: 15, enemyPower: 110, xp: 6, logs: 0 },
} as const;

export type ExpeditionLocation = keyof typeof LOCATIONS;
export type ExpeditionChoice = "safe" | "fight";

const SWORD_COSTS = [20, 30, 50, 70, 100, 140, 180, 230, 300, 380, 460, 550, 660, 800, 960, 1150, 1380, 1660, 2000];

export const maxStamina = (level: number) => 29 + level;
export const nextSwordCost = (sword: number) => SWORD_COSTS[sword - 1] ?? null;
export const isExpeditionLocation = (value: unknown): value is ExpeditionLocation =>
    typeof value === "string" && Object.hasOwn(LOCATIONS, value);
export const isExpeditionChoice = (value: unknown): value is ExpeditionChoice => value === "safe" || value === "fight";

export function expeditionWinChance(location: ExpeditionLocation, sword: number): number {
    const power = SWORD_POWERS[sword - 1] ?? SWORD_POWERS[0];
    const enemy = LOCATIONS[location].enemyPower;
    return Math.min(95, Math.max(5, Math.round(50 + 50 * (power - enemy) / enemy)));
}

export type StaminaExpeditionState = {
    level: number;
    xp: number;
    need: number;
    totalXp: number;
    hp: number;
    maxHp: number;
    nextRecoveryAt: number | null;
    gold: number;
    sword: number;
    nextSwordCost: number | null;
    dailyXp: number;
    dailyXpLimit: number;
    now: number;
};

export type StaminaExpeditionCommand = { id: string; location: ExpeditionLocation; choice: ExpeditionChoice };
export type StaminaUpgradeCommand = { id: string; expectedSword: number };

export type StaminaResult =
    | { kind: "expedition"; location: ExpeditionLocation; choice: ExpeditionChoice; won: boolean | null; gold: number; logs: number; xp: number; levelsGained: number }
    | { kind: "upgrade"; sword: number; cost: number };

export type StaminaMutation =
    | { state: StaminaExpeditionState; result: StaminaResult }
    | { state: StaminaExpeditionState; error: "stamina" | "gold" | "sword_changed" | "request_conflict" | "busy" };
