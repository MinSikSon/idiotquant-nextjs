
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
const SKILL_HITS = [0, 20, 300, 900];
const SKILL_RANK_NAME = ["unskilled", "basic", "skilled", "expert"];
const SKILL_BONUSES = [{ hit: -4, damage: -2 }, { hit: 0, damage: 0 }, { hit: 2, damage: 1 }, { hit: 3, damage: 2 }];
const ARMOR_SKILL_STEPS = [0, 1000, 5000];
const ARMOR_SKILL_DEFENSE = [0, 0, 1, 2];

export function weaponSkillName(level: number): string {
    return [tr("rogueHero.weaponSkillName.m1"), tr("rogueHero.weaponSkillName.m2"), tr("rogueHero.weaponSkillName.m3"), tr("rogueHero.weaponSkillName.m4")][Math.max(0, Math.min(3, level))] ?? tr("rogueHero.weaponSkillName.m1");
}

export function weaponSkillRankName(level: number): string {
    return SKILL_RANK_NAME[Math.max(0, Math.min(3, level))] ?? "unskilled";
}

export function weaponSkillBonus(level: number): { hit: number; damage: number } {
    return SKILL_BONUSES[Math.max(0, Math.min(3, level))] ?? SKILL_BONUSES[0];
}

export function weaponSkillLevel(hero: Hero, type: string): WeaponSkill {
    const skill = weaponSkillOf(type);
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

function bashesWith(weapon: Item | undefined): boolean {
    return !!launcherDamageOf(weapon);
}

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

export function trainWeaponSkill(hero: Hero, weapon: Item | undefined, meaningful: boolean): string | null {
    if (!meaningful || !weapon || weapon.kind !== "weapon") return null;
    const type = weaponSkillOf(weapon.type);
    const training = (hero.weaponTraining ??= {});
    training[type] = (training[type] ?? training[weapon.type] ?? 0) + 1;
    if (type !== weapon.type) delete training[weapon.type];
    const skills = (hero.weaponSkills ??= {});
    const current = weaponSkillLevel(hero, type);
    const next = current + 1;
    if (next <= weaponSkillMax(hero, type) && training[type] >= SKILL_HITS[next]) {
        skills[type] = next;
        return `${WEAPONS[weapon.type]?.name ?? type} ${weaponSkillName(current)} → ${weaponSkillName(next)}`;
    }
    return null;
}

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

export const EXP_LEVELS = [
    10, 20, 40, 80, 160, 320, 640, 1300, 2600, 5200, 10000, 20000, 40000, 80000,
    160000, 320000, 1000000, 3333333, 6666666, 10000000,
];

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

export function carryCapacity(hero: Hero): number {
    return Math.min(1000, 25 * (heroStr(hero) + heroConstitution(hero)) + 50);
}

export function packWeight(hero: Hero): number {
    return hero.pack.reduce((sum, item) => sum + itemWeight(item), Math.floor((hero.gold + 50) / 100));
}

export function encumbrance(hero: Hero, extraWeight = 0): number {
    const capacity = carryCapacity(hero);
    const excess = packWeight(hero) + extraWeight - capacity;
    return excess <= 0 ? 0 : Math.min(5, Math.floor(excess * 2 / capacity) + 1);
}

export function prayerTimeoutLimit(hero: Hero): number {
    const majorTrouble = hero.hp <= Math.max(5, Math.floor(hero.maxHp / 4)) || hero.food <= 0 || !!hero.burnTurns;
    if (majorTrouble) return 200;
    const minorTrouble = hero.hp < hero.maxHp || hero.food < 700 || hero.blind > 0 || hero.confused > 0 || hero.stuck > 0 || hero.pack.some((item) => item.cursed) || hero.str < hero.maxStr;
    return minorTrouble ? 100 : 0;
}

export function strHitBonus(str: number, level = 3): number {
    const bonus = str < 6 ? -2 : str < 8 ? -1 : str < 17 ? 0 : str <= 25 ? 1 : str < 31 ? 2 : 3;
    return bonus + (level < 3 ? 1 : 0);
}

export function dexHitBonus(dex: number): number {
    return dex < 4 ? -3 : dex < 6 ? -2 : dex < 8 ? -1 : dex < 14 ? 0 : dex - 14;
}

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
        chest: [],
        weaponId: null,
        ammoId: null,
        wandId: null,
        offWeaponId: null,
        armorId: null,
        leftRingId: null,
        rightRingId: null,
        wornAmuletId: null,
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
        armorSkills: {},
        armorTraining: {},
        classSkillDepth: 0,
        spiritTurn: 0,
    };
    const startingItems = originDef.createStartingItems(nextId);
    let rareWeapon: Item | undefined;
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

