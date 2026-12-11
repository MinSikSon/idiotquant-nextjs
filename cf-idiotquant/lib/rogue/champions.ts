/**
 * 접두사 챔피언 몬스터 & 층 돌발 이벤트 시스템.
 *
 * 1. 5대 접두사 챔피언:
 *    - blazing (타오르는): 붉은 글리프. 플레이어가 공격/피격 시 화염 지속 반사 피해.
 *    - shadow (그림자의): 보라 글리프. 피격 시 순간이동 기습, 높은 회피율(+2).
 *    - gilded (황금의): 황금 글리프. 피격 시 금화 드랍, 처치 시 대량 금화 & 추가 보상.
 *    - swift (신속의): 청록 글리프. 한 턴에 2회 행동(speed = 1), 명중 보정 +2.
 *    - vampiric (흡혈의): 진홍 글리프. 공격 성공 시 입힌 피해의 50% 체력 흡혈.
 *
 * 2. 4대 층 돌발 이벤트:
 *    - fog (짙은 안개): 시야가 한 칸으로 좁아진다 — 밝은 방도 통째로는 안 보인다.
 *    - frenzy (괴물 폭주): 몬스터 속도 +1, 처치 경험치 2배.
 *    - vault (고대 보물고): 아이템 & 금화 생성량 대폭 증가.
 *    - armory_floor (전설 무기고): 모루 주변에 고등급 무기/갑옷 다수 생성.
 */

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

/** 2층 이상에서 12% 확률로 챔피언 출현 */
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
    monster.awake = true; // 챔피언은 항상 각성 상태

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

/** 2층 이상, 26층 미만에서 15% 확률로 돌발 층 이벤트 발생 */
export function rollFloorMutator(depth: number, rng: Rng): FloorMutator | null {
    if (depth < 2 || depth >= 26) return null;
    if (rng.rnd(100) < 15) {
        return rng.pick(FLOOR_MUTATORS) ?? null;
    }
    return null;
}

/** 챔피언 처치 시 100% 확정 고급 전리품 드랍 */
export function dropChampionLoot(state: GameState, m: Monster, rng: Rng): Item[] {
    const dropped: Item[] = [];
    const depth = state.level.depth;

    if (m.champion === "gilded") {
        // 황금 챔피언은 대량 금화 + 고급 아이템
        const goldAmt = rng.between(80, 200 + depth * 20);
        dropped.push(makeItem("gold", "gold", state.nextItemId++, m.x, m.y, goldAmt));
    }

    // 100% 확정 보상 (강화 주문서 50% or 상위 장비 30% or 보석/고급물약 20%)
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
