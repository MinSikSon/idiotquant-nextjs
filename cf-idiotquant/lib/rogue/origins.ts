
import { tr } from "@/lib/rogue/i18n";
import { makeItem } from "./items";
import { type HeroOrigin, type Item, type ReligionAlignment } from "./types";

export type { HeroOrigin } from "./types";

export const ORIGIN_ALIGNMENT: Record<HeroOrigin, ReligionAlignment> = {
    knight: "lawful",
    rogue: "chaotic",
    alchemist: "neutral",
    scholar: "neutral",
    ranger: "neutral",
    archeologist: "lawful",
    elementalist: "neutral",
};

export const ORIGIN_RACE = {
    knight: "human",
    rogue: "hobbit",
    alchemist: "gnome",
    scholar: "human",
    ranger: "elf",
    archeologist: "dwarf",
    elementalist: "elf",
} as const satisfies Record<HeroOrigin, import("./types").HeroRace>;

export const RARE_START_CHANCE = 0.2;
export const RARE_STARTS = {
    knight: { kind: "weapon", type: "anduril", get character() { return tr("rogueOrigins.RARE_STARTS.knight.character"); } },
    rogue: { kind: "weapon", type: "sting", get character() { return tr("rogueOrigins.RARE_STARTS.rogue.character"); } },
    alchemist: { kind: "wand", type: "gandalf grey staff", get character() { return tr("rogueOrigins.RARE_STARTS.alchemist.character"); } },
    scholar: { kind: "wand", type: "saruman staff", get character() { return tr("rogueOrigins.RARE_STARTS.scholar.character"); } },
    ranger: { kind: "weapon", type: "legolas bow", get character() { return tr("rogueOrigins.RARE_STARTS.ranger.character"); } },
    archeologist: { kind: "weapon", type: "gimli axe", get character() { return tr("rogueOrigins.RARE_STARTS.archeologist.character"); } },
    elementalist: { kind: "wand", type: "gandalf white staff", get character() { return tr("rogueOrigins.RARE_STARTS.elementalist.character"); } },
} as const satisfies Record<HeroOrigin, { kind: "weapon" | "wand"; type: string; character: string }>;

export const RACE_NAME = { get human() { return tr("rogueOrigins.RACE_NAME.human"); }, get orc() { return tr("rogueOrigins.RACE_NAME.orc"); }, get gnome() { return tr("rogueOrigins.RACE_NAME.gnome"); }, get elf() { return tr("rogueOrigins.RACE_NAME.elf"); }, get dwarf() { return tr("rogueOrigins.RACE_NAME.dwarf"); }, get hobbit() { return tr("rogueOrigins.RACE_NAME.hobbit"); } } as const;

