/**
 * 나 — 경험치·힘·배낭.
 *
 * 값은 원작 계열이다. 경험치 표가 **두 배씩** 오르는 것이 Rogue 의 곡선이고, 그래서
 * 레벨업은 갈수록 사건이 된다.
 */

import { tr } from "@/lib/rogue/i18n";
import { RARE_START_CHANCE, RARE_STARTS } from "./origins";
import { activeRelicCombos } from "./relics";

import {
    Rng,
} from "./rng";
import {
    type Hero,
    type HeroOrigin,
    type Item,
} from "./types";
import {
    RINGS,
    STACK_MAX,
    WEAPONS,
    armorClassOf,
    defenseOf,
    enchantOf,
    launcherDamageOf,
    makeItem,
    itemWeight,
    weaponDamageOf,
    weaponHandsOf,
    weaponSkillOf,
} from "./items";
import {
    abilityMod,
    proficiency,
} from "./dnd";
import { ADVANCED_ARCHEOLOGIST_SEARCH, ADVANCED_GUARD_BONUS, ADVANCED_RANGER_VOLLEY_BONUS, ADVANCE_LEVEL, ARCHEOLOGIST_DIG_MULT, ARCHEOLOGIST_SEARCH, ARMOR_SKILL_MAX, DUAL_WIELD, ORIGIN_ALIGNMENT, ORIGIN_RACE, ORIGINS, RACE_GROWTH, ROLE_GROWTH, RANGER_VOLLEY_BONUS, WEAPON_SKILL_MAX, type WeaponAffinity } from "./origins";

export type WeaponSkill = 0 | 1 | 2 | 3;
/**
 * Rogue/NetHack처럼 무기 계열별로 익힌다. 처음부터 기초는 알고 시작하지만,
 * 다음 단계는 그 무기로 실제 명중을 쌓아야 한다.
 *
 * `weaponTraining`은 계열별 누적 명중 수라서 새 판을 시작해도 이어지고, 직업별 상한은
 * `weaponSkillMax`가 막는다. 계열은 `items.ts`의 `WeaponDef.skill`로 정의하므로,
 * 화살 종류를 더해도 활 숙련을 공유한다. 숙련도를 레벨업에 묶지 않는 이유는 좋은 무기를 주웠을
 * 때 그 무기를 계속 써 볼 동기를 주기 위해서다.
 */
const SKILL_HITS = [0, 20, 300, 900];
const SKILL_RANK_NAME = ["unskilled", "basic", "skilled", "expert"];
const SKILL_BONUSES = [{ hit: -4, damage: -2 }, { hit: 0, damage: 0 }, { hit: 2, damage: 1 }, { hit: 3, damage: 2 }];
const ARMOR_SKILL_STEPS = [0, 1000, 5000];
const ARMOR_SKILL_DEFENSE = [0, 0, 1, 2];

export function weaponSkillName(level: number): string {
    return [tr("rogueHero.weaponSkillName.m1"), tr("rogueHero.weaponSkillName.m2"), tr("rogueHero.weaponSkillName.m3"), tr("rogueHero.weaponSkillName.m4")][Math.max(0, Math.min(3, level))] ?? tr("rogueHero.weaponSkillName.m1");
}

/** 도감·외부 표기용 Rogue 무기숙련 단계명. */
export function weaponSkillRankName(level: number): string {
    return SKILL_RANK_NAME[Math.max(0, Math.min(3, level))] ?? "unskilled";
}

/** 무기 숙련 단계의 명중/피해 보정. 도감과 실제 전투가 같은 표를 읽는다. */
export function weaponSkillBonus(level: number): { hit: number; damage: number } {
    return SKILL_BONUSES[Math.max(0, Math.min(3, level))] ?? SKILL_BONUSES[0];
}

export function weaponSkillLevel(hero: Hero, type: string): WeaponSkill {
    const skill = weaponSkillOf(type);
    // 예전 저장은 무기 종류를 키로 저장했으므로 계열 키를 먼저 보고, 없으면
    // 종류 키를 읽는다. 새 무기는 `WeaponDef.skill`만 지정하면 같은 계열을 공유한다.
    const stored = hero.weaponSkills?.[skill] ?? hero.weaponSkills?.[type];
    return Math.max(0, Math.min(3, stored ?? 1)) as WeaponSkill;
}

export function weaponSkillMax(hero: Hero, type: string): WeaponSkill {
    const limits = WEAPON_SKILL_MAX[hero.origin ?? "knight"] ?? {};
    const skill = weaponSkillOf(type);
    return Math.max(1, limits[skill] ?? limits[type] ?? 1) as WeaponSkill;
}

export function armorSkillLevel(hero: Hero, type: string): WeaponSkill {
    return Math.max(1, Math.min(3, hero.armorSkills?.[type] ?? 1)) as WeaponSkill;
}

export function armorSkillMax(hero: Hero, type: string): WeaponSkill {
    return Math.max(1, Math.min(3, ARMOR_SKILL_MAX[hero.origin ?? "knight"]?.[type] ?? 1)) as WeaponSkill;
}

export function armorSkillRankName(level: number): string {
    return SKILL_RANK_NAME[Math.max(1, Math.min(3, level))] ?? "basic";
}

/** 착용한 채 실제 걸은 걸음으로 숙련을 올린다. */
export function trainArmorSkill(hero: Hero, armor: Item): string | null {
    if (armor.kind !== "armor") return null;
    const training = (hero.armorTraining ??= {});
    training[armor.type] = (training[armor.type] ?? 0) + 1;
    const current = armorSkillLevel(hero, armor.type);
    const next = current + 1;
    if (next > armorSkillMax(hero, armor.type) || training[armor.type] < ARMOR_SKILL_STEPS[next - 1]) return null;
    (hero.armorSkills ??= {})[armor.type] = next;
    return `${armor.type} ${armorSkillRankName(current)} → ${armorSkillRankName(next)}`;
}

/**
 * **활·석궁으로 직접 때리는가** — 발사기는 쏘는 도구라, 휘두르면 막대기로 치는 것과 같다
 * (NetHack 의 launcher bashing). 그때는 **활 숙련도 활의 손질도 안 붙는다** — 그 둘은 쏠 때의
 * 값이다(`throwItem`). 붙이면 `+9` 사이하의 활로 때리는 것이 칼보다 세진다.
 */
function bashesWith(weapon: Item | undefined): boolean {
    return !!launcherDamageOf(weapon);
}

/** 휘두를 때 얹히는 무기의 손질 — 발사기로 때리면 0 이다(`bashesWith`). */
function meleePlus(weapon: Item | undefined, which: "plusHit" | "plusDam"): number {
    return bashesWith(weapon) ? 0 : (weapon?.[which] ?? 0);
}

export function weaponSkillTerms(hero: Hero, weapon?: Item): Term[] {
    if (!weapon || weapon.kind !== "weapon") return [];
    if (bashesWith(weapon)) return [];
    const level = weaponSkillLevel(hero, weapon.type);
    const { hit, damage: dam } = weaponSkillBonus(level);
    const rank = weaponSkillRankName(level);
    const label = `${rank} ${WEAPONS[weapon.type]?.name ?? tr("rogueHero.weaponSkillTerms.m1")}`;
    return [{ n: hit, why: label, showZero: true }, { n: dam, why: label, showZero: true }];
}

