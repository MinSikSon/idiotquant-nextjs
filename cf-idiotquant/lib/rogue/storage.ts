
import {
    ARMORS,
    CHEST_SLOTS,
    ENCHANT_MAX,
    ENCHANT_MIN,
    POTIONS,
    RINGS,
    SCROLLS,
    TOOLS,
    WANDS,
    SPELLBOOKS,
    WEAPONS,
    armorClassOf,
    canHoldEnchant,
    defenseOf,
    fillAppearances,
    weaponDamageOf,
    launcherDamageOf,
} from "./items";
import { heroDefense, mergeStacks, PACK_LETTERS } from "./hero";
import { updateStingGlow } from "./sting";
import { ORIGIN_ALIGNMENT, ORIGIN_RACE, ORIGINS } from "./origins";
import { cleanNick, partyAmulet, partyGold, score } from "./game";
import { MONSTERS, SPIRIT_NAMES, spiritDef } from "./monsters";
import { corpseName, inKorean, tr } from "./i18n";
import { SHOPKEEPER } from "./shop";
import { TRANSMUTE_ALTAR_USES } from "./dungeon";
import { MAP_H, MAP_W, inBounds, type GameState, type Hero, type HeroOrigin, type Item, type ItemKind, type Level, type Monster, type Pos, type ReligionAlignment, type RunAchievement, type ShopState, type SpiritBond, type TransmuteAltar } from "./types";

const KEY = "rogue:save:v1";

const VERSION = 33;

interface SavedMonster extends Omit<Monster, "def"> {
    ch: string;
}

function validSpirit(b: SpiritBond): boolean {
    return (
        !!b &&
        [b.owner, b.turns, b.level].every(Number.isInteger) &&
        b.owner >= 0 &&
        b.turns > 0 &&
        b.level >= 1 &&
        typeof b.advanced === "boolean" &&
        typeof b.element === "string" && Object.prototype.hasOwnProperty.call(SPIRIT_NAMES, b.element)
    );
}

interface SavedLevel extends Omit<Level, "tiles" | "flags" | "roomAt" | "monsters"> {
    tiles: number[];
    flags: number[];
    roomAt: number[];
    monsters: SavedMonster[];
}

interface Saved extends Omit<GameState, "level" | "levels" | "heroes"> {
    level: SavedLevel;
    levels?: Record<string, SavedLevel>;
    heroes?: Hero[];
    hero?: Hero;
    v: number;
}

function packLevel(level: Level): SavedLevel {
    return {
        ...level,
        tiles: Array.from(level.tiles),
        flags: Array.from(level.flags),
        roomAt: Array.from(level.roomAt),
        monsters: level.monsters.map(({ def, ...rest }) => ({ ...rest, ch: def.ch })),
    };
}

export function serialize(state: GameState): string {
    const levels: Record<string, SavedLevel> = {};
    for (const [depth, l] of Object.entries(state.levels ?? {})) {
        if (l) levels[depth] = packLevel(l);
    }
    const saved: Saved = {
        ...state,
        v: VERSION,
        level: packLevel(state.level),
        levels,
    };
    return JSON.stringify(saved);
}

const num = (v: unknown, fallback: number): number =>
    typeof v === "number" && Number.isFinite(v) ? v : fallback;