function freeLetter(hero: Hero): string | null {
    const used = new Set(hero.pack.map((i) => i.letter));
    for (const l of PACK_LETTERS) if (!used.has(l)) return l;
    return null;
}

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

function sameCorpseStack(p: Item, it: Item): boolean {
    return p.id !== it.id && p.kind === "food" && it.kind === "food" &&
        !!p.corpseOf && p.corpseOf === it.corpseOf &&
        (p.corpseValue ?? 1) === (it.corpseValue ?? 1) &&
        (p.corpseWeight ?? 0) === (it.corpseWeight ?? 0) &&
        !!p.corpseTinned === !!it.corpseTinned &&
        !!p.unpaid === !!it.unpaid;
}

function joinCorpses(into: Item, it: Item): void {
    const oldCount = into.count;
    const addedCount = it.count;
    const oldTurn = into.corpseTurn ?? 0;
    const addedTurn = it.corpseTurn ?? 0;
    into.corpseTurn = Math.floor((oldTurn * oldCount + addedTurn * addedCount) / (oldCount + addedCount));
    into.count += addedCount;
}

function joinStack(into: Item, it: Item): number {
    const n = Math.max(0, Math.min(STACK_MAX - into.count, it.count));
    if (n === 0) return 0;
    into.count += n;
    it.count -= n;
    into.curseKnown = !!into.curseKnown || !!it.curseKnown;
    into.plusKnown = !!into.plusKnown || !!it.plusKnown;
    return n;
}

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
    if (!letter) return null;
    it.x = -1;
    it.y = -1;
    it.letter = letter;
    hero.pack.push(it);
    hero.pack.sort((a, b) => (a.letter ?? "").localeCompare(b.letter ?? ""));
    return it;
}