/** 의미 있는 적중 하나를 쌓는다. 승급은 레벨업 때만 열어 전투 중 수치가 흔들리지 않는다. */
export function trainWeaponSkill(hero: Hero, weapon: Item | undefined, meaningful: boolean): string | null {
    if (!meaningful || !weapon || weapon.kind !== "weapon") return null;
    const type = weaponSkillOf(weapon.type);
    const training = (hero.weaponTraining ??= {});
    // 구버전 저장은 종류별로 훈련량을 보관했을 수 있다. 계열 키로 처음 훈련할 때
    // 기존 종류 키를 흡수해 진행도를 잃지 않는다.
    training[type] = (training[type] ?? training[weapon.type] ?? 0) + 1;
    if (type !== weapon.type) delete training[weapon.type];
    const skills = (hero.weaponSkills ??= {});
    const current = weaponSkillLevel(hero, type);
    const next = current + 1;
    // NetHack의 unrestricted/expert 경계를 이 게임에서는 직업별 상한으로 표현한다.
    // 한 번의 명중으로 두 단계를 건너뛰지 않게 하여, 각 승급이 로그에 남는 사건이 된다.
    if (next <= weaponSkillMax(hero, type) && training[type] >= SKILL_HITS[next]) {
        skills[type] = next;
        return `${WEAPONS[weapon.type]?.name ?? type} ${weaponSkillName(current)} → ${weaponSkillName(next)}`;
    }
    return null;
}

/** 레벨업으로 얻은 숙련 기회에, 충분히 훈련한 무기 하나씩을 올린다. */
export function enhanceWeaponSkills(hero: Hero): string[] {
    const training = hero.weaponTraining ?? {};
    const skills = (hero.weaponSkills ??= {});
    const out: string[] = [];
    for (const [type, hits] of Object.entries(training)) {
        const current = weaponSkillLevel(hero, type);
        const next = current + 1;
        if (next > weaponSkillMax(hero, type) || hits < SKILL_HITS[next]) continue;
        skills[type] = next;
        out.push(`${WEAPONS[type]?.name ?? type} ${weaponSkillName(current)} → ${weaponSkillName(next)}`);
    }
    return out;
}

/** 이 경험치를 넘으면 다음 레벨. 원작의 `e_levels` 와 같은 모양이다. */
export const EXP_LEVELS = [
    10, 20, 40, 80, 160, 320, 640, 1300, 2600, 5200, 10000, 20000, 40000, 80000,
    160000, 320000, 1000000, 3333333, 6666666, 10000000,
];

/** NetHack-style Constitution modifier scales the deterministic HP increase. */
function growthAmount(fixed: number, random: number, rng?: Rng): number {
    return fixed + (random > 0 ? (rng ? rng.between(1, random) : Math.floor((random + 1) / 2)) : 0);
}

export function hpGainPerLevel(hero: Hero, rng?: Rng): number {
    const con = heroConstitution(hero);
    const bonus = con <= 3 ? -2 : con <= 6 ? -1 : con <= 14 ? 0 : con <= 16 ? 1 : con === 17 ? 2 : con === 18 ? 3 : 4;
    const role = ROLE_GROWTH[hero.origin ?? "knight"];
    const race = RACE_GROWTH[hero.race ?? "human"];
    const high = hero.level >= role.highAt;
    const roleGrowth = high ? role.hpHigh : role.hpLow;
    const raceGrowth = high ? race.hpHigh : race.hpLow;
    return Math.max(1, growthAmount(roleGrowth[0], roleGrowth[1], rng) + growthAmount(raceGrowth[0], raceGrowth[1], rng) + bonus);
}

export const PACK_CAPACITY = 50;
export const PACK_LETTERS = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWX".split("");

/** NetHack `weight_cap()`의 인간 기준. 힘 반지와 건강을 함께 센다. */
export function carryCapacity(hero: Hero): number {
    return Math.min(1000, 25 * (heroStr(hero) + heroConstitution(hero)) + 50);
}

export function packWeight(hero: Hero): number {
    return hero.pack.reduce((sum, item) => sum + itemWeight(item), Math.floor((hero.gold + 50) / 100));
}

/** NetHack `calc_capacity()`의 0~5 적재 단계. */
export function encumbrance(hero: Hero, extraWeight = 0): number {
    const capacity = carryCapacity(hero);
    const excess = packWeight(hero) + extraWeight - capacity;
    return excess <= 0 ? 0 : Math.min(5, Math.floor(excess * 2 / capacity) + 1);
}

/** 위기 정도에 따라 기도 응답을 허용하는 남은 대기 시간. */
export function prayerTimeoutLimit(hero: Hero): number {
    const majorTrouble = hero.hp <= Math.max(5, Math.floor(hero.maxHp / 4)) || hero.food <= 0 || !!hero.burnTurns;
    if (majorTrouble) return 200;
    const minorTrouble = hero.hp < hero.maxHp || hero.food < 700 || hero.blind > 0 || hero.confused > 0 || hero.stuck > 0 || hero.pack.some((item) => item.cursed) || hero.str < hero.maxStr;
    return minorTrouble ? 100 : 0;
}

/** NetHack `abon()`의 힘 명중 표. 이 게임의 19~31은 18/xx 대신 쓰는 성장 구간이다. */
export function strHitBonus(str: number, level = 3): number {
    const bonus = str < 6 ? -2 : str < 8 ? -1 : str < 17 ? 0 : str <= 25 ? 1 : str < 31 ? 2 : 3;
    return bonus + (level < 3 ? 1 : 0);
}

/** NetHack `abon()`의 민첩 명중 표. */
export function dexHitBonus(dex: number): number {
    return dex < 4 ? -3 : dex < 6 ? -2 : dex < 8 ? -1 : dex < 14 ? 0 : dex - 14;
}

/** NetHack `dbon()`의 힘 피해 표. 19~31은 18/xx 구간에 대응한다. */
export function strDamBonus(str: number): number {
    return str < 6 ? -1 : str < 16 ? 0 : str < 18 ? 1 : str === 18 ? 2 : str <= 25 ? 3 : str <= 28 ? 4 : str < 31 ? 5 : 6;
}