function unpackLevel(raw: SavedLevel | undefined, fallbackDepth: number): Level | null {
    if (!raw || typeof raw !== "object") return null;
    const { tiles, flags, roomAt } = raw;
    if (!Array.isArray(tiles) || !Array.isArray(flags) || !Array.isArray(roomAt)) return null;
    if (tiles.length !== MAP_W * MAP_H) return null;
    const rooms = Array.isArray(raw.rooms) ? raw.rooms : [];

    return {
        depth: num(raw.depth, fallbackDepth),
        tiles: new Uint8Array(tiles),
        flags: new Uint8Array(
            flags.length === tiles.length ? flags : (new Array<number>(tiles.length).fill(0)),
        ),
        roomAt: new Int8Array(
            roomAt.length === tiles.length
                ? roomAt.map((n) => (n >= 0 && n < rooms.length ? n : -1))
                : new Array<number>(tiles.length).fill(-1),
        ),
        rooms,
        monsters: (Array.isArray(raw.monsters) ? raw.monsters : [])
            .filter(({ spirit }) => spirit === undefined || validSpirit(spirit))
            .map(({ ch, ...rest }) => ({
                ...rest,
                def: rest.spirit ? spiritDef(rest.spirit) : ch === SHOPKEEPER.ch ? SHOPKEEPER : MONSTERS[ch] ?? MONSTERS.B,
                speed: num((rest as Partial<Monster>).speed, 0),
                cancelled: (rest as Partial<Monster>).cancelled === true,
                fleeTurns: Math.max(0, Math.trunc(num((rest as Partial<Monster>).fleeTurns, 0))),
                champion: (rest as Partial<Monster>).champion ?? undefined,
            })),
        items: liftEnchants(Array.isArray(raw.items) ? raw.items : []),
        traps: Array.isArray(raw.traps) ? raw.traps : [],
        stairs: raw.stairs ?? { x: 0, y: 0 },
        upStairs: raw.upStairs ?? null,
        anvil: raw.anvil ?? null,
        maze: raw.maze === true,
        bigRoom: raw.bigRoom === true,
        special: raw.special ?? null,
        altarUsed: raw.altarUsed === true,
        mutator: raw.mutator ?? null,
        shop: fixShop(raw.shop, rooms.length),
        transmuteAltar: fixTransmuteAltar(raw.transmuteAltar, num(raw.depth, fallbackDepth)),
        fountain: null,
        fountains: (Array.isArray(raw.fountains) ? raw.fountains : raw.fountain ? [raw.fountain] : [])
            .filter((f) => Number.isFinite(f.x) && Number.isFinite(f.y) && inBounds(f.x, f.y))
            .map((f) => ({ x: f.x, y: f.y, magic: !!f.magic, magicUsed: !!f.magicUsed, drinks: Math.max(0, Math.trunc(num(f.drinks, 0))), ...(f.looted ? { looted: true } : {}) })),
    };
}

function fixTransmuteAltar(raw: unknown, depth: number): TransmuteAltar | null {
    if (!raw || typeof raw !== "object") return null;
    const a = raw as Partial<TransmuteAltar>;
    if (!Number.isInteger(a.x) || !Number.isInteger(a.y) || !inBounds(a.x!, a.y!)) return null;
    const uses = Number.isInteger(a.uses) ? Math.max(0, Math.min(TRANSMUTE_ALTAR_USES, a.uses!)) : 0;
    const alignments: ReligionAlignment[] = ["lawful", "neutral", "chaotic"];
    const derived = alignments[(a.x! + a.y! + depth) % alignments.length];
    const alignment = a.alignment === "lawful" || a.alignment === "neutral" || a.alignment === "chaotic"
        ? a.alignment
        : derived;
    return { x: a.x!, y: a.y!, uses, alignment };
}

function fixShop(raw: unknown, roomCount: number): ShopState | null {
    if (!raw || typeof raw !== "object") return null;
    const s = raw as Partial<ShopState>;
    const pos = (p: unknown): p is Pos =>
        !!p && typeof p === "object" && Number.isFinite((p as Pos).x) && Number.isFinite((p as Pos).y);
    if (!Number.isInteger(s.room) || s.room! < 0 || s.room! >= roomCount) return null;
    if (!pos(s.door) || !pos(s.home) || !pos(s.rest)) return null;
    return {
        room: s.room!,
        door: s.door,
        home: s.home,
        rest: s.rest,
        angry: s.angry === true,
        debt: Math.max(0, num(s.debt, 0)),
        till: Math.max(0, num(s.till, 0)),
    };
}

function learnPlus(items: Item[], known: Record<string, boolean>): Item[] {
    for (const it of items) {
        if (it.kind !== "weapon" && it.kind !== "armor") continue;
        if (it.plusKnown === undefined && known[`${it.kind}:${it.type}`]) it.plusKnown = true;
    }
    return items;
}