type Growth = readonly [fixed: number, random: number];
type RoleGrowth = { hpLow: Growth; hpHigh: Growth; enInitial: Growth; enLow: Growth; enHigh: Growth; highAt: number; spellStat: "intelligence" | "wisdom"; spellBase: number; healPenalty: number; armorPenalty: number; specialty: string | null; specialtyBonus: number };
export const ROLE_GROWTH: Record<HeroOrigin, RoleGrowth> = {
    knight: { hpLow: [0, 8], hpHigh: [2, 0], enInitial: [1, 4], enLow: [0, 1], enHigh: [0, 2], highAt: 10, spellStat: "wisdom", spellBase: 8, healPenalty: -2, armorPenalty: 9, specialty: null, specialtyBonus: -4 },
    rogue: { hpLow: [0, 8], hpHigh: [1, 0], enInitial: [1, 0], enLow: [0, 1], enHigh: [0, 1], highAt: 11, spellStat: "intelligence", spellBase: 8, healPenalty: 0, armorPenalty: 9, specialty: "detect treasure", specialtyBonus: -4 },
    alchemist: { hpLow: [0, 8], hpHigh: [1, 0], enInitial: [1, 4], enLow: [0, 1], enHigh: [0, 2], highAt: 20, spellStat: "wisdom", spellBase: 3, healPenalty: -3, armorPenalty: 10, specialty: "cure sickness", specialtyBonus: -4 },
    scholar: { hpLow: [0, 8], hpHigh: [1, 0], enInitial: [4, 3], enLow: [0, 2], enHigh: [0, 3], highAt: 12, spellStat: "intelligence", spellBase: 1, healPenalty: 0, armorPenalty: 10, specialty: "magic missile", specialtyBonus: -4 },
    ranger: { hpLow: [0, 6], hpHigh: [1, 0], enInitial: [1, 0], enLow: [0, 1], enHigh: [0, 1], highAt: 12, spellStat: "intelligence", spellBase: 9, healPenalty: 2, armorPenalty: 10, specialty: "invisibility", specialtyBonus: -4 },
    archeologist: { hpLow: [0, 8], hpHigh: [1, 0], enInitial: [1, 0], enLow: [0, 1], enHigh: [0, 1], highAt: 14, spellStat: "intelligence", spellBase: 5, healPenalty: 0, armorPenalty: 10, specialty: "magic mapping", specialtyBonus: -4 },
    elementalist: { hpLow: [0, 8], hpHigh: [1, 0], enInitial: [4, 3], enLow: [0, 2], enHigh: [0, 3], highAt: 12, spellStat: "intelligence", spellBase: 1, healPenalty: 0, armorPenalty: 10, specialty: "magic missile", specialtyBonus: -4 },
};

export const RACE_GROWTH = {
    human: { hpLow: [2, 1] as Growth, hpHigh: [0, 0] as Growth, enInitial: [1, 0] as Growth, enLow: [2, 0] as Growth, enHigh: [2, 0] as Growth },
    elf: { hpLow: [1, 1] as Growth, hpHigh: [1, 0] as Growth, enInitial: [2, 0] as Growth, enLow: [3, 0] as Growth, enHigh: [3, 0] as Growth },
    dwarf: { hpLow: [3, 2] as Growth, hpHigh: [0, 0] as Growth, enInitial: [0, 0] as Growth, enLow: [0, 0] as Growth, enHigh: [0, 0] as Growth },
    gnome: { hpLow: [1, 0] as Growth, hpHigh: [0, 0] as Growth, enInitial: [2, 0] as Growth, enLow: [2, 0] as Growth, enHigh: [2, 0] as Growth },
    hobbit: { hpLow: [1, 0] as Growth, hpHigh: [0, 0] as Growth, enInitial: [1, 0] as Growth, enLow: [1, 0] as Growth, enHigh: [1, 0] as Growth },
    orc: { hpLow: [1, 0] as Growth, hpHigh: [0, 0] as Growth, enInitial: [1, 0] as Growth, enLow: [1, 0] as Growth, enHigh: [1, 0] as Growth },
} satisfies Record<import("./types").HeroRace, { hpLow: Growth; hpHigh: Growth; enInitial: Growth; enLow: Growth; enHigh: Growth }>;

export const ALIGNMENT_NAME: Record<ReligionAlignment, string> = {
    get lawful() { return tr("rogueOrigins.ALIGNMENT_NAME.lawful"); },
    get neutral() { return tr("rogueOrigins.ALIGNMENT_NAME.neutral"); },
    get chaotic() { return tr("rogueOrigins.ALIGNMENT_NAME.chaotic"); },
};

export interface WeaponAffinity {
    name: string;
    types: string[];
    description: string;
}

export const ADVANCE_LEVEL = 9;

export const ADVANCED_GUARD_BONUS = 4;
export const ADVANCED_TRAP_EVADE = 0.8;
export const ADVANCED_PRESERVE_CHANCE = 0.4;

export const RANGER_VOLLEY_BONUS = 1;
export const ADVANCED_RANGER_VOLLEY_BONUS = 2;