export function makeHero(rng: Rng, nextId: () => number, origin: HeroOrigin = "knight"): Hero {
    const originDef = ORIGINS[origin] ?? ORIGINS.knight;
    const roleGrowth = ROLE_GROWTH[origin];
    const raceGrowth = RACE_GROWTH[ORIGIN_RACE[origin]];
    const initialPower = Math.max(1,
        growthAmount(roleGrowth.enInitial[0], roleGrowth.enInitial[1], rng) +
        growthAmount(raceGrowth.enInitial[0], raceGrowth.enInitial[1], rng));
    const hero: Hero = {
        origin,
        race: ORIGIN_RACE[origin],
        alignment: ORIGIN_ALIGNMENT[origin],
        deityAnger: 0,
        guarded: false,
        guardTurns: 0,
        x: 0,
        y: 0,
        hp: originDef.baseHp,
        maxHp: originDef.baseHp,
        exp: 0,
        level: 1,
        turns: 0,
        str: originDef.baseStr,
        maxStr: originDef.baseStr,
        dexterity: originDef.baseDex,
        constitution: originDef.baseCon,
        charisma: originDef.baseCha,
        intelligence: originDef.baseInt,
        power: initialPower,
        maxPower: initialPower,
        spells: {},
        baseIntelligence: originDef.baseInt,
        baseWisdom: originDef.baseWis,
        wisdomMax: 25,
        gold: 0,
        pack: [],
        // 상자는 **판이 주는 것이 아니라 그 사람이 들고 오는 것**이다 — 화면이 저장소에서
        // 꺼내 `newGame`·`joinGame` 에 넘기고, 그쪽이 여기에 채운다.
        chest: [],
        weaponId: null,
        ammoId: null,
        wandId: null,
        offWeaponId: null,
        armorId: null,
        leftRingId: null,
        rightRingId: null,
        wornAmuletId: null,
        // 원작의 허기 시계. 한 걸음에 1 씩 준다.
        food: 1300,
        hasAmulet: false,
        blind: 0,
        confused: 0,
        asleep: 0,
        stuck: 0,
        detect: 0,
        seeInvisible: 0,
        bonusDefense: 0,
        luck: 0,
        prayerTimeout: 300,
        autoPickup: true,
        poisonResistant: false,
        fireResistant: false,
        coldResistant: false,
        wisdom: originDef.baseWis,
        weaponSkills: {},
        weaponTraining: {},
        // 되읽기(`storage.ts`)가 늘 `{}` 로 채우므로 여기서도 채운다 — 안 채우면 갑옷 숙련이
        // 한 번도 안 오른 판은 저장했다 되읽은 판과 달라진다(빈 칸도 칸이다).
        armorSkills: {},
        armorTraining: {},
        classSkillDepth: 0,
        spiritTurn: 0,
    };
    const startingItems = originDef.createStartingItems(nextId);
    // 직업별로 한 번만 굴리고, 기존 기본 장비는 도구·예비 무기로 남긴다.
    let rareWeapon: Item | undefined;
    // 기존 도적의 추첨은 유지한다. 새 직업 추첨은 독립 시드로 일반 던전의 난수 흐름을 지킨다.
    const startRng = origin === "rogue" ? rng : new Rng(rng.state ^ 0x51f15e);
    if (startRng.chance(RARE_START_CHANCE)) {
        const rare = RARE_STARTS[origin];
        rareWeapon = makeItem(rare.kind, rare.type, nextId(), -1, -1);
        if (rareWeapon.kind === "weapon") {
            rareWeapon.plusHit = 1;
            rareWeapon.plusDam = 1;
        } else {
            rareWeapon.charges = 8;
        }
        if (origin === "rogue") {
            rareWeapon.stingGlowing = false;
            const armorIndex = startingItems.findIndex((it) => it.kind === "armor");
            startingItems[armorIndex] = makeItem("armor", "mithril mail", startingItems[armorIndex].id, -1, -1);
        }
        startingItems.unshift(rareWeapon);
    }
    for (const item of startingItems) {
        addToPack(hero, item);
        if (item.kind === "weapon" && hero.weaponId === null) {
            hero.weaponId = item.id;
        } else if (origin === "ranger" && WEAPONS[item.type]?.launcher === "bow" && hero.ammoId === null) {
            hero.ammoId = item.id;
        } else if (item.kind === "wand" && (origin === "alchemist" || origin === "scholar")) {
            // 이 두 출신은 시작 지팡이를 주손에 든다. 지팡이와 단검을 별도 슬롯에
            // 동시에 장착하던 옛 규칙은 이제 weaponId 하나로 합친다.
            hero.weaponId = item.id;
        } else if (item.kind === "armor" && hero.armorId === null) {
            hero.armorId = item.id;
        }
    }
    if (rareWeapon) hero.weaponId = rareWeapon.id;
    for (const item of hero.pack) {
        if (item.kind !== "weapon") continue;
        const skill = weaponSkillOf(item.type);
        hero.weaponSkills![skill] = 1;
        hero.weaponTraining![skill] = 20;
    }
    return hero;
}

/** 배낭의 빈 자리를 준다. 꽉 찼으면 null. */
function freeLetter(hero: Hero): string | null {
    const used = new Set(hero.pack.map((i) => i.letter));
    for (const l of PACK_LETTERS) if (!used.has(l)) return l;
    return null;
}

/**
 * 배낭에 넣는다. 같은 종류·같은 축복 상태면 **겹쳐 쌓는다** — 식량 스무 개가 자리를
 * 스무 칸 먹으면 배낭이 금방 찬다. 축복은 한 장의 성질이라, 축복·일반 주문서를 섞어
 * 쌓으면 새로 주운 일반 주문서까지 축복받는 거짓 묶음이 된다.
 *
 * **넣은 물건이 아니라 배낭에 있는 물건을 돌려준다.** 겹쳐 쌓았을 때 이 둘은 다른
 * 물건이다 — 바닥에서 집은 쪽은 배낭 자리(`letter`)가 없다. 예전에는 `true` 만
 * 돌려줘서, 부르는 쪽이 집은 물건의 자리를 읽다가 「`undefined`) 식량」을 적었다.
 *
 * 넣지 못하면 null 을 준다. 부르는 쪽이 "배낭이 꽉 찼다" 를 말해야 한다.
 */
/**
 * `p` 에 `it` 을 얹어 한 뭉치로 만들 수 있나 — **겹쳐 쌓이는 무기**(화살·은화살·표창)끼리.
 * 줍기(`addToPack`)와 저장 되읽기(`mergeStacks`)가 이 하나를 본다. 손에 쥔 뭉치는 안 합친다
 * (쥔 것이 늘거나 사라지면 `weaponId` 가 엉뚱한 것을 가리킨다).
 */
function sameStack(hero: Hero, p: Item, it: Item): boolean {
    return (
        p.id !== it.id &&
        p.kind === "weapon" &&
        it.kind === "weapon" &&
        p.type === it.type &&
        !!WEAPONS[it.type]?.stack &&
        !!p.blessed === !!it.blessed &&
        !!p.cursed === !!it.cursed &&
        (p.plusHit ?? 0) === (it.plusHit ?? 0) &&
        (p.plusDam ?? 0) === (it.plusDam ?? 0) &&
        p.socketGem === it.socketGem &&
        !!p.unpaid === !!it.unpaid &&
        ![hero.weaponId, hero.offWeaponId].includes(p.id) &&
        ![hero.weaponId, hero.offWeaponId].includes(it.id)
    );
}

