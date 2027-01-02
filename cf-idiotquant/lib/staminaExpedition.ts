import { randomFrom } from "@/app/(screener)/screener/land/pixels";
import { SWORD_POWERS } from "@/app/(screener)/screener/land/skills";

export const STAMINA_RECOVERY_MS = 4 * 60 * 1000;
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
export type BattleCard = "sword" | "skull";

export const CARDS_DEALT = 3;
export const BATTLE_START_LIMIT_MS = 60_000;
const CARDS_TO_SETTLE = 2;

const SWORD_UPGRADES = [
    { cost: 20, rate: 95 },
    { cost: 30, rate: 95 },
    { cost: 50, rate: 90 },
    { cost: 70, rate: 90 },
    { cost: 100, rate: 85 },
    { cost: 140, rate: 85 },
    { cost: 180, rate: 80 },
    { cost: 230, rate: 80 },
    { cost: 300, rate: 75 },
    { cost: 380, rate: 75 },
    { cost: 460, rate: 70 },
    { cost: 550, rate: 70 },
    { cost: 660, rate: 65 },
    { cost: 800, rate: 65 },
    { cost: 960, rate: 60 },
    { cost: 1150, rate: 60 },
    { cost: 1380, rate: 55 },
    { cost: 1660, rate: 50 },
    { cost: 2000, rate: 45 },
] as const;

export const maxStamina = (level: number) => 29 + level;
export const nextSwordUpgrade = (sword: number) => SWORD_UPGRADES[sword - 1] ?? null;
export const isExpeditionLocation = (value: unknown): value is ExpeditionLocation =>
    typeof value === "string" && Object.hasOwn(LOCATIONS, value);

export function expeditionWinChance(location: ExpeditionLocation, sword: number): number {
    const power = SWORD_POWERS[sword - 1] ?? SWORD_POWERS[0];
    const enemy = LOCATIONS[location].enemyPower;
    return Math.min(95, Math.max(5, Math.round(50 + 50 * (power - enemy) / enemy)));
}

export const swordCardChance = (winChance: number) => 100 * (.5 - Math.sin(Math.asin(1 - winChance / 50) / 3));

export type BattleStart = { seed: string; startedAt: number };

export function battleRolls({ seed, startedAt }: BattleStart) {
    const hash = [...`${seed}:${startedAt}`].reduce((sum, char) => Math.imul(sum ^ char.charCodeAt(0), 16777619) >>> 0, 2166136261);
    const random = randomFrom(hash);
    return Array.from({ length: CARDS_DEALT }, () => random() * 100);
}

export function dealCards(winChance: number, rolls: readonly number[]) {
    const chance = swordCardChance(winChance), cards: BattleCard[] = [];
    const count = (face: BattleCard) => cards.filter(card => card === face).length;
    for (const roll of rolls) {
        cards.push(roll < chance ? "sword" : "skull");
        if (count("sword") === CARDS_TO_SETTLE || count("skull") === CARDS_TO_SETTLE) break;
    }
    return { cards, won: count("sword") === CARDS_TO_SETTLE };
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
    nextSwordRate: number | null;
    dailyXp: number;
    dailyXpLimit: number;
    seed: string;
    now: number;
};

export type ExpeditionPlay = { location: ExpeditionLocation } & ({ choice: "safe" } | { choice: "fight" } & BattleStart);
export type StaminaExpeditionCommand = { id: string } & ExpeditionPlay;
export type StaminaUpgradeCommand = { id: string; expectedSword: number };

export type StaminaResult =
    | { kind: "expedition"; location: ExpeditionLocation; choice: ExpeditionChoice; won: boolean | null; gold: number; logs: number; xp: number; levelsGained: number }
    | { kind: "upgrade"; sword: number; cost: number }
    | { kind: "upgrade_failed"; sword: number; cost: number };

export type StaminaMutation =
    | { state: StaminaExpeditionState; result: StaminaResult }
    | { state: StaminaExpeditionState; error: "stamina" | "gold" | "sword_changed" | "request_conflict" | "busy" };