export const ARCHEOLOGIST_SEARCH = 0.45;
export const ADVANCED_ARCHEOLOGIST_SEARCH = 0.65;
export const ARCHEOLOGIST_DIG_MULT = 2;

export const SPIRIT_TURNS = 20;
export const ADVANCED_SPIRIT_TURNS = 40;
export const SPIRIT_COOLDOWN = 60;

export interface OriginDef {
    id: HeroOrigin;
    name: string;
    title: string;
    advancedName: string;
    advancedTitle: string;
    icon: string;
    iconInk: string;
    description: string;
    traitName: string;
    traitDescription: string;
    weaponAffinity: WeaponAffinity;
    advancedSkillName: string;
    advancedSkillDescription: string;
    advancedSkillKind: "passive" | "active";
    baseHp: number;
    baseStr: number;
    baseDex: number;
    baseCon: number;
    baseCha: number;
    baseInt: number;
    baseWis: number;
    createStartingItems: (nextId: () => number) => Item[];
}

/**
 * **직업마다 이도류로 쓸 수 있는 무기 종류를 정한다.** 없으면 이도류가 없는 직업이다.
 *
 * 「가벼운 무기」라는 특성을 따로 두지 않았다. 지금 사다리에 가벼운 날붙이가 단검
 * 하나뿐이라, 특성으로 열면 이도류가 **4층에서 끝나는** 기능이 된다. 직업마다 한
 * 종류를 못 박으면 새 무기 없이도 끝까지 살고, 무엇보다 **값이 저절로 붙는다** —
 * 근위대는 목록의 한손 무기라면 종류가 달라도 짝을 지을 수 있다. 같은 종류 두 자루는
 * 명중 +1 세트 보너스를 얻어 맞춰 들 이유도 생긴다.
 *
 * 연금술사와 고서 연구자는 안 준다. 둘은 포션·주문서로 푸는 직업이라 손이 비어야 한다.
 */
export const DUAL_WIELD: Partial<Record<HeroOrigin, string[]>> = {
    rogue: ["sting", "dagger", "magic dagger", "crystal dagger", "oriharukon dagger", "damascus dagger"],
    knight: [
        "dagger", "magic dagger", "crystal dagger", "oriharukon dagger", "damascus dagger",
        "mace", "spear", "long sword", "anduril", "silver sword", "thirsty sword", "magic sword", "knight sword", "baphomet sword",
    ],
};

export const WEAPON_SKILL_MAX: Record<HeroOrigin, Record<string, number>> = {
    knight: { crossbow: 2, dagger: 1, "magic dagger": 1, "crystal dagger": 1, "oriharukon dagger": 1, "damascus dagger": 1, mace: 2, spear: 2, "long sword": 3, "two-handed sword": 2, "silver sword": 3, "thirsty sword": 3, "magic sword": 2, "knight sword": 3, "baphomet sword": 3 },
    rogue: { sting: 3, dagger: 3, "magic dagger": 3, "crystal dagger": 3, "oriharukon dagger": 3, "damascus dagger": 3, dart: 3, "long sword": 2, mace: 2, spear: 1 },
    alchemist: { dagger: 3, spear: 1, "magic sword": 2 },
    scholar: { dagger: 2, "magic sword": 3 },
    ranger: { bow: 3, crossbow: 3, dagger: 3, dart: 3, spear: 2 },
    archeologist: { "pick-axe": 3, axe: 3, dagger: 2, dart: 2 },
    elementalist: { dagger: 2, spear: 2, "magic sword": 2 },
};