/** 같은 종·같은 보존 상태의 시체는 한 더미로 합친다. */
function sameCorpseStack(p: Item, it: Item): boolean {
    return p.id !== it.id && p.kind === "food" && it.kind === "food" &&
        !!p.corpseOf && p.corpseOf === it.corpseOf &&
        (p.corpseValue ?? 1) === (it.corpseValue ?? 1) &&
        (p.corpseWeight ?? 0) === (it.corpseWeight ?? 0) &&
        !!p.corpseTinned === !!it.corpseTinned &&
        !!p.unpaid === !!it.unpaid;
}

/** NetHack은 합쳐진 시체 묶음의 부패 나이를 개수 가중 평균으로 근사한다. */
function joinCorpses(into: Item, it: Item): void {
    const oldCount = into.count;
    const addedCount = it.count;
    const oldTurn = into.corpseTurn ?? 0;
    const addedTurn = it.corpseTurn ?? 0;
    into.corpseTurn = Math.floor((oldTurn * oldCount + addedTurn * addedCount) / (oldCount + addedCount));
    into.count += addedCount;
}

/**
 * `it` 에서 **뭉치의 빈 자리만큼**(`STACK_MAX`) 덜어 `into` 에 얹는다 — 얹은 개수를 준다.
 * 알던 것(저주·손질)은 합친 쪽으로 옮긴다.
 */
function joinStack(into: Item, it: Item): number {
    const n = Math.max(0, Math.min(STACK_MAX - into.count, it.count));
    if (n === 0) return 0;
    into.count += n;
    it.count -= n;
    into.curseKnown = !!into.curseKnown || !!it.curseKnown;
    into.plusKnown = !!into.plusKnown || !!it.plusKnown;
    return n;
}

/**
 * 배낭에 **갈라져 있는 같은 뭉치**를 합친다 — 화살을 한 대씩 주워 칸마다 따로 쌓이던
 * 때의 저장을 되읽을 때 쓴다(규칙만 고치면 이미 저장된 판은 안 낫는다). 앞의 칸부터
 * `STACK_MAX` 까지 채우고, 남는 것은 제 칸에 둔다. 이미 40 을 넘긴 옛 뭉치는 가르지 않는다
 * (새 번호가 필요하다) — 쏘면서 줄어든다.
 */
export function mergeStacks(hero: Hero): void {
    const kept: Item[] = [];
    for (const it of hero.pack) {
        for (const p of kept) {
            if (it.count === 0) break;
            if (sameCorpseStack(p, it)) {
                joinCorpses(p, it);
                it.count = 0;
            }
            else if (sameStack(hero, p, it)) joinStack(p, it);
        }
        if (it.count > 0) kept.push(it);
    }
    hero.pack = kept;
}

export function addToPack(hero: Hero, it: Item, mergeWeapons = false, allowOverload = false): Item | null {
    if (allowOverload
        ? packWeight(hero) + itemWeight(it) >= carryCapacity(hero) * 3
        : encumbrance(hero, itemWeight(it)) >= 5) return null;
    if (it.kind === "food" && it.corpseOf) {
        const corpse = hero.pack.find((p) => sameCorpseStack(p, it));
        if (corpse) {
            joinCorpses(corpse, it);
            return corpse;
        }
    }
    // 단검은 장착 중인 한 자루와 배낭의 예비 단검을 구분해야 한다. 장착 중인 객체를
    // 묶어 버리면 이도류의 주손·보조손이 같은 묶음을 가리키게 되므로, 미장착 단검만
    // 같은 강화/저주 상태끼리 합친다.
    //
    // **겹쳐 쌓이는 무기(화살·은화살·표창)는 언제나 합친다** — 한 대씩 주웠다고 배낭 칸을
    // 하나씩 먹으면 쏘고 줍기를 몇 번만 해도 배낭이 찬다. 강화를 못 가지는 것들이라
    // (`canHoldEnchant`) 가를 것은 축복·저주뿐이고, 아는 것(`curseKnown`)은 합친 쪽으로 옮긴다.
    //
    // 한 뭉치는 `STACK_MAX` 까지다 — 빈 자리가 있는 뭉치부터 채우고, **남는 것은 새 칸**에
    // 새 뭉치로 담는다(아래 공통 길). 새 칸이 없으면 `null` 인데, 그때 **이미 얹은 몫은 배낭에,
    // 못 얹은 몫은 `it.count` 에** 남는다 — 부르는 쪽은 `it` 을 그대로 쥐고 있으면 잃는 것이 없다.
    if (it.kind === "weapon" && WEAPONS[it.type]?.stack) {
        let into: Item | null = null;
        for (const same of hero.pack) {
            if (!sameStack(hero, same, it) || joinStack(same, it) === 0) continue;
            into ??= same;
            if (it.count === 0) return into;
        }
    }
    const stackable = (it.kind === "food" && !it.corpseOf) || it.kind === "potion" || it.kind === "scroll" || (mergeWeapons && it.type === "dagger");
    if (stackable) {
        const same = hero.pack.find(
            (p) =>
                p.kind === it.kind &&
                p.type === it.type &&
                p.blessed === it.blessed &&
                // 외상과 치른 것은 따로 든다 — 한 더미가 되면 반만 외상인 더미가 생긴다.
                !!p.unpaid === !!it.unpaid &&
                (it.kind !== "potion" || !!p.diluted === !!it.diluted) &&
                p.id !== it.id &&
                (it.kind !== "food" || (!it.corpseOf && !p.corpseOf)) &&
                (it.type !== "dagger" ||
                    (p.plusHit ?? 0) === (it.plusHit ?? 0) &&
                    (p.plusDam ?? 0) === (it.plusDam ?? 0) &&
                        p.socketGem === it.socketGem &&
                        ![hero.weaponId, hero.offWeaponId].includes(p.id)),
        );
        if (same) {
            same.count += it.count;
            return same;
        }
    }
    const letter = freeLetter(hero);
    // 좌표는 **배낭에 들어갈 때만** 지운다 — 꽉 차서 못 넣은 바닥 물건은 제자리에 남아야 한다.
    if (!letter) return null;
    it.x = -1;
    it.y = -1;
    it.letter = letter;
    hero.pack.push(it);
    hero.pack.sort((a, b) => (a.letter ?? "").localeCompare(b.letter ?? ""));
    return it;
}

/** 하나 덜어낸다. 겹쳐 쌓인 것은 개수만 준다. */
export function takeFromPack(hero: Hero, it: Item, n = 1): void {
    if (it.count > n) {
        it.count -= n;
        return;
    }
    hero.pack = hero.pack.filter((p) => p.id !== it.id);
    if (hero.weaponId === it.id) hero.weaponId = null;
    if (hero.ammoId === it.id) hero.ammoId = null;
    if (hero.wandId === it.id) hero.wandId = null; // 구 저장 호환용
    if (hero.armorId === it.id) hero.armorId = null;
    if (hero.leftRingId === it.id) hero.leftRingId = null;
    if (hero.rightRingId === it.id) hero.rightRingId = null;
    if (hero.wornAmuletId === it.id) hero.wornAmuletId = null;
}

