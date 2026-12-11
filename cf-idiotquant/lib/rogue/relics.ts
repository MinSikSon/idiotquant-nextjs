/**
 * 전설 유물(Artifacts) & 모루 보석 소켓(Gem Socketing) 시스템.
 *
 * 1. 4대 전설 유물:
 *    - daedalus_compass (다이달로스의 나침반): 비밀문과 미로의 위치를 항상 감지.
 *    - midas_gauntlet (미다스의 건틀릿): 소지 금화 100G당 공격 피해 +1 (최대 +10), 몬스터 처치 시 추가 금화.
 *    - time_hourglass (시간의 모래시계): 50턴 쿨다운 액티브. 사용 시 3턴 동안 모든 몬스터 시간 정지.
 *    - phoenix_feather (불사조의 깃털): 치명적인 피해로 사망 시 최대 체력으로 1회 부활 후 소멸.
 *
 * 2. 4대 보석 소켓 (모루에서 무기/갑옷에 장착):
 *    - ruby (루비): [무기] 공격 시 대상에게 3턴간 화상(턴당 2 피해).
 *    - sapphire (사파이어): [무기] 공격 시 25% 확률로 1턴간 빙결.
 *    - emerald (에메랄드): [무기] 몬스터 처치 시 영웅 체력 +2 즉시 회복.
 *    - topaz (토파즈): [갑옷] 방어 등급 -1 (방어력 +1) 및 회피 보정 +2.
 */

import { tr } from "@/lib/rogue/i18n";
import { type Rng } from "./rng";
import { type GameState, type Hero, type Item } from "./types";
import { takeFromPack } from "./hero";

export type RelicType =
    | "daedalus_compass"
    | "midas_gauntlet"
    | "time_hourglass"
    | "phoenix_feather";

export type GemType = "ruby" | "sapphire" | "emerald" | "topaz";

export interface RelicDef {
    type: RelicType;
    name: string;
    description: string;
    icon: string;
    cooldown?: number;
}

export const RELIC_DEFS: Record<RelicType, RelicDef> = {
    daedalus_compass: {
        type: "daedalus_compass",
        get name() { return tr("rogueRelics.RELIC_DEFS.daedalus_compass.name"); },
        get description() { return tr("rogueRelics.RELIC_DEFS.daedalus_compass.description"); },
        icon: "🧭",
    },
    midas_gauntlet: {
        type: "midas_gauntlet",
        get name() { return tr("rogueRelics.RELIC_DEFS.midas_gauntlet.name"); },
        get description() { return tr("rogueRelics.RELIC_DEFS.midas_gauntlet.description"); },
        icon: "🧤",
    },
    time_hourglass: {
        type: "time_hourglass",
        get name() { return tr("rogueRelics.RELIC_DEFS.time_hourglass.name"); },
        get description() { return tr("rogueRelics.RELIC_DEFS.time_hourglass.description"); },
        icon: "⏳",
        cooldown: 50,
    },
    phoenix_feather: {
        type: "phoenix_feather",
        get name() { return tr("rogueRelics.RELIC_DEFS.phoenix_feather.name"); },
        get description() { return tr("rogueRelics.RELIC_DEFS.phoenix_feather.description"); },
        icon: "🪶",
    },
};

export interface GemDef {
    type: GemType;
    name: string;
    slot: "weapon" | "armor";
    description: string;
    icon: string;
}

export const GEM_DEFS: Record<GemType, GemDef> = {
    ruby: {
        type: "ruby",
        get name() { return tr("rogueRelics.GEM_DEFS.ruby.name"); },
        slot: "weapon",
        get description() { return tr("rogueRelics.GEM_DEFS.ruby.description"); },
        icon: "💎",
    },
    sapphire: {
        type: "sapphire",
        get name() { return tr("rogueRelics.GEM_DEFS.sapphire.name"); },
        slot: "weapon",
        get description() { return tr("rogueRelics.GEM_DEFS.sapphire.description"); },
        icon: "🔷",
    },
    emerald: {
        type: "emerald",
        get name() { return tr("rogueRelics.GEM_DEFS.emerald.name"); },
        slot: "weapon",
        get description() { return tr("rogueRelics.GEM_DEFS.emerald.description"); },
        icon: "❇️",
    },
    topaz: {
        type: "topaz",
        get name() { return tr("rogueRelics.GEM_DEFS.topaz.name"); },
        slot: "armor",
        get description() { return tr("rogueRelics.GEM_DEFS.topaz.description"); },
        icon: "🔶",
    },
};

export const GEMS: GemType[] = ["ruby", "sapphire", "emerald", "topaz"];
export const RELICS: RelicType[] = [
    "daedalus_compass",
    "midas_gauntlet",
    "time_hourglass",
    "phoenix_feather",
];

/** 영웅이 특정 유물을 소지하고 있는지 확인 */
export function hasRelic(hero: Hero, relic: RelicType): boolean {
    return hero.pack.some((it) => it.kind === "relic" && it.type === relic);
}

/** 미다스의 건틀릿 공격 보너스 계산 (100G당 +1, 최대 +10) */
export function midasBonus(hero: Hero): number {
    if (!hasRelic(hero, "midas_gauntlet")) return 0;
    return Math.min(10, Math.floor(hero.gold / 100));
}

/** 모루에서 장비에 보석을 소켓에 세공 */
export function socketGemIntoItem(
    hero: Hero,
    gearItem: Item,
    gemItem: Item,
): { ok: boolean; message: string } {
    if (gearItem.socketGem) {
        return { ok: false, message: tr("rogueRelics.socketGemIntoItem.m1") };
    }
    const gemDef = GEM_DEFS[gemItem.type as GemType];
    if (!gemDef) {
        return { ok: false, message: tr("rogueRelics.socketGemIntoItem.m2") };
    }
    if (gearItem.kind !== gemDef.slot) {
        return {
            ok: false,
            message: tr("rogueRelics.socketGemIntoItem.m5", { name: gemDef.name, v: gemDef.slot === "weapon" ? tr("rogueRelics.socketGemIntoItem.m3") : tr("rogueRelics.socketGemIntoItem.m4") }),
        };
    }

    gearItem.socketGem = gemItem.type as GemType;
    takeFromPack(hero, gemItem, 1);
    return {
        ok: true,
        message: tr("rogueRelics.socketGemIntoItem.m6", { name: gemDef.name, type: gearItem.type }),
    };
}

/** 조합은 소지한 유물만 읽는다. 보너스는 heroDamTerms 한 자리에서 적용한다. */
export const RELIC_COMBOS = [
    { get name() { return tr("rogueRelics.RELIC_COMBOS.0.name"); }, pair: ["daedalus_compass", "midas_gauntlet"], damage: 1 },
    { get name() { return tr("rogueRelics.RELIC_COMBOS.1.name"); }, pair: ["time_hourglass", "phoenix_feather"], damage: 1 },
] as const;

export function activeRelicCombos(hero: Hero): (typeof RELIC_COMBOS)[number][] {
    return RELIC_COMBOS.filter((combo) => combo.pair.every((type) => hasRelic(hero, type)));
}