export const ARMOR_SKILL_MAX: Record<HeroOrigin, Record<string, number>> = {
    knight: { leather: 3, "ring mail": 3, "scale mail": 3, "chain mail": 3, "banded mail": 3, "plate mail": 3, "mithril mail": 3, "dragon mail": 3, "baphomet mail": 3 },
    rogue: { leather: 3, "ring mail": 2, "scale mail": 2, "chain mail": 1, "banded mail": 1, "plate mail": 1, "mithril mail": 1, "dragon mail": 1, "baphomet mail": 1 },
    alchemist: { leather: 3, "ring mail": 2, "scale mail": 2, "chain mail": 1, "banded mail": 1, "plate mail": 1, "mithril mail": 1, "dragon mail": 1, "baphomet mail": 1 },
    scholar: { leather: 2, "ring mail": 2, "scale mail": 1, "chain mail": 1, "banded mail": 1, "plate mail": 1, "mithril mail": 1, "dragon mail": 1, "baphomet mail": 1 },
    ranger: { leather: 3, "ring mail": 2, "scale mail": 2, "chain mail": 1, "banded mail": 1, "plate mail": 1, "mithril mail": 1, "dragon mail": 1, "baphomet mail": 1 },
    archeologist: { leather: 3, "ring mail": 2, "scale mail": 2, "chain mail": 1, "banded mail": 1, "plate mail": 1, "mithril mail": 1, "dragon mail": 1, "baphomet mail": 1 },
    elementalist: { leather: 2, "ring mail": 2, "scale mail": 1, "chain mail": 1, "banded mail": 1, "plate mail": 1, "mithril mail": 1, "dragon mail": 1, "baphomet mail": 1 },
};