export function packItem(hero: Hero, letter: string): Item | undefined {
    return hero.pack.find((i) => i.letter === letter);
}

export function equippedWeapon(hero: Hero): Item | undefined {
    return hero.pack.find((i) => i.id === hero.weaponId);
}

export function equippedAmmo(hero: Hero): Item | undefined {
    return hero.pack.find((i) => i.id === hero.ammoId);
}

/**
 * 이 탄약을 **쏠** 발사기 — 쥔 무기가 그 탄약의 `launcher` 일 때만 준다.
 * 없으면 손으로 던진다(`HAND_THROWN_AMMO`). 화면(「쏜다」/「던진다」)도 굴림도 이것 하나를 본다.
 */
export function launcherFor(hero: Hero, ammo: Item): Item | undefined {
    if (ammo.kind !== "weapon") return undefined;
    const launcher = WEAPONS[ammo.type]?.launcher;
    if (!launcher) return undefined;
    const held = equippedWeapon(hero);
    // 계열이 맞는 **발사기**면 된다 — 화살은 단궁이든 사이하의 활이든 쏜다.
    return held && WEAPONS[held.type]?.fireDamage && WEAPONS[held.type]?.skill === launcher ? held : undefined;
}

/**
 * 한 번 쏠 때 날아갈 수 있는 **최대** 발 수 — NetHack 의 multishot.
 * `1 + 숙련(숙련 +1 · 전문 +2) + 레인저(+1, 전직하면 +2)` 에서 실제 발 수는 `1..이 값` 을 굴린다.
 *
 * 연사가 붙는 것은 **쥔 발사기로 쏘는 탄약**뿐이다(석궁은 빼고 — `slowReload`). 레인저도
 * 활을 쥐고 화살을 쏠 때만 직업 연사 보너스를 받는다. 나머지는 늘 한 발이다 —
 * 다른 직업의 표창까지 열면 도적의 던지기 셈이 통째로 바뀐다.
 */
export function volleyMax(hero: Hero, ammo: Item): number {
    const launcher = launcherFor(hero, ammo);
    if (!launcher) return 1;
    // 석궁은 다시 걸기가 느리다 — 숙련도 직업도 발 수를 못 늘린다.
    if (launcher && WEAPONS[launcher.type]?.slowReload) return 1;
    let n = 1 + Math.max(0, weaponSkillLevel(hero, ammo.type) - 1);
    if (hero.origin === "ranger") n += hero.level >= ADVANCE_LEVEL ? ADVANCED_RANGER_VOLLEY_BONUS : RANGER_VOLLEY_BONUS;
    return n;
}

/**
 * **`.` 토글 사격**이 쏠 것 — 방향키가 걸음 대신 이것을 쏜다. 없으면 토글이 안 선다.
 *
 * - 지팡이를 쥔 모든 직업: 쥔 지팡이(「비전 속사」). 자연 충전은 연금술사·연구자만 한다.
 * - 활을 쥔 직업: **그 활로 쏠 화살**을 먼저 고른다. 화살이 여럿이면 층이 얕은 것
 *   (화살 → 은화살)부터 쓴다.
 * - 레인저: 활과 화살이 없으면 배낭의 표창을 던진다.
 *
 * 고르기만 하는 **값 읽기**다 — 쏠 수 있는지는 `perform` 의 `zap`·`throw` 가 다시 본다.
 */
export function rapidFireOf(hero: Hero): { kind: "zap" | "throw"; item: Item } | undefined {
    // 쥔 발사기에 맞는 탄약을 우선한다. 화살통 장착분이 있으면 먼저 쓰고, 없으면 배낭에서 고른다.
    const byDepth = (a: Item, b: Item) => (WEAPONS[a.type]?.depth ?? 0) - (WEAPONS[b.type]?.depth ?? 0);
    const equipped = equippedAmmo(hero);
    if (equipped && equipped.count > 0 && launcherFor(hero, equipped)) return { kind: "throw", item: equipped };
    const ammo = hero.pack.filter((it) => it.count > 0 && launcherFor(hero, it)).sort(byDepth);
    if (ammo[0]) return { kind: "throw", item: ammo[0] };
    const wand = equippedWand(hero);
    if (wand) return { kind: "zap", item: wand };
    if (hero.origin !== "ranger") return undefined;
    const dart = hero.pack.find((it) => it.kind === "weapon" && it.type === "dart" && it.count > 0);
    return dart ? { kind: "throw", item: dart } : undefined;
}

export function canWieldWand(hero: Hero): boolean {
    // NetHack에서는 역할 제한 없이 지팡이를 손에 들 수 있다.
    void hero;
    return true;
}

export function equippedWand(hero: Hero): Item | undefined {
    const held = equippedWeapon(hero);
    return held?.kind === "wand" ? held : undefined;
}

/** 지금 쥔 무기가 제 직업의 무기인가. 전투·화면이 같은 답을 읽는다. */
export function weaponAffinityOf(hero: Hero, weapon = equippedWeapon(hero)): WeaponAffinity | undefined {
    const affinity = ORIGINS[hero.origin ?? "knight"].weaponAffinity;
    return weapon?.kind === "weapon" && affinity.types.includes(weapon.type) ? affinity : undefined;
}

/** 보조손에 쥔 것 — 이도류가 아니면 `undefined`. */
export function offHandWeapon(hero: Hero): Item | undefined {
    return hero.offWeaponId === null ? undefined : hero.pack.find((i) => i.id === hero.offWeaponId);
}

/** 직업이 허용한 한손 무기 두 자루를 실제로 양손에 쥐고 있는가. */
export function isDualWielding(hero: Hero): boolean {
    const allowed = DUAL_WIELD[hero.origin ?? "knight"];
    const main = equippedWeapon(hero);
    const off = offHandWeapon(hero);
    return !!allowed && !!main && !!off && allowed.includes(main.type) && allowed.includes(off.type)
        && weaponHandsOf(main.type) === 1 && weaponHandsOf(off.type) === 1;
}

/** 같은 종류의 무기 두 자루를 맞춰 든 보너스 대상인가. */
export function hasMatchedDualWield(hero: Hero): boolean {
    const main = equippedWeapon(hero);
    const off = offHandWeapon(hero);
    return isDualWielding(hero) && !!main && !!off && main.type === off.type;
}

/**
 * 이 사람이 이 물건을 **보조손에 쥘 수 있는가.**
 *
 * 규칙이 넷이고 **여기 한 자리**에서 본다 — 화면도 엔진도 이것만 부른다(자물쇠는 둘이다).
 *
 *   ① 무기여야 한다.
 *   ② **제 직업이 이도류로 쓰는 종류**여야 한다(`DUAL_WIELD`). 도적은 단검, 근위대는 단검·철퇴·창·장검.
 *   ③ 주손에도 직업이 허용한 한손 무기를 쥐고 있어야 한다 — 한 손에만 들면 그냥 한 자루다.
 *   ④ 주손에 쥔 **그 물건 자체**는 안 된다. 한 자루를 두 손에 들 수는 없다.
 */