function liftEnchants(items: Item[]): Item[] {
    const fit = (n: number | undefined) => Math.max(ENCHANT_MIN, Math.min(ENCHANT_MAX, n ?? 0));
    const corpseWeight = (name: string) => name === "사람"
        ? 1450
        : Object.values(MONSTERS).find((monster) => inKorean(() => monster.name) === name)?.corpseWeight ?? 0;
    for (const it of items) {
        if (typeof it.corpseTinned !== "boolean" || !it.corpseOf) delete it.corpseTinned;
        if (it.kind === "tool") it.charges = Math.max(0, Math.min(99, Math.trunc(num(it.charges, 0))));
        if (typeof it.corpseOf !== "string") {
            delete it.corpseOf;
            delete it.corpseTurn;
            delete it.corpseValue;
            delete it.corpseWeight;
        } else {
            it.corpseTurn = Math.max(0, Math.trunc(num(it.corpseTurn, 0)));
            it.corpseValue = Math.max(1, Math.min(20, Math.trunc(num(it.corpseValue, 1))));
            it.corpseWeight = Math.max(0, Math.trunc(num(it.corpseWeight, corpseWeight(it.corpseOf))));
        }
        if (!canHoldEnchant(it)) {
            it.plusHit = 0;
            it.plusDam = 0;
        }
        if ((it.plusHit ?? 0) < ENCHANT_MIN || (it.plusHit ?? 0) > ENCHANT_MAX) it.plusHit = fit(it.plusHit);
        if ((it.plusDam ?? 0) < ENCHANT_MIN || (it.plusDam ?? 0) > ENCHANT_MAX) it.plusDam = fit(it.plusDam);
        if ((it.plusArmor ?? 0) < ENCHANT_MIN || (it.plusArmor ?? 0) > ENCHANT_MAX) it.plusArmor = fit(it.plusArmor);
        if ((it.plusRing ?? 0) < ENCHANT_MIN) it.plusRing = ENCHANT_MIN;
    }
    return items;
}

function fixLetters(pack: Item[]): Item[] {
    const used = new Set<string>();
    for (const it of pack) {
        if (it.letter && PACK_LETTERS.includes(it.letter) && !used.has(it.letter)) {
            used.add(it.letter);
            continue;
        }
        const free = PACK_LETTERS.find((l) => !used.has(l));
        it.letter = free;
        if (free) used.add(free);
    }
    return pack;
}

