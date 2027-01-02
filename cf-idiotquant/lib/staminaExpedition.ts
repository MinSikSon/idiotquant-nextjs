import { randomFrom } from "@/app/(screener)/screener/land/pixels";
import { SWORD_POWERS, type HeroSkillId } from "@/app/(screener)/screener/land/skills";

export const STAMINA_RECOVERY_MS = 4 * 60 * 1000;
export const EXPEDITION_DAILY_XP = 10;

export const LOCATIONS = {
    forest: { cost: 5, safeGold: 5, hit: 2, floorGold: [2, 2, 4, 7], enemyPower: 2, xp: 2, logs: 0 },
    camp: { cost: 10, safeGold: 15, hit: 4, floorGold: [3, 5, 9, 17], enemyPower: 10, xp: 3, logs: 0 },
    mine: { cost: 15, safeGold: 20, hit: 5, floorGold: [6, 8, 14, 28], enemyPower: 25, xp: 4, logs: 1 },
    castle: { cost: 20, safeGold: 30, hit: 7, floorGold: [10, 13, 22, 45], enemyPower: 55, xp: 5, logs: 0 },
    dragon: { cost: 30, safeGold: 45, hit: 9, floorGold: [16, 22, 36, 74], enemyPower: 110, xp: 6, logs: 0 },
} as const;

export type ExpeditionLocation = keyof typeof LOCATIONS;
export type ExpeditionChoice = "safe" | "fight";
export type BattleCard = "sword" | "skull";

export const CARDS_DEALT = 3;
export const CLOCK_TOLERANCE_MS = 60_000;
export const FLOORS = [0, 1, 2, 3] as const;
export const BOSS_FLOOR = 3;
const FLOOR_POWERS = [.6, .8, 1, 1.4] as const;
export const MAX_PICKS = 300;
const FOE_TOUGHNESS = 3;
const FOE_SPREAD = .5;
const SWORD_SPREAD = .2;
export const GEAR_LOSS_CHANCE = .3;
export const REVIVED_HP = 1;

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

export const foeStamina = (location: ExpeditionLocation, floor: Floor) => Math.round(LOCATIONS[location].enemyPower * FLOOR_POWERS[floor] * FOE_TOUGHNESS);

type DamageRange = readonly [least: number, most: number];
const spread = (damage: number, share: number): DamageRange => [Math.round(damage * (1 - share)), Math.round(damage * (1 + share))];
export const foeDamage = (location: ExpeditionLocation) => spread(LOCATIONS[location].hit, FOE_SPREAD);
export const swordDamage = (sword: number) => spread(SWORD_POWERS[sword - 1] ?? SWORD_POWERS[0], SWORD_SPREAD);

export type DungeonRun = { location: ExpeditionLocation; seed: string; startedAt: number; hp: number; picks: readonly number[] };

export function shuffleCards({ seed, startedAt }: Pick<DungeonRun, "seed" | "startedAt">, turn: number) {
    const hash = [...`${turn}:${seed}:${startedAt}`].reduce((mixed, char) => Math.imul(mixed ^ char.charCodeAt(0), 16777619) >>> 0, 2166136261);
    const random = randomFrom(hash), skull = Math.floor(random() * CARDS_DEALT);
    const cards = Array.from({ length: CARDS_DEALT }, (_, index): BattleCard => index === skull ? "skull" : "sword");
    return { cards, damageRoll: random() };
}

export const floorsGold = (location: ExpeditionLocation, cleared: number) => LOCATIONS[location].floorGold.slice(0, cleared).reduce<number>((total, gold) => total + gold, 0);
export const goldAfterLoss = (gold: number) => Math.floor(gold * 3 / 10);

function startFloor(location: ExpeditionLocation, cleared: number) {
    const floor = Math.min(cleared, BOSS_FLOOR) as Floor;
    return { floor, foeHp: foeStamina(location, floor), engaged: false, hurt: 0 };
}

export function exploreDungeon({ location, seed, startedAt, hp: entered, picks }: DungeonRun, sword: number) {
    let hp = entered, cleared = 0, fight = startFloor(location, cleared), last: BattleTurn | undefined;
    let played = 0;
    for (const pick of picks) {
        if (hp <= 0 || cleared === FLOORS.length) break;
        const { cards, damageRoll } = shuffleCards({ seed, startedAt }, played), card = cards[pick];
        const [least, most] = card === "sword" ? swordDamage(sword) : foeDamage(location);
        const damage = least + Math.floor(damageRoll * (most - least + 1));
        if (card === "sword") fight = { ...fight, engaged: true, foeHp: Math.max(0, fight.foeHp - damage) };
        else {
            hp = Math.max(0, hp - damage);
            fight = { ...fight, engaged: true, hurt: fight.hurt + damage };
        }
        played++;
        last = { cards, pick, card, damage, floor: fight.floor, foeHp: fight.foeHp, hurt: fight.hurt, count: played, beaten: fight.foeHp === 0, fallen: hp === 0 };
        if (last.beaten) fight = startFloor(location, ++cleared);
    }
    const fallen = hp === 0, fled = !fallen && fight.engaged, gold = floorsGold(location, cleared);
    return {
        ...fight, hp, cleared, fallen, fled, last,
        over: fallen || cleared === FLOORS.length,
        damage: entered - hp,
        gold: fallen ? 0 : fled ? goldAfterLoss(gold) : gold,
        valid: played > 0 && played === picks.length,
    };
}

export type BattleTurn = {
    cards: readonly BattleCard[]; pick: number; card: BattleCard; damage: number; floor: Floor;
    foeHp: number; hurt: number; count: number; beaten: boolean; fallen: boolean;
};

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

export function staminaAt({ hp, maxHp, nextRecoveryAt }: StaminaExpeditionState, time: number): number {
    const healed = nextRecoveryAt === null ? 0 : Math.max(0, Math.floor((time - nextRecoveryAt) / STAMINA_RECOVERY_MS) + 1);
    return Math.min(maxHp, hp + healed);
}

export type GearLoss = { gear: HeroSkillId; plus: number };
export type ExpeditionPlay = { choice: "safe"; location: ExpeditionLocation } | { choice: "fight" } & DungeonRun;
export type StaminaExpeditionCommand = { id: string } & ExpeditionPlay;
export type StaminaUpgradeCommand = { id: string; expectedSword: number };

export type StaminaResult =
    | { kind: "expedition"; location: ExpeditionLocation; choice: ExpeditionChoice; won: boolean | null; cleared: number; fallen: boolean; gearLoss: GearLoss | null; gold: number; logs: number; xp: number; levelsGained: number }
    | { kind: "upgrade"; sword: number; cost: number }
    | { kind: "upgrade_failed"; sword: number; cost: number };

export type StaminaMutation =
    | { state: StaminaExpeditionState; result: StaminaResult }
    | { state: StaminaExpeditionState; error: "stamina" | "gold" | "sword_changed" | "request_conflict" | "busy" };