export function canOffHand(hero: Hero, it: Item): boolean {
    if (it.kind !== "weapon") return false;
    if (weaponHandsOf(it.type) === 2) return false;
    const allowed = DUAL_WIELD[hero.origin ?? "knight"];
    if (!allowed || !allowed.includes(it.type)) return false;
    const main = equippedWeapon(hero);
    return !!main && allowed.includes(main.type) && weaponHandsOf(main.type) === 1
        && weaponHandsOf(it.type) === 1 && main.id !== it.id;
}

export function equippedArmor(hero: Hero): Item | undefined {
    return hero.pack.find((i) => i.id === hero.armorId);
}

/** 지금 낀 반지 — 왼손·오른손 순서. 없는 손은 건너뛴다. */
export function wornRings(hero: Hero): Item[] {
    return [hero.leftRingId, hero.rightRingId]
        .map((id) => (id === null ? undefined : hero.pack.find((i) => i.id === id)))
        .filter((i): i is Item => !!i);
}

export function wornAmulet(hero: Hero): Item | undefined {
    return hero.wornAmuletId === null ? undefined : hero.pack.find((it) => it.id === hero.wornAmuletId && it.kind === "amulet" && it.type !== "amulet");
}

export function hasAmuletType(hero: Hero, type: string): boolean {
    return wornAmulet(hero)?.type === type;
}

export function resistsPoison(hero: Hero): boolean {
    return hero.poisonResistant === true || hasRing(hero, "poison resistance") || hasAmuletType(hero, "amulet versus poison");
}

export function resistsFire(hero: Hero): boolean {
    return hero.fireResistant === true || hasRing(hero, "fire resistance");
}

export function resistsCold(hero: Hero): boolean {
    return hero.coldResistant === true || hasRing(hero, "cold resistance");
}

function ringSum(hero: Hero, type: string): number {
    return wornRings(hero)
        .filter((r) => r.type === type)
        .reduce((s, r) => s + (r.plusRing ?? 0), 0);
}

/** 직업 시작 민첩에 착용한 민첩 반지 보정을 더한다. */
export function heroDexterity(hero: Hero): number {
    return hero.dexterity + ringSum(hero, "dexterity");
}

export function heroConstitution(hero: Hero): number {
    return hero.constitution + ringSum(hero, "constitution");
}

export function hasRing(hero: Hero, type: string): boolean {
    return wornRings(hero).some((r) => r.type === type);
}

/** 장식 반지는 원작처럼 금화 가치만 가진다. 상점이 없는 이 던전에서는 점수에서 센다. */
export function goldGain(hero: Hero, gold: number): number {
    void hero;
    return gold;
}

/**
 * 지금의 방어 등급 — 갑옷이 없으면 맨몸 10 이고, **보호 반지가 더 내린다.**
 *
 * 화면도 몬스터도 이 함수 하나만 본다. 반지를 세는 자리가 둘이 되면 어느 날 화면에
 * 적힌 방어와 실제로 맞는 방어가 달라진다.
 */
export function heroArmor(hero: Hero): number {
    return armorClassOf(equippedArmor(hero)) - ringSum(hero, "protection") - (hasAmuletType(hero, "amulet of guarding") ? 2 : 0);
}

/** 내 방어력의 항 — 전투와 상태 상세가 같은 계산식을 읽는다. */
export function heroDefenseTerms(hero: Hero): Term[] {
    const armor = equippedArmor(hero);
    const armorSkill = armor ? ARMOR_SKILL_DEFENSE[armorSkillLevel(hero, armor.type)] ?? 0 : 0;
    const terms: Term[] = [
        { n: defenseOf(heroArmor(hero)), why: tr("rogueHero.heroDefenseTerms.m1") },
        { n: armorSkill, why: tr("rogueHero.heroDefenseTerms.m2") },
        { n: hero.bonusDefense ?? 0, why: tr("rogueHero.heroDefenseTerms.m3") },
    ];
    // 기사단장의 전직 보상은 단추가 아니라 위기에서 저절로 서는 방벽이다.
    if (hero.origin === "knight" && hero.level >= ADVANCE_LEVEL && hero.hp <= hero.maxHp / 2) terms.push({ n: 2, why: tr("rogueHero.heroDefenseTerms.m4") });
    // 전직(`ADVANCE_LEVEL`)한 근위대는 대기 보너스가 깊어진다 — 「철벽의 자세」가
    // 켜는 값은 이 자리 하나다. `origins.ADVANCED_GUARD_BONUS` 가 그 수치를 쥔다.
    if (hero.guarded && hero.origin === "knight" && !isDualWielding(hero)) terms.push({ n: hero.level >= ADVANCE_LEVEL ? ADVANCED_GUARD_BONUS : 2, why: tr("rogueHero.heroDefenseTerms.m5") });
    return terms;
}

/**
 * 내 **방어력** — 맞았을 때 상대의 공격력에서 빼는 값이다(맨몸 0, 판금 7 언저리).
 *
 * 안쪽은 원작의 방어 등급(낮을수록 단단)을 그대로 들고 있고(`heroArmor`), 옮기는 자리는
 * `items.defenseOf` 하나뿐이다. 바깥으로 나가는 숫자는 전부 이쪽이다.
 */
export function heroDefense(hero: Hero): number {
    return heroDefenseTerms(hero).reduce((sum, term) => sum + term.n, 0);
}

/**
 * 화면에 보이는 Rogue식 최종 방어 등급. 낮을수록 단단하고, 성장·자세까지 더해지면
 * 0 아래로 내려간다. 실제 피해 경감값(`heroDefense`)과 서로 다른 계산을 하지 않도록
 * 그 값에서만 뒤집는다.
 */
export function heroArmorClass(hero: Hero): number {
    return 10 - heroDefense(hero);
}

/** Rogue식 방어 등급 식의 항 — 방어력이 늘수록 등급에서는 빼진다. */
export function heroArmorClassTerms(hero: Hero): Term[] {
    return [{ n: 10, why: tr("rogueHero.heroArmorClassTerms.m1") }, ...heroDefenseTerms(hero).filter((term) => term.n !== 0).map((term) => ({ n: -term.n, why: term.why }))];
}

/**
 * **회피 굴림 보정** — 레벨 숙련과 민첩이 적용된다.
 *
 * 갑옷은 여기 안 붙는다. 붙이면 갑옷이 **피하는 데에는 피해를 깎는 데에는** 두 번
 * 세이고, 그러면 판금 갑옷 한 벌에 싸움이 끝난다. 갑옷은 「덜 아프게」만 한다.
 */
export function heroDodgeBonus(hero: Hero): number {
    const base = proficiency(hero.level);
    const dexterity = abilityMod(hero.dexterity) + ringSum(hero, "dexterity");
    const armor = equippedArmor(hero);
    const topazBonus = armor?.socketGem === "topaz" ? 2 : 0;
    return base + dexterity + topazBonus;
}

/** 내 숙련 보너스 — 레벨이 오르면 네 레벨마다 하나씩 는다. */
export function heroProficiency(hero: Hero): number {
    return proficiency(hero.level);
}