function normalize(s: Saved): GameState | null {
    if (!s || typeof s !== "object") return null;
    const saved = Array.isArray(s.heroes) && s.heroes.length > 0 ? s.heroes : s.hero ? [s.hero] : null;
    if (!s.level || !saved) return null;

    const level = unpackLevel(s.level, 1);
    if (!level) return null;

    const levels: Record<number, Level> = {};
    for (const [key, raw] of Object.entries(s.levels ?? {})) {
        const depth = Number(key);
        if (!Number.isInteger(depth) || depth < 1) continue;
        if (depth === level.depth) continue;
        const l = unpackLevel(raw, depth);
        if (l) levels[depth] = l;
    }

    const fixHero = (h: Hero): Hero => {
        const fixed = rawHero(h);
        if (fixed.wandId != null) {
            const legacyWand = fixed.pack.find((item) => item.id === fixed.wandId && item.kind === "wand");
            if (fixed.weaponId == null && legacyWand) fixed.weaponId = legacyWand.id;
            fixed.wandId = null;
        }
        delete fixed.itemLuck;
        delete (fixed as Hero & { pendingSkillPicks?: number }).pendingSkillPicks;
        const d = h.dig;
        if (!(d && [d.x, d.y, d.depth, d.effort].every(Number.isFinite))) delete fixed.dig;
        mergeStacks(fixed);
        const nick = cleanNick(h.nick);
        if (nick) fixed.nick = nick;
        else delete fixed.nick;
        return fixed;
    };
    const rawHero = (h: Hero): Hero => ({
        ...h,
        race: h.origin === "rogue" ? "hobbit" : h.race === "human" || h.race === "orc" || h.race === "gnome" || h.race === "elf" || h.race === "dwarf" || h.race === "hobbit"
            ? h.race
            : ORIGIN_RACE[h.origin ?? "knight"],
        maxStr: num(h.maxStr, num(h.str, 16)),
        dexterity: Math.max(3, Math.min(18, Math.trunc(num(h.dexterity, ORIGINS[h.origin ?? "knight"]?.baseDex ?? 12)))),
        constitution: Math.max(3, Math.min(18, Math.trunc(num(h.constitution, ORIGINS[h.origin ?? "knight"]?.baseCon ?? 12)))),
        charisma: Math.max(3, Math.min(18, Math.trunc(num(h.charisma, ORIGINS[h.origin ?? "knight"]?.baseCha ?? 12)))),
        intelligence: Math.max(3, Math.min(18, Math.trunc(num(h.intelligence, ORIGINS[h.origin ?? "knight"]?.baseInt ?? 12)))),
        maxPower: Math.max(1, Math.trunc(num(h.maxPower, Math.floor(num(h.wisdom, ORIGINS[h.origin ?? "knight"]?.baseWis ?? 12) / 2)))),
        power: Math.max(0, Math.min(Math.trunc(num(h.maxPower, Math.floor(num(h.wisdom, 12) / 2))), Math.trunc(num(h.power, Math.floor(num(h.wisdom, 12) / 2))))),
        spells: Object.fromEntries(Object.entries(h.spells && typeof h.spells === "object" && !Array.isArray(h.spells) ? h.spells : {})
            .filter(([spell, until]) => SPELLBOOKS[spell] && typeof until === "number" && Number.isFinite(until) && until >= 0)
            .map(([spell, until]) => [spell, Math.trunc(until)])),
        baseIntelligence: Math.max(3, Math.min(18, Math.trunc(num(h.baseIntelligence, ORIGINS[h.origin ?? "knight"]?.baseInt ?? 12)))),
        baseWisdom: Math.max(3, Math.min(18, Math.trunc(num(h.baseWisdom, ORIGINS[h.origin ?? "knight"]?.baseWis ?? 12)))),
        wisdomMax: Math.max(
            Math.trunc(num(h.baseWisdom, ORIGINS[h.origin ?? "knight"]?.baseWis ?? 12)),
            Math.min(125, Math.trunc(num(h.wisdomMax, h.baseWisdom == null
                ? (ORIGINS[h.origin ?? "knight"]?.baseWis ?? 12) + 100
                : 25))),
        ),
        pack: liftEnchants(fixLetters(learnPlus(Array.isArray(h.pack) ? h.pack : [], s.known ?? {}))),
        chest: Array.isArray(h.chest) ? liftEnchants(h.chest).slice(0, CHEST_SLOTS) : [],
        offWeaponId: h.offWeaponId ?? null,
        wandId: h.wandId ?? null,
        ammoId: h.ammoId ?? null,
        leftRingId: h.leftRingId ?? null,
        rightRingId: h.rightRingId ?? null,
        wornAmuletId: h.wornAmuletId ?? null,
        guardTurns: Math.min(3, Math.max(0, num(h.guardTurns, h.guarded ? 3 : 0))),
        blind: num(h.blind, 0),
        confused: num(h.confused, 0),
        asleep: num(h.asleep, 0),
        stuck: num(h.stuck, 0),
        detect: num(h.detect, 0),
        seeInvisible: Math.max(0, Math.trunc(num(h.seeInvisible, 0))),
        bonusDefense: Math.max(0, num(h.bonusDefense, 0)),
        luck: Math.max(-13, Math.min(13, Math.trunc(num(h.luck, Math.round(num((h as Hero).itemLuck, 0) * 20))))),
        prayerTimeout: Math.max(0, Math.trunc(num(h.prayerTimeout, Math.max(0, 300 - num(s.turn, 0))))),
        autoPickup: h.autoPickup !== false,
        alignment: h.alignment === "lawful" || h.alignment === "neutral" || h.alignment === "chaotic"
            ? h.alignment
            : (ORIGIN_ALIGNMENT[h.origin ?? "knight"] ?? "lawful"),
        deityAnger: Math.max(0, Math.min(3, Math.trunc(num(h.deityAnger, 0)))),
        poisonResistant: h.poisonResistant === true,
        fireResistant: h.fireResistant === true,
        coldResistant: h.coldResistant === true,
        wisdom: Math.max(
            Math.trunc(num(h.baseWisdom, ORIGINS[h.origin ?? "knight"]?.baseWis ?? 12)),
            Math.min(
                Math.max(25, Math.trunc(num(h.wisdomMax, 125))),
                Math.trunc(num(h.wisdom, num((h as Hero).itemLuck, 0) * 100) + (h.baseWisdom == null ? (ORIGINS[h.origin ?? "knight"]?.baseWis ?? 12) : 0)),
            ),
        ),
        turns: Math.max(0, num(h.turns, 0)),
        weaponSkills: Object.fromEntries(Object.entries(h.weaponSkills ?? {}).map(([type, level]) => [type, Math.max(0, Math.min(3, num(level, 0)))])),
        weaponTraining: Object.fromEntries(Object.entries(h.weaponTraining ?? {}).map(([type, hits]) => [type, Math.max(0, num(hits, 0))])),
        armorSkills: Object.fromEntries(Object.entries(h.armorSkills ?? {}).map(([type, level]) => [type, Math.max(1, Math.min(3, num(level, 1)))])),
        armorTraining: Object.fromEntries(Object.entries(h.armorTraining ?? {}).map(([type, steps]) => [type, Math.max(0, num(steps, 0))])),
        classSkillDepth: Math.max(0, num(h.classSkillDepth, 0)),
        spiritTurn: Math.max(0, num(h.spiritTurn, 0)),
    });
    const heroes: Hero[] = saved.map(fixHero);

    const state: GameState = {
        ...(s as unknown as GameState),
        level,
        levels,
        heroes,
        ...(Array.isArray(s.benched)
            ? { benched: s.benched.filter((h): h is Hero => !!h && typeof h === "object").map(fixHero) }
            : s.benched && typeof s.benched === "object"
                ? { benched: [fixHero(s.benched as unknown as Hero)] }
                : {}),
        messages: Array.isArray(s.messages) ? s.messages : [],
        achievements: Array.isArray(s.achievements)
            ? s.achievements.filter((a): a is RunAchievement => !!a && typeof a.id === "string" && typeof a.title === "string")
                .map((a) => ({ id: a.id, title: a.title, depth: Math.max(1, num(a.depth, 1)), turn: Math.max(0, num(a.turn, 0)) }))
            : [],
        appearance: fillAppearances(
            s.appearance && typeof s.appearance === "object" ? s.appearance : {},
            num(s.seed, 1),
        ),
        known: s.known && typeof s.known === "object" ? s.known : {},
        bestiary: s.bestiary && typeof s.bestiary === "object" ? s.bestiary : {},
        specials: s.specials && typeof s.specials === "object" ? s.specials : {},
        seenItems: s.seenItems && typeof s.seenItems === "object" ? s.seenItems : {},
        itemCodex: s.itemCodex && typeof s.itemCodex === "object" ? s.itemCodex : {},
        itemUsage: s.itemUsage && typeof s.itemUsage === "object" ? s.itemUsage : {},
        enchantDrought: num(s.enchantDrought, 0),
        foodDrought: num(s.foodDrought, 0),
        nextItemId: num(s.nextItemId, 1),
        turn: num(s.turn, 0),
        pendingSteps: num(s.pendingSteps, 0),
        monsterRound: num(s.monsterRound, num(s.turn, 0)),
        deepest: num(s.deepest, num(s.level.depth, 1)),
        phase: s.phase === "dead" || s.phase === "won" ? s.phase : "playing",
    };
    updateStingGlow(state);
    return state;
}