export function takeFromPack(hero: Hero, it: Item, n = 1): void {
    if (it.count > n) {
        it.count -= n;
        return;
    }
    hero.pack = hero.pack.filter((p) => p.id !== it.id);
    if (hero.weaponId === it.id) hero.weaponId = null;
    if (hero.ammoId === it.id) hero.ammoId = null;
    if (hero.wandId === it.id) hero.wandId = null;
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

export function launcherFor(hero: Hero, ammo: Item): Item | undefined {
    if (ammo.kind !== "weapon") return undefined;
    const launcher = WEAPONS[ammo.type]?.launcher;
    if (!launcher) return undefined;
    const held = equippedWeapon(hero);
    return held && WEAPONS[held.type]?.fireDamage && WEAPONS[held.type]?.skill === launcher ? held : undefined;
}

export function volleyMax(hero: Hero, ammo: Item): number {
    const launcher = launcherFor(hero, ammo);
    if (!launcher) return 1;
    if (launcher && WEAPONS[launcher.type]?.slowReload) return 1;
    let n = 1 + Math.max(0, weaponSkillLevel(hero, ammo.type) - 1);
    if (hero.origin === "ranger") n += hero.level >= ADVANCE_LEVEL ? ADVANCED_RANGER_VOLLEY_BONUS : RANGER_VOLLEY_BONUS;
    return n;
}

export function rapidFireOf(hero: Hero): { kind: "zap" | "throw"; item: Item } | undefined {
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
    void hero;
    return true;
}

export function equippedWand(hero: Hero): Item | undefined {
    const held = equippedWeapon(hero);
    return held?.kind === "wand" ? held : undefined;
}

export function weaponAffinityOf(hero: Hero, weapon = equippedWeapon(hero)): WeaponAffinity | undefined {
    const affinity = ORIGINS[hero.origin ?? "knight"].weaponAffinity;
    return weapon?.kind === "weapon" && affinity.types.includes(weapon.type) ? affinity : undefined;
}

export function offHandWeapon(hero: Hero): Item | undefined {
    return hero.offWeaponId === null ? undefined : hero.pack.find((i) => i.id === hero.offWeaponId);
}

export function isDualWielding(hero: Hero): boolean {
    const allowed = DUAL_WIELD[hero.origin ?? "knight"];
    const main = equippedWeapon(hero);
    const off = offHandWeapon(hero);
    return !!allowed && !!main && !!off && allowed.includes(main.type) && allowed.includes(off.type)
        && weaponHandsOf(main.type) === 1 && weaponHandsOf(off.type) === 1;
}

export function hasMatchedDualWield(hero: Hero): boolean {
    const main = equippedWeapon(hero);
    const off = offHandWeapon(hero);
    return isDualWielding(hero) && !!main && !!off && main.type === off.type;
}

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

export function heroDexterity(hero: Hero): number {
    return hero.dexterity + ringSum(hero, "dexterity");
}

export function heroConstitution(hero: Hero): number {
    return hero.constitution + ringSum(hero, "constitution");
}

export function hasRing(hero: Hero, type: string): boolean {
    return wornRings(hero).some((r) => r.type === type);
}

export function goldGain(hero: Hero, gold: number): number {
    void hero;
    return gold;
}

export function heroArmor(hero: Hero): number {
    return armorClassOf(equippedArmor(hero)) - ringSum(hero, "protection") - (hasAmuletType(hero, "amulet of guarding") ? 2 : 0);
}

export function heroDefenseTerms(hero: Hero): Term[] {
    const armor = equippedArmor(hero);
    const armorSkill = armor ? ARMOR_SKILL_DEFENSE[armorSkillLevel(hero, armor.type)] ?? 0 : 0;
    const terms: Term[] = [
        { n: defenseOf(heroArmor(hero)), why: tr("rogueHero.heroDefenseTerms.m1") },
        { n: armorSkill, why: tr("rogueHero.heroDefenseTerms.m2") },
        { n: hero.bonusDefense ?? 0, why: tr("rogueHero.heroDefenseTerms.m3") },
    ];
    if (hero.origin === "knight" && hero.level >= ADVANCE_LEVEL && hero.hp <= hero.maxHp / 2) terms.push({ n: 2, why: tr("rogueHero.heroDefenseTerms.m4") });
    if (hero.guarded && hero.origin === "knight" && !isDualWielding(hero)) terms.push({ n: hero.level >= ADVANCE_LEVEL ? ADVANCED_GUARD_BONUS : 2, why: tr("rogueHero.heroDefenseTerms.m5") });
    return terms;
}

export function heroDefense(hero: Hero): number {
    return heroDefenseTerms(hero).reduce((sum, term) => sum + term.n, 0);
}

export function heroArmorClass(hero: Hero): number {
    return 10 - heroDefense(hero);
}

export function heroArmorClassTerms(hero: Hero): Term[] {
    return [{ n: 10, why: tr("rogueHero.heroArmorClassTerms.m1") }, ...heroDefenseTerms(hero).filter((term) => term.n !== 0).map((term) => ({ n: -term.n, why: term.why }))];
}

export function heroDodgeBonus(hero: Hero): number {
    const base = proficiency(hero.level);
    const dexterity = abilityMod(hero.dexterity) + ringSum(hero, "dexterity");
    const armor = equippedArmor(hero);
    const topazBonus = armor?.socketGem === "topaz" ? 2 : 0;
    return base + dexterity + topazBonus;
}

export function heroProficiency(hero: Hero): number {
    return proficiency(hero.level);
}

export interface Term {
    n: number;
    why: string;
    showZero?: boolean;
}

export function heroHitTerms(hero: Hero, weapon = equippedWeapon(hero)): Term[] {
    return [
        { n: proficiency(hero.level), why: tr("rogueHero.heroHitTerms.m1") },
        ...(weaponSkillTerms(hero, weapon).slice(0, 1)),
        { n: strHitBonus(heroStr(hero), hero.level), why: tr("rogueHero.heroHitTerms.m2") },
        { n: dexHitBonus(heroDexterity(hero)), why: tr("rogueHero.heroHitTerms.m3") },
        { n: ringSum(hero, "increase accuracy"), why: tr("rogueHero.heroHitTerms.m4") },
        ...(weapon?.type === "excalibur" ? [{ n: 3, why: tr("rogueHero.heroHitTerms.m5") }] : []),
        ...(encumbrance(hero) > 0 ? [{ n: -(encumbrance(hero) * 2 - 1), why: tr("rogueHero.heroHitTerms.m6") }] : []),
        { n: hero.luck, why: tr("rogueHero.heroHitTerms.m7") },
        ...(hasMatchedDualWield(hero) ? [{ n: 1, why: tr("rogueHero.heroHitTerms.m8") }] : []),
        { n: meleePlus(weapon, "plusHit"), why: "enchant" },
    ];
}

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

function weaponLabel(weapon: Item | undefined): string {
    return weapon ? (WEAPONS[weapon.type]?.name ?? tr("rogueHero.weaponSkillTerms.m1")) : tr("rogueHero.weaponSkillTerms.m1");
}

export function heroHitBonus(hero: Hero, known: Record<string, boolean> = {}): number {
    const w = equippedWeapon(hero);
    const identified = !!w && known[`weapon:${w.type}`] === true;
    const sum = heroHitTerms(hero).reduce((s, t) => s + t.n, 0);
    return identified ? sum : sum - meleePlus(w, "plusHit");
}

export function heroStr(hero: Hero): number {
    return hero.str + ringSum(hero, "add strength");
}

export function hungerRate(hero: Hero): number {
    const rings = wornRings(hero);
    const ringHunger = rings.length * 0.05 + (wornAmulet(hero) ? 0.05 : 0) + (hero.hasAmulet ? 0.05 : 0);
    const extraHunger = rings.filter((r) => ["regeneration", "conflict", "hunger"].includes(r.type)).length * 0.5;
    return (hasRing(hero, "slow digestion") ? 0.5 : 1) + ringHunger + extraHunger;
}

export function regenEvery(hero: Hero): number {
    if (hasRing(hero, "regeneration")) return 1;
    return hero.level > 9 ? 3 : Math.floor(42 / (hero.level + 2)) + 1;
}

export function wandRechargeEvery(hero: Hero): number {
    const conModifier = abilityMod(heroConstitution(hero));
    return hasRing(hero, "regeneration") ? 1 : Math.max(3, 21 - hero.level * 2 - conModifier);
}

export function searchChance(hero: Hero): number {
    if (hasRing(hero, "searching") || (hero.origin === "rogue" && hero.level >= 10)) return 0.65;
    if (hero.origin === "archeologist") return hero.level >= ADVANCE_LEVEL ? ADVANCED_ARCHEOLOGIST_SEARCH : ARCHEOLOGIST_SEARCH;
    return 0.25;
}

export const DIG_WALL_EFFORT = 100;
export const DIG_DOWN_EFFORT = 200;

export function canWieldWeapon(hero: Hero, it: Item): boolean {
    const only = it.kind === "weapon" ? WEAPONS[it.type]?.origin : undefined;
    return !only || only === hero.origin;
}

export function heldPickAxe(hero: Hero): Item | undefined {
    const w = equippedWeapon(hero);
    return w?.type === "pick-axe" && canWieldWeapon(hero, w) ? w : undefined;
}

export function digEffort(hero: Hero, pick: Item, rng: Rng): number {
    const base = Math.max(1, 10 + rng.rnd(5) + strDamBonus(heroStr(hero)) + enchantOf(pick));
    return hero.origin === "archeologist" ? base * ARCHEOLOGIST_DIG_MULT : base;
}

export function heroDamageDice(hero: Hero, weapon = equippedWeapon(hero)): string {
    return weaponDamageOf(weapon);
}

export function heroAttackText(hero: Hero, known: Record<string, boolean>): string {
    const one = (w: Item | undefined, withStr: boolean) => {
        const identified = !!w && known[`weapon:${w.type}`] === true;
        const all = heroDamTerms(hero, w, withStr).reduce((sum, t) => sum + t.n, 0);
        const bonus = identified ? all : all - meleePlus(w, "plusDam");
        return `${heroDamageDice(hero, w)}${bonus === 0 ? "" : bonus > 0 ? `+${bonus}` : `${bonus}`}`;
    };
    const main = one(equippedWeapon(hero), true);
    const off = offHandWeapon(hero);
    return off ? `${main} + ${one(off, false)}` : main;
}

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

export function gainExp(hero: Hero, amount: number, rng: Rng): number[] {
    hero.exp += amount;
    const gained: number[] = [];
    while (hero.level - 1 < EXP_LEVELS.length && hero.exp >= EXP_LEVELS[hero.level - 1]) {
        hero.level += 1;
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

export type HungerState = "" | "Hungry" | "Weak" | "Faint";

export function hungerOf(hero: Hero): HungerState {
    if (hero.food <= 20) return "Faint";
    if (hero.food <= 150) return "Weak";
    if (hero.food <= 300) return "Hungry";
    return "";
}