/** 굴림에 얹히는 것 하나 — 얼마가, 무엇 때문에. 기록이 이 이름을 그대로 적는다. */
export interface Term {
    n: number;
    why: string;
    showZero?: boolean;
}

/**
 * 공격 굴림에 얹히는 것들 — **D&D 의 숙련 + 능력 보정 + 손질.**
 *
 * 굴림도 화면도 이 목록 하나를 본다. 화면이 숙련과 힘과 손질을 따로 주워 모아 더하면
 * 그 셈이 두 벌이 되고, 어느 날 **화면에 적힌 명중과 실제로 굴리는 명중이 갈린다.**
 */
export function heroHitTerms(hero: Hero, weapon = equippedWeapon(hero)): Term[] {
    return [
        { n: proficiency(hero.level), why: tr("rogueHero.heroHitTerms.m1") },
        ...(weaponSkillTerms(hero, weapon).slice(0, 1)),
        { n: strHitBonus(heroStr(hero), hero.level), why: tr("rogueHero.heroHitTerms.m2") },
        { n: dexHitBonus(heroDexterity(hero)), why: tr("rogueHero.heroHitTerms.m3") },
        { n: ringSum(hero, "increase accuracy"), why: tr("rogueHero.heroHitTerms.m4") },
        ...(weapon?.type === "excalibur" ? [{ n: 3, why: tr("rogueHero.heroHitTerms.m5") }] : []),
        ...(encumbrance(hero) > 0 ? [{ n: -(encumbrance(hero) * 2 - 1), why: tr("rogueHero.heroHitTerms.m6") }] : []),
        // NetHack 3.6.7의 find_roll_to_hit은 자연 Luck을 명중 보정에 더한다.
        { n: hero.luck, why: tr("rogueHero.heroHitTerms.m7") },
        ...(hasMatchedDualWield(hero) ? [{ n: 1, why: tr("rogueHero.heroHitTerms.m8") }] : []),
        { n: meleePlus(weapon, "plusHit"), why: "enchant" },
    ];
}

/** 피해에 얹히는 것들 — 같은 능력 보정이 여기에도 온다(D&D 가 그렇다). */
/** `withStr` 가 거짓이면 **힘 보정을 안 얹는다** — 이도류의 보조손이 그렇다. */
export function heroDamTerms(hero: Hero, weapon = equippedWeapon(hero), withStr = true): Term[] {
    const terms: Term[] = [
        ...(withStr ? [{ n: strDamBonus(heroStr(hero)), why: tr("rogueHero.heroHitTerms.m2") }] : []),
        ...weaponSkillTerms(hero, weapon).slice(1).map((term) => ({ ...term, why: `${weaponSkillRankName(weaponSkillLevel(hero, weapon?.type ?? ""))} ${weaponLabel(weapon)}` })),
        { n: ringSum(hero, "increase damage"), why: tr("rogueHero.heroDamTerms.m1") },
        ...(weapon?.type === "excalibur" ? [{ n: 5, why: tr("rogueHero.heroHitTerms.m5") }] : []),
        { n: meleePlus(weapon, "plusDam"), why: "enchant" },
    ];
    const midas = hero.pack.some((it) => it.kind === "relic" && it.type === "midas_gauntlet")
        ? Math.min(10, Math.floor(hero.gold / 100))
        : 0;
    if (midas > 0) {
        terms.push({ n: midas, why: tr("rogueHero.heroDamTerms.m2") });
    }
    for (const combo of activeRelicCombos(hero)) terms.push({ n: combo.damage, why: combo.name });
    return terms;
}

/**
 * 굴림 줄에 적는 무기의 이름 — `+2무기` 가 아니라 **`+2진은검`.**
 *
 * 사다리가 층을 타는 지금은 「무엇으로 쳤나」가 판단거리다. 그냥 「무기」라고 적으면
 * 강화 수치는 보이는데 **그게 어느 칼의 것인지가 안 보인다.** 기록을 되짚을 때
 * 「그때 뭘 들고 있었지」를 못 읽는다.
 *
 * 쥔 것이 없으면 「무기」로 둔다 — 어차피 `0` 이라 줄에 안 찍힌다(`terms()` 가 0 을 뺀다).
 */
function weaponLabel(weapon: Item | undefined): string {
    return weapon ? (WEAPONS[weapon.type]?.name ?? tr("rogueHero.weaponSkillTerms.m1")) : tr("rogueHero.weaponSkillTerms.m1");
}

/**
 * 화면에 적는 **명중** — `heroHitTerms` 를 더한 값이다.
 *
 * 손질(`+1`)은 **써 보기 전에는 모른다.** 그래서 `known` 을 받아, 모르는 무기면 무기
 * 몫을 빼고 적는다 — 굴림은 실제 값으로 하되 화면이 속을 흘리지는 않는다.
 */
export function heroHitBonus(hero: Hero, known: Record<string, boolean> = {}): number {
    const w = equippedWeapon(hero);
    const identified = !!w && known[`weapon:${w.type}`] === true;
    const sum = heroHitTerms(hero).reduce((s, t) => s + t.n, 0);
    // **이름표로 고르지 않는다.** 예전에는 `why !== "무기"` 로 걸렀는데, 굴림 줄에 무기
    // 이름을 적기 시작하자(`+2진은검`) 그 문자열이 안 맞아 **조용히 안 가려졌다.**
    // 빼야 할 것은 「무기라고 적힌 항목」이 아니라 **그 무기의 손질값**이다.
    return identified ? sum : sum - meleePlus(w, "plusHit");
}

/** 지금의 힘 — 힘 반지가 얹힌다. 명중·피해 보정은 이 값으로 잰다. */
export function heroStr(hero: Hero): number {
    return hero.str + ringSum(hero, "add strength");
}

/** 원작 Rogue의 허기 규칙: 반지는 기본 허기를 늘리지 않으며 소화 억제만 절반으로 줄인다. */
export function hungerRate(hero: Hero): number {
    const rings = wornRings(hero);
    const ringHunger = rings.length * 0.05 + (wornAmulet(hero) ? 0.05 : 0) + (hero.hasAmulet ? 0.05 : 0);
    const extraHunger = rings.filter((r) => ["regeneration", "conflict", "hunger"].includes(r.type)).length * 0.5;
    return (hasRing(hero, "slow digestion") ? 0.5 : 1) + ringHunger + extraHunger;
}

/** NetHack `regen_hp()`의 기본 회복 간격. 착용 반지는 별도 재생 효과로 반영한다. */
export function regenEvery(hero: Hero): number {
    if (hasRing(hero, "regeneration")) return 1;
    return hero.level > 9 ? 3 : Math.floor(42 / (hero.level + 2)) + 1;
}

/** 기존 지팡이 충전 주기. 체력 회복 수식 변경과 별개로 둔다. */
export function wandRechargeEvery(hero: Hero): number {
    const conModifier = abilityMod(heroConstitution(hero));
    return hasRing(hero, "regeneration") ? 1 : Math.max(3, 21 - hero.level * 2 - conModifier);
}