export const ORIGINS: Record<HeroOrigin, OriginDef> = {
    knight: {
        id: "knight",
        get name() { return tr("rogueOrigins.ORIGINS.knight.name"); },
        title: "Knight",
        get advancedName() { return tr("rogueOrigins.ORIGINS.knight.advancedName"); },
        advancedTitle: "Knight Captain",
        icon: "]",
        iconInk: "var(--rg-armor)",
        get description() { return tr("rogueOrigins.ORIGINS.knight.description"); },
        get traitName() { return tr("rogueOrigins.ORIGINS.knight.traitName"); },
        get traitDescription() { return tr("rogueOrigins.ORIGINS.knight.traitDescription"); },
        weaponAffinity: { get name() { return tr("rogueOrigins.ORIGINS.knight.weaponAffinity.name"); }, types: ["anduril", "mace", "long sword", "two-handed sword", "silver sword", "thirsty sword", "magic sword", "knight sword", "baphomet sword"], get description() { return tr("rogueOrigins.ORIGINS.knight.weaponAffinity.description"); } },
        get advancedSkillName() { return tr("rogueOrigins.ORIGINS.knight.advancedSkillName"); },
        get advancedSkillDescription() { return tr("rogueOrigins.ORIGINS.knight.advancedSkillDescription"); },
        advancedSkillKind: "passive",
        baseHp: 14,
        baseStr: 16,
        baseDex: 12,
        baseCon: 15,
        baseCha: 14,
        baseInt: 10,
        baseWis: 15,
        createStartingItems: (nextId) => {
            const mace = makeItem("weapon", "mace", nextId(), -1, -1);
            mace.plusHit = 1;
            mace.plusDam = 1;
            const ringMail = makeItem("armor", "ring mail", nextId(), -1, -1);
            ringMail.plusArmor = 1;
            const food = makeItem("food", "food ration", nextId(), -1, -1, 1);
            return [mace, ringMail, food];
        },
    },
    rogue: {
        id: "rogue",
        get name() { return tr("rogueOrigins.ORIGINS.rogue.name"); },
        title: "Rogue",
        get advancedName() { return tr("rogueOrigins.ORIGINS.rogue.advancedName"); },
        advancedTitle: "Shadow Assassin",
        icon: ")",
        iconInk: "var(--rg-weapon)",
        get description() { return tr("rogueOrigins.ORIGINS.rogue.description"); },
        get traitName() { return tr("rogueOrigins.ORIGINS.rogue.traitName"); },
        get traitDescription() { return tr("rogueOrigins.ORIGINS.rogue.traitDescription"); },
        weaponAffinity: { get name() { return tr("rogueOrigins.ORIGINS.rogue.weaponAffinity.name"); }, types: ["sting", "dagger", "magic dagger", "crystal dagger", "oriharukon dagger", "damascus dagger"], get description() { return tr("rogueOrigins.ORIGINS.rogue.weaponAffinity.description"); } },
        get advancedSkillName() { return tr("rogueOrigins.ORIGINS.rogue.advancedSkillName"); },
        get advancedSkillDescription() { return tr("rogueOrigins.ORIGINS.rogue.advancedSkillDescription"); },
        advancedSkillKind: "active",
        baseHp: 11,
        baseStr: 13,
        baseDex: 16,
        baseCon: 12,
        baseCha: 10,
        baseInt: 10,
        baseWis: 12,
        createStartingItems: (nextId) => {
            const dagger = makeItem("weapon", "dagger", nextId(), -1, -1, 6);
            dagger.plusHit = 1;
            dagger.plusDam = 1;
            const leather = makeItem("armor", "leather", nextId(), -1, -1);
            leather.plusArmor = 1;
            const teleportScroll = makeItem("scroll", "teleport", nextId(), -1, -1, 1);
            const food = makeItem("food", "food ration", nextId(), -1, -1, 1);
            return [dagger, leather, teleportScroll, food];
        },
    },
    alchemist: {
        id: "alchemist",
        get name() { return tr("rogueOrigins.ORIGINS.alchemist.name"); },
        title: "Alchemist",
        get advancedName() { return tr("rogueOrigins.ORIGINS.alchemist.advancedName"); },
        advancedTitle: "Master Alchemist",
        icon: "!",
        iconInk: "var(--rg-potion)",
        get description() { return tr("rogueOrigins.ORIGINS.alchemist.description"); },
        get traitName() { return tr("rogueOrigins.ORIGINS.alchemist.traitName"); },
        get traitDescription() { return tr("rogueOrigins.ORIGINS.alchemist.traitDescription"); },
        weaponAffinity: { get name() { return tr("rogueOrigins.ORIGINS.alchemist.weaponAffinity.name"); }, types: ["dagger", "magic dagger", "crystal dagger", "oriharukon dagger", "damascus dagger", "spear"], get description() { return tr("rogueOrigins.ORIGINS.alchemist.weaponAffinity.description"); } },
        get advancedSkillName() { return tr("rogueOrigins.ORIGINS.alchemist.advancedSkillName"); },
        get advancedSkillDescription() { return tr("rogueOrigins.ORIGINS.alchemist.advancedSkillDescription"); },
        advancedSkillKind: "active",
        baseHp: 12,
        baseStr: 11,
        baseDex: 12,
        baseCon: 14,
        baseCha: 13,
        baseInt: 15,
        baseWis: 15,
        createStartingItems: (nextId) => {
            const dagger = makeItem("weapon", "dagger", nextId(), -1, -1);
            const leather = makeItem("armor", "leather", nextId(), -1, -1);
            const healPot = makeItem("potion", "healing", nextId(), -1, -1, 1);
            const extraHealPot = makeItem("potion", "extra healing", nextId(), -1, -1, 1);
            const missileWand = makeItem("wand", "magic missile", nextId(), -1, -1);
            missileWand.charges = 5;
            const food = makeItem("food", "food ration", nextId(), -1, -1, 1);
            return [dagger, leather, healPot, extraHealPot, missileWand, food];
        },
    },
    scholar: {
        id: "scholar",
        get name() { return tr("rogueOrigins.ORIGINS.scholar.name"); },
        title: "Scholar",
        get advancedName() { return tr("rogueOrigins.ORIGINS.scholar.advancedName"); },
        advancedTitle: "Archmage",
        icon: "?",
        iconInk: "var(--rg-scroll)",
        get description() { return tr("rogueOrigins.ORIGINS.scholar.description"); },
        get traitName() { return tr("rogueOrigins.ORIGINS.scholar.traitName"); },
        get traitDescription() { return tr("rogueOrigins.ORIGINS.scholar.traitDescription"); },
        weaponAffinity: { get name() { return tr("rogueOrigins.ORIGINS.scholar.weaponAffinity.name"); }, types: ["dagger", "magic dagger", "crystal dagger", "oriharukon dagger", "damascus dagger", "magic sword"], get description() { return tr("rogueOrigins.ORIGINS.scholar.weaponAffinity.description"); } },
        get advancedSkillName() { return tr("rogueOrigins.ORIGINS.scholar.advancedSkillName"); },
        get advancedSkillDescription() { return tr("rogueOrigins.ORIGINS.scholar.advancedSkillDescription"); },
        advancedSkillKind: "active",
        baseHp: 10,
        baseStr: 9,
        baseDex: 12,
        baseCon: 10,
        baseCha: 12,
        baseInt: 18,
        baseWis: 12,
        createStartingItems: (nextId) => {
            const dagger = makeItem("weapon", "dagger", nextId(), -1, -1);
            const missileWand = makeItem("wand", "magic missile", nextId(), -1, -1);
            missileWand.charges = 8;
            const mapScroll = makeItem("scroll", "magic mapping", nextId(), -1, -1, 1);
            const idScroll = makeItem("scroll", "identify", nextId(), -1, -1, 1);
            const food = makeItem("food", "food ration", nextId(), -1, -1, 1);
            return [dagger, missileWand, mapScroll, idScroll, food];
        },
    },
    ranger: {
        id: "ranger",
        get name() { return tr("rogueOrigins.ORIGINS.ranger.name"); },
        title: "Ranger",
        get advancedName() { return tr("rogueOrigins.ORIGINS.ranger.advancedName"); },
        advancedTitle: "Marksman",
        icon: "}",
        iconInk: "var(--rg-food)",
        get description() { return tr("rogueOrigins.ORIGINS.ranger.description"); },
        get traitName() { return tr("rogueOrigins.ORIGINS.ranger.traitName"); },
        get traitDescription() { return tr("rogueOrigins.ORIGINS.ranger.traitDescription"); },
        weaponAffinity: { get name() { return tr("rogueOrigins.ORIGINS.ranger.weaponAffinity.name"); }, types: ["legolas bow", "short bow", "long bow", "elven bow", "sayha bow", "crossbow", "arrow", "silver arrow", "mithril arrow", "oriharukon arrow", "bolt", "dagger", "magic dagger", "crystal dagger", "oriharukon dagger", "damascus dagger", "dart"], get description() { return tr("rogueOrigins.ORIGINS.ranger.weaponAffinity.description"); } },
        get advancedSkillName() { return tr("rogueOrigins.ORIGINS.ranger.advancedSkillName"); },
        get advancedSkillDescription() { return tr("rogueOrigins.ORIGINS.ranger.advancedSkillDescription"); },
        advancedSkillKind: "passive",
        baseHp: 12,
        baseStr: 16,
        baseDex: 15,
        baseCon: 14,
        baseCha: 11,
        baseInt: 13,
        baseWis: 14,
        createStartingItems: (nextId) => {
            const bow = makeItem("weapon", "short bow", nextId(), -1, -1);
            bow.plusHit = 1;
            bow.plusDam = 1;
            const arrows = makeItem("weapon", "arrow", nextId(), -1, -1, 40);
            const darts = makeItem("weapon", "dart", nextId(), -1, -1, 10);
            const dagger = makeItem("weapon", "dagger", nextId(), -1, -1);
            dagger.plusHit = 1;
            dagger.plusDam = 1;
            const leather = makeItem("armor", "leather", nextId(), -1, -1);
            const food = makeItem("food", "food ration", nextId(), -1, -1, 1);
            return [bow, arrows, darts, dagger, leather, food];
        },
    },
    archeologist: {
        id: "archeologist",
        get name() { return tr("rogueOrigins.ORIGINS.archeologist.name"); },
        title: "Archeologist",
        get advancedName() { return tr("rogueOrigins.ORIGINS.archeologist.advancedName"); },
        advancedTitle: "Excavator",
        icon: "$",
        iconInk: "var(--rg-gold)",
        get description() { return tr("rogueOrigins.ORIGINS.archeologist.description"); },
        get traitName() { return tr("rogueOrigins.ORIGINS.archeologist.traitName"); },
        get traitDescription() { return tr("rogueOrigins.ORIGINS.archeologist.traitDescription"); },
        weaponAffinity: { get name() { return tr("rogueOrigins.ORIGINS.archeologist.weaponAffinity.name"); }, types: ["gimli axe", "pick-axe", "dagger", "magic dagger", "crystal dagger", "oriharukon dagger", "damascus dagger"], get description() { return tr("rogueOrigins.ORIGINS.archeologist.weaponAffinity.description"); } },
        get advancedSkillName() { return tr("rogueOrigins.ORIGINS.archeologist.advancedSkillName"); },
        get advancedSkillDescription() { return tr("rogueOrigins.ORIGINS.archeologist.advancedSkillDescription"); },
        advancedSkillKind: "passive",
        baseHp: 12,
        baseStr: 15,
        baseDex: 12,
        baseCon: 14,
        baseCha: 12,
        baseInt: 15,
        baseWis: 14,
        createStartingItems: (nextId) => {
            const pick = makeItem("weapon", "pick-axe", nextId(), -1, -1);
            pick.plusHit = 1;
            pick.plusDam = 1;
            const leather = makeItem("armor", "leather", nextId(), -1, -1);
            const food = makeItem("food", "food ration", nextId(), -1, -1, 2);
            return [pick, leather, food];
        },
    },
    elementalist: {
        id: "elementalist",
        get name() { return tr("rogueOrigins.ORIGINS.elementalist.name"); },
        title: "Elementalist",
        get advancedName() { return tr("rogueOrigins.ORIGINS.elementalist.advancedName"); },
        advancedTitle: "Elemental Lord",
        icon: "E",
        iconInk: "var(--rg-wand)",
        get description() { return tr("rogueOrigins.ORIGINS.elementalist.description"); },
        get traitName() { return tr("rogueOrigins.ORIGINS.elementalist.traitName"); },
        get traitDescription() { return tr("rogueOrigins.ORIGINS.elementalist.traitDescription"); },
        weaponAffinity: { get name() { return tr("rogueOrigins.ORIGINS.elementalist.weaponAffinity.name"); }, types: ["dagger", "magic dagger", "crystal dagger", "oriharukon dagger", "damascus dagger", "spear", "magic sword"], get description() { return tr("rogueOrigins.ORIGINS.elementalist.weaponAffinity.description"); } },
        get advancedSkillName() { return tr("rogueOrigins.ORIGINS.elementalist.advancedSkillName"); },
        get advancedSkillDescription() { return tr("rogueOrigins.ORIGINS.elementalist.advancedSkillDescription"); },
        advancedSkillKind: "passive",
        baseHp: 11,
        baseStr: 9,
        baseDex: 12,
        baseCon: 11,
        baseCha: 10,
        baseInt: 18,
        baseWis: 12,
        createStartingItems: (nextId) => {
            const dagger = makeItem("weapon", "dagger", nextId(), -1, -1);
            dagger.plusHit = 1;
            dagger.plusDam = 1;
            const leather = makeItem("armor", "leather", nextId(), -1, -1);
            const healPot = makeItem("potion", "healing", nextId(), -1, -1, 1);
            const food = makeItem("food", "food ration", nextId(), -1, -1, 1);
            return [dagger, leather, healPot, food];
        },
    },
};

export const ORIGIN_LIST: OriginDef[] = [
    ORIGINS.knight,
    ORIGINS.rogue,
    ORIGINS.alchemist,
    ORIGINS.scholar,
    ORIGINS.ranger,
    ORIGINS.archeologist,
    ORIGINS.elementalist,
];
