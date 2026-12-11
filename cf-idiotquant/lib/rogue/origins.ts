/**
 * 7대 출신(직업) 시스템 — Origin Classes & Traits
 *
 * 원작 Rogue 스탯 체계(Hp, Str, Arm, Exp, Gold)에 기반하여 7가지 시작 클래스를 제공합니다.
 * 레인저는 NetHack 의 Ranger 를 옮겼다 — 활·화살 묶음과 연사(multishot) +1.
 * 고고학자는 NetHack 의 Archeologist 를 옮겼다 — 곡괭이로 벽과 발밑을 판다.
 * 정령술사는 원소 정령을 불러 함께 싸운다 — 층에 들어서면 곧바로, 같은 층에서는 턴이 쌓이면 다시.
 */

import { tr } from "@/lib/rogue/i18n";
import { makeItem } from "./items";
import { type HeroOrigin, type Item, type ReligionAlignment } from "./types";

export type { HeroOrigin } from "./types";

/** NetHack 직업 정렬에서 가져온 신앙 성향. 나머지 직업은 이 게임에서 중립 신을 섬긴다. */
export const ORIGIN_ALIGNMENT: Record<HeroOrigin, ReligionAlignment> = {
    knight: "lawful",
    rogue: "chaotic",
    alchemist: "neutral",
    scholar: "neutral",
    ranger: "neutral",
    archeologist: "lawful",
    elementalist: "neutral",
};

/** 플레이어는 종족을 고르지 않는다. 직업의 기본 설정으로만 정하고 식인 판정에 쓴다. */
export const ORIGIN_RACE = {
    knight: "human",
    rogue: "hobbit",
    alchemist: "gnome",
    scholar: "human",
    ranger: "elf",
    archeologist: "dwarf",
    elementalist: "elf",
} as const satisfies Record<HeroOrigin, import("./types").HeroRace>;

/** 반지의 제왕 모티프의 시작 무기. 확률은 직업마다 한 번만 굴린다. */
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

/** NetHack 3.6 역할·종족 성장표. 커스텀 직업은 가장 가까운 역할 성장표를 빌린다. */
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

/** NetHack 역할 성장에 더하는 종족 성장 (고정치, 1..주사위). */
export const RACE_GROWTH = {
    human: { hpLow: [2, 1] as Growth, hpHigh: [0, 0] as Growth, enInitial: [1, 0] as Growth, enLow: [2, 0] as Growth, enHigh: [2, 0] as Growth },
    elf: { hpLow: [1, 1] as Growth, hpHigh: [1, 0] as Growth, enInitial: [2, 0] as Growth, enLow: [3, 0] as Growth, enHigh: [3, 0] as Growth },
    dwarf: { hpLow: [3, 2] as Growth, hpHigh: [0, 0] as Growth, enInitial: [0, 0] as Growth, enLow: [0, 0] as Growth, enHigh: [0, 0] as Growth },
    gnome: { hpLow: [1, 0] as Growth, hpHigh: [0, 0] as Growth, enInitial: [2, 0] as Growth, enLow: [2, 0] as Growth, enHigh: [2, 0] as Growth },
    // 호빗은 이 게임의 종족이다. 기존 도적의 체력·마력 성장 수치를 유지한다.
    hobbit: { hpLow: [1, 0] as Growth, hpHigh: [0, 0] as Growth, enInitial: [1, 0] as Growth, enLow: [1, 0] as Growth, enHigh: [1, 0] as Growth },
    orc: { hpLow: [1, 0] as Growth, hpHigh: [0, 0] as Growth, enInitial: [1, 0] as Growth, enLow: [1, 0] as Growth, enHigh: [1, 0] as Growth },
} satisfies Record<import("./types").HeroRace, { hpLow: Growth; hpHigh: Growth; enInitial: Growth; enLow: Growth; enHigh: Growth }>;

export const ALIGNMENT_NAME: Record<ReligionAlignment, string> = {
    get lawful() { return tr("rogueOrigins.ALIGNMENT_NAME.lawful"); },
    get neutral() { return tr("rogueOrigins.ALIGNMENT_NAME.neutral"); },
    get chaotic() { return tr("rogueOrigins.ALIGNMENT_NAME.chaotic"); },
};