/** 한 번 뒤졌을 때 숨은 것을 찾을 확률. 탐색 반지와 10레벨 도적의 본능이 크게 올린다. */
export function searchChance(hero: Hero): number {
    if (hasRing(hero, "searching") || (hero.origin === "rogue" && hero.level >= 10)) return 0.65;
    if (hero.origin === "archeologist") return hero.level >= ADVANCE_LEVEL ? ADVANCED_ARCHEOLOGIST_SEARCH : ARCHEOLOGIST_SEARCH;
    return 0.25;
}

/**
 * 한 칸을 뚫는 데 드는 힘 — NetHack `dig()` 는 벽·바위가 `100`, 발밑 구멍이 `250` 이다.
 * 발밑은 여기서 `200` 으로 낮췄다: 명령 단추는 연타가 안 되므로(한 번이 한 번) 250 이면
 * 고고학자가 아닌 사람은 스무 번 가까이 눌러야 한다.
 */
export const DIG_WALL_EFFORT = 100;
export const DIG_DOWN_EFFORT = 200;

/**
 * 이 무기를 쥘 수 있는가 — 직업 전용 무기(`WeaponDef.origin`)는 그 직업만 쥔다.
 * 화면은 이 값을 읽어 「쥔다」를 안 세우고, `wield` 가 한 번 더 막는다(자물쇠는 둘이다).
 */
export function canWieldWeapon(hero: Hero, it: Item): boolean {
    const only = it.kind === "weapon" ? WEAPONS[it.type]?.origin : undefined;
    return !only || only === hero.origin;
}

/**
 * 쥐고 있는 곡괭이 — **쥐고 있어야 판다.** 배낭에만 있으면 안 판다(NetHack 도 쓰는 순간 쥔다).
 * 곡괭이는 고고학자 전용이라 `canWieldWeapon` 도 본다 — 어떤 길로든 남의 손에 들렸어도 안 판다.
 */
export function heldPickAxe(hero: Hero): Item | undefined {
    const w = equippedWeapon(hero);
    return w?.type === "pick-axe" && canWieldWeapon(hero, w) ? w : undefined;
}

/**
 * 한 턴에 파는 힘 — NetHack `dig()` 의 `10 + rn2(5) + 힘 보정 + 손질`, 고고학자는 두 배.
 * 손질은 `enchantOf` 하나로 읽는다 — 강화한 곡괭이가 더 빨리 판다.
 */
export function digEffort(hero: Hero, pick: Item, rng: Rng): number {
    const base = Math.max(1, 10 + rng.rnd(5) + strDamBonus(heroStr(hero)) + enchantOf(pick));
    return hero.origin === "archeologist" ? base * ARCHEOLOGIST_DIG_MULT : base;
}

export function heroDamageDice(hero: Hero, weapon = equippedWeapon(hero)): string {
    return weaponDamageOf(weapon);
}

/**
 * 지금 휘두르면 굴리는 것 — **화면에 적는 「피해」가 이 값이다.**
 *
 * 방어가 `heroArmor()` 하나로 나오듯 공격도 여기 하나로 나온다. 화면이 무기 주사위와
 * 손질과 힘을 따로 주워 모아 더하면 그 셈이 두 벌이 되고, 어느 날 화면에 적힌 공격과
 * 실제로 들어가는 피해가 달라진다.
 *
 * 손질(`+1`)은 **써 보기 전에는 모른다.** 그래서 `known` 을 받아, 모르는 무기면 그
 * 몫을 빼고 적는다 — 화면이 정체 모를 무기의 속을 흘리면 안 된다.
 */
export function heroAttackText(hero: Hero, known: Record<string, boolean>): string {
    /** 한 손 몫 — 보조손은 힘 보정이 안 얹힌다(`combat.swing` 과 같은 규칙이다). */
    const one = (w: Item | undefined, withStr: boolean) => {
        const identified = !!w && known[`weapon:${w.type}`] === true;
        // `heroHitBonus` 와 같은 이유로 **이름표가 아니라 값으로** 뺀다(거기 주석 참고).
        const all = heroDamTerms(hero, w, withStr).reduce((sum, t) => sum + t.n, 0);
        const bonus = identified ? all : all - meleePlus(w, "plusDam");
        return `${heroDamageDice(hero, w)}${bonus === 0 ? "" : bonus > 0 ? `+${bonus}` : `${bonus}`}`;
    };
    const main = one(equippedWeapon(hero), true);
    const off = offHandWeapon(hero);
    // **두 자루면 둘 다 적는다.** 한쪽만 적으면 화면의 「피해」가 실제로 굴리는 것의
    // 절반이 되고, 그건 화면이 거짓말을 하는 자리다.
    return off ? `${main} + ${one(off, false)}` : main;
}

/** 지금 몸에 붙어 있는가 — 저주받아 못 벗는 것. */
export function isWorn(hero: Hero, it: Item): boolean {
    return (
        it.id === hero.weaponId ||
        it.id === hero.ammoId ||
        it.id === hero.armorId ||
        it.id === hero.leftRingId ||
        it.id === hero.rightRingId ||
        it.id === hero.wornAmuletId
    );
}

/**
 * 경험치를 준다. 레벨이 올랐으면 그 사실을 돌려준다 — 메시지는 부르는 쪽이 쓴다.
 */
export function gainExp(hero: Hero, amount: number, rng: Rng): number[] {
    hero.exp += amount;
    const gained: number[] = [];
    while (hero.level - 1 < EXP_LEVELS.length && hero.exp >= EXP_LEVELS[hero.level - 1]) {
        hero.level += 1;
        // **굴리지 않는다.** 몬스터 체력과 같은 이유다 — 같은 레벨의 두 판이 체력만
        // 다른 것은 판단거리가 아니라 그냥 운이다(`monsters.ts` 머리말 참고).
        const hpGain = hpGainPerLevel(hero);
        hero.maxHp += hpGain;
        hero.hp += hpGain;
        const role = ROLE_GROWTH[hero.origin ?? "knight"];
        const race = RACE_GROWTH[hero.race ?? "human"];
        const high = hero.level >= role.highAt;
        const roleGrowth = high ? role.enHigh : role.enLow;
        const raceGrowth = high ? race.enHigh : race.enLow;
        const powerGain = Math.max(1, Math.floor(hero.wisdom / 2) + growthAmount(roleGrowth[0], roleGrowth[1]) + growthAmount(raceGrowth[0], raceGrowth[1]));
        hero.maxPower += powerGain;
        hero.power += powerGain;
        gained.push(hero.level);
    }
    return gained;
}

/** 배고픔의 단계 — 화면의 상태 줄이 원작 Rogue 명칭을 그대로 적는다. */
export type HungerState = "" | "Hungry" | "Weak" | "Faint";

export function hungerOf(hero: Hero): HungerState {
    if (hero.food <= 20) return "Faint";
    if (hero.food <= 150) return "Weak";
    if (hero.food <= 300) return "Hungry";
    return "";
}
