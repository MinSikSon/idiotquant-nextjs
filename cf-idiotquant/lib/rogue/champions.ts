
import { tr } from "@/lib/rogue/i18n";
import { type Rng } from "./rng";
import {
    type ChampionPrefix,
    type FloorMutator,
    type GameState,
    type Item,
    type Monster,
    type Pos,
} from "./types";
import { makeItem, randomItem } from "./items";

export interface ChampionDef {
    prefix: ChampionPrefix;
    name: string;
    tag: string;
    colorVar: string;
    description: string;
}

export const CHAMPION_DEFS: Record<ChampionPrefix, ChampionDef> = {
    blazing: {
        prefix: "blazing",
        get name() { return tr("rogueChampions.CHAMPION_DEFS.blazing.name"); },
        tag: "🔥",
        colorVar: "--rg-trap",
        get description() { return tr("rogueChampions.CHAMPION_DEFS.blazing.description"); },
    },
    shadow: {
        prefix: "shadow",
        get name() { return tr("rogueChampions.CHAMPION_DEFS.shadow.name"); },
        tag: "🌑",
        colorVar: "--rg-wand",
        get description() { return tr("rogueChampions.CHAMPION_DEFS.shadow.description"); },
    },
    gilded: {
        prefix: "gilded",
        get name() { return tr("rogueChampions.CHAMPION_DEFS.gilded.name"); },
        tag: "💰",
        colorVar: "--rg-gold",
        get description() { return tr("rogueChampions.CHAMPION_DEFS.gilded.description"); },
    },
    swift: {
        prefix: "swift",
        get name() { return tr("rogueChampions.CHAMPION_DEFS.swift.name"); },
        tag: "⚡",
        colorVar: "--rg-ring",
        get description() { return tr("rogueChampions.CHAMPION_DEFS.swift.description"); },
    },
    vampiric: {
        prefix: "vampiric",
        get name() { return tr("rogueChampions.CHAMPION_DEFS.vampiric.name"); },
        tag: "🩸",
        colorVar: "--rg-potion",
        get description() { return tr("rogueChampions.CHAMPION_DEFS.vampiric.description"); },
    },
};

export const CHAMPION_PREFIXES: ChampionPrefix[] = [
    "blazing",
    "shadow",
    "gilded",
    "swift",
    "vampiric",
];

export function rollChampionPrefix(depth: number, rng: Rng): ChampionPrefix | null {
    if (depth < 2) return null;
    if (rng.rnd(100) < 12) {
        return rng.pick(CHAMPION_PREFIXES) ?? null;
    }
    return null;
}

export function applyChampion(monster: Monster, prefix: ChampionPrefix): Monster {
    monster.champion = prefix;
    const def = CHAMPION_DEFS[prefix];
    monster.hp = Math.round(monster.hp * 1.5);
    monster.maxHp = monster.hp;
    monster.awake = true;

    if (prefix === "swift") {
        monster.speed = 1;
    }
    return monster;
}

export interface MutatorDef {
    kind: FloorMutator;
    name: string;
    banner: string;
    description: string;
    tag: string;
}

export const FLOOR_MUTATOR_DEFS: Record<FloorMutator, MutatorDef> = {
    fog: {
        kind: "fog",
        get name() { return tr("rogueChampions.FLOOR_MUTATOR_DEFS.fog.name"); },
        get banner() { return tr("rogueChampions.FLOOR_MUTATOR_DEFS.fog.banner"); },
        get description() { return tr("rogueChampions.FLOOR_MUTATOR_DEFS.fog.description"); },
        tag: "🌫️",
    },
    frenzy: {
        kind: "frenzy",
        get name() { return tr("rogueChampions.FLOOR_MUTATOR_DEFS.frenzy.name"); },
        get banner() { return tr("rogueChampions.FLOOR_MUTATOR_DEFS.frenzy.banner"); },
        get description() { return tr("rogueChampions.FLOOR_MUTATOR_DEFS.frenzy.description"); },
        tag: "⚡",
    },
    vault: {
        kind: "vault",
        get name() { return tr("rogueChampions.FLOOR_MUTATOR_DEFS.vault.name"); },
        get banner() { return tr("rogueChampions.FLOOR_MUTATOR_DEFS.vault.banner"); },
        get description() { return tr("rogueChampions.FLOOR_MUTATOR_DEFS.vault.description"); },
        tag: "👑",
    },
    armory_floor: {
        kind: "armory_floor",
        get name() { return tr("rogueChampions.FLOOR_MUTATOR_DEFS.armory_floor.name"); },
        get banner() { return tr("rogueChampions.FLOOR_MUTATOR_DEFS.armory_floor.banner"); },
        get description() { return tr("rogueChampions.FLOOR_MUTATOR_DEFS.armory_floor.description"); },
        tag: "⚔️",
    },
};

export const FLOOR_MUTATORS: FloorMutator[] = ["fog", "frenzy", "vault", "armory_floor"];

export function rollFloorMutator(depth: number, rng: Rng): FloorMutator | null {
    if (depth < 2 || depth >= 26) return null;
    if (rng.rnd(100) < 15) {
        return rng.pick(FLOOR_MUTATORS) ?? null;
    }
    return null;
}

export function dropChampionLoot(state: GameState, m: Monster, rng: Rng): Item[] {
    const dropped: Item[] = [];
    const depth = state.level.depth;

    if (m.champion === "gilded") {
        const goldAmt = rng.between(80, 200 + depth * 20);
        dropped.push(makeItem("gold", "gold", state.nextItemId++, m.x, m.y, goldAmt));
    }

    const roll = rng.rnd(100);
    if (roll < 50) {
        const type = rng.rnd(100) < 55 ? "enchant weapon" : "enchant armor";
        const it = makeItem("scroll", type, state.nextItemId++, m.x, m.y);
        it.blessed = rng.rnd(100) < 35;
        dropped.push(it);
    } else if (roll < 80) {
        const gearCat = rng.rnd(2) === 0 ? "weapon" : "armor";
        const it = randomItem(depth + 2, state.nextItemId++, m.x, m.y, rng, gearCat);
        dropped.push(it);
    } else {
        const gemTypes = ["ruby", "sapphire", "emerald", "topaz"];
        const gemType = rng.pick(gemTypes) ?? "ruby";
        dropped.push(makeItem("gem", gemType, state.nextItemId++, m.x, m.y));
    }

    return dropped;
}