/** 직업별 선호 무기 계열. 전투 보정은 이 목록이 아니라 무기 숙련도에서 계산한다. */
export interface WeaponAffinity {
    name: string;
    types: string[];
    description: string;
}

/**
 * 전직 레벨 — **숙련이 3→4로 두 번째 오르는 자리**(`proficiency`, `dnd.ts`).
 *
 * 봇 300판 기준 캐릭터 도달 레벨은 평균 5.6 · 최대 8이라, 여기는 **대부분 판에서 못 보는
 * 것이 정상**이다. 흔한 것을 매 판 주면 특별할 것이 없다 — 「닿으면 확 달라지는」 먼
 * 목표로 둔다. 얼마나 먼지는 `scripts/measure-rogue.mjs` 가 다시 잰다(이 값이 바뀌면
 * 다시 잴 것).
 */
export const ADVANCE_LEVEL = 9;

/**
 * 전직 뒤의 수치 — **직업 특성을 실제로 굴리는 자리**(`hero.ts`·`game.ts`)가 이 넷을 본다.
 * 레벨 1의 기본값은 그 자리에 그대로 있다(철벽 +2 · 함정 회피 50% · 회복 1.5배 · 보존
 * 25%) — 새 규칙 하나를 더하는 것뿐이라 거기까지 옮기지 않는다.
 */
export const ADVANCED_GUARD_BONUS = 4; // 근위대: 대기 시 방어력 +2 → +4
export const ADVANCED_TRAP_EVADE = 0.8; // 도적: 함정 회피 50% → 80%
export const ADVANCED_PRESERVE_CHANCE = 0.4; // 연구자: 주문서 보존 25% → 40%

/**
 * 레인저의 연사 보너스 — NetHack 의 Ranger 는 발사기로 쏠 때 multishot 이 +1 이다.
 * 전직(명사수)하면 +2 로 한 단 오른다. 굴리는 자리는 `volleyMax`(`hero.ts`) 하나다.
 */
export const RANGER_VOLLEY_BONUS = 1;
export const ADVANCED_RANGER_VOLLEY_BONUS = 2;

/**
 * 고고학자의 벽 뒤지기 확률 — 기본 25% 와 탐색 반지 65% 사이. 전직(발굴 대가)하면 반지와
 * 같은 값이 된다. 굴리는 자리는 `searchChance`(`hero.ts`) 하나다 — 벽 뒤지기와 함정 찾기가
 * 같은 확률을 쓴다.
 */
export const ARCHEOLOGIST_SEARCH = 0.45;
export const ADVANCED_ARCHEOLOGIST_SEARCH = 0.65;
/** NetHack 에서 고고학자·드워프는 파는 힘이 두 배다(`dig()` 의 `bonus *= 2`). */
export const ARCHEOLOGIST_DIG_MULT = 2;

/**
 * 정령술사의 정령이 머무는 턴 수 — 층마다 한 번 부르고, 이만큼 지나면 흩어진다.
 * 전직(원소의 군주)하면 두 배로 머물고 두 번 때린다(`spiritDef`). 새 자원 없이 숫자만 깊어진다.
 */
export const SPIRIT_TURNS = 20;
export const ADVANCED_SPIRIT_TURNS = 40;
/**
 * 같은 층에서 정령을 **다시** 부르기까지 지나야 하는 턴(T). 새 층에 들어서면 기다리지 않는다.
 * 전직 정령이 머무는 턴(40)보다 길게 둬서 정령이 둘 서는 일이 없다.
 */
export const SPIRIT_COOLDOWN = 60;