export function deserialize(text: string): GameState | null {
    try {
        const s = JSON.parse(text) as Saved;
        if (!s || typeof s.v !== "number" || s.v > VERSION) return null;
        return normalize(s);
    } catch {
        return null;
    }
}

export function save(state: GameState): boolean {
    try {
        localStorage.setItem(KEY, serialize(state));
        return true;
    } catch {
        return false;
    }
}

export function load(): GameState | null {
    try {
        const text = localStorage.getItem(KEY);
        return text ? deserialize(text) : null;
    } catch {
        return null;
    }
}

export function clear(): void {
    try {
        localStorage.removeItem(KEY);
    } catch {
    }
}

const BESTIARY_KEY = "rogue:bestiary:v1";
const SPECIALS_KEY = "rogue:specials:v1";
const ITEM_CODEX_KEY = "rogue:item_codex:v1";
const ITEM_USAGE_KEY = "rogue:item_usage:v1";

function loadCounts(key: string): Record<string, number> {
    try {
        const t = localStorage.getItem(key);
        const o = t ? JSON.parse(t) : {};
        if (!o || typeof o !== "object" || Array.isArray(o)) return {};
        const out: Record<string, number> = {};
        for (const [k, v] of Object.entries(o)) {
            if (typeof v === "number" && Number.isFinite(v) && v > 0) out[k] = Math.floor(v);
        }
        return out;
    } catch {
        return {};
    }
}

