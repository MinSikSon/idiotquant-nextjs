import { randomFrom } from "@/app/(screener)/screener/land/pixels";
import { SWORD_POWERS } from "@/app/(screener)/screener/land/skills";

export const STAMINA_RECOVERY_MS = 4 * 60 * 1000;
export const EXPEDITION_DAILY_XP = 10;

export const LOCATIONS = {
    forest: { cost: 5, safeGold: 5, hit: 4, floorGold: [2, 2, 4, 7], enemyPower: 2, xp: 2, logs: 0 },
    camp: { cost: 10, safeGold: 15, hit: 7, floorGold: [3, 5, 9, 17], enemyPower: 10, xp: 3, logs: 0 },
    mine: { cost: 15, safeGold: 20, hit: 10, floorGold: [6, 8, 14, 28], enemyPower: 25, xp: 4, logs: 1 },
    castle: { cost: 20, safeGold: 30, hit: 13, floorGold: [10, 13, 22, 45], enemyPower: 55, xp: 5, logs: 0 },
    dragon: { cost: 30, safeGold: 45, hit: 17, floorGold: [16, 22, 36, 74], enemyPower: 110, xp: 6, logs: 0 },
} as const;

export type ExpeditionLocation = keyof typeof LOCATIONS;
export type ExpeditionChoice = "safe" | "fight";
export type BattleCard = "sword" | "skull";

export const CARDS_DEALT = 3;
export const CLOCK_TOLERANCE_MS = 60_000;
export const FLOORS = [0, 1, 2, 3] as const;
export const BOSS_FLOOR = 3;
const FLOOR_POWERS = [.6, .8, 1, 1.4] as const;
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

export type Floor = typeof FLOORS[number];

export function floorWinChance(location: ExpeditionLocation, floor: Floor, sword: number): number {
    const power = SWORD_POWERS[sword - 1] ?? SWORD_POWERS[0];
    const enemy = LOCATIONS[location].enemyPower * FLOOR_POWERS[floor];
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

export type DungeonRun = { location: ExpeditionLocation; seed: string; starts: readonly number[] };

export const floorsGold = (location: ExpeditionLocation, cleared: number) => LOCATIONS[location].floorGold.slice(0, cleared).reduce<number>((sum, gold) => sum + gold, 0);
export const goldAfterLoss = (gold: number) => Math.floor(gold * 3 / 10);
export const hitDamage = (location: ExpeditionLocation, cards: readonly BattleCard[]) => LOCATIONS[location].hit * cards.filter(card => card === "skull").length;

export function exploreDungeon({ location, seed, starts }: DungeonRun, sword: number) {
    const battles = starts.map((startedAt, floor) => dealCards(floorWinChance(location, floor as Floor, sword), battleRolls({ seed, startedAt })));
    const cleared = battles.filter(battle => battle.won).length, lost = cleared < battles.length;
    const cards = battles[battles.length - 1].cards;
    const damage = battles.reduce((sum, battle) => sum + hitDamage(location, battle.cards), 0);
    const gold = floorsGold(location, cleared);
    return {
        cards, cleared, lost, damage,
        over: lost || starts.length === FLOORS.length,
        gold: lost ? goldAfterLoss(gold) : gold,
        hpNeeded: damage - hitDamage(location, cards) + LOCATIONS[location].hit,
        connected: battles.slice(0, -1).every(battle => battle.won) && starts.every((startedAt, floor) => floor === 0 || startedAt > starts[floor - 1]),
    };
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

export type ExpeditionPlay = { choice: "safe"; location: ExpeditionLocation } | { choice: "fight" } & DungeonRun;
export type StaminaExpeditionCommand = { id: string } & ExpeditionPlay;
export type StaminaUpgradeCommand = { id: string; expectedSword: number };

export type StaminaResult =
    | { kind: "expedition"; location: ExpeditionLocation; choice: ExpeditionChoice; won: boolean | null; cleared: number; gold: number; logs: number; xp: number; levelsGained: number }
    | { kind: "upgrade"; sword: number; cost: number }
    | { kind: "upgrade_failed"; sword: number; cost: number };

export type StaminaMutation =
    | { state: StaminaExpeditionState; result: StaminaResult }
    | { state: StaminaExpeditionState; error: "stamina" | "gold" | "sword_changed" | "request_conflict" | "busy" };
