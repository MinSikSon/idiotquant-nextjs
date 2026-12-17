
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

export function hasRelic(hero: Hero, relic: RelicType): boolean {
    return hero.pack.some((it) => it.kind === "relic" && it.type === relic);
}

export function midasBonus(hero: Hero): number {
    if (!hasRelic(hero, "midas_gauntlet")) return 0;
    return Math.min(10, Math.floor(hero.gold / 100));
}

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

export const RELIC_COMBOS = [
    { get name() { return tr("rogueRelics.RELIC_COMBOS.0.name"); }, pair: ["daedalus_compass", "midas_gauntlet"], damage: 1 },
    { get name() { return tr("rogueRelics.RELIC_COMBOS.1.name"); }, pair: ["time_hourglass", "phoenix_feather"], damage: 1 },
] as const;

export function activeRelicCombos(hero: Hero): (typeof RELIC_COMBOS)[number][] {
    return RELIC_COMBOS.filter((combo) => combo.pair.every((type) => hasRelic(hero, type)));
}