function saveCounts(key: string, b: Record<string, number>): void {
    try {
        localStorage.setItem(key, JSON.stringify(b));
    } catch {
    }
}

function loadBooleans(key: string): Record<string, boolean> {
    try {
        const t = localStorage.getItem(key);
        const o = t ? JSON.parse(t) : {};
        if (!o || typeof o !== "object" || Array.isArray(o)) return {};
        const out: Record<string, boolean> = {};
        for (const [k, v] of Object.entries(o)) {
            if (v === true) out[k] = true;
        }
        return out;
    } catch {
        return {};
    }
}

function saveBooleans(key: string, b: Record<string, boolean>): void {
    try {
        localStorage.setItem(key, JSON.stringify(b));
    } catch {
    }
}

export function loadBestiary(): Record<string, number> {
    return loadCounts(BESTIARY_KEY);
}

export function saveBestiary(b: Record<string, number>): void {
    saveCounts(BESTIARY_KEY, b);
}

export function loadSpecials(): Record<string, number> {
    return loadCounts(SPECIALS_KEY);
}

export function saveSpecials(s: Record<string, number>): void {
    saveCounts(SPECIALS_KEY, s);
}

export function loadItemCodex(): Record<string, boolean> {
    return loadBooleans(ITEM_CODEX_KEY);
}

export function saveItemCodex(c: Record<string, boolean>): void {
    saveBooleans(ITEM_CODEX_KEY, c);
}

export function loadItemUsage(): Record<string, number> {
    return loadCounts(ITEM_USAGE_KEY);
}

export function saveItemUsage(u: Record<string, number>): void {
    saveCounts(ITEM_USAGE_KEY, u);
}

const CHEST_KEY = "rogue:chest:v1";

export function loadChest(slot: number): Item[] {
    try {
        const t = localStorage.getItem(`${CHEST_KEY}:${slot}`);
        const a = t ? JSON.parse(t) : [];
        if (!Array.isArray(a)) return [];
        return a
            .filter((it): it is Item => !!it && typeof it === "object" && typeof it.kind === "string" && typeof it.type === "string")
            .slice(0, CHEST_SLOTS);
    } catch {
        return [];
    }
}

export function saveChest(slot: number, chest: Item[]): void {
    try {
        localStorage.setItem(`${CHEST_KEY}:${slot}`, JSON.stringify(chest.slice(0, CHEST_SLOTS)));
    } catch {
    }
}

export interface TombItem {
    id: number;
    kind: ItemKind;
    type: string;
    name: string;
    count: number;
    letter?: string;
    power?: string;
    equipped?: "weapon" | "armor" | "leftRing" | "rightRing";
    cursed?: boolean;
    charges?: number;
    plusHit?: number;
    plusDam?: number;
    plusArmor?: number;
    plusRing?: number;
}

export interface TombHero {
    origin?: HeroOrigin;
    nick?: string;
    level: number;
    exp: number;
    hp: number;
    maxHp: number;
    str: number;
    maxStr: number;
    gold: number;
    defense: number;
    hasAmulet: boolean;
    weaponName?: string | null;
    armorName?: string | null;
    leftRingName?: string | null;
    rightRingName?: string | null;
    pack: TombItem[];
}

export interface Tomb {
    at: number;
    depth: number;
    gold: number;
    turns: number;
    epitaph: string;
    won: boolean;
    amulet?: boolean;
    score?: number;
    seed?: number;
    hero?: TombHero;
    recentLog?: string[];
    achievements?: RunAchievement[];
}