export interface OriginDef {
    id: HeroOrigin;
    name: string;
    title: string;
    /** 전직(`ADVANCE_LEVEL`) 뒤의 이름·칭호. `OriginTag` **하나**가 레벨을 보고 고른다. */
    advancedName: string;
    advancedTitle: string;
    /**
     * 화면에 세우는 표. **이모지가 아니라 글자다** — 지도도 상태 줄도 고정폭 한 벌인데
     * 이모지는 칸 폭이 제각각이라 그 줄만 어긋나고, 기기마다 그림도 다르다.
     * **지도의 물건 글자를 그대로 빌린다** — `]` 갑옷(근위대) · `)` 무기(도적) ·
     * `!` 포션(연금술사) · `?` 주문서(연구자). 레인저만 예외로 `}` 이다 — 무기 글자 `)` 는
     * 도적이 쓰고 있어서, 시위를 당긴 활의 모양을 빌렸다. 고고학자는 곡괭이도 무기(`)`)라
     * 대신 **유물**의 글자 `$` 를 빌렸다 — 파내는 것이 곧 유물이다. 도움말의 기호 설명에 이미 있는 글자라
     * 따로 외울 것이 없고, 한 칸짜리 글자라 고정폭 줄이 안 흔들린다.
     */
    icon: string;
    /** 그 글자를 칠하는 색 — 지도에서 그 물건을 칠하는 색과 같은 이름이다(`--rg-*`). */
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
    /** NetHack 직업별 초기 능력치에서 참고한 이 게임의 3~18 능력치. */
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

/** 직업별 무기 숙련 상한. 표 밖 무기는 Basic까지만 쓸 수 있다. */
export const WEAPON_SKILL_MAX: Record<HeroOrigin, Record<string, number>> = {
    // NetHack Knight 는 석궁을 Skilled 까지 쓴다 — 연사 없는 원거리 한 발.
    knight: { crossbow: 2, dagger: 1, "magic dagger": 1, "crystal dagger": 1, "oriharukon dagger": 1, "damascus dagger": 1, mace: 2, spear: 2, "long sword": 3, "two-handed sword": 2, "silver sword": 3, "thirsty sword": 3, "magic sword": 2, "knight sword": 3, "baphomet sword": 3 },
    rogue: { sting: 3, dagger: 3, "magic dagger": 3, "crystal dagger": 3, "oriharukon dagger": 3, "damascus dagger": 3, dart: 3, "long sword": 2, mace: 2, spear: 1 },
    alchemist: { dagger: 3, spear: 1, "magic sword": 2 },
    scholar: { dagger: 2, "magic sword": 3 },
    // NetHack Ranger: 활·단검·표창 Expert, 창 Skilled.
    ranger: { bow: 3, crossbow: 3, dagger: 3, dart: 3, spear: 2 },
    // NetHack Archeologist: 곡괭이 Expert, 단검 Basic·표창 Basic 보다 한 칸 넉넉히.
    archeologist: { "pick-axe": 3, axe: 3, dagger: 2, dart: 2 },
    // 지팡이로 싸우는 직업이라 손 무기는 연구자처럼 얕다.
    elementalist: { dagger: 2, spear: 2, "magic sword": 2 },
};

/** 직업별 방어구 숙련 상한: 1 Basic, 2 Skilled, 3 Expert. */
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
        // NetHack Ranger 의 마지막 칭호가 Marksman 이다.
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
            // NetHack Ranger: +1 활 · 화살 두 묶음 · +1 단검 · 망토. 여기서는 겹치는 화살이
            // 강화를 못 가지므로(`canHoldEnchant`) 손질은 활에 싣고, 망토 대신 가죽 갑옷이다.
            // 활을 **먼저** 넣는다 — 처음 넣은 무기를 쥐고 시작한다(`makeHero`).
            // 표창 한 뭉치는 NetHack 에 없는 몫이다 — 활을 내린 채(`.` 토글이 표창으로 간다) 쓸 탄이다.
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
        // NetHack Archeologist 의 칭호 사다리에서 「Excavator」(발굴가)를 빌렸다.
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
            // NetHack Archeologist: 곡괭이 · 가죽 재킷 · 식량 셋. 곡괭이를 **먼저** 넣는다 —
            // 처음 넣은 무기를 쥐고 시작하고(`makeHero`), 쥐고 있어야 판다.
            // 식량을 하나 더 주는 까닭: 파는 턴도 걸음처럼 배를 곯린다.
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
        // 정령(NetHack 의 elemental)의 글자 `E` 를 빌렸다. 지도에서는 정령만 원소마다 다른 색으로 칠해
        // 같은 글자의 에뮤와 갈린다.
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
            // 싸움은 정령이 맡는다 — 손에는 가벼운 단검 하나. 정령을 다시 부르기까지 턴이 들어
            // 부르기 전·흩어진 뒤를 버틸 회복 물약을 하나 쥐여 준다.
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