const TOMB_KEY = "rogue:graves:v1";

export function tombItemOf(it: Item, hero: Hero): TombItem {
    let name = "";
    let power: string | undefined;

    const plusText = (n: number | undefined) => (n ? (n > 0 ? ` +${n}` : ` ${n}`) : "");
    const curseText = it.cursed ? " (저주)" : "";

    switch (it.kind) {
        case "gold":
            name = `금화 ${it.count}`;
            break;
        case "food":
            name = it.corpseOf ? (it.corpseTinned ? `${corpseName(it.corpseOf)} 고기 통조림` : `${corpseName(it.corpseOf)}의 시체`) : it.count > 1 ? `식량 ${it.count}개` : "식량";
            break;
        case "amulet":
            name = "옌더의 증표";
            power = "승리의 열쇠";
            break;
        case "gem": {
            const gemNames: Record<string, string> = {
                ruby: "불꽃의 루비",
                sapphire: "서리의 사파이어",
                emerald: "생명의 에메랄드",
                topaz: "수호의 토파즈",
            };
            name = gemNames[it.type] ?? "원소 보석";
            power = "소켓 세공용 보석";
            break;
        }
        case "relic": {
            const relicNames: Record<string, string> = {
                daedalus_compass: "다이달로스의 나침반",
                midas_gauntlet: "미다스의 건틀릿",
                time_hourglass: "시간의 모래시계",
                phoenix_feather: "불사조의 깃털",
            };
            name = relicNames[it.type] ?? "전설 유물";
            power = "고대 전설 유물";
            break;
        }
        case "potion":
            name = `${POTIONS[it.type]?.name ?? "이름 없는"} 포션`;
            break;
        case "scroll":
            name = `${SCROLLS[it.type]?.name ?? "이름 없는"} 주문서`;
            break;
        case "spellbook":
            name = it.type === "blank" ? "빈 마법책" : `${SPELLBOOKS[it.type]?.name ?? "이름 없는"} 마법책`;
            power = it.type === "blank" ? "마법 표식기로 주문을 기록할 수 있음" : `${Math.max(0, 3 - (it.studyCount ?? 0))}회 더 공부할 수 있음`;
            break;
        case "ring": {
            const base = `${RINGS[it.type]?.name ?? "이름 없는"} 반지`;
            name = `${base}${plusText(it.plusRing)}${curseText}`;
            if (it.type === "protection") {
                const n = it.plusRing ?? 0;
                power = `방어력 ${n > 0 ? "+" : ""}${n}`;
            } else if (it.type === "add strength") {
                const n = it.plusRing ?? 0;
                power = `힘 ${n > 0 ? "+" : ""}${n}`;
            } else if (it.type === "dexterity") {
                const n = it.plusRing ?? 0;
                power = `명중 ${n > 0 ? "+" : ""}${n}`;
            } else if (it.type === "increase damage") {
                const n = it.plusRing ?? 0;
                power = `피해 ${n > 0 ? "+" : ""}${n}`;
            } else if (it.type === "regeneration") {
                power = "매 턴 체력 1 회복";
            } else if (it.type === "slow digestion") {
                power = "소화 속도 둔화";
            } else if (it.type === "searching") {
                power = "비밀문/함정 탐색";
            } else if (it.type === "sustain strength") {
                power = "힘 보존";
            } else if (it.type === "teleportation") {
                power = "순간이동";
            } else if (it.type === "see invisible") {
                power = "팬텀을 볼 수 있음";
            } else if (it.type === "adornment") {
                power = "점수 가치 10 gold";
            } else if (it.type === "aggravate monsters") {
                power = "모든 몬스터를 깨움";
            }
            break;
        }
        case "wand": {
            const base = `${WANDS[it.type]?.name ?? "이름 없는"} 지팡이`;
            name = base;
            power = `${it.charges ?? 0}회 남음`;
            break;
        }
        case "tool":
            name = TOOLS[it.type]?.name ?? "도구";
            power = it.type === "magic marker" ? `잉크 ${it.charges ?? 0}` : `${it.charges ?? 0}회 남음`;
            break;
        case "weapon": {
            const base = WEAPONS[it.type]?.name ?? "이름 없는 무기";
            const sock = it.socketGem ? ` [${it.socketGem === "ruby" ? "루비" : it.socketGem === "sapphire" ? "사파이어" : "에메랄드"}]` : "";
            name = `${base}${plusText(it.plusHit)}${sock}${curseText}`;
            const fire = launcherDamageOf(it);
            const dam = fire ?? weaponDamageOf(it);
            const plusDam = it.plusDam ? (it.plusDam > 0 ? `+${it.plusDam}` : `${it.plusDam}`) : "";
            power = `${fire ? "쏘기" : "피해"} ${dam}${plusDam}`;
            break;
        }
        case "armor": {
            const base = ARMORS[it.type]?.name ?? "이름 없는 갑옷";
            const sock = it.socketGem === "topaz" ? " [토파즈]" : "";
            name = `${base}${plusText(it.plusArmor)}${sock}${curseText}`;
            power = `방어력 ${defenseOf(armorClassOf(it))}`;
            break;
        }
    }

    let equipped: TombItem["equipped"];
    if (it.id === hero.weaponId) equipped = "weapon";
    else if (it.id === hero.armorId) equipped = "armor";
    else if (it.id === hero.leftRingId) equipped = "leftRing";
    else if (it.id === hero.rightRingId) equipped = "rightRing";

    return {
        id: it.id,
        kind: it.kind,
        type: it.type,
        name,
        count: it.count,
        letter: it.letter,
        power,
        equipped,
        cursed: it.cursed,
        charges: it.charges,
        plusHit: it.plusHit,
        plusDam: it.plusDam,
        plusArmor: it.plusArmor,
        plusRing: it.plusRing,
    };
}

export function createTombHero(hero: Hero): TombHero {
    const packItems = (hero.pack ?? []).map((it) => tombItemOf(it, hero));
    const weapon = packItems.find((p) => p.equipped === "weapon");
    const armor = packItems.find((p) => p.equipped === "armor");
    const leftRing = packItems.find((p) => p.equipped === "leftRing");
    const rightRing = packItems.find((p) => p.equipped === "rightRing");

    return {
        origin: hero.origin ?? "knight",
        ...(cleanNick(hero.nick) ? { nick: cleanNick(hero.nick) } : {}),
        level: hero.level,
        exp: hero.exp,
        hp: hero.hp,
        maxHp: hero.maxHp,
        str: hero.str,
        maxStr: hero.maxStr,
        gold: hero.gold,
        defense: heroDefense(hero),
        hasAmulet: hero.hasAmulet,
        weaponName: weapon ? weapon.name : null,
        armorName: armor ? armor.name : null,
        leftRingName: leftRing ? leftRing.name : null,
        rightRingName: rightRing ? rightRing.name : null,
        pack: packItems,
    };
}

export function graves(): Tomb[] {
    try {
        const t = localStorage.getItem(TOMB_KEY);
        const arr = t ? (JSON.parse(t) as Tomb[]) : [];
        return Array.isArray(arr) ? arr : [];
    } catch {
        return [];
    }
}

export function bury(state: GameState): Tomb[] {
    const tombHero = createTombHero(state.heroes[0]);
    const item: Tomb = {
        at: Date.now(),
        depth: state.deepest,
        gold: partyGold(state),
        turns: state.turn,
        epitaph: state.epitaph || (state.phase === "won" ? "던전을 탈출했다" : "던전에서 쓰러졌다"),
        won: state.phase === "won",
        achievements: [
            ...state.achievements,
            ...(state.phase === "won" && !state.achievements.some((a) => a.id === "escape")
                ? [{ id: "escape", title: "옌더의 증표를 지상으로 가져왔다", depth: 1, turn: state.turn }]
                : []),
        ],
        amulet: partyAmulet(state),
        score: score(state),
        seed: state.seed,
        hero: tombHero,
        recentLog: [...(state.messages ?? [])],
    };
    const list = [
        item,
        ...graves(),
    ].slice(0, 30);
    try {
        localStorage.setItem(TOMB_KEY, JSON.stringify(list));
    } catch {
    }
    return list;
}
