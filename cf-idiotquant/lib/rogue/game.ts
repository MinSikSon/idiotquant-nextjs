
import { updateStingGlow } from "./sting";

import {
    buildLevel,
    SPECIAL_ROOMS,
    floorQuota,
    freeSpot,
    isBigRoomDepth,
    itemSpots,
    roomSpots,
    randomSpotIn,
    TRANSMUTE_ALTAR_USES,
} from "./dungeon";
import {
    computeFov,
    isVisible,
    monsterSees,
    revealAll,
} from "./fov";
import {
    addToPack,
    equippedArmor,
    canOffHand,
    equippedWeapon,
    EXP_LEVELS,
    canWieldWeapon,
    DIG_DOWN_EFFORT,
    DIG_WALL_EFFORT,
    digEffort,
    equippedWand,
    encumbrance,
    offHandWeapon,
    isDualWielding,
    gainExp,
    goldGain,
    hasRing,
    heldPickAxe,
    heroArmor,
    heroArmorClass,
    heroArmorClassTerms,
    heroDexterity,
    heroConstitution,
    hasAmuletType,
    resistsFire,
    resistsPoison,
    heroStr,
    hpGainPerLevel,
    hungerOf,
    hungerRate,
    isWorn,
    launcherFor,
    makeHero,
    packItem,
    PACK_CAPACITY,
    prayerTimeoutLimit,
    regenEvery,
    searchChance,
    trainWeaponSkill,
    trainArmorSkill,
    enhanceWeaponSkills,
    takeFromPack,
    volleyMax,
    weaponSkillLevel,
    weaponSkillMax,
    weaponSkillName,
    weaponSkillTerms,
    wandRechargeEvery,
    wornRings,
    wornAmulet,
} from "./hero";
import {
    ADVANCED_GUARD_BONUS,
    ADVANCED_PRESERVE_CHANCE,
    ADVANCED_TRAP_EVADE,
    ADVANCE_LEVEL,
    ADVANCED_SPIRIT_TURNS,
    ALIGNMENT_NAME,
    ORIGINS,
    ROLE_GROWTH,
    SPIRIT_COOLDOWN,
    SPIRIT_TURNS,
} from "./origins";
import {
    DETAIL,
    type Term,
    attackLine,
    damageLine,
    heroAttack,
    monsterAttack,
    monsterDefense,
    monsterDodgeBonus,
    monsterDamBonus,
    monsterHitBonus,
    seenBefore,
    silverLine,
    silverTerm,
    withDamage,
} from "./combat";
import {
    damageRoll,
    attackRoll,
    hitDifficulty,
    pierce,
    proficiency,
} from "./dnd";
import {
    ARMORS,
    POTIONS,
    RINGS,
    SCROLLS,
    SPELLBOOKS,
    WANDS,
    WEAPONS,
    describe,
    isStashable,
    isThrowable,
    needsBow,
    launcherDamageOf,
    HAND_THROWN_AMMO,
    ARROW_BREAK_CHANCE,
    itemChar,
    itemInk,
    itemWeight,
    markerInkRange,
    ENCHANT_MAX,
    ENCHANT_SCROLLS,
    CHEST_SLOTS,
    STACK_MAX,
    canHoldEnchant,
    MELT_RETURN,
    WAND_RECHARGE,
    MAX_WAND_CHARGES,
    enchantOdds,
    enchantOf,
    enchantSafeMax,
    setEnchant,
    itemPower,
    meltRoll,
    meltYield,
    makeItem,
    defenseOf,
    type Category,
    type ItemRollCategory,
    pickCategory,
    randomItem,
    rollCharges,
    rollAppearances,
    weaponDamageOf,
} from "./items";
import {
    CHAMPION_DEFS,
    FLOOR_MUTATOR_DEFS,
    dropChampionLoot,
    rollChampionPrefix,
    rollFloorMutator,
} from "./champions";
import {
    SHOPKEEPER,
    billOf,
    charismaPriceFactor,
    forSale,
    inShop,
    isTradable,
    price,
    sellPrice,
    shopkeeperOf,
    unitPrice,
} from "./shop";
import {
    RELIC_DEFS,
    GEM_DEFS,
    RELICS,
    GEMS,
    type RelicType,
    type GemType,
    socketGemIntoItem,
    hasRelic,
} from "./relics";
import { corpseName, inKorean, tr } from "./i18n";
import {
    MONSTERS,
    depthRange,
    monsterName,
    randomMonsterChar,
    shouldDropCorpse,
    spawnMonster,
    summonSpiritAt,
    SPIRIT_GLYPHS,
    SPIRIT_VERBS,
} from "./monsters";
import {
    Rng,
} from "./rng";
import type { Tomb } from "./storage";
import {
    AMULET_LEVEL,
    ALL_DIRS,
    type Hero,
    type GameState,
    type HeroOrigin,
    type Item,
    type ItemKind,
    type Level,
    MAP_H,
    MAP_W,
    type Monster,
    type Pos,
    fountainAt,
    type SpiritElement,
    type Trap,
    T,
    type Tile,
    idx,
    inBounds,
    walkable,
} from "./types";

type Action =
    | { t: "move"; dx: number; dy: number }
    | { t: "rest" }
    | { t: "descend" }
    | { t: "ascend" }
    | { t: "pickup" }
    | { t: "toggleAutopickup" }
    | { t: "fountain" }
    | { t: "dip"; letter: string }
    | { t: "pray" }
    /** 축복의 기름은 대상 장비에 바른다. 다른 포션은 대상 없이 마신다. */
    | { t: "quaff"; letter: string; target?: string }
    /** 강화 주문서는 **무엇에 걸지**를 같이 준다. 없으면 아무 일도 안 난다. */
    | { t: "read"; letter: string; target?: string }
    | { t: "study"; letter: string }
    | { t: "write"; markerLetter: string; paperLetter: string; kind: "scroll" | "spellbook"; type: string }
    | { t: "cast"; spell: string }
    | { t: "eat"; letter: string }
    | { t: "tin"; kitLetter: string; corpseLetter: string }
    | { t: "wield"; letter: string }
    /** 보조손에 쥔다(이도류). 같은 글자를 다시 주면 내려놓는다. */
    | { t: "offHand"; letter: string }
    | { t: "wear"; letter: string }
    | { t: "putOn"; letter: string }
    | { t: "removeRing"; letter: string }
    | { t: "zap"; letter: string; dx: number; dy: number }
    | { t: "throw"; letter: string; dx: number; dy: number }
    | { t: "search" }
    /** 모루 위에서 무기나 갑옷을 녹인다 — 그 물건은 사라지고 강화 주문서가 나온다. */
    | { t: "melt"; letter: string }
    /** 모루(캠프) 위에서 배낭의 물건을 상자에 맡긴다 — **다음 판까지 남는다.** */
    | { t: "stash"; letter: string }
    /** 모루(캠프) 위에서 상자의 칸 하나를 배낭으로 꺼낸다. */
    | { t: "unstash"; slot: number }
    | { t: "inspectStatus"; kind: "origin" | "str" | "dexterity" | "constitution" | "charisma" | "intelligence" | "defense" | "wisdom" }
    /** 레벨 9 전직 뒤 층마다 한 번 쓰는 직업 고유 기술. */

    | { t: "classSkill"; ingredients?: [string, string]; element?: SpiritElement }
    | { t: "drop"; letter: string; count?: number }
    /** 곁에 선 동료에게 건넨다 — 협동에서만 쓴다. */
    | { t: "give"; letter: string }
    | { t: "use_relic"; letter: string }
    | { t: "altar"; choice: "blood" | "hunger" | "guardian" }
    | { t: "socket"; gearLetter: string; gemLetter: string }
    /** 가게에서 외상을 치른다. 주인이 적대하면 빚을 갚아 달랜다. */
    | { t: "pay" }
    /** 가게에서 배낭의 물건을 판다 — 사는 값의 절반. */
    | { t: "sell"; letter: string };

export type Command = Action & { who?: number };

function withPower(it: Item, state: GameState): string {
    const p = itemPower(it, state.known);
    return p ? ` (${p})` : "";
}

let sayTag = "";

function say(state: GameState, ...lines: string[]) {
    for (const l of lines) {
        if (!l) continue;
        // 전투 계산 줄은 `DETAIL` 표지로 화면이 따로 접어 그린다. 그 줄을 제외한 모든
        // 기록에는 그 순간의 턴을 앞에 남겨, 사건의 순서를 지난 판에서도 알 수 있게 한다.
        if (l.startsWith(DETAIL)) state.messages.push(l);
        else {
            const player = sayTag && !/^\d+P(?:▸)? /.test(l) ? sayTag : "";
            state.messages.push(`T:${state.turn} ${player}${l}`);
        }
    }
    // 기록은 판이 끝날 때까지 모두 남긴다. 위쪽 메시지 창은 두 줄만 보여 주지만,
    // 기록 판에서는 처음부터 끝까지 되짚을 수 있어야 한다.
}

function recordRunAchievement(state: GameState, id: string, title: string) {
    if (state.achievements.some((a) => a.id === id)) return;
    state.achievements.push({ id, title, depth: state.level.depth, turn: state.turn });
}

function tileAt(level: Level, x: number, y: number): Tile {
    return inBounds(x, y) ? (level.tiles[idx(x, y)] as Tile) : T.ROCK;
}

function monsterAt(level: Level, x: number, y: number): Monster | undefined {
    return level.monsters.find((m) => m.x === x && m.y === y && m.hp > 0);
}

function itemAt(level: Level, x: number, y: number): Item | undefined {
    return level.items.find((i) => i.x === x && i.y === y);
}

const ENCHANT_PER_FLOOR = 2;
const FLOOR_ITEM_CAP = 8;
const FLOOR_GEAR_CAP = 5;
const FLOOR_RING_CAP = 1;
const FOOD_GRACE = 4;
const FOOD_PER_EXTRA_MOUTH = 2;
const SPECIAL_BASE = 2;
const ARMORY_TIER_UP = 2;
const VAULT_ITEMS = 3;
const VAULT_TIER_UP = 2;
const DROUGHT_GRACE = 2;
const DROUGHT_STEP = 1.0;

export function partyLuck(state: GameState): number {
    let best = -13;
    for (const h of state.heroes) {
        if (h.hp > 0 && h.luck > best) best = h.luck;
    }
    return best === -13 && !state.heroes.some((h) => h.hp > 0) ? 0 : best;
}

/** @deprecated 이전 테스트/외부 호출 이름만 잇는다. 실제 규칙은 `partyLuck`을 쓴다. */
export function partyItemLuck(state: GameState): number {
    return state.heroes.some((h) => h.hp > 0 && h.itemLuck !== undefined)
        ? Math.max(0, ...state.heroes.filter((h) => h.hp > 0).map((h) => h.itemLuck ?? 0))
        : partyLuck(state);
}

function populate(state: GameState, level: Level, rng: Rng) {
    stockShop(state, level, rng);
    const monsterCount = level.bigRoom
        ? rng.between(12, 15)
        : rng.rnd(4) + 2 + Math.floor(level.depth / 3);
    for (let i = 0; i < monsterCount; i++) {
        const p = freeSpot(level, rng, [...state.heroes, level.stairs]);
        const prefix = rollChampionPrefix(level.depth, rng);
        const m = spawnMonster(randomMonsterChar(level.depth, rng), p.x, p.y, rng, prefix ?? undefined);
        if (state.heroes.length === 1 && state.heroes[0].origin === "rogue" && !prefix && m.awake && rng.chance(0.5)) {
            m.awake = false;
        }
        if (level.mutator === "frenzy") {
            m.speed = 1;
        }
        level.monsters.push(m);
    }

    const dry = Math.max(0, state.enchantDrought - DROUGHT_GRACE);
    const scale = level.depth === 1 ? 0 : 1 + DROUGHT_STEP * dry;

    const sp = level.special;
    const def = sp ? SPECIAL_ROOMS[sp.kind] : null;
    const quota = floorQuota(level.depth, rng);
    const ns = def ? Math.round(SPECIAL_BASE * def.kappa) : 0;
    const borrow = def ? Math.max(0, Math.floor((ns - SPECIAL_BASE) / 2)) : 0;
    const vaultRoom = level.rooms.findIndex((r) => r.vault);
    const vaultBorrow = vaultRoom >= 0 ? VAULT_ITEMS + 1 : 0;
    const ng = Math.max(2, (def ? Math.max(2, quota - borrow) : quota) - vaultBorrow);

    let enchants = 0;
    let gear = 0;
    let rings = 0;
    let foods = 0;
    let placed = 0;
    let relicPlaced = false;

    const mouths = state.heroes.length;
    const extraFood = Math.max(0, mouths - 1) * FOOD_PER_EXTRA_MOUTH;
    const put = (p: Pos, bias?: Partial<Record<Category, number>>, tierUp = 0) => {
        if (placed >= FLOOR_ITEM_CAP) return;
        let cat = pickCategory(level.depth, rng, scale, bias);
        if (cat === "enchant" && enchants >= ENCHANT_PER_FLOOR) cat = "scroll";
        if ((cat === "weapon" || cat === "armor") && gear >= FLOOR_GEAR_CAP) cat = "potion";
        if (cat === "ring" && rings >= FLOOR_RING_CAP) cat = "potion";
        if (!bias && foods === 0 && state.foodDrought >= FOOD_GRACE) cat = "food";
        if (cat === "enchant") enchants++;
        if (cat === "weapon" || cat === "armor") gear++;
        if (cat === "ring") rings++;
        if (cat === "food") foods++;
        placed++;

        if (cat !== "food" && cat !== "enchant" && !relicPlaced && ((level.depth >= 10 && rng.rnd(100) < 8) || (bias && bias.gold && level.depth >= 8 && rng.rnd(100) < 25))) {
            const unowned = RELICS.filter((r) => !hasRelic(state.heroes[0], r) && !level.items.some((it) => it.kind === "relic" && it.type === r));
            if (unowned.length > 0) {
                const relicType = rng.pick(unowned);
                if (relicType) {
                    relicPlaced = true;
                    level.items.push(makeItem("relic", relicType, state.nextItemId++, p.x, p.y));
                    return;
                }
            }
        }

        if ((cat === "potion" || cat === "scroll") && level.depth >= 2 && rng.rnd(100) < 8) {
            const gemType = rng.pick(GEMS) ?? "ruby";
            level.items.push(makeItem("gem", gemType, state.nextItemId++, p.x, p.y));
            return;
        }

        level.items.push(randomItem(level.depth + tierUp, state.nextItemId++, p.x, p.y, rng, cat));
    };

    const avoid = [state.heroes[0], level.stairs];
    if (sp && def) {
        const tierUp = sp.kind === "armory" ? ARMORY_TIER_UP : 0;
        for (const p of roomSpots(level, level.rooms[sp.room], ns, rng, avoid)) put(p, def.bias, tierUp);
    }
    // ── 금고 — **파야만 들어가는 방** ───────────────────────────────────────────
    //
    //   ① **안에는 상을** — 층보다 두 칸 위 등급으로. 벽 한 겹을 뚫는 값이 있어야 한다.
    //   ② **밖에는 굴착 지팡이를** — 금고가 있는 층에는 **반드시** 놓는다. 없으면 그 방은
    //      그 판에서 영영 못 여는 죽은 칸이고, 그건 재미가 아니라 놀림이다.
    //
    // **일반 배치보다 먼저 놓는다.** 뒤에 놓으면 층이 이미 상한(`FLOOR_ITEM_CAP`)에 차
    // 있을 때 금고 몫만 밀려나거나, 지팡이가 상한을 넘겨 얹힌다 — 테스트가 잡았다(9 > 8).
    // 먼저 놓으면 꾸어 온 몫을 확실히 쓰고, 남은 것을 일반 배치가 채운다.
    //
    // 금고는 **마법 지도**와 **다이달로스의 나침반**에 잡힌다(바위가 아니라 바닥이라서다).
    // 그래서 「어디를 파야 하나」가 운이 아니라 정보가 된다 — 따로 표시를 만들지 않았다.
    if (vaultRoom >= 0) {
        for (const p of roomSpots(level, level.rooms[vaultRoom], VAULT_ITEMS, rng, [])) {
            put(p, undefined, VAULT_TIER_UP);
        }
        const [way] = itemSpots(level, 1, rng, avoid, sp ? sp.room : null);
        if (way && placed < FLOOR_ITEM_CAP) {
            const key = makeItem("wand", "digging", state.nextItemId++, way.x, way.y);
            key.charges = rollCharges(rng);
            level.items.push(key);
            placed++;
        }
    }

    for (const p of itemSpots(level, ng, rng, avoid, sp ? sp.room : null)) put(p);

    for (const p of itemSpots(level, extraFood, rng, avoid, sp ? sp.room : null)) {
        level.items.push(makeItem("food", "food ration", state.nextItemId++, p.x, p.y));
        foods++;
    }

    state.enchantDrought = enchants > 0 ? 0 : state.enchantDrought + 1;
    state.foodDrought = foods > 0 ? 0 : state.foodDrought + 1;

    // ── 금고 — **파야만 들어가는 방** ───────────────────────────────────────────
    //
    // 두 가지를 같이 놓아야 이 방이 뜻을 갖는다:
    //
    //   ① **안에는 상을** — 층보다 두 칸 위 등급으로. 벽 한 겹을 뚫는 값이 있어야 한다.
    //   ② **밖에는 굴착 지팡이를** — 금고가 있는 층에는 **반드시** 판다. 없으면 그 방은
    //      그 판에서 영영 못 여는 죽은 칸이고, 그건 재미가 아니라 놀림이다.
    //      `freeSpot` 은 금고를 피하므로(`dungeon.freeSpot`) 지팡이가 금고 안에 갇힐 일은 없다.
    //
    // 금고는 **마법 지도**와 **다이달로스의 나침반**에 잡힌다(바위가 아니라 바닥이라서다).
    // 그래서 「어디를 파야 하나」가 운이 아니라 정보가 된다 — 따로 표시를 만들지 않았다.
    // 증표는 딱 한 층에 있다. 여기가 이 판의 바닥이다.
    if (level.depth === AMULET_LEVEL) {
        const room = rng.pick(level.rooms.filter((r) => !r.gone)) ?? level.rooms[0];
        const p = randomSpotIn(room, rng);
        level.items.push(makeItem("amulet", "amulet", state.nextItemId++, p.x, p.y));
    }
}

function enterLevel(state: GameState, depth: number, rng: Rng, from: "above" | "below" | "fall") {
    if (state.level) for (const h of state.heroes) if (h.pack.some((it) => it.unpaid)) robShop(state, h);
    if (state.level) {
        state.level.monsters = state.level.monsters.filter((m) => !m.spirit);
        state.levels[state.level.depth] = state.level;
    }
    const seen = state.levels[depth];
    const level = seen ?? buildLevel(depth, rng, undefined, isBigRoomDepth(state.seed, depth));
    delete state.levels[depth];

    const back = from === "above" ? level.upStairs : from === "below" ? level.stairs : null;
    const start = back ?? freeSpot(level, rng, [level.stairs]);
    for (const h of state.heroes) h.x = h.y = -1;
    state.level = level;
    state.heroes.forEach((h, i) => {
        const p = i === 0 ? start : besideFree(state, start, rng);
        h.x = p.x;
        h.y = p.y;
    });
    if (state.heroes.length > 1 && from !== "below") {
        for (const h of state.heroes) {
            if (h.hp > 0) continue;
            h.hp = Math.max(1, Math.floor(h.maxHp / 4));
            h.food = Math.max(h.food, REVIVE_FOOD);
            h.burnTurns = 0;
            h.asleep = 0;
            h.confused = 0;
            h.blind = 0;
            state.epitaph = "";
            say(state, "쓰러졌던 동료가 층을 넘으며 숨을 되찾았다.");
        }
    }
    if (!seen) {
        level.mutator = rollFloorMutator(depth, rng);
        populate(state, level, rng);
        if (level.mutator) {
            say(state, FLOOR_MUTATOR_DEFS[level.mutator].banner);
        }
    }
    computeFov(level, state.heroes);
    state.deepest = Math.max(state.deepest, depth);
    if (depth === 5) recordRunAchievement(state, "depth-5", "지하 5층에 도달했다");
    if (depth === 10) recordRunAchievement(state, "depth-10", "지하 10층에 도달했다");
    if (depth === AMULET_LEVEL) recordRunAchievement(state, "depth-26", "던전의 가장 깊은 곳에 도달했다");
}

export function updateSeenItems(state: GameState): void {
    const { level } = state;
    const hero = state.heroes[0];
    if (!level || !level.items) return;
    for (const it of level.items) {
        if (isVisible(level, it.x, it.y) || hero.detect > 0) {
            state.seenItems[`${it.kind}:${it.type}`] = true;
        }
    }
}

function seatChest(state: GameState, hero: Hero, chest: Item[]): void {
    hero.chest = chest.slice(0, CHEST_SLOTS).map((it) => {
        const seated = { ...it, id: state.nextItemId++, x: -1, y: -1 };
        delete seated.letter;
        return seated;
    });
}

export function setChest(state: GameState, who: number, chest: Item[]): GameState {
    const hero = state.heroes[who];
    if (!hero) return state;
    seatChest(state, hero, chest);
    return { ...state };
}

export function newGame(
    seed = Math.floor(Math.random() * 0x7fffffff),
    bestiary: Record<string, number> = {},
    specials: Record<string, number> = {},
    itemCodex: Record<string, boolean> = {},
    itemUsage: Record<string, number> = {},
    origin: HeroOrigin = "knight",
    chest: Item[] = [],
): GameState {
    const rng = new Rng(seed);
    const state: GameState = {
        seed,
        rngState: rng.state,
        level: null as unknown as Level,
        levels: {},
        heroes: [],
        messages: [],
        achievements: [],
        turn: 0,
        phase: "playing",
        epitaph: "",
        deepest: 1,
        appearance: {},
        known: {},
        bestiary: { ...bestiary },
        specials: { ...specials },
        seenItems: {},
        itemCodex: { ...itemCodex },
        itemUsage: { ...itemUsage },
        enchantDrought: 0,
        foodDrought: 0,
        nextItemId: 1,
    };
    state.appearance = rollAppearances(rng);
    state.heroes[0] = makePartyHero(state, rng, origin);
    seatChest(state, state.heroes[0], chest);
    enterLevel(state, 1, rng, "above");
    updateSeenItems(state);
    refreshStingGlow(state);
    state.rngState = rng.state;
    say(state, "지하 1층. 옌더의 증표는 26층에 있다.");
    return state;
}

function makePartyHero(state: GameState, rng: Rng, origin: HeroOrigin): Hero {
    const hero = makeHero(rng, () => state.nextItemId++, origin);
    for (const it of hero.pack) {
        const k = `${it.kind}:${it.type}`;
        state.known[k] = true;
        state.itemCodex[k] = true;
        it.plusKnown = true;
    }
    if (origin === "alchemist") {
        for (const pot of Object.keys(POTIONS)) {
            const k = `potion:${pot}`;
            state.known[k] = true;
            state.itemCodex[k] = true;
        }
    } else if (origin === "scholar") {
        for (const scr of Object.keys(SCROLLS)) {
            const k = `scroll:${scr}`;
            state.known[k] = true;
            state.itemCodex[k] = true;
        }
        for (const w of Object.keys(WANDS)) {
            const k = `wand:${w}`;
            state.known[k] = true;
            state.itemCodex[k] = true;
        }
    }
    return hero;
}

export function leaveGame(state: GameState, who = 1): GameState {
    const hero = state.heroes[who];
    if (!hero || who === 0) return state;
    if (state.heroes[0].hp <= 0 && !hero.guestKey) {
        say(state, "쓰러진 채로는 동료를 보낼 수 없다.");
        return { ...state };
    }
    state.heroes.splice(who, 1);
    (state.benched ??= []).push(hero);
    for (const l of [state.level, ...Object.values(state.levels)]) {
        for (const m of l?.monsters ?? []) {
            if (m.target === who) delete m.target;
            else if ((m.target ?? -1) > who) m.target! -= 1;
        }
    }
    computeFov(state.level, state.heroes);
    say(state, "동료가 떠났다. 다시 혼자다.");
    return { ...state };
}

function besideFree(state: GameState, at: Pos, rng: Rng): Pos {
    const taken = (x: number, y: number) =>
        state.heroes.some((h) => h.x === x && h.y === y) ||
        state.level.monsters.some((m) => m.x === x && m.y === y);
    const beside = ALL_DIRS.map((d) => ({ x: at.x + d.dx, y: at.y + d.dy })).find(
        (p) => inBounds(p.x, p.y) && walkable(tileAt(state.level, p.x, p.y)) && !taken(p.x, p.y),
    );
    return beside ?? freeSpot(state.level, rng, state.heroes);
}

export const NICK_MAX = 4;

export function cleanNick(raw: unknown): string | undefined {
    if (typeof raw !== "string") return undefined;
    const chars = Array.from(raw.normalize("NFC").toUpperCase()).filter((ch) => /[\p{L}\p{N}\p{P}\p{S}]/u.test(ch));
    return chars.slice(0, NICK_MAX).join("") || undefined;
}

export function setNick(state: GameState, who: number, nick: string | undefined): GameState {
    const hero = state.heroes[who];
    if (!hero) return state;
    const clean = cleanNick(nick);
    if (clean) hero.nick = clean;
    else delete hero.nick;
    return { ...state };
}

export function joinGame(
    state: GameState,
    origin: HeroOrigin = "knight",
    nick?: string,
    chest?: Item[],
    guestKey?: string,
): GameState {
    const rng = rngOf(state);
    const host = state.heroes[0];
    const benchIdx = state.benched?.findIndex((h) => h.guestKey === guestKey) ?? -1;
    const back = benchIdx >= 0 ? state.benched![benchIdx] : undefined;
    if (back) state.benched!.splice(benchIdx, 1);
    if (state.benched?.length === 0) delete state.benched;
    const guest = back ?? makePartyHero(state, rng, origin);
    guest.guestKey = guestKey;
    if (!back && chest) seatChest(state, guest, chest);
    const clean = cleanNick(nick);
    if (clean) guest.nick = clean;
    else delete guest.nick;

    const at = besideFree(state, host, rng);
    guest.x = at.x;
    guest.y = at.y;
    state.heroes.push(guest);

    computeFov(state.level, state.heroes);
    updateSeenItems(state);
    refreshStingGlow(state);
    state.rngState = rng.state;
    say(state, back ? "동료가 돌아왔다." : "동료가 합류했다.");
    return { ...state };
}

function rngOf(state: GameState): Rng {
    const rng = new Rng(state.seed);
    rng.state = state.rngState;
    return rng;
}

function blockedDiagonal(level: Level, from: Pos, to: Pos): boolean {
    if (from.x === to.x || from.y === to.y) return false;
    return tileAt(level, from.x, from.y) === T.DOOR || tileAt(level, to.x, to.y) === T.DOOR;
}

function monsterBlockedDiagonal(level: Level, from: Pos, to: Pos): boolean {
    if (blockedDiagonal(level, from, to)) return true;
    if (from.x === to.x || from.y === to.y) return false;
    return !walkable(tileAt(level, to.x, from.y)) || !walkable(tileAt(level, from.x, to.y));
}

function heroMove(state: GameState, hero: Hero, dx: number, dy: number, rng: Rng): { acted: boolean; fought: boolean } {
    const level = state.level;

    if (hero.confused > 0 && rng.chance(0.6)) {
        const d = rng.pick(ALL_DIRS)!;
        dx = d.dx;
        dy = d.dy;
    }

    const nx = hero.x + dx;
    const ny = hero.y + dy;
    if (!inBounds(nx, ny)) return { acted: false, fought: false };

    const target = monsterAt(level, nx, ny);
    if (target && peacefulShk(level, target)) {
        shopkeeperSays(state, hero);
        return { acted: false, fought: false };
    }
    if (target?.spirit) {
        if (blockedDiagonal(level, hero, { x: nx, y: ny })) return { acted: false, fought: false };
        target.x = hero.x;
        target.y = hero.y;
        hero.x = nx;
        hero.y = ny;
        return { acted: true, fought: false };
    }
    if (target) {
        pullAggro(state, target, hero);
        const r = heroAttack(state, hero, target, rng);
        say(state, ...r.messages);
        if (r.killed) killMonster(state, target, rng, hero);
        return { acted: true, fought: true };
    }

    if (encumbrance(hero) >= 5) {
        say(state, "짐이 너무 무거워 움직일 수 없다. 물건을 내려놓아야 한다.");
        return { acted: false, fought: false };
    }

    if (!walkable(tileAt(level, nx, ny))) {
        if ((dx === 0 || dy === 0) && digStep(state, hero, dx, dy, rng)) return { acted: true, fought: false };
        return { acted: false, fought: false };
    }
    if (blockedDiagonal(level, hero, { x: nx, y: ny })) return { acted: false, fought: false };

    const mate = state.heroes.find((h) => h !== hero && h.x === nx && h.y === ny);
    if (mate) {
        mate.x = hero.x;
        mate.y = hero.y;
    }
    hero.x = nx;
    hero.y = ny;

    if (hero.armorId) {
        const arm = hero.pack.find((p) => p.id === hero.armorId);
        if (arm) {
            const k = `armor:${arm.type}`;
            state.itemUsage[k] = (state.itemUsage[k] ?? 0) + 1;
            const promoted = trainArmorSkill(hero, arm);
            if (promoted) say(state, `갑옷 숙련 상승: ${promoted}`);
        }
    }
    if (hero.leftRingId) {
        const lr = hero.pack.find((p) => p.id === hero.leftRingId);
        if (lr) {
            const k = `ring:${lr.type}`;
            state.itemUsage[k] = (state.itemUsage[k] ?? 0) + 1;
        }
    }
    if (hero.rightRingId) {
        const rr = hero.pack.find((p) => p.id === hero.rightRingId);
        if (rr) {
            const k = `ring:${rr.type}`;
            state.itemUsage[k] = (state.itemUsage[k] ?? 0) + 1;
        }
    }

    let it = itemAt(level, nx, ny);
    if (it) {
        if (hero.autoPickup) {
            if (forSale(level, it)) {
                say(state, `발밑에 ${describe(it, state.known, state.appearance)}이(가) 있다 — 값 ${price(it, hero.charisma)}`);
            }
            while (it) {
                const before = level.items.length;
                if (!pickUp(state, hero) || level.items.length === before) break;
                it = itemAt(level, nx, ny);
            }
        } else {
            const tag = forSale(level, it) ? ` — 값 ${price(it, hero.charisma)}` : "";
            say(state, `발밑에 ${describe(it, state.known, state.appearance)}이(가) 있다${tag}.`);
        }
    }
    if (tileAt(level, nx, ny) === T.STAIRS) say(state, "아래로 가는 계단이다.");
    if (level.upStairs && level.upStairs.x === nx && level.upStairs.y === ny) {
        say(state, level.depth === 1 ? "바깥으로 나가는 계단이다." : "위로 가는 계단이다.");
    }
    if (tileAt(level, nx, ny) === T.POOL) say(state, "물웅덩이를 첨벙 지나간다 — 여기서 물건을 담글 수 있다.");
    if (level.anvil && level.anvil.x === nx && level.anvil.y === ny) {
        say(
            state,
            `모루다 — 캠프. 무기·갑옷을 녹여 강화 주문서를 되뽑고, 상자에 ${CHEST_SLOTS}칸까지 맡긴다 (${hero.chest.length}/${CHEST_SLOTS} · 다음 판까지 남는다).`,
        );
    }
    const altar = level.transmuteAltar;
    if (altar && altar.x === nx && altar.y === ny) {
        say(
            state,
            altar.uses > 0
                ? `변환 제단이다 — 신의 정렬은 ${ALIGNMENT_NAME[altar.alignment]}이다 (내 신: ${ALIGNMENT_NAME[hero.alignment]}). 같은 정렬의 제단에서 기도하면 대기 시간이 최대 100턴 줄고, 식량 제물은 대기 시간·신의 분노를 줄인다. 다른 정렬에서 기도하면 신이 노한다. 물은 같은 정렬의 성공한 기도로 축복한다. 이번 물건은 ${transmuteSwallowChance(altar.uses)}%로 삼켜진다 (남은 ${altar.uses}번, 쓸수록 위험 증가).`
                : "불 꺼진 변환 제단이다.",
        );
    }

    const trap = level.traps.find((t) => t.x === nx && t.y === ny);
    if (trap) springTrap(state, hero, trap, rng);
    return { acted: true, fought: false };
}

function pickUp(state: GameState, hero: Hero): boolean {
    const { level } = state;
    const it = itemAt(level, hero.x, hero.y);
    if (!it) {
        say(state, "여기에는 아무것도 없다.");
        return false;
    }
    if (it.kind === "gold") {
        const gold = goldGain(hero, it.count);
        hero.gold += gold;
        level.items = level.items.filter((i) => i.id !== it.id);
        say(state, `금화 ${gold}을(를) 주웠다.`);
        return true;
    }
    const pile = it.count;
    const selling = forSale(level, it);
    const split = it.kind === "weapon" && !!WEAPONS[it.type]?.stack && it.count > STACK_MAX;
    const picked = split ? makeItem(it.kind, it.type, state.nextItemId++, -1, -1, STACK_MAX) : it;
    if (split) {
        picked.plusHit = it.plusHit;
        picked.plusDam = it.plusDam;
        picked.plusKnown = it.plusKnown;
        picked.blessed = it.blessed;
        picked.cursed = it.cursed;
        picked.curseKnown = it.curseKnown;
        picked.socketGem = it.socketGem;
        it.count -= STACK_MAX;
    }
    if (selling) picked.unpaid = true;
    const inPack = addToPack(hero, picked, true, true);
    if (it.x >= 0) delete it.unpaid;
    else delete it.noCharge;
    if (!inPack) {
        const reason = encumbrance(hero, itemWeight(picked)) >= 5 ? "짐이 너무 무겁다" : "배낭이 꽉 찼다";
        if (split) it.count += picked.count;
        const took = pile - it.count;
        if (took === 0) {
            say(state, `${reason}.`);
            return false;
        }
        say(state, `${describe(it, state.known, state.appearance)} ${took}개만 주웠다 — ${reason}.`);
        return true;
    }
    if (!split) level.items = level.items.filter((i) => i.id !== it.id);
    if (it.kind === "amulet" && it.type === "amulet") {
        hero.hasAmulet = true;
        recordRunAchievement(state, "amulet", "옌더의 증표를 손에 넣었다");
        state.known["amulet:amulet"] = true;
        state.itemCodex["amulet:amulet"] = true;
        state.itemUsage["amulet:amulet"] = Math.max(state.itemUsage["amulet:amulet"] ?? 0, 1);
        say(state, "옌더의 증표를 손에 넣었다! 이제 올라갈 수 있다.");
    } else {
        const bill = selling ? ` — 외상 ${unitPrice(it, hero.charisma) * (split ? STACK_MAX : pile)}. 나가기 전에 값을 치른다` : "";
        const loadWarning = encumbrance(hero) >= 3 ? " — 짐이 과중해져 이동이 둔해졌다" : "";
        say(state, `${inPack.letter}) ${describe(inPack, state.known, state.appearance)}${bill}${loadWarning}`);
    }
    if (split) say(state, `발밑에 ${it.count}개가 남았다.`);
    return true;
}

export function alchemistHealMult(hero: Hero): number {
    if (hero.origin !== "alchemist") return 1;
    return 1.5;
}

export function scholarPreserveChance(hero: Hero): number {
    if (hero.origin !== "scholar") return 0;
    return hero.level >= ADVANCE_LEVEL ? ADVANCED_PRESERVE_CHANCE : 0.25;
}

function reviveCorpse(state: GameState, corpse: Item, anchor: Pos, rng: Rng): boolean {
    if (!corpse.corpseOf || corpse.corpseTinned) return false;
    const ch = corpse.corpseOf === "사람" ? "Z" : Object.values(MONSTERS).find((def) => inKorean(() => def.name) === corpse.corpseOf)?.ch; // i18n-ignore
    if (!ch) return false;
    const candidates = corpse.x >= 0
        ? [{ x: corpse.x, y: corpse.y }, ...ALL_DIRS.map(({ dx, dy }) => ({ x: corpse.x + dx, y: corpse.y + dy }))]
        : ALL_DIRS.map(({ dx, dy }) => ({ x: anchor.x + dx, y: anchor.y + dy }));
    const spot = candidates.find((p) =>
        inBounds(p.x, p.y) && walkable(tileAt(state.level, p.x, p.y)) &&
        !monsterAt(state.level, p.x, p.y) && !state.heroes.some((h) => h.hp > 0 && h.x === p.x && h.y === p.y),
    );
    if (!spot) return false;

    const carrier = state.heroes.find((h) => h.pack.some((it) => it.id === corpse.id));
    if (carrier) takeFromPack(carrier, corpse);
    else if (corpse.count > 1) corpse.count -= 1;
    else state.level.items = state.level.items.filter((it) => it.id !== corpse.id);
    const monster = spawnMonster(ch, spot.x, spot.y, rng);
    monster.hp = Math.max(1, Math.ceil(monster.maxHp / 2));
    monster.awake = true;
    state.level.monsters.push(monster);
    say(state, `${corpseName(corpse.corpseOf)} 시체가 되살아났다!`);
    return true;
}

function quaff(state: GameState, hero: Hero, letter: string, rng: Rng, target?: string): boolean {
    const it = packItem(hero, letter);
    if (!it || it.kind !== "potion") {
        say(state, "마실 수 있는 것이 아니다.");
        return false;
    }
    if (it.type === "blessing") {
        const gear = target ? packItem(hero, target) : undefined;
        if (!gear || (gear.kind !== "weapon" && gear.kind !== "armor")) {
            say(state, "축복을 입힐 무기나 갑옷을 골라야 한다.");
            return false;
        }
        if (gear.blessed) {
            say(state, "이미 축복받은 장비다.");
            return false;
        }
        takeFromPack(hero, it);
        gear.blessed = true;
        say(state, `${describe(gear, state.known, state.appearance)}에 축복이 깃들었다.`);
        return true;
    }

    const key = `potion:${it.type}`;
    takeFromPack(hero, it);
    state.known[key] = true;
    state.itemCodex[key] = true;
    state.itemUsage[key] = (state.itemUsage[key] ?? 0) + 1;

    if (hero.origin === "alchemist" && (it.type === "poison" || it.type === "blindness" || it.type === "confusion")) {
        switch (rng.rnd(3)) {
            case 0:
                hero.str = Math.min(31, hero.str + 1);
                hero.maxStr = Math.max(hero.maxStr, hero.str);
                say(state, "연금술의 통찰로 독성을 힘으로 바꾸었다!");
                break;
            case 1:
                hero.food = Math.min(2000, Math.max(hero.food, 0) + 800);
                say(state, "연금술의 통찰로 속이 든든해졌다!");
                break;
            default:
                hero.detect += 200;
                say(state, "연금술의 통찰로 괴물의 기척이 드러났다!");
                break;
        }
        return true;
    }

    switch (it.type) {
        case "healing": {
            let heal = rng.roll(hero.level, 4);
            heal = Math.floor(heal * alchemistHealMult(hero));
            if (hero.hp + heal >= hero.maxHp) hero.maxHp += 1;
            hero.hp = Math.min(hero.maxHp, hero.hp + heal);
            say(state, "기운이 돈다.");
            break;
        }
        case "water":
            say(state, "맹물이다.");
            break;
        case "extra healing": {
            let heal = rng.roll(hero.level, 8);
            heal = Math.floor(heal * alchemistHealMult(hero));
            if (hero.hp + heal >= hero.maxHp) hero.maxHp += 2;
            hero.hp = Math.min(hero.maxHp, hero.hp + heal);
            hero.blind = 0;
            say(state, "몸이 놀랄 만큼 가볍다.");
            break;
        }
        /**
         * 소생 — **곁에 쓰러진 동료를 일으킨다.**
         *
         * 쓰러진 사람을 되살리는 길이 여태 둘뿐이었다: **층을 넘거나**(살아남은 사람이
         * 계단까지 가야 한다), 불사조의 깃털(제 몸에만 듣는다). 둘 다 **곁에 가서 살리는**
         * 길은 아니라, 동료가 눈앞에 누워 있는데 할 수 있는 것이 없었다.
         *
         * **곁(옆 칸)이어야 한다** — 건네기와 같은 거리다. 멀리서 살리면 위험을 무릅쓰고
         * 다가가는 일이 사라진다. 일으키는 것은 **최대 체력의 절반** — 층을 넘어 일어나는
         * 1/4 보다 후하다(물약 한 병을 썼으니).
         *
         * 곁에 쓰러진 사람이 없으면 **제 몸을 가득** 채운다. 혼자 하는 판에서 빈 칸이
         * 되지 않게 하는 자리다 — 협동에서만 듣는 물건은 혼자인 사람에게 함정이다.
         */
        case "revival": {
            const body = state.level.items.find((p) => p.corpseOf && !p.corpseTinned && p.x === hero.x && p.y === hero.y);
            if (body) {
                if (reviveCorpse(state, body, hero, rng)) break;
                say(state, "시체를 일으킬 빈자리가 없다.");
                break;
            }
            const fallen = state.heroes.find(
                (h) => h !== hero && h.hp <= 0 && Math.max(Math.abs(h.x - hero.x), Math.abs(h.y - hero.y)) <= 1,
            );
            if (fallen) {
                fallen.hp = Math.max(1, Math.floor(fallen.maxHp / 2));
                fallen.food = Math.max(fallen.food, REVIVE_FOOD);
                fallen.burnTurns = 0;
                fallen.asleep = 0;
                fallen.confused = 0;
                fallen.blind = 0;
                state.epitaph = "";
                say(state, `${heroLabel(state, fallen)}이(가) 숨을 되찾고 일어났다!`);
                break;
            }
            hero.hp = hero.maxHp;
            hero.blind = 0;
            say(state, "곁에 일으킬 사람이 없다 — 대신 내 몸이 가득 찬다.");
            break;
        }
        case "strength":
            hero.str = Math.min(31, hero.str + 1);
            hero.maxStr = Math.max(hero.maxStr, hero.str);
            say(state, "힘이 솟는다.");
            break;
        case "restore strength":
            hero.str = hero.maxStr;
            say(state, "힘이 돌아왔다.");
            break;
        case "poison":
            if (hasRing(hero, "sustain strength")) {
                say(state, "속이 뒤집혔지만 힘은 그대로다.");
                break;
            }
            hero.str = Math.max(3, hero.str - (rng.rnd(3) + 1));
            say(state, "속이 뒤집힌다. 힘이 빠졌다.");
            break;
        case "blindness":
            hero.blind += rng.between(40, 80);
            say(state, "눈앞이 캄캄하다.");
            break;
        case "confusion":
            hero.confused += rng.between(15, 25);
            say(state, "바닥이 일렁인다.");
            break;
        case "detect monsters":
            hero.detect += rng.between(150, 300);
            say(
                state,
                state.level.monsters.length > 0
                    ? "벽 너머에서 무언가 움직이는 것이 느껴진다."
                    : "이 층에는 아무것도 없다.",
            );
            break;
    }
    return true;
}

function drinkFountain(state: GameState, hero: Hero, rng: Rng): boolean {
    const fountain = fountainAt(state.level, hero.x, hero.y);
    if (!fountain || fountain.x !== hero.x || fountain.y !== hero.y) {
        say(state, "분수 위에 서야 물을 마실 수 있다.");
        return false;
    }

    const fate = rng.rnd(30) + 1;
    const freshMagicFountain = fountain.magic && !fountain.magicUsed;
    const refresh = fate < 10;
    const magicEffect = freshMagicFountain && hero.luck >= 0 && !refresh;
    if (refresh) {
        hero.food = Math.min(2000, hero.food + rng.rnd(10) + 1);
        say(state, "시원한 물이 목을 축인다.");
    } else if (magicEffect) {
        hero.str = hero.maxStr;
        const raise = (which: "strength" | "wisdom" | "dexterity" | "constitution" | "intelligence" | "charisma" | "defense") => {
            if (which === "strength" && hero.maxStr < 31) {
                hero.maxStr += 1;
                hero.str = hero.maxStr;
                return true;
            }
            if (which === "wisdom" && hero.wisdom < hero.wisdomMax) {
                hero.wisdom += 1;
                return true;
            }
            if (which === "dexterity" && hero.dexterity < 18) { hero.dexterity += 1; return true; }
            if (which === "constitution" && hero.constitution < 18) { hero.constitution += 1; return true; }
            if (which === "intelligence" && hero.intelligence < 18) { hero.intelligence += 1; return true; }
            if (which === "charisma" && hero.charisma < 18) { hero.charisma += 1; return true; }
            if (which === "defense" && hero.bonusDefense < 18) {
                hero.bonusDefense += 1;
                return true;
            }
            return false;
        };
        const attributes = ["strength", "wisdom", "dexterity", "constitution", "intelligence", "charisma"] as const;
        if (hero.luck >= 4) {
            for (const attribute of attributes) raise(attribute);
            say(state, "분수의 마력이 온몸을 채운다. 잃은 힘이 회복되고 여러 능력이 높아졌다!");
        } else {
            const start = rng.rnd(attributes.length);
            let gained = false;
            for (let i = 0; i < attributes.length; i++) {
                if (raise(attributes[(start + i) % attributes.length])) { gained = true; break; }
            }
            say(state, gained
                ? "분수의 마력이 온몸을 채운다. 잃은 힘이 회복되고 능력 하나가 높아졌다!"
                : "분수의 마력이 온몸을 채운다. 잃은 힘이 회복됐다.");
        }
        fountain.magicUsed = true;
    } else {
        switch (fate) {
            case 19:
                say(state, `물속을 들여다보며 자신을 돌아본다. 체력 ${hero.hp}/${hero.maxHp} · 힘 ${hero.str}/${hero.maxStr} · 지혜 ${hero.wisdom}.`);
                break;
            case 20:
                hero.food = Math.max(0, hero.food - rng.between(11, 30));
                say(state, "물이 역해 토하고 허기가 몰려온다.");
                break;
            case 21: {
            const resisted = resistsPoison(hero);
                const loss = resisted ? 0 : rng.between(3, 6);
                if (loss) hero.str = Math.max(3, hero.str - loss);
                const damage = rng.between(1, resisted ? 4 : 10);
                hero.hp -= damage;
                say(state, `오염된 물의 독이 퍼진다. ${damage} 피해${loss ? `와 힘 ${loss} 감소` : ""}를 입었다.`);
                break;
            }
            case 22:
            case 23:
            case 28:
            case 27: {
                if (fate === 27 && !fountain.looted) {
                    const gem = rng.pick(["ruby", "sapphire", "emerald", "topaz"] as const)!;
                    state.level.items.push(makeItem("gem", gem, state.nextItemId++, fountain.x, fountain.y));
                    fountain.looted = true;
                    say(state, "물결 속에서 보석 하나가 반짝인다.");
                    break;
                }
                const ch = fate === 22 ? "S" : fate === 23 ? randomMonsterChar(state.level.depth, rng) : "N";
                const count = fate === 22 ? rng.between(2, 6) : 1;
                for (let i = 0; i < count; i++) {
                    const spot = fountainMonsterSpot(state, fountain, rng);
                    const monster = spawnMonster(ch, spot.x, spot.y, rng);
                    monster.awake = true;
                    monster.target = state.heroes.indexOf(hero);
                    state.level.monsters.push(monster);
                }
                say(state, fate === 22 ? `${count}마리의 뱀이 분수에서 쏟아져 나온다!` : fate === 23 ? "분수에서 적대적인 물의 악마가 나타났다!" : "물속에서 님프가 나타났다!");
                break;
            }
            case 24: {
                hero.food = Math.max(0, hero.food - rng.between(11, 30));
                let cursed = 0;
                for (const item of hero.pack) {
                    if (rng.rnd(5) === 0) { item.cursed = true; item.blessed = false; item.curseKnown = false; cursed++; }
                }
                say(state, cursed ? `역한 물을 마시고 토했다. 허기가 지고 배낭의 물건 ${cursed}개가 저주받았다.` : "역한 물을 마시고 토했다. 허기가 졌지만 물건은 변하지 않았다.");
                break;
            }
            case 25:
                hero.seeInvisible = Math.max(hero.seeInvisible ?? 0, 200);
                say(state, "투명한 존재의 모습이 드러나기 시작한다.");
                break;
            case 26:
                hero.detect = Math.max(hero.detect, rng.between(150, 300));
                say(state, "이 층의 괴물들이 감지된다.");
                break;
            case 29:
                for (const monster of state.level.monsters) {
                    if (monster.hp > 0 && !monster.spirit) {
                        monster.awake = true;
                        monster.target = state.heroes.indexOf(hero);
                        monster.fleeTurns = Math.max(monster.fleeTurns ?? 0, 5);
                    }
                }
                say(state, "나쁜 입 냄새에 괴물들이 물러난다.");
                break;
            case 30: {
                const spots = fountainGushSpots(state, fountain.x, fountain.y, rng);
                for (const spot of spots) state.level.tiles[idx(spot.x, spot.y)] = T.POOL;
                say(state, spots.length ? `분수가 넘쳐 물줄기가 뿜어져 나와 주변 바닥 ${spots.length}칸을 적셨다.` : "분수가 넘쳐 물이 솟구쳤지만 발밑으로만 쏟아졌다.");
                break;
            }
            default:
                say(state, "물은 밋밋하고 아무 일도 일어나지 않는다.");
        }
    }

    fountain.drinks += 1;
    if (!(magicEffect || (freshMagicFountain && refresh)) && rng.rnd(3) === 0) {
        state.level.fountains = (state.level.fountains ?? []).filter((candidate) => candidate !== fountain);
        if (state.level.fountain === fountain) state.level.fountain = null;
        say(state, "분수가 바싹 말라 사라졌다.");
    }
    return true;
}

function dipFountain(state: GameState, hero: Hero, letter: string, rng: Rng): boolean {
    const item = packItem(hero, letter);
    const fountain = fountainAt(state.level, hero.x, hero.y);
    const pool = tileAt(state.level, hero.x, hero.y) === T.POOL;
    if (!item || (!fountain && !pool)) {
        say(state, "분수나 물웅덩이 위에서 물건을 골라야 한다.");
        return false;
    }
    if (item.count > 1 && hero.pack.length >= PACK_CAPACITY) {
        say(state, "뭉치에서 한 개를 나눌 배낭 자리가 없다.");
        return false;
    }
    let dipped = item;
    if (item.count > 1) {
        item.count--;
        dipped = { ...item, id: state.nextItemId++, count: 1, letter: undefined, x: -1, y: -1 };
    }
    const eligibleSword = !!(fountain && dipped.count === 1 && dipped.kind === "weapon" &&
        dipped.type === "long sword" && hero.level >= 5 && !allItems(state).some((it) => it.type === "excalibur"));
    if (eligibleSword && rng.rnd(6) === 0) {
        if (hero.alignment === "lawful") {
            dipped.type = "excalibur";
            dipped.blessed = true;
            dipped.cursed = false;
            dipped.curseKnown = false;
            dipped.erosionProof = true;
            dipped.plusKnown = true;
            state.known["weapon:excalibur"] = true;
            say(state, "탁한 물속에서 손이 솟아 장검을 축복한다. 엑스칼리버를 얻었다!");
        } else {
            dipped.cursed = true;
            dipped.blessed = false;
            dipped.curseKnown = true;
            if (enchantOf(dipped) > -6 && rng.rnd(3) === 0) setEnchant(dipped, enchantOf(dipped) - 1);
            dipped.erosionProof = false;
            say(state, "얼어붙은 안개가 장검을 휘감는다. 검이 저주받고 분수가 사라졌다.");
        }
        dryFountain(state, fountain);
        if (dipped !== item) addToPack(hero, dipped);
        return true;
    }
    let wetEffect = false;
    if (dipped.kind === "potion" && dipped.type !== "water") {
        if (dipped.diluted) {
            dipped.type = "water";
            dipped.diluted = false;
            say(state, "포션이 묽어져 맹물이 되었다.");
        } else {
            dipped.diluted = true;
            say(state, "포션이 물에 희석되었다.");
        }
        wetEffect = true;
    } else if (dipped.kind === "scroll" && dipped.type !== "blank") {
        dipped.type = "blank";
        say(state, "주문서의 글씨가 물에 씻겨 빈 주문서가 되었다.");
        wetEffect = true;
    } else if (dipped.kind === "spellbook" && dipped.type !== "blank") {
        dipped.type = "blank";
        say(state, "마법책의 글씨가 물에 씻겨 빈 마법책이 되었다.");
        wetEffect = true;
    } else if (dipped.kind === "weapon" && WEAPONS[dipped.type]?.material === "iron" && !dipped.erosionProof) {
        const plus = enchantOf(dipped);
        if (plus > -3) setEnchant(dipped, plus - 1);
        dipped.plusKnown = true;
        say(state, plus > -3 ? "철 무기가 녹슬어 손질이 나빠졌다." : "철 무기에 녹이 슬었지만 더 약해지진 않았다.");
        wetEffect = true;
    }

    if (fountain) {
        if (wetEffect && rng.rnd(2) === 0) {
            say(state, "물에 젖은 물건에서 다른 효과는 일어나지 않았다.");
            if (dipped !== item) addToPack(hero, dipped);
            return true;
        }
        resolveDipEvent(state, hero, dipped, fountain, rng);
        if (rng.rnd(3) === 0) dryFountain(state, fountain);
    }
    if (dipped !== item) addToPack(hero, dipped);
    return true;
}

function allItems(state: GameState): Item[] {
    return [...state.heroes.flatMap((hero) => [...hero.pack, ...hero.chest]), ...(state.benched ?? []).flatMap((hero) => [...hero.pack, ...hero.chest]), ...state.level.items,
        ...Object.values(state.levels ?? {}).flatMap((level) => level.items)];
}

function dryFountain(state: GameState, fountain?: NonNullable<ReturnType<typeof fountainAt>>, message = "분수가 바싹 말라 사라졌다."): void {
    if (!fountain) return;
    state.level.fountains = (state.level.fountains ?? []).filter((candidate) => candidate !== fountain);
    if (state.level.fountain === fountain) state.level.fountain = null;
    say(state, message);
}

function resolveDipEvent(state: GameState, hero: Hero, item: Item, fountain: NonNullable<ReturnType<typeof fountainAt>>, rng: Rng): void {
    const result = rng.rnd(30) + 1;
    if (result === 16) {
        item.cursed = true; item.blessed = false; item.curseKnown = false;
        say(state, "분수의 물이 담근 물건을 저주했다.");
    } else if (result >= 17 && result <= 20) {
        if (item.cursed) { item.cursed = false; item.curseKnown = false; say(state, "분수의 물이 담근 물건의 저주를 씻어냈다."); }
        else say(state, "물결이 담근 물건을 감싸지만 달라진 것은 없다.");
    } else if (result === 21 || result === 22 || result === 23) {
        const ch = result === 21 ? randomMonsterChar(state.level.depth, rng) : result === 22 ? "N" : "S";
        const count = result === 23 ? rng.between(2, 6) : 1;
        for (let i = 0; i < count; i++) {
            const spot = fountainMonsterSpot(state, fountain, rng);
            const monster = spawnMonster(ch, spot.x, spot.y, rng);
            monster.awake = true; monster.target = state.heroes.indexOf(hero); state.level.monsters.push(monster);
        }
        say(state, result === 22 ? "물속에서 님프가 나타났다!" : result === 23 ? "분수에서 뱀들이 끝없이 기어 나온다!" : "분수에서 적대적인 존재가 솟아난다!");
    } else if (result === 24 && !fountain.looted) {
        const gem = rng.pick(["ruby", "sapphire", "emerald", "topaz"] as const)!;
        state.level.items.push(makeItem("gem", gem, state.nextItemId++, fountain.x, fountain.y));
        fountain.looted = true;
        say(state, "물결 속에서 보석 하나가 반짝인다.");
    } else if (result === 24 || result === 25) {
        const spots = fountainGushSpots(state, fountain.x, fountain.y, rng);
        for (const spot of spots) state.level.tiles[idx(spot.x, spot.y)] = T.POOL;
        say(state, spots.length ? `분수가 넘쳐 물줄기가 뿜어져 나와 주변 바닥 ${spots.length}칸을 적셨다.` : "분수가 넘쳐 물이 솟구쳤다.");
    } else if (result === 28 && hero.gold > 10) {
        const loss = Math.max(1, Math.floor(hero.gold / 10));
        hero.gold -= loss;
        fountain.looted = false;
        say(state, `분수에 돈을 씻기다가 금화 ${loss}개를 잃었다.`);
    } else if (result === 29 && !fountain.looted) {
        const count = rng.rnd(Math.max(1, 2 * (27 - state.level.depth + 1) + 5)) + 1;
        const gold = makeItem("gold", "gold", state.nextItemId++, fountain.x, fountain.y);
        gold.count = count;
        state.level.items.push(gold);
        fountain.looted = true;
        say(state, `분수 밑에서 금화 ${count}개가 반짝인다.`);
    } else {
        say(state, "물결이 담근 물건을 스치고 지나간다.");
    }
}

function fountainMonsterSpot(
    state: GameState,
    fountain: NonNullable<ReturnType<typeof fountainAt>>,
    rng: Rng,
): Pos {
    const { level } = state;
    const avoid = [...state.heroes, ...level.monsters, ...level.items, ...(level.fountains ?? []), fountain];
    for (let radius = 1; radius <= 2; radius++) {
        const nearby: Pos[] = [];
        for (let dy = -radius; dy <= radius; dy++) {
            for (let dx = -radius; dx <= radius; dx++) {
                if (Math.max(Math.abs(dx), Math.abs(dy)) !== radius) continue;
                const x = fountain.x + dx;
                const y = fountain.y + dy;
                if (x <= 0 || x >= MAP_W - 1 || y <= 0 || y >= MAP_H - 1) continue;
                if (!walkable(level.tiles[idx(x, y)] as Tile)) continue;
                if (avoid.some((p) => p.x === x && p.y === y)) continue;
                nearby.push({ x, y });
            }
        }
        if (nearby.length) return rng.pick(nearby)!;
    }
    return freeSpot(level, rng, avoid);
}

function pray(state: GameState, hero: Hero, rng: Rng): boolean {
    const cursed = hero.pack.filter((item) => item.cursed);
    const criticalHealth = hero.hp <= Math.max(5, Math.floor(hero.maxHp / 4));
    const allowedTimeout = prayerTimeoutLimit(hero);
    const altar = state.level.transmuteAltar;
    const atAltar = !!altar && altar.uses > 0 && altar.x === hero.x && altar.y === hero.y;
    const misalignedAltar = !!altar && atAltar && altar.alignment !== hero.alignment;
    const altarWater = atAltar
        ? state.level.items.find((item) => item.x === hero.x && item.y === hero.y && item.kind === "potion" && item.type === "water")
        : undefined;
    const wrongAltarWater = misalignedAltar && !!altarWater && !altarWater.cursed;
    if (hero.luck < 0 || hero.prayerTimeout > allowedTimeout || wrongAltarWater || hero.deityAnger > 0) {
        const tooSoon = hero.prayerTimeout > allowedTimeout;
        hero.luck = Math.max(-13, hero.luck - 3);
        const damage = rng.between(1, Math.max(4, Math.ceil(hero.level / 2)));
        hero.hp -= damage;
        hero.prayerTimeout = Math.max(hero.prayerTimeout, tooSoon ? rng.between(1, 500) : 300);
        hero.deityAnger = Math.min(3, hero.deityAnger + 1);
        if (wrongAltarWater && altarWater) {
            altarWater.blessed = false;
            altarWater.cursed = true;
            altarWater.curseKnown = false;
            say(state, "다른 정렬의 제단에서 빈 기도를 올려 물이 저주받은 물로 변했다.");
        }
        say(state, `기도가 받아들여지지 않았다${tooSoon ? " — 아직 너무 이르다" : misalignedAltar ? " — 다른 신의 제단 위 물을 축복하려 했다" : " — 신이 노했다"}. 행운이 나빠지고 신의 분노 ${hero.deityAnger}/3, ${damage} 피해.`);
        return true;
    }

    const major: Array<() => boolean> = [
        () => { if (hero.hp <= Math.max(5, Math.floor(hero.maxHp / 4))) { hero.hp = hero.maxHp; return true; } return false; },
        () => { if (hero.food <= 0) { hero.food = 900; return true; } return false; },
        () => { if (hero.burnTurns) { hero.burnTurns = 0; return true; } return false; },
        () => { if (hero.stuck) { hero.stuck = 0; return true; } return false; },
    ];
    let curedCurses = 0;
    const minor: Array<() => boolean> = [
        () => { if (hero.hp < hero.maxHp) { hero.hp = hero.maxHp; return true; } return false; },
        () => { if (hero.food < 700) { hero.food = 700; return true; } return false; },
        () => { if (hero.str < hero.maxStr) { hero.str = hero.maxStr; return true; } return false; },
        () => { if (hero.blind) { hero.blind = 0; return true; } return false; },
        () => { if (hero.confused) { hero.confused = 0; return true; } return false; },
        () => {
            const item = cursed.find((candidate) => candidate.cursed);
            if (!item) return false;
            item.cursed = false;
            item.curseKnown = false;
            curedCurses++;
            return true;
        },
    ];
    const coAltar = !!altar && atAltar && altar.alignment === hero.alignment;
    let favor = rng.between(1, Math.max(1, hero.luck + (atAltar ? 3 : 2)));
    if (!atAltar) favor = Math.min(3, favor);
    let helped = false;
    const fixOne = (troubles: Array<() => boolean>) => {
        for (const fix of troubles) if (fix()) { helped = true; return true; }
        return false;
    };
    const hasMajorTrouble = criticalHealth || hero.food <= 0 || !!hero.burnTurns || !!hero.stuck;
    if (hasMajorTrouble) {
        fixOne(major);
        if (favor >= 2) while (fixOne(major)) { /* clear remaining major troubles */ }
    }
    if (favor >= 3) fixOne(minor);
    if (favor >= 4) while (fixOne(minor)) { /* clear remaining lesser troubles */ }
    hero.prayerTimeout = Math.max(50, rng.between(50, 1000) - (coAltar ? 100 : 0));
    if (altarWater && coAltar) {
        altarWater.blessed = true;
        altarWater.cursed = false;
        altarWater.curseKnown = false;
    }
    const unresolved = hero.hp < hero.maxHp || hero.food < 700 || hero.blind > 0 || hero.confused > 0 || hero.stuck > 0 || (hero.burnTurns ?? 0) > 0 || hero.str < hero.maxStr || hero.pack.some((item) => item.cursed);
    say(state, curedCurses
        ? `기도가 응답했다. 몸의 고통이 가라앉고 저주 ${curedCurses}개가 풀렸다.`
        : helped
            ? "기도가 응답했다. 몸과 마음의 고통이 가라앉았다."
            : unresolved
                ? "기도는 들렸지만 신의 도움이 충분하지 않았다."
                : "기도가 응답했지만 당장 바로잡을 문제는 없었다.");
    if (coAltar) say(state, `같은 정렬의 제단에서 기도했다. 신의 분노 ${hero.deityAnger}/3 · 다음 기도까지 ${hero.prayerTimeout}턴.`);
    if (altarWater && coAltar) say(state, "제단 위 물이 축복받은 물로 변했다.");
    return true;
}

function poolSpots(state: GameState, x: number, y: number, radius = 4): Pos[] {
    const level = state.level;
    return Array.from({ length: MAP_W * MAP_H }, (_, n) => ({ x: n % MAP_W, y: Math.floor(n / MAP_W) })).filter((p) =>
        Math.max(Math.abs(p.x - x), Math.abs(p.y - y)) <= radius && (p.x !== x || p.y !== y) &&
        tileAt(level, p.x, p.y) === T.FLOOR && !state.heroes.some((h) => h.x === p.x && h.y === p.y) &&
        !level.monsters.some((m) => m.x === p.x && m.y === p.y) && !level.items.some((it) => it.x === p.x && it.y === p.y) &&
        !fountainAt(level, p.x, p.y) && !(level.stairs.x === p.x && level.stairs.y === p.y) &&
        !(level.upStairs?.x === p.x && level.upStairs?.y === p.y) && !(level.anvil?.x === p.x && level.anvil?.y === p.y),
    );
}

function fountainGushSpots(state: GameState, x: number, y: number, rng: Rng): Pos[] {
    return poolSpots(state, x, y, 7).filter((p) => {
        const distance = Math.max(Math.abs(p.x - x), Math.abs(p.y - y));
        return (p.x + p.y) % 2 === 0 && rng.rnd(distance + 1) === 0;
    });
}

export function scrollTargetKinds(state: GameState, letter: string, who = 0): ItemKind[] | null {
    const it = packItem(state.heroes[who] ?? state.heroes[0], letter);
    if (!it || it.kind !== "scroll") return null;
    if (!state.known[`scroll:${it.type}`]) return null;
    return targetKindsOf(it);
}

function targetKindsOf(it: Item): ItemKind[] | null {
    if (it.type === "enchant weapon") return ["weapon"];
    if (it.type === "enchant armor") return ["armor"];
    if (it.type === "blessed enchant") return ["weapon", "armor"];
    if (it.type === "transmutation") return ["weapon", "armor", "ring"];
    if (it.type === "recharge wand") return ["wand"];
    return null;
}

/**
 * 정체를 모르는 주문서가 **저절로 걸리는 자리** — 쥔 것 · 입은 것 · 낀 것 순서로 본다.
 *
 * 원작 Rogue 가 그랬다. 고를 수 없는 대신 **몸에 걸친 것**에 걸리므로, 모르는 주문서를
 * 읽는 것이 곧 「지금 쓰는 장비를 건다」는 뜻이 된다.
 */
function defaultTarget(hero: Hero, kinds: ItemKind[], allow?: (it: Item) => boolean): Item | undefined {
    for (const k of kinds) {
        const it =
            k === "weapon" ? equippedWeapon(hero) : k === "armor" ? equippedArmor(hero) : k === "ring" ? wornRings(hero)[0] : hero.pack.find((p) => p.kind === "wand");
        if (it && (!allow || allow(it))) return it;
    }
    return undefined;
}

export function enchantTarget(state: GameState, letter: string, who = 0): ItemKind | null {
    const kinds = scrollTargetKinds(state, letter, who);
    return kinds && kinds.length === 1 ? kinds[0] : null;
}

/**
 * 그 주문서가 **강화 갈래인가** — 축복까지 포함해서. 재련이면 `null`.
 *
 * 화면이 고르기 제목·상한 거르기·축복 범위 표기를 이것으로 가른다. **대상 종류의
 * 개수로 가르면 안 된다** — 축복도 재련도 여럿을 받아서 **축복이 재련으로 오인된다**.
 * 그러면 상한(`+9`)에 닿은 물건이 고르는 목록에 그대로 뜬다.
 *
 * `scrollTargetKinds` 와 같은 자리의 **값 읽기**다(못 박은 규칙 1).
 */
export function enchantScrollKind(state: GameState, letter: string, who = 0): "plain" | "blessed" | null {
    const it = packItem(state.heroes[who] ?? state.heroes[0], letter);
    if (!it || it.kind !== "scroll" || !ENCHANT_SCROLLS.includes(it.type)) return null;
    return it.type === "blessed enchant" ? "blessed" : "plain";
}

function transmute(state: GameState, it: Item, rng: Rng, isBlessed = false): void {
    const oldDesc = describe(it, state.known, state.appearance);

    if (it.kind === "weapon") {
        const pool = Object.keys(WEAPONS).filter((k) => k !== it.type && !WEAPONS[k].noDrop);
        let nextType: string;
        if (isBlessed) {
            const curDepth = WEAPONS[it.type]?.depth ?? 1;
            const higher = pool.filter((k) => (WEAPONS[k]?.depth ?? 1) >= curDepth);
            nextType = rng.pick(higher.length ? higher : pool) ?? pool[0];
        } else {
            nextType = rng.pick(pool) ?? pool[0];
        }
        it.type = nextType;
        const def = WEAPONS[nextType];
        if (def?.stack) {
            if (it.count <= 1) it.count = rng.between(5, 12);
        } else {
            it.count = 1;
        }
        if (!canHoldEnchant(it)) {
            setEnchant(it, 0);
        } else if (isBlessed || rng.chance(0.25)) {
            it.plusHit = (it.plusHit ?? 0) + 1;
            it.plusDam = (it.plusDam ?? 0) + 1;
            say(state, "✨ 재련 과정에서 마법의 기운이 깃들어 성능이 더욱 강화되었다!");
        }
    } else if (it.kind === "armor") {
        const pool = Object.keys(ARMORS).filter((k) => k !== it.type);
        let nextType: string;
        if (isBlessed) {
            const curDepth = ARMORS[it.type]?.depth ?? 1;
            const higher = pool.filter((k) => (ARMORS[k]?.depth ?? 1) >= curDepth);
            nextType = rng.pick(higher.length ? higher : pool) ?? pool[0];
        } else {
            nextType = rng.pick(pool) ?? pool[0];
        }
        it.type = nextType;
        if (isBlessed || rng.chance(0.25)) {
            it.plusArmor = (it.plusArmor ?? 0) + 1;
            say(state, "✨ 재련 과정에서 마법의 기운이 깃들어 성능이 더욱 강화되었다!");
        }
    } else if (it.kind === "ring") {
        const pool = Object.keys(RINGS).filter((k) => k !== it.type);
        const nextType = rng.pick(pool) ?? pool[0];
        it.type = nextType;
        if (nextType === "protection" || nextType === "add strength") {
            if ((it.plusRing ?? 0) === 0) it.plusRing = 1;
        }
        if (isBlessed || rng.chance(0.25)) {
            it.plusRing = (it.plusRing ?? 0) + 1;
            say(state, "✨ 재련 과정에서 마법의 기운이 깃들어 성능이 더욱 강화되었다!");
        }
    }

    if (isBlessed) it.blessed = true;
    const key = `${it.kind}:${it.type}`;
    state.known[key] = true;
    state.itemCodex[key] = true;
    it.plusKnown = true;
    say(
        state,
        `연금술의 불꽃이 일며 ${oldDesc}이(가) ${describe(it, state.known, state.appearance)}(으)로 재련되었다!`,
    );
}

function enchant(state: GameState, hero: Hero, it: Item, rng: Rng, blessed: boolean): void {
    const plus = enchantOf(it);
    const key = `${it.kind}:${it.type}`;
    state.known[key] = true;
    state.itemCodex[key] = true;
    it.plusKnown = true;

    const safeMax = enchantSafeMax(it.kind);
    if (blessed && plus < safeMax) {
        const step = rng.between(1, 3);
        const next = Math.min(plus + step, safeMax);
        say(
            state,
            `${DETAIL}축복 강화 ${describe(it, state.known, state.appearance)} → +${next}` +
            `   d3 ${step}${plus + step > safeMax ? `  → 천장 +${safeMax} 에서 잘림` : ""}`,
        );
        setEnchant(it, next);
        say(
            state,
            `${describe(it, state.known, state.appearance)}이(가) 축복의 빛을 머금고 단숨에 벼려졌다.` +
            `${withPower(it, state)}`,
        );
        return;
    }

    const odds = enchantOdds(plus, it.kind);
    const roll = rng.rnd(100) + 1;
    const ok = roll <= Math.round(odds * 100);
    say(
        state,
        `${DETAIL}강화 ${describe(it, state.known, state.appearance)} → +${plus + 1}` +
        `   d100 ${roll}  vs  ${Math.round(odds * 100)}%  → ${ok ? "성공" : "실패"}`,
    );
    if (!ok) {
        if (it.blessed) {
            it.blessed = false;
            say(state, `${describe(it, state.known, state.appearance)}의 축복이 깨짐을 막고 사라졌다!`);
            return;
        }
        takeFromPack(hero, it, it.count);
        say(state, `${describe(it, state.known, state.appearance)}이(가) 산산이 부서졌다!`);
        return;
    }
    setEnchant(it, plus + 1);
    say(
        state,
        `${describe(it, state.known, state.appearance)}이(가) ` +
        `${it.kind === "armor" ? "단단해졌다" : "파랗게 빛난다"}.${withPower(it, state)}`,
    );
}

function read(state: GameState, hero: Hero, letter: string, rng: Rng, target?: string): boolean {
    const { level } = state;
    if (hero.blind > 0) {
        say(state, "앞이 안 보여 읽을 수 없다.");
        return false;
    }
    const it = packItem(hero, letter);
    if (!it || it.kind !== "scroll") {
        say(state, "읽을 수 있는 것이 아니다.");
        return false;
    }

    // ── 대상이 필요한 주문서(강화/재련)는 **고를 것을 먼저 묻는다** ──────────────
    // 대상 없이 들어오면 **아무 일도 안 난다** — 주문서도 턴도 안 쓴다(못 박은 규칙 3).
    // 화면이 고르기를 띄우는 사이에 판이 한 턴 흐르면 안 된다.
    const targetKinds = targetKindsOf(it);
    if (targetKinds) {
        const known = !!state.known[`scroll:${it.type}`];
        if (known && !target) return false;
        const on = known
            ? packItem(hero, target!)
            : defaultTarget(hero, targetKinds, ENCHANT_SCROLLS.includes(it.type) ? canHoldEnchant : undefined);
        if (!on || !targetKinds.includes(on.kind)) {
            if (known) {
                say(state, "선택한 대상에 적용할 수 없다.");
                return false;
            }
            takeFromPack(hero, it);
            const k = `scroll:${it.type}`;
            state.known[k] = true;
            state.itemCodex[k] = true;
            state.itemUsage[k] = (state.itemUsage[k] ?? 0) + 1;
            say(state, `${describe(it, state.known, state.appearance)}를 읽었지만 걸 것이 없었다.`);
            return true;
        }
        if (ENCHANT_SCROLLS.includes(it.type)) {
            if (!canHoldEnchant(on)) {
                say(state, "벼려 만든 것이 아니라 주문이 걸리지 않는다.");
                return false;
            }
            const plus = enchantOf(on);
            if (plus >= ENCHANT_MAX) {
                say(state, "더 손댈 곳이 없다.");
                return false;
            }
            const scholarChance = scholarPreserveChance(hero);
            const preserved = scholarChance > 0 && rng.chance(scholarChance);
            if (preserved) {
                say(state, "🔮 비전 전도: 주문서가 소모되지 않고 보존되었다!");
            } else {
                takeFromPack(hero, it);
            }
            const scrKey = `scroll:${it.type}`;
            state.known[scrKey] = true;
            state.itemCodex[scrKey] = true;
            state.itemUsage[scrKey] = (state.itemUsage[scrKey] ?? 0) + 1;
            enchant(state, hero, on, rng, it.type === "blessed enchant" || !!it.blessed);
            return true;
        } else if (it.type === "transmutation") {
            const scholarChance = scholarPreserveChance(hero);
            const preserved = scholarChance > 0 && rng.chance(scholarChance);
            if (preserved) {
                say(state, "🔮 비전 전도: 주문서가 소모되지 않고 보존되었다!");
            } else {
                takeFromPack(hero, it);
            }
            const scrKey = `scroll:${it.type}`;
            state.known[scrKey] = true;
            state.itemCodex[scrKey] = true;
            state.itemUsage[scrKey] = (state.itemUsage[scrKey] ?? 0) + 1;
            transmute(state, on, rng, it.blessed);
            return true;
        } else if (it.type === "recharge wand") {
            const currentCharges = on.charges ?? 0;
            if (currentCharges >= MAX_WAND_CHARGES) {
                say(state, `${describe(on, state.known, state.appearance)}은(는) 이미 최대 충전 횟수(${MAX_WAND_CHARGES}회)입니다.`);
                return true;
            }
            const scholarChance = scholarPreserveChance(hero);
            const preserved = scholarChance > 0 && rng.chance(scholarChance);
            if (preserved) {
                say(state, "🔮 비전 전도: 주문서가 소모되지 않고 보존되었다!");
            } else {
                takeFromPack(hero, it);
            }
            const scrKey = `scroll:${it.type}`;
            state.known[scrKey] = true;
            state.itemCodex[scrKey] = true;
            state.itemUsage[scrKey] = (state.itemUsage[scrKey] ?? 0) + 1;
            on.charges = Math.min(MAX_WAND_CHARGES, currentCharges + WAND_RECHARGE);
            const gained = on.charges - currentCharges;
            say(state, `${describe(on, state.known, state.appearance)}에 마력이 돌아와 사용 횟수가 ${gained}회 늘었다 (최대 ${MAX_WAND_CHARGES}회).`);
            return true;
        }
    }

    const key = `scroll:${it.type}`;
    const scholarChance = scholarPreserveChance(hero);
    const preserved = scholarChance > 0 && rng.chance(scholarChance);
    if (preserved) {
        say(state, "🔮 비전 전도: 주문서가 소모되지 않고 보존되었다!");
    } else {
        takeFromPack(hero, it);
    }
    state.known[key] = true;
    state.itemCodex[key] = true;
    state.itemUsage[key] = (state.itemUsage[key] ?? 0) + 1;

    switch (it.type) {
        case "blank":
            say(state, "빈 주문서에는 읽을 글이 없다.");
            break;
        case "magic mapping":
            revealAll(level);
            if (it.blessed) {
                for (const t of level.traps) t.found = true;
                hero.detect = Math.max(hero.detect, 30);
                say(state, "✨ 축복의 빛이 미궁의 모든 지도와 숨겨진 함정, 괴물의 기척을 환히 비추었습니다!");
            } else {
                say(state, "이 층의 지도가 머릿속에 그려졌다.");
            }
            break;
        case "teleport": {
            if (it.blessed) {
                const candidates: Pos[] = [];
                for (let dy = -2; dy <= 2; dy++) {
                    for (let dx = -2; dx <= 2; dx++) {
                        const x = level.stairs.x + dx;
                        const y = level.stairs.y + dy;
                        if (inBounds(x, y) && walkable(level.tiles[idx(x, y)] as Tile)) {
                            if (
                                !level.monsters.some((m) => m.x === x && m.y === y) &&
                                !state.heroes.some((h) => h !== hero && h.x === x && h.y === y)
                            ) {
                                candidates.push({ x, y });
                            }
                        }
                    }
                }
                const p = rng.pick(candidates) ?? level.stairs;
                hero.x = p.x;
                hero.y = p.y;
                say(state, "✨ 축복받은 공간 이동의 힘으로 계단 근처의 안전한 장소로 이동했습니다.");
            } else {
                const p = freeSpot(level, rng, [level.stairs, ...state.heroes.filter((h) => h !== hero)]);
                hero.x = p.x;
                hero.y = p.y;
                say(state, "몸이 홱 당겨졌다.");
            }
            break;
        }
        case "identify":
            for (const p of hero.pack) {
                const k = `${p.kind}:${p.type}`;
                state.known[k] = true;
                state.itemCodex[k] = true;
                p.plusKnown = true;
            }
            if (it.blessed) {
                let doorsOpened = 0;
                for (let i = 0; i < level.tiles.length; i++) {
                    if (level.tiles[i] === T.SECRET) {
                        level.tiles[i] = T.DOOR;
                        doorsOpened++;
                    }
                }
                computeFov(level, state.heroes);
                say(state, `✨ 축복의 혜안으로 배낭의 모든 물건을 감정하고 미궁의 비밀문(${doorsOpened}개)이 모두 드러났습니다!`);
            } else {
                say(state, "배낭 속의 것들이 무엇인지 알겠다.");
            }
            break;
        case "remove curse": {
            const freed = hero.pack.filter((p) => p.cursed);
            for (const p of freed) {
                p.cursed = false;
                p.curseKnown = false;
            }
            if (it.blessed) {
                const wep = equippedWeapon(hero);
                const arm = equippedArmor(hero);
                if (wep) wep.blessed = true;
                if (arm) arm.blessed = true;
                say(state, "✨ 성스러운 축복의 기운이 온몸을 감싸며 착용한 무기와 갑옷이 축복받았습니다!");
            } else {
                say(state, freed.length ? "몸에 붙었던 것이 헐거워졌다." : "누군가 지켜보는 듯하다.");
            }
            break;
        }
        case "aggravate monsters":
            for (const m of level.monsters) m.awake = true;
            say(state, "어디선가 일제히 깨어나는 소리가 났다.");
            break;
        case "sleep":
            if (it.blessed) {
                for (const m of level.monsters) {
                    m.awake = false;
                }
                say(state, "✨ 축복의 자장가가 울려 퍼지며 이 층의 모든 괴물이 깊은 잠에 빠졌습니다!");
            } else {
                hero.asleep += rng.between(4, 9);
                say(state, "눈꺼풀이 감긴다…");
            }
            break;
    }
    return true;
}

function study(state: GameState, hero: Hero, letter: string, rng: Rng): boolean {
    const book = packItem(hero, letter);
    if (!book || book.kind !== "spellbook" || !SPELLBOOKS[book.type] || book.type === "blank") return false;
    if (hero.blind > 0) { say(state, "앞이 안 보여 마법책을 읽을 수 없다."); return false; }
    if ((book.studyCount ?? 0) >= 3) { say(state, "이 책에서 더 배울 수 없다."); return false; }
    const def = SPELLBOOKS[book.type];
    const threshold = hero.intelligence + 4 + Math.floor(hero.level / 2) - 2 * def.level;
    if (rng.between(1, 20) > threshold) {
        hero.confused = Math.max(hero.confused, rng.between(2, 5));
        say(state, `${def.name} 마법책을 이해하지 못해 혼란에 빠졌다.`);
        return true;
    }
    book.studyCount = (book.studyCount ?? 0) + 1;
    hero.spells[book.type] = state.turn + 20_000;
    state.itemCodex[`spellbook:${book.type}`] = true;
    state.itemUsage[`spellbook:${book.type}`] = (state.itemUsage[`spellbook:${book.type}`] ?? 0) + 1;
    say(state, `${def.name} 주문을 익혔다 (기억 20,000턴).`);
    return true;
}

function writeWithMarker(state: GameState, hero: Hero, markerLetter: string, paperLetter: string, kind: "scroll" | "spellbook", type: string, rng: Rng): boolean {
    const marker = packItem(hero, markerLetter);
    const paper = packItem(hero, paperLetter);
    const table = kind === "scroll" ? SCROLLS : SPELLBOOKS;
    if (!marker || marker.kind !== "tool" || marker.type !== "magic marker" || !paper || paper.kind !== kind || paper.type !== "blank" || !table[type] || type === "blank") return false;
    if (kind === "spellbook" && hero.blind > 0) { say(state, "앞이 보이지 않아 마법책을 쓸 수 없다."); return false; }
    const [minimumCost, lastCost] = markerInkRange(kind, type);
    const ink = marker.charges ?? 0;
    if (ink < minimumCost) { say(state, "마법 표식기가 너무 말라 쓸 수 없다."); return true; }
    const cost = rng.between(minimumCost, lastCost);
    if (ink < cost) {
        marker.charges = 0;
        if (kind === "scroll") hero.pack = hero.pack.filter((item) => item.id !== paper.id);
        say(state, kind === "scroll" ? "표식기의 잉크가 마르는 바람에 주문서가 쓸모없이 사라졌다." : "표식기의 잉크가 말랐다. 마법책의 글씨는 흐려져 빈 책으로 남았다.");
        return true;
    }
    marker.charges = ink - cost;
    paper.type = type;
    const blessing = (marker.blessed ? 1 : marker.cursed ? -1 : 0) + (paper.blessed ? 1 : paper.cursed ? -1 : 0);
    paper.blessed = blessing > 0;
    paper.cursed = blessing < 0;
    state.known[`${kind}:${type}`] = true;
    state.itemCodex[`${kind}:${type}`] = true;
    say(state, `${kind === "scroll" ? SCROLLS[type].name + " 주문서" : SPELLBOOKS[type].name + " 마법책"}를 썼다 (잉크 ${cost}).`);
    return true;
}

export function spellCastingChance(hero: Hero, spell: string): number {
    const def = SPELLBOOKS[spell];
    if (!def) return 0;
    const role = ROLE_GROWTH[hero.origin ?? "knight"];
    const caster = hero[role.spellStat];
    let chance = Math.floor(11 * caster / 2);
    const difficulty = (def.level - 1) * 4 - (Math.floor(hero.level / 3) + 1);
    if (difficulty > 0) chance -= Math.floor(Math.sqrt(900 * difficulty + 2000));
    else chance += Math.min(20, Math.floor(15 * -difficulty / def.level));
    chance = Math.max(0, Math.min(120, chance));
    let casterPenalty = role.spellBase;
    if (spell === "healing") casterPenalty += role.healPenalty;
    if (spell === role.specialty) casterPenalty += role.specialtyBonus;
    const armor = hero.pack.find((item) => item.id === hero.armorId);
    if (armor && armor.type !== "leather") casterPenalty += role.armorPenalty;
    return Math.max(0, Math.min(100, Math.floor(chance * (20 - casterPenalty) / 15 - casterPenalty)));
}

function cast(state: GameState, hero: Hero, spell: string, rng: Rng): boolean {
    const def = SPELLBOOKS[spell];
    if (!def || (hero.spells[spell] ?? 0) <= state.turn) { say(state, "외운 주문이 아니다."); return false; }
    if (hero.power < def.cost) { say(state, `마력이 모자라다 (${hero.power}/${def.cost}).`); return false; }
    if (spell === "healing" && hero.hp >= hero.maxHp) { say(state, "이미 체력이 가득하다."); return false; }
    hero.food = Math.max(0, hero.food - 2 * def.level);
    if (rng.rnd(100) >= spellCastingChance(hero, spell)) {
        hero.power -= Math.floor(def.cost / 2);
        say(state, `${def.name} 주문 시전에 실패했다.`);
        return true;
    }
    hero.power -= def.cost;
    if (spell === "healing") hero.hp = Math.min(hero.maxHp, hero.hp + rng.roll(1, 8) + Math.floor(hero.level / 3));
    else if (spell === "detect monsters") hero.detect = Math.max(hero.detect, 30);
    else if (spell === "magic mapping") revealAll(state.level);
    say(state, `${def.name} 주문을 시전했다.`);
    return true;
}

function eat(state: GameState, hero: Hero, letter: string, rng: Rng): boolean {
    const it = packItem(hero, letter);
    if (!it || it.kind !== "food") {
        say(state, "먹을 수 있는 것이 아니다.");
        return false;
    }
    const corpse = it.corpseOf;
    const age = corpse ? Math.max(0, state.turn - (it.corpseTurn ?? state.turn)) : 0;
    const rotten = !!corpse && !it.corpseTinned && age > 200;
    const nutrition = corpse
        ? Math.max(100, Math.min(800, 100 + Math.max(1, it.corpseValue ?? 1) * 40))
        : rng.between(900, 1300);
    takeFromPack(hero, it);
    const key = `food:${it.type}`;
    state.known[key] = true;
    state.itemCodex[key] = true;
    state.itemUsage[key] = (state.itemUsage[key] ?? 0) + 1;
    hero.food = Math.min(2000, Math.max(hero.food, 0) + (rotten ? Math.max(100, Math.floor(nutrition / 3)) : nutrition));
    if (corpse) {
        say(state, `${corpseName(corpse)} 시체를 먹었다. 허기가 ${rotten ? "조금" : "크게"} 가셨다${rotten ? " — 오래되어 상했다." : "."}`);
        // 시체의 종명은 저장된 한국어 원문이다(`inKorean`).
        const cannibal = (hero.race === "orc" && corpse === "오크") // i18n-ignore
            || (hero.race === "human" && corpse === "사람") // i18n-ignore
            || (hero.race === "elf" && corpse === "엘프") // i18n-ignore
            || (hero.race === "dwarf" && corpse === "드워프") // i18n-ignore
            || (hero.race === "gnome" && corpse === "노움"); // i18n-ignore
        if (cannibal) {
            const oldLuck = hero.luck;
            hero.luck = Math.max(-13, hero.luck - 2);
            say(state, `같은 종족의 시체를 먹었다. 식인으로 행운이 ${oldLuck - hero.luck} 감소했다 (현재 ${hero.luck}).`);
        }
        // 독을 가진 뱀·전갈 고기는 원작처럼 위험한 음식으로 취급한다.
        if (!it.corpseTinned && /방울뱀|뱀|전갈|용/.test(corpse)) {
            if (resistsPoison(hero)) {
                say(state, "독사 시체의 독이 몸에 듣지 않는다.");
            } else {
                const damage = rng.between(1, 6);
                hero.hp -= damage;
                if (hero.str > 3) hero.str -= 1;
                say(state, `독이 퍼진다! 체력 ${damage} 피해, 힘이 1 줄었다.`);
                if (hero.hp > 0 && rng.rnd(3) === 0) {
                    hero.poisonResistant = true;
                    say(state, "몸이 독에 적응했다. 이제 독 피해와 힘 감소를 막는다.");
                }
            }
        } else if (rotten && rng.rnd(2) === 1) {
            const damage = rng.between(1, 4);
            hero.hp -= damage;
            say(state, `상한 시체에 탈이 났다. 체력 ${damage} 피해.`);
        }
        if (corpse === "망령" && hero.hp > 0 && hero.level - 1 < EXP_LEVELS.length) { // i18n-ignore
            const nextLevel = hero.level + 1;
            gainExp(hero, Math.max(0, EXP_LEVELS[hero.level - 1] - hero.exp), rng);
            if (hero.level >= nextLevel) say(state, `망령의 생기를 흡수해 레벨 ${hero.level}이 되었다!`);
        }
        if (corpse === "용" && hero.hp > 0 && !resistsFire(hero)) { // i18n-ignore
            hero.fireResistant = true;
            say(state, "용의 마력이 몸에 깃들었다. 이제 화염 피해를 막는다.");
        }
        if (corpse === "예티" && hero.hp > 0 && !hero.coldResistant && rng.rnd(3) === 0) { // i18n-ignore
            hero.coldResistant = true;
            say(state, "예티의 마력이 몸에 깃들었다. 이제 냉기 공격에 저항한다.");
        }
    } else {
        say(state, "배가 든든하다.");
    }
    return true;
}

function tinCorpse(state: GameState, hero: Hero, kitLetter: string, corpseLetter: string): boolean {
    const kit = packItem(hero, kitLetter);
    const corpse = packItem(hero, corpseLetter);
    if (!kit || kit.kind !== "tool" || kit.type !== "tinning kit" || !corpse?.corpseOf || corpse.kind !== "food") {
        say(state, "통조림 도구와 시체가 필요하다.");
        return false;
    }
    if (kit.id === corpse.id || (kit.charges ?? 0) < 1 || corpse.corpseTinned) {
        say(state, corpse.corpseTinned ? "이미 통조림으로 보존된 시체다." : "통조림 도구의 충전이 없다.");
        return false;
    }
    if (corpse.count > 1) {
        const preserved: Item = { ...corpse, id: state.nextItemId++, count: 1, corpseTinned: true };
        corpse.count -= 1;
        if (!addToPack(hero, preserved)) {
            corpse.count += 1;
            say(state, "통조림을 넣을 배낭 자리가 없다.");
            return false;
        }
    } else corpse.corpseTinned = true;
    kit.charges = (kit.charges ?? 0) - 1;
    state.itemUsage["tool:tinning kit"] = (state.itemUsage["tool:tinning kit"] ?? 0) + 1;
    state.itemCodex["tool:tinning kit"] = true;
    state.known["tool:tinning kit"] = true;
    say(state, `${corpseName(corpse.corpseOf)} 시체 한 구를 통조림으로 보존했다. 상하거나 독이 퍼지지 않는다.`);
    return true;
}

function revealCurse(state: GameState, it: Item): boolean {
    if (!it.cursed) return false;
    it.curseKnown = true;
    return true;
}

function wield(state: GameState, hero: Hero, letter: string): boolean {
    const it = packItem(hero, letter);
    if (!it || (it.kind !== "weapon" && it.kind !== "wand")) {
        say(state, "쥘 수 있는 것이 아니다.");
        return false;
    }
    if (it.kind === "wand") {
        const current = equippedWeapon(hero);
        if (current?.cursed) {
            current.curseKnown = true;
            say(state, `${describe(current, state.known, state.appearance)}이(가) 손에서 떨어지지 않는다!`);
            return false;
        }
        if (hero.weaponId === it.id) {
            hero.weaponId = null;
            say(state, `${describe(it, state.known, state.appearance)} 장착을 해제했다.`);
            return true;
        }
        hero.weaponId = it.id;
        hero.offWeaponId = null;
        state.known[`wand:${it.type}`] = true;
        state.itemCodex[`wand:${it.type}`] = true;
        say(state, `${describe(it, state.known, state.appearance)}을(를) 주손에 쥐었다.`);
        if (revealCurse(state, it)) say(state, "손에 착 달라붙는다. 저주받았다!");
        return true;
    }
    if (WEAPONS[it.type]?.launcher === "bow") {
        const currentAmmo = hero.pack.find((p) => p.id === hero.ammoId);
        if (currentAmmo?.cursed) {
            currentAmmo.curseKnown = true;
            say(state, `${describe(currentAmmo, state.known, state.appearance)}을(를) 화살통에서 뺄 수 없다!`);
            return false;
        }
        if (hero.ammoId === it.id) {
            hero.ammoId = null;
            say(state, `${describe(it, state.known, state.appearance)}을(를) 화살통에서 뺐다.`);
            return true;
        }
        hero.ammoId = it.id;
        state.known[`weapon:${it.type}`] = true;
        state.itemCodex[`weapon:${it.type}`] = true;
        say(state, `${describe(it, state.known, state.appearance)}을(를) 화살통에 장착했다.`);
        if (revealCurse(state, it)) say(state, "화살통에 착 달라붙는다. 저주받았다!");
        return true;
    }
    if (!canWieldWeapon(hero, it) && hero.weaponId !== it.id) {
        const only = WEAPONS[it.type]?.origin;
        say(state, `${describe(it, state.known, state.appearance)}은(는) ${only ? ORIGINS[only].name : "다른 직업"}만 다룰 수 있다.`);
        return false;
    }
    const cur = equippedWeapon(hero);
    if (cur && cur.cursed) {
        cur.curseKnown = true;
        say(state, `${describe(cur, state.known, state.appearance)}이(가) 손에서 떨어지지 않는다!`);
        return false;
    }
    if (hero.weaponId === it.id) {
        hero.weaponId = null;
        if (hero.offWeaponId !== null) {
            const off = offHandWeapon(hero);
            hero.offWeaponId = null;
            if (off) say(state, `${describe(off, state.known, state.appearance)}을(를) 보조손에서 내렸다.`);
        }
        say(state, `${describe(it, state.known, state.appearance)}을(를) 손에서 뺐다.`);
        return true;
    }
    hero.weaponId = it.id;
    it.plusKnown = true;
    const off = offHandWeapon(hero);
    if (off && !canOffHand(hero, off)) {
        hero.offWeaponId = null;
        say(state, `${describe(off, state.known, state.appearance)}을(를) 보조손에서 내렸다.`);
    }
    const key = `weapon:${it.type}`;
    state.known[key] = true;
    state.itemCodex[key] = true;
    say(state, `${describe(it, state.known, state.appearance)}을(를) 쥐었다.${withPower(it, state)}`);
    if (revealCurse(state, it)) say(state, "손에 착 달라붙는다. 저주받았다!");
    return true;
}

function offHand(state: GameState, hero: Hero, letter: string): boolean {
    const it = packItem(hero, letter);
    if (!it) {
        say(state, "그런 것이 없다.");
        return false;
    }
    if (hero.offWeaponId === it.id) {
        if (it.cursed) {
            it.curseKnown = true;
            say(state, `${describe(it, state.known, state.appearance)}이(가) 손에서 떨어지지 않는다!`);
            return false;
        }
        hero.offWeaponId = null;
        say(state, `${describe(it, state.known, state.appearance)}을(를) 보조손에서 내렸다.`);
        return true;
    }
    if (!canOffHand(hero, it)) {
        say(state, "보조손에 쥘 수 있는 것이 아니다.");
        return false;
    }
    hero.offWeaponId = it.id;
    const key = `weapon:${it.type}`;
    state.known[key] = true;
    state.itemCodex[key] = true;
    say(state, `${describe(it, state.known, state.appearance)}을(를) 보조손에 쥐었다.${withPower(it, state)}`);
    if (revealCurse(state, it)) say(state, "손에 착 달라붙는다. 저주받았다!");
    return true;
}

function wear(state: GameState, hero: Hero, letter: string): boolean {
    const cur = equippedArmor(hero);
    if (cur && cur.cursed) {
        cur.curseKnown = true;
        say(state, `${describe(cur, state.known, state.appearance)}이(가) 벗겨지지 않는다!`);
        return false;
    }
    const it = packItem(hero, letter);
    if (!it || it.kind !== "armor") {
        say(state, "입을 수 있는 것이 아니다.");
        return false;
    }
    if (hero.armorId === it.id) {
        hero.armorId = null;
        say(state, `${describe(it, state.known, state.appearance)}을(를) 벗었다.`);
        return true;
    }
    hero.armorId = it.id;
    it.plusKnown = true;
    const key = `armor:${it.type}`;
    state.known[key] = true;
    state.itemCodex[key] = true;
    say(state, `${describe(it, state.known, state.appearance)}을(를) 입었다.${withPower(it, state)}`);
    if (revealCurse(state, it)) say(state, "몸에 달라붙는다. 저주받았다!");
    return true;
}

function putOn(state: GameState, hero: Hero, letter: string): boolean {
    const it = packItem(hero, letter);
    if (!it || (it.kind !== "ring" && !(it.kind === "amulet" && it.type !== "amulet"))) {
        say(state, "낄 수 있는 것이 아니다.");
        return false;
    }
    if (it.kind === "amulet") {
        if (hero.wornAmuletId === it.id) {
            say(state, "이미 목에 걸고 있다.");
            return false;
        }
        const current = wornAmulet(hero);
        if (current?.cursed) {
            current.curseKnown = true;
            say(state, `${describe(current, state.known, state.appearance)}이(가) 목에서 빠지지 않는다!`);
            return false;
        }
        if (current) {
            say(state, "이미 목걸이를 걸고 있다. 먼저 빼야 한다.");
            return false;
        }
        hero.wornAmuletId = it.id;
        const key = `amulet:${it.type}`;
        state.known[key] = true;
        state.itemCodex[key] = true;
        say(state, `${describe(it, state.known, state.appearance)}을(를) 목에 걸었다.${withPower(it, state)}`);
        if (revealCurse(state, it)) say(state, "목에 착 달라붙는다. 저주받았다!");
        if (it.type === "amulet of restful sleep") hero.asleep = Math.max(hero.asleep, 8);
        if (it.type === "amulet of change") say(state, "목걸이의 힘이 외모를 바꾸었다.");
        return true;
    }
    if (it.id === hero.leftRingId || it.id === hero.rightRingId) {
        say(state, "이미 끼고 있다.");
        return false;
    }
    const hand = hero.leftRingId === null ? "left" : hero.rightRingId === null ? "right" : null;
    if (!hand) {
        say(state, "양손에 이미 반지를 꼈다. 하나를 빼야 한다.");
        return false;
    }
    if (hand === "left") hero.leftRingId = it.id;
    else hero.rightRingId = it.id;
    const key = `ring:${it.type}`;
    state.known[key] = true;
    state.itemCodex[key] = true;
    say(state, `${describe(it, state.known, state.appearance)}을(를) 꼈다.${withPower(it, state)}`);
    if (revealCurse(state, it)) say(state, "손가락에서 빠지지 않는다. 저주받았다!");
    else if (it.type === "slow digestion") {
        say(state, "배가 늦게 고파진다.");
    }
    return true;
}

function removeRing(state: GameState, hero: Hero, letter: string): boolean {
    const it = packItem(hero, letter);
    if (!it || (it.kind !== "ring" && !(it.kind === "amulet" && it.type !== "amulet"))) return false;
    if (it.kind === "amulet") {
        if (it.id !== hero.wornAmuletId) {
            say(state, "목에 걸고 있지 않다.");
            return false;
        }
        if (it.cursed) {
            it.curseKnown = true;
            say(state, "목걸이가 목에서 빠지지 않는다!");
            return false;
        }
        hero.wornAmuletId = null;
        say(state, `${describe(it, state.known, state.appearance)}을(를) 뺐다.`);
        return true;
    }
    if (it.id !== hero.leftRingId && it.id !== hero.rightRingId) {
        say(state, "끼고 있지 않다.");
        return false;
    }
    if (it.cursed) {
        it.curseKnown = true;
        say(state, "반지가 손가락에서 빠지지 않는다!");
        return false;
    }
    if (hero.leftRingId === it.id) hero.leftRingId = null;
    else hero.rightRingId = null;
    say(state, `${describe(it, state.known, state.appearance)}을(를) 뺐다.`);
    return true;
}

export const TRANSMUTE_SWALLOW_CHANCE = 30;
const TRANSMUTE_SWALLOW_STEP = 20;

/** 제단은 쓸수록 더 많은 것을 요구한다 — 세 번의 위험은 30% · 50% · 70%다. */
export function transmuteSwallowChance(usesRemaining: number): number {
    const used = TRANSMUTE_ALTAR_USES - Math.max(1, Math.min(TRANSMUTE_ALTAR_USES, usesRemaining));
    return TRANSMUTE_SWALLOW_CHANCE + used * TRANSMUTE_SWALLOW_STEP;
}

export function transmuteCategory(it: Item): ItemRollCategory | null {
    switch (it.kind) {
        case "potion":
        case "armor":
        case "ring":
        case "wand":
            return it.kind;
        case "weapon": {
            const def = WEAPONS[it.type];
            if (def?.ammunition) {
                if (it.type === "dart") return "darts";
                if (def.launcher === "bow") return "arrows";
                if (def.launcher === "crossbow") return "bolts";
            }
            return "weapon";
        }
        case "scroll":
            return ENCHANT_SCROLLS.includes(it.type) ? "enchant" : "scroll";
        case "spellbook":
            return "spellbook";
        default:
            return null;
    }
}

function offerAtAltar(state: GameState, hero: Hero, it: Item, rng: Rng): boolean {
    const altar = state.level.transmuteAltar;
    if (!altar || altar.x !== hero.x || altar.y !== hero.y || altar.uses <= 0) return false;
    if (it.corpseTinned) return false;
    if (it.kind === "potion" && it.type === "water") return false;
    if (it.kind === "food" && it.corpseOf && !it.corpseTinned && !it.unpaid) {
        const corpseName = describe(it, state.known, state.appearance);
        if (state.turn - (it.corpseTurn ?? state.turn) > 50) {
            say(state, `${corpseName}은(는) 너무 오래되어 제물이 되지 못한다.`);
            return true;
        }
        if (hero.alignment !== altar.alignment) {
            hero.deityAnger = Math.min(3, hero.deityAnger + 1);
            altar.uses -= 1;
            say(state, `${corpseName}을(를) 다른 정렬의 제단에 바쳤다. 제단이 거부했고 신의 분노가 ${hero.deityAnger}/3이 되었다.`);
        } else {
            const timeout = hero.prayerTimeout;
            const offering = Math.min(300, 100 + Math.max(1, it.corpseValue ?? 1) * 10);
            hero.prayerTimeout = Math.max(0, timeout - offering);
            const afterTurnTimeout = Math.max(0, hero.prayerTimeout - 1);
            hero.deityAnger = Math.max(0, hero.deityAnger - 1);
            const gainedLuck = (timeout === 0 || afterTurnTimeout === 0) && hero.deityAnger === 0 && hero.luck < 13;
            if (gainedLuck) hero.luck += 1;
            altar.uses -= 1;
            say(state, `${corpseName}을(를) 같은 정렬의 신에게 바쳤다. 기도 대기 시간이 ${timeout} → ${afterTurnTimeout}턴으로 줄었다 · 신의 분노 ${hero.deityAnger}/3${gainedLuck ? ` · 행운 ${hero.luck > 0 ? "+" : ""}${hero.luck}` : ""}.`);
        }
        if (altar.uses === 0) say(state, "제단의 불빛이 꺼졌다.");
        return true;
    }
    if (it.kind === "food" && !it.unpaid) {
        const name = describe(it, state.known, state.appearance);
        if (hero.alignment !== altar.alignment) {
            hero.deityAnger = Math.min(3, hero.deityAnger + 1);
            altar.uses -= 1;
            say(state, `${name}을(를) 다른 정렬의 제단에 바쳤다. 제단이 거부했고 신의 분노가 ${hero.deityAnger}/3이 되었다.`);
            if (altar.uses === 0) say(state, "제단의 불빛이 꺼졌다.");
            return true;
        }
        const timeout = hero.prayerTimeout;
        hero.prayerTimeout = Math.max(0, timeout - 100);
        const afterTurnTimeout = Math.max(0, hero.prayerTimeout - 1);
        hero.deityAnger = Math.max(0, hero.deityAnger - 1);
        const gainedLuck = (timeout === 0 || afterTurnTimeout === 0) && hero.deityAnger === 0 && hero.luck < 13;
        if (gainedLuck) hero.luck += 1;
        altar.uses -= 1;
        const timeoutText = timeout > 0 ? `기도 대기 시간이 ${timeout} → ${afterTurnTimeout}턴으로 줄었다` : "기도할 수 있는 상태다";
        say(state, `${name}을(를) 같은 정렬의 신에게 바쳤다. ${timeoutText} · 신의 분노 ${hero.deityAnger}/3${gainedLuck ? ` · 행운 ${hero.luck > 0 ? "+" : ""}${hero.luck}` : ""}.`);
        if (altar.uses === 0) say(state, "제단의 불빛이 꺼졌다.");
        return true;
    }
    const cat = it.unpaid ? null : transmuteCategory(it);
    if (!cat) return false;
    const name = describe(it, state.known, state.appearance);
    const swallowChance = transmuteSwallowChance(altar.uses);
    altar.uses -= 1;
    if (rng.rnd(100) < swallowChance) {
        say(state, `${name}을(를) 제단에 올렸다 — 제단이 삼켰다.`);
    } else {
        const made = randomItem(state.level.depth, state.nextItemId++, altar.x, altar.y, rng, cat);
        state.level.items.push(made);
        say(state, `${name}을(를) 제단에 올렸다 — 빛이 걷히자 ${describe(made, state.known, state.appearance)}이(가) 놓여 있다.`);
    }
    if (altar.uses === 0) say(state, "제단의 불빛이 꺼졌다.");
    return true;
}

function drop(state: GameState, hero: Hero, letter: string, rng: Rng, requestedCount = 1): boolean {
    const { level } = state;
    const it = packItem(hero, letter);
    if (!it) return false;
    if (it.cursed && isWorn(hero, it)) {
        it.curseKnown = true;
        say(state, "몸에서 떨어지지 않는다!");
        return false;
    }
    if (itemAt(level, hero.x, hero.y)) {
        say(state, "발밑에 이미 뭔가 있다.");
        return false;
    }
    const offeringFood = requestedCount <= 1 && level.transmuteAltar?.x === hero.x && level.transmuteAltar.y === hero.y && it.kind === "food" && !it.unpaid;
    const altarWater = requestedCount <= 1 && level.transmuteAltar?.x === hero.x && level.transmuteAltar.y === hero.y && it.kind === "potion" && it.type === "water" && !it.unpaid;
    const count = offeringFood || altarWater
        ? 1
        : Math.max(1, Math.min(it.count, Math.trunc(requestedCount) || 1));
    const dropped = count < it.count
        ? { ...it, id: state.nextItemId++, count, letter: undefined }
        : it;
    takeFromPack(hero, it, count);
    dropped.x = hero.x;
    dropped.y = hero.y;
    if (requestedCount <= 1 && offerAtAltar(state, hero, dropped, rng)) return true;
    level.items.push(dropped);
    const name = describe(dropped, state.known, state.appearance);
    if (dropped.unpaid) {
        delete dropped.unpaid;
        say(state, `${name}을(를) 도로 내려놓았다 — 외상에서 뺐다.`);
    } else if (inShop(level, hero.x, hero.y) && shopkeeperOf(level) && !level.shop!.angry) {
        dropped.noCharge = true;
        say(state, `${name}을(를) 내려놓았다 — 팔려면 「판다」.`);
    } else {
        delete dropped.noCharge;
        say(state, `${name}을(를) 내려놓았다.`);
    }
    return true;
}

function give(state: GameState, hero: Hero, letter: string): boolean {
    const mate = state.heroes.find((h) => h !== hero && h.hp > 0);
    if (!mate) {
        say(state, "건넬 동료가 없다.");
        return false;
    }
    if (Math.max(Math.abs(mate.x - hero.x), Math.abs(mate.y - hero.y)) > 1) {
        say(state, "동료가 곁에 없다 — 옆 칸에 서야 건넨다.");
        return false;
    }
    const it = packItem(hero, letter);
    if (!it) return false;
    if (it.cursed && isWorn(hero, it)) {
        it.curseKnown = true;
        say(state, "몸에서 떨어지지 않는다!");
        return false;
    }
    takeFromPack(hero, it, it.count);
    if (!addToPack(mate, it)) {
        // 못 받으면 **없던 일로 한다** — 돌려놓지 않으면 물건이 사라진다.
        addToPack(hero, it);
        say(state, "동료의 배낭이 꽉 찼다.");
        return false;
    }
    say(state, `${describe(it, state.known, state.appearance)}을(를) 동료에게 건넸다.`);
    return true;
}

/**
 * 무기·갑옷은 강화 주문서로, 지팡이는 충전 주문서로 모루에서 되뽑는다. 그 물건은 사라진다.
 *
 * ── 왜 이것이 있나 ──────────────────────────────────────────────────
 * 강화는 **못 되돌린다.** 4층에서 주운 장검에 주문서 다섯 장을 부어 `+5` 를 만들고 나면,
 * 16층에서 목마른 자의 검이 떨어져도 그 다섯 장이 낡은 칼에 갇혀 있다. 그러면 **좋은
 * 물건을 줍는 것이 반갑지 않은** 기묘한 자리가 생긴다. 모루가 그 자리를 연다 — 값은
 * 그 물건 자체이고, 되뽑은 주문서로 새것을 올린다.
 *
 * **다 돌아오지는 않는다**(`meltRoll`). 강화 한 칸마다 따로 굴려 `MELT_RETURN` 만큼만
 * 돌아온다 — 다 돌려주면 **옮겨 심기가 공짜**가 되어 「지금 이 칼에 넣을까, 더 좋은 것을
 * 주울 때까지 아낄까」가 결정이 아니게 된다. 쇠붙이 몫 한 장은 반드시 나온다.
 *
 * 나올 것이 없으면(화살 한 대 같은 것) **주문서도 턴도 안 쓴다**(못 박은 규칙 3).
 *
 * **저주받은 것을 쥐거나 입고 있으면 못 녹인다** — 벗지도 못하는 물건을 모루에 올릴 수는
 * 없다. 배낭에 든 것은 녹일 수 있다(몸에 붙은 것이 아니므로).
 *
 * **그 물건을 먼저 빼고 주문서를 넣는다.** 순서가 반대면 배낭이 꽉 찼을 때 자리가 없어
 * 실패하는데, 정작 자리를 비우는 것은 그 물건이다.
 */
function melt(state: GameState, hero: Hero, letter: string, rng: Rng): boolean {
    const { level } = state;
    if (!level.anvil || level.anvil.x !== hero.x || level.anvil.y !== hero.y) {
        say(state, "여기에는 모루가 없다.");
        return false;
    }
    const it = packItem(hero, letter);
    if (!it || (it.kind !== "weapon" && it.kind !== "armor" && it.kind !== "wand")) {
        say(state, "모루에 올릴 것이 아니다.");
        return false;
    }
    if (it.cursed && isWorn(hero, it)) {
        it.curseKnown = true;
        say(state, "몸에서 떨어지지 않는다!");
        return false;
    }
    if (it.kind === "wand") {
        const name = describe(it, state.known, state.appearance);
        takeFromPack(hero, it, 1);
        const made = makeItem("scroll", "recharge wand", state.nextItemId++, -1, -1);
        const inPack = addToPack(hero, made);
        const scrKey = "scroll:recharge wand";
        state.known[scrKey] = true;
        state.itemCodex[scrKey] = true;
        say(state, `${name}을(를) 모루에 올렸다. 마력이 굳어 충전 주문서가 되었다.`);
        if (inPack) say(state, `지팡이 충전 주문서를 얻었다 — 다른 지팡이에 ${WAND_RECHARGE}회를 더한다.`);
        else {
            made.x = hero.x;
            made.y = hero.y;
            level.items.push(made);
            say(state, "배낭이 꽉 차 충전 주문서가 발밑에 떨어졌다.");
        }
        return true;
    }
    const { sure, risky } = meltYield(it);
    if (sure + risky <= 0) {
        say(state, "뽑아낼 것이 없다 — 벼린 쇠가 아니다.");
        return false;
    }

    const name = describe(it, state.known, state.appearance);
    const kind = it.kind;
    const got = meltRoll(it, rng);
    takeFromPack(hero, it, 1);
    const type = kind === "armor" ? "enchant armor" : "enchant weapon";
    const label = kind === "armor" ? "갑옷 강화 주문서" : "무기 강화 주문서";
    say(state, `${name}을(를) 모루에 올렸다. 쇳물이 되어 흘러내린다.`);
    if (risky > 0) {
        say(state, `${DETAIL}되뽑기 강화 ${risky}칸 × ${Math.round(MELT_RETURN * 100)}%  → ${got - sure}칸 회수`);
    }
    if (got <= 0) {
        say(state, `${label}가 한 장도 안 남았다.`);
        return true;
    }
    const made = makeItem("scroll", type, state.nextItemId++, -1, -1, got);
    const inPack = addToPack(hero, made);
    const scrKey = `scroll:${type}`;
    state.known[scrKey] = true;
    state.itemCodex[scrKey] = true;
    say(state, inPack ? `${label} ${got}장을 되뽑았다.` : `배낭이 꽉 차서 ${got}장이 발밑에 떨어졌다.`);
    if (!inPack) {
        made.x = hero.x;
        made.y = hero.y;
        level.items.push(made);
    }
    return true;
}

/**
 * 모루 칸 위에 서 있나 — **캠프에서만 되는 일은 전부 여기를 지난다.**
 *
 * 화면도 같은 값을 읽어 단추를 접지만(`Desk.onAnvil`), 자물쇠는 둘이다 — 눌러도 엔진이
 * 한 번 더 막는다.
 */
function atCamp(state: GameState, hero: Hero): boolean {
    const { anvil } = state.level;
    return !!anvil && anvil.x === hero.x && anvil.y === hero.y;
}

/**
 * 배낭의 물건 하나를 **캠프 상자에 맡긴다.**
 *
 * 이 게임에서 **판을 넘어 남는 넷째 것**이다(앞의 셋은 도감·수법·지난 판). 죽어도 안 비고,
 * 다음 판의 모루에 걸어가면 그대로 있다.
 *
 * ── 지키는 것 ────────────────────────────────────────────────────────────────
 *
 * 1. **캠프에서만.** 아무 데서나 되면 상자가 아니라 배낭 한 칸이 더 생기는 것이다.
 * 2. **증표는 못 맡긴다**(`isStashable`). 맡겨 두고 다음 판에 꺼내면 26층을 안 내려가고
 *    이긴다 — 이기는 조건이 통째로 사라진다.
 * 3. **저주받아 몸에 붙은 것은 못 맡긴다.** 모루에 올리는 것과 같은 규칙이다 — 상자가
 *    저주를 떼는 뒷문이 되면 「못 벗는다」가 저주의 유일한 대가라는 말이 거짓이 된다.
 * 4. **하나만 맡긴다.** 겹쳐 쌓인 것도 한 칸에 하나다 — 뭉텅이째 넣으면 세 칸이라는
 *    상한이 「다트 30개」로 뚫린다.
 * 5. **몸에서 먼저 내린다.** 쥐거나 입거나 낀 것은 `takeFromPack` 이 자리를 비우는데,
 *    보조손(`offWeaponId`)만 그쪽이 안 지운다 — 여기서 같이 지운다.
 */
function stash(state: GameState, hero: Hero, letter: string): boolean {
    if (!atCamp(state, hero)) {
        say(state, "여기에는 캠프가 없다.");
        return false;
    }
    const it = packItem(hero, letter);
    if (!it) return false;
    if (!isStashable(it)) {
        say(state, it.kind === "amulet" ? "증표는 손에서 떨어지지 않는다." : "맡길 것이 아니다.");
        return false;
    }
    if (hero.chest.length >= CHEST_SLOTS) {
        say(state, `상자가 꽉 찼다 — ${CHEST_SLOTS}칸뿐이다.`);
        return false;
    }
    if (it.cursed && isWorn(hero, it)) {
        it.curseKnown = true;
        say(state, "몸에서 떨어지지 않는다!");
        return false;
    }

    const name = describe(it, state.known, state.appearance);
    const ammoStack = it.kind === "weapon" && !!WEAPONS[it.type]?.stack && !!WEAPONS[it.type]?.launcher && !!WEAPONS[it.type]?.ammunition;
    const stashCount = ammoStack ? it.count : 1;
    const stored = it.count > 1
        ? { ...it, id: state.nextItemId++, count: stashCount }
        : it;
    const oldId = it.id;
    takeFromPack(hero, it, stashCount);
    if (hero.offWeaponId === oldId) hero.offWeaponId = null;
    if (hero.wandId === oldId) hero.wandId = null; // 구 저장 호환용
    delete stored.letter;
    stored.x = -1;
    stored.y = -1;
    hero.chest.push(stored);
    say(state, `${name}${ammoStack ? ` ×${stashCount} 묶음` : ""}을(를) 상자에 맡겼다. (${hero.chest.length}/${CHEST_SLOTS})`);
    return true;
}

function unstash(state: GameState, hero: Hero, slot: number): boolean {
    if (!atCamp(state, hero)) {
        say(state, "여기에는 캠프가 없다.");
        return false;
    }
    const it = hero.chest[slot];
    if (!it) return false;
    const name = describe(it, state.known, state.appearance);
    if (!addToPack(hero, it)) {
        say(state, "배낭이 꽉 찼다.");
        return false;
    }
    hero.chest.splice(slot, 1);
    say(state, `${name}을(를) 상자에서 꺼냈다.`);
    return true;
}

function useClassSkill(state: GameState, hero: Hero, rng: Rng, ingredients?: [string, string], element?: SpiritElement): boolean {
    if (hero.origin === "elementalist") return summonSpirit(state, hero, rng, element);
    if (hero.level < ADVANCE_LEVEL) {
        say(state, `레벨 ${ADVANCE_LEVEL}에 전직해야 쓸 수 있다.`);
        return false;
    }
    if (hero.classSkillDepth === state.level.depth) {
        say(state, "이 층에서는 이미 전직 기술을 썼다.");
        return false;
    }

    switch (hero.origin ?? "knight") {
        case "knight": {
            say(state, "불굴의 방벽은 체력이 절반 이하일 때 저절로 발동한다.");
            return false;
        }
        case "ranger": {
            say(state, "명사수의 눈은 활로 쏠 때마다 저절로 듣는다.");
            return false;
        }
        case "rogue": {
            const seen = state.level.monsters.filter(
                (m) => isVisible(state.level, m.x, m.y) && !m.champion,
            );
            if (seen.length === 0) {
                say(state, "연막에 숨길 평범한 괴물이 보이지 않는다.");
                return false;
            }
            for (const m of seen) {
                m.awake = false;
                m.frozenTurns = Math.max(m.frozenTurns ?? 0, 1);
                delete m.target;
            }
            say(state, `🌑 연막 — 보이는 괴물 ${seen.length}마리가 나를 놓쳤다.`);
            break;
        }
        case "alchemist": {
            if (!ingredients) {
                say(state, "축복의 기름을 만들 포션 두 개를 골라야 한다.");
                return false;
            }
            const first = packItem(hero, ingredients[0]);
            const second = packItem(hero, ingredients[1]);
            if (!first || !second || first.kind !== "potion" || second.kind !== "potion" || first.type === "blessing" || second.type === "blessing" || (first === second && first.count < 2)) {
                say(state, "일반 포션 두 개가 필요하다.");
                return false;
            }
            if (hero.pack.length >= PACK_CAPACITY && first.count === 1 && second.count === 1) {
                say(state, "배낭이 꽉 찼다.");
                return false;
            }
            takeFromPack(hero, first);
            takeFromPack(hero, second);
            const blessing = makeItem("potion", "blessing", state.nextItemId++, -1, -1);
            if (!addToPack(hero, blessing)) {
                say(state, "배낭이 꽉 찼다.");
                return false;
            }
            state.known["potion:blessing"] = true;
            state.itemCodex["potion:blessing"] = true;
            say(state, "⚗️ 포션 두 병에서 정수를 뽑아 축복의 기름을 만들었다.");
            break;
        }
        case "scholar":
            revealAll(state.level);
            hero.detect = Math.max(hero.detect, 12);
            say(state, "✦ 비전 통찰 — 층의 지형을 밝히고 괴물의 기척을 읽었다.");
            break;
    }
    hero.classSkillDepth = state.level.depth;
    return true;
}

function ray(
    level: Level,
    from: Pos,
    dx: number,
    dy: number,
    range: number,
    heroes: Hero[] = [],
): { x: number; y: number; monster?: Monster; hero?: Hero; cells: { x: number; y: number }[] } {
    let x = from.x;
    let y = from.y;
    const cells: { x: number; y: number }[] = [];
    for (let i = 0; i < range; i++) {
        const nx = x + dx;
        const ny = y + dy;
        if (!inBounds(nx, ny) || !walkable(tileAt(level, nx, ny))) break;
        x = nx;
        y = ny;
        cells.push({ x, y });
        const m = monsterAt(level, x, y);
        if (m && !m.spirit) return { x, y, monster: m, cells };
        const targetHero = heroes.find((h) => h !== from && h.hp > 0 && h.x === x && h.y === y);
        if (targetHero) return { x, y, hero: targetHero, cells };
    }
    return { x, y, cells };
}

function heroLabel(state: GameState, hero: Hero): string {
    return hero.nick ?? `${state.heroes.indexOf(hero) + 1}P`;
}

function expShares(state: GameState, m: Monster, by: Hero, total: number): [Hero, number][] {
    const shared = state.heroes.filter(
        (h) => h === by || (h.hp > 0 && monsterSees(state.level, m.x, m.y, h)),
    );
    const each = Math.floor(total / shared.length);
    const rest = total - each * shared.length;
    return shared.map((h) => [h, each + (h === by ? rest : 0)]);
}

function killMonster(state: GameState, m: Monster, rng: Rng, by: Hero) {
    state.level.monsters = state.level.monsters.filter((o) => o.id !== m.id);
    if (!m.shk && !m.spirit && !hasRelic(by, "midas_gauntlet") && shouldDropCorpse(m.def, rng)) {
        const corpse = makeItem("food", "food", state.nextItemId++, m.x, m.y);
        corpse.corpseOf = m.def.ch === "Z" || m.def.ch === "V" ? "사람" : inKorean(() => m.def.name); // i18n-ignore
        corpse.corpseTurn = state.turn - (m.def.ch === "Z" || m.def.ch === "V" ? 100 : 0);
        corpse.corpseValue = m.def.level;
        corpse.corpseWeight = m.def.corpseWeight ?? 0;
        state.level.items.push(corpse);
        if (m.def.ch === "T") say(state, "트롤 시체는 다시 살아날 수 있다. 통조림으로 보존하면 막을 수 있다.");
    }
    if (m.shk) closeShop(state, m);
    else {
        state.bestiary[m.def.ch] = (state.bestiary[m.def.ch] ?? 0) + 1;
        recordRunAchievement(state, "first-kill", "첫 몬스터를 쓰러뜨렸다");
    }
    if (by.weaponId) {
        const wep = by.pack.find((p) => p.id === by.weaponId);
        if (wep) {
            const k = `weapon:${wep.type}`;
            state.itemUsage[k] = (state.itemUsage[k] ?? 0) + 1;
        }
    }
    const expMultiplier = (m.champion ? 2 : 1) * (state.level.mutator === "frenzy" ? 2 : 1);
    const expGained = (m.rewardExp ?? m.def.exp) * expMultiplier;
    for (const [h, got] of expShares(state, m, by, expGained)) {
        const levels = gainExp(h, got, rng);
        const tag = state.heroes.length > 1 ? `${heroLabel(state, h)} ` : "";
        for (const l of levels) {
            say(state, `${tag}레벨 ${l} 이 되었다.`);
            if (l === ADVANCE_LEVEL) {
                const def = ORIGINS[h.origin ?? "knight"];
                say(state, `🎖️ ${tag}${def.advancedName}(${def.advancedTitle})로 전직했다!`);
            }
        }
        if (levels.length > 0) for (const skill of enhanceWeaponSkills(h)) say(state, `⚔ ${tag}${skill}에 도달했다.`);
    }

    if (m.champion) {
        const dropped = dropChampionLoot(state, m, rng);
        state.level.items.push(...dropped);
        say(state, `${monsterName(m)}을(를) 쓰러뜨려 희귀 전리품이 바닥에 떨어졌습니다!`);
    }
    if (m.altarGuardian) {
        const gem = makeItem("gem", rng.pick(GEMS) ?? "ruby", state.nextItemId++, m.x, m.y);
        state.level.items.push(gem);
        say(state, "제단 수호자가 보석을 남겼다.");
    }

    if (hasRelic(by, "midas_gauntlet")) {
        const midasGold = m.def.level * 15 + rng.between(10, 30);
        state.level.items.push(makeItem("gold", "gold", state.nextItemId++, m.x, m.y, midasGold));
        say(state, `미다스의 건틀릿이 몬스터의 유골을 황금(${midasGold}G)으로 바꾸었습니다!`);
    }

    if (state.bestiary[m.def.ch] === 1) {
        say(state, `${m.def.name}을(를) 처음 잡았다 — 이제 조사하면 속을 안다.`);
    }
}

function zap(state: GameState, hero: Hero, letter: string, dx: number, dy: number, rng: Rng): boolean {
    const { level } = state;
    const it = equippedWand(hero) ?? packItem(hero, letter);
    if (!it || it.kind !== "wand") {
        say(state, "쏠 수 있는 것이 아니다.");
        return false;
    }
    if (dx === 0 && dy === 0) {
        say(state, "어디를 겨눌지 정해야 한다.");
        return false;
    }
    const wandKey = `wand:${it.type}`;
    if ((it.charges ?? 0) <= 0) {
        say(state, "지팡이가 아무 반응도 없다.");
        if (state.known[wandKey]) return false;
        state.itemUsage[wandKey] = (state.itemUsage[wandKey] ?? 0) + 1;
        state.known[wandKey] = true;
        state.itemCodex[wandKey] = true;
        return true;
    }
    state.itemUsage[wandKey] = (state.itemUsage[wandKey] ?? 0) + 1;
    it.charges = (it.charges ?? 0) - 1;

    const def = WANDS[it.type];
    const name = () => describe(it, state.known, state.appearance);
    const spellDamage = (dice: string) => {
        const rolled = rng.rollDice(dice);
        return { dice, rolled, total: rolled };
    };
    const saySpellDamage = (line: string, damage: { dice: string; rolled: number; total: number }) => {
        say(state, `${DETAIL}피해 굴림: ${damage.rolled}(${damage.dice} 굴림)\n  ${damage.total}(피해)`);
        say(state, withDamage(line, damage.total));
    };

    if (it.type === "digging") {
        const cells: { x: number; y: number }[] = [];
        const broke: { x: number; y: number }[] = [];
        for (let step = 1; step <= 4; step++) {
            const nx = hero.x + dx * step;
            const ny = hero.y + dy * step;
            if (nx <= 0 || nx >= MAP_W - 1 || ny <= 0 || ny >= MAP_H - 1) break;
            cells.push({ x: nx, y: ny });
            const i = idx(nx, ny);
            const tile = level.tiles[i] as Tile;
            if (!walkable(tile)) {
                level.tiles[i] = T.CORRIDOR;
                broke.push({ x: nx, y: ny });
            }
            const m = monsterAt(level, nx, ny);
            if (m && !m.spirit) {
                const dmg = spellDamage("2d6");
                pullAggro(state, m, hero);
                m.hp -= dmg.total;
                m.awake = true;
                saySpellDamage(`${m.def.name}이(가) 무너지는 파편에 맞았다.`, dmg);
                if (m.hp <= 0) {
                    say(state, `${m.def.name}을(를) 쓰러뜨렸다.`);
                    killMonster(state, m, rng, hero);
                }
            }
        }
        zapTrail(state, hero, cells, it.type, dx, dy);
        if (state.projectile && broke.length > 0) state.projectile.dug = broke;
        computeFov(level, state.heroes);
        state.known[wandKey] = true;
        state.itemCodex[wandKey] = true;
        if (broke.length > 0) {
            say(state, `지팡이 끝에서 굉음이 일며 벽이 부서지고 새로운 길이 뚫렸다! (${broke.length}칸)`);
        } else {
            say(state, "지팡이 끝에서 강력한 파쇄 광선이 뻗어 나갔다.");
        }
        return true;
    }

    const hit = ray(level, hero, dx, dy, 12, it.type === "swapping" ? state.heroes : []);
    zapTrail(state, hero, hit.cells, def?.effect ?? it.type, dx, dy);

    if (it.type === "swapping") {
        const target = hit.monster ?? hit.hero;
        if (!target) {
            say(state, `${name()}에서 은빛 광선이 허공을 갈랐으나 아무도 맞지 않았다.`);
            return true;
        }
        const hx = hero.x;
        const hy = hero.y;
        hero.x = target.x;
        hero.y = target.y;
        target.x = hx;
        target.y = hy;
        if (hit.monster) hit.monster.awake = true;
        computeFov(level, state.heroes);
        state.known[wandKey] = true;
        state.itemCodex[wandKey] = true;
        say(state, hit.hero
            ? `공간이 뒤틀리며 ${heroLabel(state, hero)}와(과) ${heroLabel(state, hit.hero)}의 위치가 바뀌었다!`
            : `공간이 뒤틀리며 ${hit.monster?.def.name ?? "괴물"}와(과) 위치가 바뀌었다!`);
        return true;
    }

    if (it.type === "gust") {
        if (!hit.monster) {
            say(state, `${name()}에서 거센 돌풍이 뿜어져 나왔으나 허공을 갈랐다.`);
            return true;
        }
        const m = hit.monster;
        let pushed = 0;
        let collided = false;
        for (let step = 1; step <= 3; step++) {
            const nx = m.x + dx;
            const ny = m.y + dy;
            if (!inBounds(nx, ny) || !walkable(tileAt(level, nx, ny)) || monsterAt(level, nx, ny)) {
                collided = true;
                break;
            }
            m.x = nx;
            m.y = ny;
            pushed++;
        }
        m.awake = true;
        state.known[wandKey] = true;
        state.itemCodex[wandKey] = true;
        if (collided) {
            const dmg = spellDamage("3d4");
            pullAggro(state, m, hero);
            m.hp -= dmg.total;
            m.speed = -1;
            m.frozenTurns = Math.max(m.frozenTurns ?? 0, 2);
            saySpellDamage(`돌풍에 밀려난 ${m.def.name}이(가) 벽에 강하게 충돌했다! (기절)`, dmg);
            if (m.hp <= 0) {
                say(state, `${m.def.name}을(를) 쓰러뜨렸다.`);
                killMonster(state, m, rng, hero);
            }
        } else {
            say(state, `돌풍이 ${m.def.name}을(를) 뒤로 세차게 밀쳐냈다! (${pushed}칸)`);
        }
        return true;
    }

    if (!hit.monster) {
        say(state, `${name()}에서 무언가 뻗어 나가 사라졌다.`);
        return true;
    }
    state.known[wandKey] = true;
    state.itemCodex[wandKey] = true;
    const m = hit.monster;

    if (def?.damage) {
        const dmg = spellDamage(def.damage);
        pullAggro(state, m, hero);
        m.hp -= dmg.total;
        m.awake = true;
        saySpellDamage(`${m.def.name}이(가) ${def.noDrop ? `${def.name} 지팡이` : def.name}에 맞았다.`, dmg);
        if (m.hp <= 0) {
            say(state, `${m.def.name}을(를) 쓰러뜨렸다.`);
            killMonster(state, m, rng, hero);
        }
        return true;
    }

    switch (it.type) {
        case "slow monster":
            m.speed = -1;
            say(state, `${m.def.name}의 움직임이 느려졌다.`);
            break;
        case "haste monster":
            m.speed = 1;
            m.awake = true;
            say(state, `${m.def.name}이(가) 빨라졌다!`);
            break;
        case "teleport away": {
            const p = freeSpot(level, rng, state.heroes);
            m.x = p.x;
            m.y = p.y;
            say(state, `${m.def.name}이(가) 사라졌다.`);
            break;
        }
        case "cancel":
            m.cancelled = true;
            say(state, `${m.def.name}에게서 기운이 빠졌다.`);
            break;
    }
    return true;
}

function throwItem(state: GameState, hero: Hero, letter: string, dx: number, dy: number, rng: Rng, volley = true): boolean {
    const { level } = state;
    const it = packItem(hero, letter);
    if (!it) return false;
    if (!isThrowable(it)) {
        say(state, "던질 만한 것이 아니다.");
        return false;
    }
    if (it.cursed && isWorn(hero, it)) {
        it.curseKnown = true;
        say(state, "몸에서 떨어지지 않는다!");
        return false;
    }
    if (dx === 0 && dy === 0) {
        say(state, "어디를 겨눌지 정해야 한다.");
        return false;
    }

    if (volley && hero.origin === "rogue" && it.type === "dagger" && it.count > 1) {
        say(state, "🗡️ 도적의 단검 2연사!");
        throwItem(state, hero, letter, dx, dy, rng, false);
        if (packItem(hero, letter)) throwItem(state, hero, letter, dx, dy, rng, false);
        return true;
    }

    const bow = launcherFor(hero, it);
    const most = volley ? Math.min(volleyMax(hero, it), it.count) : 1;
    if (most > 1) {
        const shots = 1 + rng.rnd(most);
        if (shots > 1) say(state, `${bow ? "🏹" : "🎯"} ${WEAPONS[it.type]?.name ?? "화살"} ${shots}연사!`);
        for (let i = 0; i < shots && packItem(hero, letter); i++) throwItem(state, hero, letter, dx, dy, rng, false);
        return true;
    }
    const byHand = needsBow(it) && !bow;

    const name = describe(it, state.known, state.appearance);
    takeFromPack(hero, it, 1);
    const left = hero.pack.find((p) => p.id === it.id)?.count ?? 0;
    const rest = left > 0 ? ` (${left}개 남음)` : "";
    const hit = ray(level, hero, dx, dy, 8);
    const ch = itemChar(it.kind);
    state.projectile = { id: `${state.turn}:${hero.x},${hero.y}:${state.messages.length}`, cells: hit.cells.map((cell) => ({ ...cell, ch })) };

    // 물약은 깨진다. 무기는 떨어진 자리에 남는다 — 주우러 갈 수 있어야 한다.
    const land = (): void => {
        if (it.kind === "potion") return;
        const here = itemAt(level, hit.x, hit.y);
        // 같은 것이 이미 떨어져 있으면 겹쳐 쌓는다. 예전에는 그냥 사라졌다 —
        // 다트를 한 자리에 열 번 던지면 아홉 개가 없어졌다.
        //
        // **다른 것이 떨어져 있어도 사라지면 안 된다.** 그 자리에 나란히 둔다 —
        // `itemAt` 은 하나만 보여 주지만 `pickUp` 이 집은 것을 지우므로 다음 것이
        // 그때 드러난다. 한 칸에 물건이 둘이면 두 번 주우면 된다.
        if (
            here &&
            here.kind === it.kind &&
            here.type === it.type &&
            (it.kind !== "weapon" ||
                ((here.plusHit ?? 0) === (it.plusHit ?? 0) &&
                    (here.plusDam ?? 0) === (it.plusDam ?? 0) &&
                    here.blessed === it.blessed &&
                    here.cursed === it.cursed &&
                    here.socketGem === it.socketGem))
        ) {
            here.count += 1;
            here.plusKnown = !!here.plusKnown || !!it.plusKnown;
            here.curseKnown = !!here.curseKnown || !!it.curseKnown;
            return;
        }
        const dropped = makeItem(it.kind, it.type, state.nextItemId++, hit.x, hit.y, 1);
        dropped.plusHit = it.plusHit;
        dropped.plusDam = it.plusDam;
        dropped.plusKnown = it.plusKnown;
        dropped.blessed = it.blessed;
        dropped.cursed = it.cursed;
        dropped.curseKnown = it.curseKnown;
        dropped.socketGem = it.socketGem;
        if (inShop(level, dropped.x, dropped.y)) dropped.noCharge = true;
        level.items.push(dropped);
    };

    if (!hit.monster) {
        say(state, `${name}을(를) ${bow ? "쏘았다" : "던졌다"}.${rest}`);
        land();
        return true;
    }

    const m = hit.monster;
    m.awake = true;
    if (it.kind === "potion") {
        const potKey = `potion:${it.type}`;
        state.known[potKey] = true;
        state.itemCodex[potKey] = true;
        state.itemUsage[potKey] = (state.itemUsage[potKey] ?? 0) + 1;
        say(state, `포션이 ${m.def.name}에게 깨졌다.${rest}`);
        if (it.type === "confusion") {
            m.speed = -1;
            say(state, `${m.def.name}이(가) 비틀거린다.`);
        }
        return true;
    }

    const hitTerms: Term[] = [
        { n: proficiency(hero.level), why: "레벨" },
        ...(byHand ? [{ n: HAND_THROWN_AMMO.hit, why: "활 없이" }] : weaponSkillTerms(hero, it).slice(0, 1)),
        ...(bow ? [{ n: bow.plusHit ?? 0, why: "활 enchant" }] : []),
        { n: it.plusHit ?? 0, why: "enchant" },
    ];
    const seen = seenBefore(state, m);
    const a = attackRoll(hitTerms.reduce((t, b) => t + b.n, 0), hitDifficulty(monsterDodgeBonus(m)), rng);
    if (!a.hit) {
        say(state, attackLine(bow ? "나(쏨)" : "나(던짐)", a, hitTerms));
        say(state, `${name}이(가) ${m.def.name}을(를) 비껴갔다.${rest}`);
        land();
        return true;
    }
    const dice = byHand ? HAND_THROWN_AMMO.damage : weaponDamageOf(it);
    const bowDice = launcherDamageOf(bow);
    const bowRoll = bowDice ? damageRoll(bowDice, 0, a.crit, rng) : null;
    const damTerms: Term[] = [
        ...(byHand ? [] : weaponSkillTerms(hero, it).slice(1)),
        ...(bowRoll ? [{ n: bowRoll.total, why: `${WEAPONS[bow!.type]?.name ?? "활"} ${bowDice}`, showZero: true, rolled: bowRoll.rolled }] : []),
        ...(bow ? [{ n: bow.plusDam ?? 0, why: "활 enchant" }] : []),
        { n: it.plusDam ?? 0, why: "enchant" },
    ];
    const silver = silverTerm(m, it, rng);
    if (silver) damTerms.push(silver);
    const d = damageRoll(dice, damTerms.reduce((sum, term) => sum + term.n, 0), a.crit, rng);
    const armorPierce = !!bow && a.crit;
    const guard = armorPierce ? 0 : monsterDefense(m);
    if (armorPierce && monsterDefense(m) > 0) say(state, `🎯 ${WEAPONS[it.type]?.name ?? "화살"}이(가) 갑옷 틈을 꿰뚫었다 — 방어력 무시!`);
    const got = pierce(d.total, guard);
    pullAggro(state, m, hero);
    m.hp -= got;
    const advanced = byHand ? null : trainWeaponSkill(hero, it, d.rolled.reduce((sum, roll) => sum + roll, 0) > 1);
    if (advanced) say(state, `⚔ ${advanced}에 도달했다.`);
    say(state, seen ? damageLine(dice, d.rolled, damTerms, d.total, guard, got) : damageLine(null, [], [], 0, 0, got));
    say(state, attackLine(bow ? "나(쏨)" : "나(던짐)", a, hitTerms));
    if (silver) say(state, silverLine(m.def.name));
    // 남은 개수보다 피해가 먼저다 — 둘 다 붙으면 「(5개 남음) 피해 3」 순서가 어색하다.
    say(
        state,
        `${withDamage(
            got === 0
                ? `${name}이(가) ${m.def.name}의 갑옷에 튕겼다.`
                : `${name}이(가) ${m.def.name}에게 맞았다.`,
            got,
        )}${rest}`,
    );
    m.awake = true;
    if (m.hp <= 0) {
        say(state, `${m.def.name}을(를) 쓰러뜨렸다.`);
        killMonster(state, m, rng, hero);
    }
    if (bow && rng.chance(ARROW_BREAK_CHANCE)) {
        say(state, `${WEAPONS[it.type]?.name ?? "화살"}이(가) 부러졌다.`);
        return true;
    }
    land();
    return true;
}

function diggable(level: Level, x: number, y: number): boolean {
    if (x <= 0 || y <= 0 || x >= MAP_W - 1 || y >= MAP_H - 1) return false;
    const t = tileAt(level, x, y);
    return t === T.ROCK || t === T.WALL_H || t === T.WALL_V || t === T.SECRET;
}

/**
 * 곡괭이로 한 턴 판다 — 옆(`dx·dy`)이든 발밑(`0·0`)이든.
 *
 * **한 번에 안 뚫린다.** 턴마다 `digEffort` 만큼 쌓여 벽·바위는 `DIG_WALL_EFFORT`,
 * 발밑은 `DIG_DOWN_EFFORT` 에 닿으면 뚫린다. 쌓인 값은 `hero.dig` 에 남아서 같은 층의
 * 같은 칸을 다시 파면 이어서 판다 — 그 사이 턴과 배고픔이 파는 값이다.
 *
 * - 바위는 복도가, 벽은 **문턱(`T.DOOR`)** 이 된다. NetHack 도 방 벽을 파면 문 없는
 *   출입구가 난다 — 바닥으로 두면 방 테두리가 끊겨 밝은 방의 시야가 복도로 샌다.
 *   숨은 문도 벽이므로 파면 문턱이 된다(뒤지지 않고 찾는 또 하나의 길).
 * - 발밑이 뚫리면 **함정문과 같은 길**로 떨어진다(`enterLevel(…, "fall")`) — 협동이면
 *   파티가 같이 간다. 계단·모루 위는 못 판다(모루는 캠프라 층에 하나뿐이다).
 * - 굴착 지팡이처럼 **열기만 한다** — 걸을 수 있던 칸을 막는 갈래가 없다.
 *
 * @returns 턴을 썼는가. 팔 수 없는 자리면 `false` — 아무 일도 안 일어났으니 턴도 안 쓴다.
 */
function digStep(state: GameState, hero: Hero, dx: number, dy: number, rng: Rng): boolean {
    const pick = heldPickAxe(hero);
    if (!pick) return false;
    const { level } = state;
    const down = dx === 0 && dy === 0;
    const x = hero.x + dx;
    const y = hero.y + dy;
    if (down) {
        const t = tileAt(level, x, y);
        const onUp = level.upStairs?.x === x && level.upStairs?.y === y;
        const onAnvil = level.anvil?.x === x && level.anvil?.y === y;
        if (onAnvil) {
            say(state, "모루가 박힌 바닥은 너무 단단해서 팔 수 없다.");
            return false;
        }
        if (onUp || !(t === T.FLOOR || t === T.CORRIDOR || t === T.PASSAGE)) {
            say(state, "여기는 팔 수 없다.");
            return false;
        }
    } else if (!diggable(level, x, y)) {
        return false;
    }

    const prev = hero.dig;
    const kept = prev && prev.x === x && prev.y === y && prev.depth === level.depth ? prev.effort : 0;
    const effort = kept + digEffort(hero, pick, rng);
    const goal = down ? DIG_DOWN_EFFORT : DIG_WALL_EFFORT;
    if (effort < goal) {
        hero.dig = { x, y, depth: level.depth, effort };
        say(state, `${down ? "발밑을" : "벽을"} 판다… (${Math.floor((effort / goal) * 100)}%)`);
        return true;
    }

    delete hero.dig;
    if (down) {
        const fountain = fountainAt(level, x, y);
        if (fountain) {
            dryFountain(state, fountain, "곡괭이가 분수를 깨뜨렸다.");
            const candidates = poolSpots(state, x, y);
            const chosen = rng.shuffle(candidates).slice(0, rng.between(3, 6));
            for (const p of chosen) level.tiles[idx(p.x, p.y)] = T.POOL;
            say(state, `분수를 파내자 물이 터져 나와 ${chosen.length}개의 웅덩이를 만들었다.`);
            computeFov(level, state.heroes);
            return true;
        }
        say(state, "바닥이 무너졌다! 뚫린 구멍으로 떨어진다.");
        enterLevel(state, level.depth + 1, rng, "fall");
        say(state, `지하 ${state.level.depth}층.`);
        return true;
    }
    const was = tileAt(level, x, y);
    level.tiles[idx(x, y)] = was === T.ROCK ? T.CORRIDOR : T.DOOR;
    computeFov(level, state.heroes);
    say(state, was === T.ROCK ? "바위를 뚫고 길을 냈다." : was === T.SECRET ? "벽을 허물자 숨은 문이 드러났다." : "벽에 구멍을 뚫었다.");
    return true;
}

function search(state: GameState, hero: Hero, rng: Rng): boolean {
    const { level } = state;
    const chance = searchChance(hero);
    let found = 0;
    for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
            const x = hero.x + dx;
            const y = hero.y + dy;
            if (!inBounds(x, y)) continue;
            if (tileAt(level, x, y) === T.SECRET && rng.rnl(100, hero.luck) < Math.round(chance * 100)) {
                level.tiles[idx(x, y)] = T.DOOR;
                level.flags[idx(x, y)] |= 1;
                found++;
                say(state, "숨은 문을 찾았다!");
            }
            const trap = level.traps.find((t) => t.x === x && t.y === y && !t.found);
            if (trap && rng.rnl(100, hero.luck) < Math.round(chance * 100)) {
                trap.found = true;
                found++;
                say(state, `${TRAP_NAME[trap.kind]}을(를) 찾았다.`);
            }
        }
    }
    if (found === 0) say(state, "아무것도 못 찾았다.");
    return true;
}

const TRAP_NAME: Record<Trap["kind"], string> = {
    trapdoor: "함정문",
    arrow: "화살 덫",
    sleep: "잠 가스",
    beartrap: "곰덫",
    teleport: "순간이동 덫",
    dart: "다트 덫",
};

export function rogueTrapEvade(hero: Hero): number {
    if (hero.origin !== "rogue") return 0;
    return hero.level >= ADVANCE_LEVEL ? ADVANCED_TRAP_EVADE : 0.5;
}

function springTrap(state: GameState, hero: Hero, trap: Trap, rng: Rng) {
    const { level } = state;
    trap.found = true;
    const evade = rogueTrapEvade(hero);
    if (evade > 0 && rng.rnl(100, hero.luck) < Math.round(evade * 100)) {
        say(state, "🗡️ 기습 본능: 재빠른 몸놀림으로 함정을 회피했다!");
        return;
    }
    switch (trap.kind) {
        case "trapdoor":
            say(state, "바닥이 꺼졌다!");
            enterLevel(state, level.depth + 1, rng, "fall");
            say(state, `지하 ${state.level.depth}층.`);
            break;
        case "arrow": {
            const dmg = rng.roll(1, 6);
            hero.hp -= dmg;
            say(state, withDamage("어디선가 화살이 날아왔다!", dmg));
            break;
        }
        case "sleep":
            if (hasRing(hero, "free action")) {
                say(state, "자유 행동 반지가 수면 가스를 막았다.");
                break;
            }
            hero.asleep += rng.between(3, 6);
            say(state, "가스가 뿜어져 나온다. 정신이 아득하다…");
            break;
        case "beartrap":
            if (hasRing(hero, "free action")) {
                say(state, "자유 행동 반지가 곰덫에서 발을 빼게 했다.");
                break;
            }
            hero.stuck += rng.between(2, 5);
            say(state, "곰덫이 발목을 물었다!");
            break;
        case "teleport": {
            const p = freeSpot(level, rng, [level.stairs, ...state.heroes.filter((h) => h !== hero)]);
            hero.x = p.x;
            hero.y = p.y;
            say(state, "몸이 홱 당겨졌다.");
            break;
        }
        case "dart": {
            const dmg = rng.roll(1, 4);
            hero.hp -= dmg;
            if (hasRing(hero, "sustain strength")) {
                say(state, withDamage("다트에 찔렸다. 힘은 그대로다.", dmg));
            } else {
                hero.str = Math.max(3, hero.str - 1);
                say(state, withDamage("독 다트에 찔렸다. 힘이 빠졌다.", dmg));
            }
            break;
        }
    }
}

function descend(state: GameState, hero: Hero, rng: Rng): boolean {
    const { level } = state;
    if (tileAt(level, hero.x, hero.y) !== T.STAIRS) {
        if (heldPickAxe(hero)) return digStep(state, hero, 0, 0, rng);
        say(state, "여기에는 내려가는 계단이 없다.");
        return false;
    }
    enterLevel(state, level.depth + 1, rng, "above");
    say(state, `지하 ${state.level.depth}층.`);
    return true;
}

function ascend(state: GameState, hero: Hero, rng: Rng): boolean {
    const { level } = state;
    const up = level.upStairs;
    if (!up || up.x !== hero.x || up.y !== hero.y) {
        say(state, "여기에는 올라가는 계단이 없다.");
        return false;
    }
    if (level.depth === 1) {
        if (!hero.hasAmulet) {
            say(state, "보이지 않는 힘이 앞을 막는다. 증표 없이는 나갈 수 없다.");
            return false;
        }
        state.phase = "won";
        state.epitaph = `옌더의 증표를 들고 지상으로 나왔다. 금화 ${hero.gold}.`;
        revealAll(level);
        say(state, "햇빛이다. 살아 돌아왔다.");
        return true;
    }
    enterLevel(state, level.depth - 1, rng, "below");
    say(state, `지하 ${state.level.depth}층.`);
    return true;
}

const STARVE_AT = -200;
const REVIVE_FOOD = 1;

function tickHunger(state: GameState, hero: Hero, rng: Rng) {
    const before = hungerOf(hero);
    hero.food -= hungerRate(hero);
    const after = hungerOf(hero);
    if (after !== before && after) {
        const msg =
            after === "Hungry"
                ? "시장해지기 시작했다 (Hungry)."
                : after === "Weak"
                    ? "허기져서 힘이 빠진다 (Weak)."
                    : "배가 너무 고파 쓰러질 것 같다 (Faint).";
        say(state, `${heroLabel(state, hero)} ${msg}`);
    }
    if (hero.food <= 0 && rng.chance(0.2)) {
        hero.asleep += 1;
        say(state, `${heroLabel(state, hero)} 배가 고파 정신이 아득하다.`);
    }
    if (hero.food <= STARVE_AT) {
        hero.hp = 0;
        state.epitaph = "굶어 죽었다.";
    }
}

const CURSE_BOND = 400;

/**
 * **오래 견디면 저주가 풀린다.**
 *
 * 저주받은 것을 떼는 길이 여태 둘뿐이었다 — 저주 해제 주문서, 그리고 강화하다 부서뜨리기.
 * 둘 다 **손에 다른 물건이 있어야** 하는 길이라, 초반에 저주받은 것을 쥐면 그 판이
 * 통째로 끌려다니는 판이 된다. 그래서 **시간을 세 번째 길**로 둔다: 벗을 수 없다는 대가를
 * 이미 치르고 있으니, 치른 만큼이 값이 되는 것이 맞다.
 *
 * **무기는 풀리면서 한 칸 벼려진다**(축복까지). 갑옷·반지는 풀리기만 한다 — 무기는
 * 저주받은 채 계속 휘두르는 것이 곧 견디는 일이라, 견딤이 제일 비싼 자리다.
 *
 * 세는 것은 **몸에 붙어 있는 동안**뿐이다(`isWorn`). 배낭에 넣어 둔 저주받은 것은
 * 아무 값도 안 치르므로 저절로 풀리면 안 된다.
 */
function bearCurse(state: GameState, hero: Hero) {
    for (const it of hero.pack) {
        if (!it.cursed || !isWorn(hero, it)) continue;
        it.bond = (it.bond ?? 0) + 1;
        if (it.bond < CURSE_BOND) continue;
        it.cursed = false;
        it.curseKnown = false;
        it.bond = 0;
        if (it.kind !== "weapon") {
            say(state, `${describe(it, state.known, state.appearance)}에 걸린 저주가 삭아 떨어졌다.`);
            continue;
        }
        setEnchant(it, Math.min(ENCHANT_MAX, enchantOf(it) + 1));
        it.blessed = true;
        it.plusKnown = true;
        say(state, `${describe(it, state.known, state.appearance)}이(가) 저주를 삼키고 검게 벼려졌다.`);
    }
}

function regenerate(state: GameState, hero: Hero, rng: Rng) {
    const every = regenEvery(hero);
    if (state.turn % every === 0 && hero.hp < hero.maxHp) {
        const naturalTurn = hero.level > 9 && state.turn % 3 === 0;
        const constitution = heroConstitution(hero);
        const healed = naturalTurn && constitution > 12
            ? Math.min(hero.level - 9, rng.between(1, constitution)) : 1;
        hero.hp = Math.min(hero.maxHp, hero.hp + healed);
    }
    if (state.turn % 20 === 0 && hero.power < hero.maxPower) {
        hero.power = Math.min(hero.maxPower, hero.power + Math.max(1, Math.floor((hero.wisdom + hero.intelligence) / 15)));
    }
    if ((hero.origin !== "alchemist" && hero.origin !== "scholar") || state.turn % wandRechargeEvery(hero) !== 0) return;
    const wand = equippedWand(hero);
    if (wand && (wand.charges ?? 0) < MAX_WAND_CHARGES) {
        wand.charges = Math.min(MAX_WAND_CHARGES, (wand.charges ?? 0) + 1);
        say(state, `${describe(wand, state.known, state.appearance)}의 기운이 돌아옵니다 (충전+1).`);
    }
}

function stepToward(level: Level, m: Monster, target: Pos): Pos | null {
    let best: Pos | null = null;
    let bestD = Infinity;
    for (const d of ALL_DIRS) {
        const nx = m.x + d.dx;
        const ny = m.y + d.dy;
        if (!inBounds(nx, ny)) continue;
        if (!walkable(tileAt(level, nx, ny))) continue;
        if (monsterBlockedDiagonal(level, m, { x: nx, y: ny })) continue;
        if (level.monsters.some((o) => o.id !== m.id && o.x === nx && o.y === ny && o.hp > 0)) continue;
        const dist = Math.max(Math.abs(nx - target.x), Math.abs(ny - target.y));
        if (dist < bestD) {
            bestD = dist;
            best = { x: nx, y: ny };
        }
    }
    return best;
}

function stepAway(state: GameState, m: Monster, target: Pos): Pos | null {
    const { level } = state;
    const options = ALL_DIRS.map((d) => ({ x: m.x + d.dx, y: m.y + d.dy })).filter((p) =>
        inBounds(p.x, p.y) && walkable(tileAt(level, p.x, p.y)) &&
        !monsterBlockedDiagonal(level, m, p) && !level.monsters.some((other) => other !== m && other.hp > 0 && other.x === p.x && other.y === p.y) &&
        !state.heroes.some((hero) => hero.hp > 0 && hero.x === p.x && hero.y === p.y),
    );
    if (!options.length) return null;
    options.sort((a, b) => Math.max(Math.abs(b.x - target.x), Math.abs(b.y - target.y)) - Math.max(Math.abs(a.x - target.x), Math.abs(a.y - target.y)));
    return options[0];
}

function pullAggro(state: GameState, m: Monster, by: Hero): void {
    const i = state.heroes.indexOf(by);
    if (i >= 0) m.target = i;
}

function monsterTarget(state: GameState, m: Monster): Hero {
    const standing = state.heroes.filter((h) => h.hp > 0);
    const visibleStanding = standing.filter((h) => !hasRing(h, "invisibility") || adjacent(m, h));
    const pool = visibleStanding.length > 0 ? visibleStanding : standing.length > 0 ? standing : state.heroes;
    const marked = m.target === undefined ? undefined : state.heroes[m.target];
    if (marked && marked.hp > 0) return marked;
    let best = pool[0];
    let bestD = Infinity;
    for (const h of pool) {
        const d = Math.abs(h.x - m.x) + Math.abs(h.y - m.y);
        if (d < bestD) {
            bestD = d;
            best = h;
        }
    }
    return best;
}

function monsterTurns(state: GameState, rng: Rng, fled?: { hero: Hero; x: number; y: number }) {
    const { level } = state;
    const provocateur = state.heroes.find((h) => h.hp > 0 && hasRing(h, "aggravate monsters"));
    if (provocateur) {
        const target = state.heroes.indexOf(provocateur);
        for (const m of level.monsters) {
            m.awake = true;
            m.target = target;
        }
    }
    const stopper = state.heroes.find((h) => (h.timeStop ?? 0) > 0);
    if (stopper) {
        for (const h of state.heroes) if ((h.timeStop ?? 0) > 0) h.timeStop! -= 1;
        say(state, `⏳ 시간 정지 지속 중... (남은 턴: ${stopper.timeStop})`);
        return;
    }
    for (const m of [...level.monsters]) {
        if (m.hp <= 0) continue;
        if (m.hp < m.maxHp && ((m.def.traits ?? []).includes("R") || (state.monsterRound ?? 0) % 20 === 0)) {
            m.hp += 1;
        }
        if (m.splitNewborn) {
            m.splitNewborn = false;
            continue;
        }
        if (m.frozenTurns && m.frozenTurns > 0) {
            m.frozenTurns -= 1;
            say(state, `${monsterName(m)}이(가) 얼어붙어 움직이지 못한다.`);
            continue;
        }
        if (m.speed < 0 && (state.monsterRound ?? state.turn) % 2 === 0) continue;
        const acts = m.speed > 0 ? 2 : 1;
        for (let n = 0; n < acts; n++) {
            if (m.hp <= 0 || state.heroes.every((h) => h.hp <= 0)) break;
            monsterAct(state, m, rng, fled);
        }
    }
    level.monsters = level.monsters.filter((m) => m.hp > 0);
}

const WAND_GLYPH: Record<string, string> = {
    "magic missile": "*",
    digging: "%",
    swapping: "o",
    gust: "~",
    "slow monster": ":",
    "haste monster": "!",
    "teleport away": "?",
    cancel: "x",
};

function zapTrail(state: GameState, hero: Hero, cells: { x: number; y: number }[], type: string, dx: number, dy: number): void {
    const ch = WAND_GLYPH[type] ?? boltGlyph(dx, dy);
    state.projectile = { id: `${state.turn}:${hero.x},${hero.y}:${state.messages.length}`, cells: cells.map((cell) => ({ ...cell, ch })), fx: type, from: { x: hero.x, y: hero.y } };
}

function boltGlyph(dx: number, dy: number): string {
    if (dx === 0) return "|";
    if (dy === 0) return "-";
    return dx === dy ? "\\" : "/";
}

function dragonFlamePath(level: Level, dragon: Monster, victim: Hero): { hit: boolean; bounced: boolean; cells: { x: number; y: number; ch: string }[] } {
    let dx = Math.sign(victim.x - dragon.x);
    let dy = Math.sign(victim.y - dragon.y);
    const range = Math.max(Math.abs(victim.x - dragon.x), Math.abs(victim.y - dragon.y));
    if ((dx !== 0 && dy !== 0 && Math.abs(victim.x - dragon.x) !== Math.abs(victim.y - dragon.y)) || range === 0 || range > 6) {
        return { hit: false, bounced: false, cells: [] };
    }
    let x = dragon.x;
    let y = dragon.y;
    let steps = 0;
    let bounced = false;
    let turns = 0;
    const cells: { x: number; y: number; ch: string }[] = [];
    while (steps < 6 && turns++ < 12) {
        const nx = x + dx;
        const ny = y + dy;
        if (!inBounds(nx, ny) || !walkable(tileAt(level, nx, ny))) {
            dx = -dx;
            dy = -dy;
            bounced = true;
            continue;
        }
        x = nx;
        y = ny;
        steps++;
        cells.push({ x, y, ch: boltGlyph(dx, dy) });
        if (x === victim.x && y === victim.y) return { hit: true, bounced, cells };
    }
    return { hit: false, bounced, cells };
}

function monsterAct(state: GameState, m: Monster, rng: Rng, fled?: { hero: Hero; x: number; y: number }) {
    const { level } = state;
    if (m.spirit) {
        spiritAct(state, m, rng);
        return;
    }
    if (peacefulShk(level, m)) {
        shopkeeperAct(state, m);
        return;
    }
    {
        if (!m.awake) {
            const spotted = state.heroes.find((h) => h.hp > 0 && (!hasRing(h, "invisibility") || adjacent(m, h)) && monsterSees(level, m.x, m.y, h));
            if (spotted && m.def.mean && !hasRing(spotted, "stealth")) {
                m.awake = true;
                m.target = state.heroes.indexOf(spotted);
            } else return;
        }
        const victim = monsterTarget(state, m);
        if (hasRing(victim, "invisibility") && !adjacent(m, victim)) return;
        if (state.heroes.some((h) => h.hp > 0 && hasRing(h, "conflict"))) {
            const rivals = level.monsters.filter((other) => other !== m && !other.spirit && other.hp > 0)
                .sort((a, b) => Math.max(Math.abs(a.x - m.x), Math.abs(a.y - m.y)) - Math.max(Math.abs(b.x - m.x), Math.abs(b.y - m.y)));
            const rival = rivals[0];
            if (rival) {
                if (adjacent(m, rival) && !monsterBlockedDiagonal(level, m, rival)) strikeMonster(state, m, rival, rng);
                else {
                    const step = stepToward(level, m, rival);
                    if (step && !level.monsters.some((other) => other !== m && other.hp > 0 && other.x === step.x && other.y === step.y)) {
                        m.x = step.x;
                        m.y = step.y;
                    }
                }
                return;
            }
        }
        if ((m.fleeTurns ?? 0) > 0) {
            const away = stepAway(state, m, victim);
            if (away) { m.x = away.x; m.y = away.y; }
            m.fleeTurns = Math.max(0, (m.fleeTurns ?? 0) - 1);
            if (m.fleeTurns === 0) m.awake = false;
            return;
        }
        {
            const guards = level.monsters.filter((o) => o.spirit && o.hp > 0 && adjacent(m, o) && !monsterBlockedDiagonal(level, m, o));
            const earth = guards.find((o) => o.spirit!.element === "earth");
            const guard = earth ?? (adjacent(m, victim) ? undefined : guards[0]);
            if (guard) {
                if (earth && adjacent(m, victim)) say(state, `${monsterName(m)}이(가) ${monsterName(earth)}에게 발이 묶였다.`);
                strikeMonster(state, m, guard, rng);
                return;
            }
        }
        if (m.def.still) {
            if (Math.abs(m.x - victim.x) <= 1 && Math.abs(m.y - victim.y) <= 1) {
                say(state, ...monsterAttack(state, m, victim, rng).messages);
            }
            return;
        }

        const dragonInLine = m.def.ch === "D" && !m.cancelled
            && (m.x === victim.x || m.y === victim.y || Math.abs(m.x - victim.x) === Math.abs(m.y - victim.y))
            && Math.max(Math.abs(m.x - victim.x), Math.abs(m.y - victim.y)) <= 6;
        if (dragonInLine && rng.chance(0.2)) {
            const victimIndex = state.heroes.indexOf(victim);
            const target = state.heroes.length > 1
                ? `${victimIndex + 1}P${victim.nick ? `(${victim.nick})` : ""}`
                : "나";
            const flame = dragonFlamePath(level, m, victim);
            state.projectile = { id: `${state.turn}:${m.id}:${state.messages.length}`, cells: flame.cells };
            say(state, `🐉 ${monsterName(m)} → ${target}: 불꽃을 뿜었다${flame.bounced ? " — 벽에 튕겨 돌아왔다" : ""}!`);
            if (flame.hit) {
                if (resistsFire(victim)) say(state, `${target}에게 화염이 닿았지만 저항했다.`);
                else {
                    const dmg = rng.rollDice("6d6");
                    victim.hp -= dmg;
                    say(state, withDamage("화염에 휩싸였다!", dmg));
                }
            } else say(state, "불꽃이 빗나갔다.");
            return;
        }

        const erratic = (m.def.ch === "B" || m.def.ch === "K") && rng.chance(0.5);
        const next = erratic
            ? (() => {
                const d = rng.pick(ALL_DIRS)!;
                const nx = m.x + d.dx;
                const ny = m.y + d.dy;
                return inBounds(nx, ny) && walkable(tileAt(level, nx, ny)) && !monsterBlockedDiagonal(level, m, { x: nx, y: ny }) ? { x: nx, y: ny } : null;
            })()
            : stepToward(level, m, victim);
        if (
            next &&
            ((next.x === victim.x && next.y === victim.y) ||
                (victim === fled?.hero && next.x === fled.x && next.y === fled.y))
        ) {
            say(state, ...monsterAttack(state, m, victim, rng).messages);
            return;
        }
        if (next) {
            m.x = next.x;
            m.y = next.y;
        }
    }
}


function adjacent(a: Pos, b: Pos): boolean {
    return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) === 1;
}

function spiritSpot(state: GameState, hero: Hero, rng: Rng): Pos | undefined {
    const { level } = state;
    const open = ALL_DIRS.map((d) => ({ x: hero.x + d.dx, y: hero.y + d.dy })).filter(
        (p) =>
            inBounds(p.x, p.y) &&
            walkable(tileAt(level, p.x, p.y)) &&
            !blockedDiagonal(level, hero, p) &&
            !monsterAt(level, p.x, p.y) &&
            !state.heroes.some((h) => h.x === p.x && h.y === p.y),
    );
    return rng.pick(open);
}

const SPIRIT_ELEMENTS: SpiritElement[] = ["fire", "water", "air", "earth"];

export function spiritWait(state: GameState, hero: Hero): number {
    if (hero.classSkillDepth !== state.level.depth) return 0;
    return Math.max(0, (hero.spiritTurn ?? 0) + SPIRIT_COOLDOWN - state.turn);
}

function summonSpirit(state: GameState, hero: Hero, rng: Rng, element?: SpiritElement): boolean {
    const wait = spiritWait(state, hero);
    if (wait > 0) {
        say(state, `정령을 다시 부르려면 ${wait}턴 더 지나야 한다.`);
        return false;
    }
    const spot = spiritSpot(state, hero, rng);
    if (!spot) {
        say(state, "정령이 설 자리가 없다.");
        return false;
    }
    const advanced = hero.level >= ADVANCE_LEVEL;
    const spirit = summonSpiritAt(
        {
            owner: state.heroes.indexOf(hero),
            turns: advanced ? ADVANCED_SPIRIT_TURNS : SPIRIT_TURNS,
            element: element && SPIRIT_ELEMENTS.includes(element) ? element : rng.pick(SPIRIT_ELEMENTS)!,
            level: hero.level,
            advanced,
        },
        spot.x,
        spot.y,
    );
    state.level.monsters.push(spirit);
    hero.classSkillDepth = state.level.depth;
    hero.spiritTurn = state.turn;
    say(state, `✦ ${SPIRIT_GLYPHS[spirit.spirit!.element]} ${spirit.def.name}을(를) 불러냈다. (HP ${spirit.hp} · ${spirit.spirit!.turns}턴)`);
    return true;
}

function strikeMonster(state: GameState, attacker: Monster, defender: Monster, rng: Rng) {
    const aName = monsterName(attacker);
    const dName = monsterName(defender);
    const spirit = attacker.spirit ? attacker : defender.spirit ? defender : undefined;
    const spiritHp = () => (spirit ? ` (정령 HP ${Math.max(0, spirit.hp)}/${spirit.maxHp})` : "");
    let total = 0;
    let hits = 0;
    for (const dice of attacker.def.damage) {
        if (dice === "0d0") continue;
        const a = attackRoll(monsterHitBonus(attacker), hitDifficulty(monsterDodgeBonus(defender)), rng);
        if (!a.hit) continue;
        hits++;
        total += pierce(damageRoll(dice, monsterDamBonus(attacker), a.crit, rng).total, monsterDefense(defender));
    }
    if (hits === 0) {
        say(state, `${aName}의 공격이 ${dName}을(를) 빗나갔다.${spiritHp()}`);
        return;
    }
    defender.hp -= total;
    defender.awake = true;
    const verb = attacker.spirit ? `${hits > 1 ? "두 번 " : ""}${SPIRIT_VERBS[attacker.spirit.element]}` : "쳤다";
    say(state, withDamage(`${aName}이(가) ${dName}을(를) ${verb}.`, total) + spiritHp());
    const healer = attacker.spirit?.element === "water" ? state.heroes[attacker.spirit.owner] : undefined;
    if (healer && healer.hp > 0 && total > 0 && healer.hp < healer.maxHp) {
        const heal = attacker.spirit!.advanced ? total : Math.max(1, Math.floor(total / 2));
        const gain = Math.min(healer.maxHp - healer.hp, heal);
        healer.hp += gain;
        say(state, `물의 정령이 상처를 씻어 준다. (HP +${gain})`);
    }
    if (defender.hp > 0) {
        if (defender.spirit?.element === "earth" && defender.spirit.advanced && !attacker.spirit && attacker.hp > 0) {
            say(state, `${dName}이(가) 되받아친다!`);
            strikeMonster(state, defender, attacker, rng);
        }
        return;
    }
    if (defender.spirit) {
        say(state, `${dName}이(가) 흩어졌다.`);
        return;
    }
    say(state, `${dName}을(를) 쓰러뜨렸다.`);
    const owner = attacker.spirit ? state.heroes[attacker.spirit.owner] : undefined;
    killMonster(state, defender, rng, owner ?? state.heroes[0]);
}

function spiritAct(state: GameState, m: Monster, rng: Rng) {
    const bond = m.spirit!;
    const owner = state.heroes[bond.owner];
    bond.turns -= 1;
    if (!owner || owner.hp <= 0 || bond.turns <= 0) {
        m.hp = 0;
        say(state, `${monsterName(m)}이(가) 바람 속으로 흩어졌다.`);
        return;
    }
    const moves = bond.element === "air" ? 2 : 1;
    for (let n = 0; n < moves && m.hp > 0; n++) spiritStep(state, m, owner, rng);
}

function spiritStep(state: GameState, m: Monster, owner: Hero, rng: Rng) {
    const { level } = state;
    let foe: Monster | undefined;
    let best = Infinity;
    for (const o of level.monsters) {
        if (o === m || o.spirit || o.hp <= 0 || peacefulShk(level, o) || !isVisible(level, o.x, o.y)) continue;
        const d = Math.max(Math.abs(o.x - m.x), Math.abs(o.y - m.y));
        if (d < best) {
            best = d;
            foe = o;
        }
    }
    if (foe && adjacent(m, foe) && !monsterBlockedDiagonal(level, m, foe)) {
        strikeMonster(state, m, foe, rng);
        return;
    }
    const goal = foe ?? owner;
    // 주인 곁이면 가만히 있는다 — 비켜 서지 않으면 복도에서 주인과 자리를 계속 바꾼다.
    if (!foe && adjacent(m, owner)) return;
    const next = stepToward(level, m, goal);
    if (!next || state.heroes.some((h) => h.x === next.x && h.y === next.y)) return;
    m.x = next.x;
    m.y = next.y;
}

// ── 상점 ─────────────────────────────────────────────────────────────────────
//
// NetHack 의 가게. 값과 「가게 안인가」는 `shop.ts` 가 안다 — 여기는 규칙이다.
//
//   ① 집으면 **외상**(`Item.unpaid`) · 내려놓으면 돌려준 것 · 「값 치른다」로 산다.
//   ② 외상을 들고 있으면 **주인이 문 안쪽에 서서 막는다**(`shopkeeperAct`). 곡괭이를 든 손님도
//      문 앞에서 막는다(NetHack 그대로).
//   ③ 그래도 벗어나면(벽을 파고, 순간이동, 구멍, 층 이동) **훔친 것**이다 — 외상이 지워지고
//      빚(`debt`)이 서고 주인이 화낸다(`robShop`). 주인을 다치게 해도 화낸다.
//   ④ 화난 주인은 빚을 다 갚으면 누그러진다. 쓰러뜨리면 가게가 닫히고 물건은 임자가 없다.

const SHOP_STOCK_BASE = 6;
const SHOP_STOCK_MAX = 12;

function stockShop(state: GameState, level: Level, rng: Rng) {
    const shop = level.shop;
    if (!shop) return;
    const shk = spawnMonster(SHOPKEEPER.ch, shop.home.x, shop.home.y, rng);
    shk.shk = true;
    shk.speed = 1;
    level.monsters.push(shk);
    const n = Math.min(SHOP_STOCK_MAX, SHOP_STOCK_BASE + Math.floor(level.depth / 3));
    const avoid = [shop.home, shop.rest, ...(level.anvil ? [level.anvil] : [])];
    for (const p of roomSpots(level, level.rooms[shop.room], n, rng, avoid)) {
        const cat = pickCategory(level.depth, rng, 1, { gold: 0 });
        level.items.push(randomItem(level.depth, state.nextItemId++, p.x, p.y, rng, cat));
    }
}

function peacefulShk(level: Level, m: Monster): boolean {
    return !!m.shk && !!level.shop && !level.shop.angry;
}

function carriesPickAxe(hero: Hero): boolean {
    return hero.pack.some((it) => it.kind === "weapon" && it.type === "pick-axe");
}

function shopkeeperSays(state: GameState, hero: Hero) {
    const bill = billOf(hero.pack, hero.charisma);
    if (bill > 0) say(state, `상점 주인: 「먼저 값을 치르시오.」 (외상 ${bill} · 가진 금화 ${hero.gold})`);
    else if (!inShop(state.level, hero.x, hero.y) && carriesPickAxe(hero)) say(state, "상점 주인: 「곡괭이는 밖에 두고 들어오시오.」");
    else say(state, "상점 주인: 「어서 오시오! 천천히 둘러보시오.」");
}

function shopkeeperAct(state: GameState, m: Monster) {
    const { level } = state;
    const shop = level.shop!;
    const near = (h: Hero, p: Pos) => Math.max(Math.abs(h.x - p.x), Math.abs(h.y - p.y)) <= 1;
    const block = state.heroes.some(
        (h) =>
            h.hp > 0 &&
            (h.pack.some((it) => it.unpaid) || (!inShop(level, h.x, h.y) && carriesPickAxe(h) && near(h, shop.door))),
    );
    const want = block ? shop.home : shop.rest;
    if (m.x === want.x && m.y === want.y) return;
    const next = stepToward(level, m, want);
    if (!next || state.heroes.some((h) => h.x === next.x && h.y === next.y)) return;
    m.x = next.x;
    m.y = next.y;
}

function angerShopkeeper(state: GameState, level: Level, by: Hero) {
    const shk = shopkeeperOf(level);
    if (!level.shop || !shk) return;
    level.shop.angry = true;
    shk.awake = true;
    const i = state.heroes.indexOf(by);
    if (i >= 0) shk.target = i;
}

function robShop(state: GameState, hero: Hero) {
    const level = state.level;
    const stolen = billOf(hero.pack, hero.charisma);
    for (const it of hero.pack) delete it.unpaid;
    if (!level.shop || stolen === 0) return;
    level.shop.debt += stolen;
    angerShopkeeper(state, level, hero);
    say(state, `🛎️ 상점 주인: 「도둑이야!」 — 금화 ${stolen}어치를 훔쳤다. 빚 ${level.shop.debt}.`);
}

function shopUpkeep(state: GameState, actor: Hero) {
    const level = state.level;
    const shk = shopkeeperOf(level);
    if (!level.shop || !shk) return;
    if (!level.shop.angry && shk.hp < shk.maxHp) {
        angerShopkeeper(state, level, actor);
        say(state, "상점 주인이 화를 낸다! 「감히 나를 치다니!」");
    }
    for (const h of state.heroes) {
        if (h.pack.some((it) => it.unpaid) && !inShop(level, h.x, h.y)) robShop(state, h);
    }
}

function closeShop(state: GameState, m: Monster) {
    const level = state.level;
    const till = level.shop?.till ?? 0;
    level.shop = null;
    for (const h of state.heroes) for (const it of h.pack) delete it.unpaid;
    if (till > 0) level.items.push(makeItem("gold", "gold", state.nextItemId++, m.x, m.y, till));
    say(state, `상점 주인이 쓰러졌다 — 가게의 물건은 이제 임자가 없다${till > 0 ? ` (금고 ${till}G)` : ""}.`);
}

function unpaidIn(hero: Hero, cmd: Command): Item | undefined {
    if (cmd.t === "drop" || cmd.t === "pay" || cmd.t === "sell") return undefined;
    const c = cmd as Record<string, unknown>;
    const letters = [c.letter, c.target, c.gearLetter, c.gemLetter, c.kitLetter, c.corpseLetter, ...(Array.isArray(c.ingredients) ? c.ingredients : [])];
    return hero.pack.find((it) => it.unpaid && letters.includes(it.letter));
}

function payShop(state: GameState, hero: Hero): boolean {
    const level = state.level;
    const shop = level.shop;
    const shk = shopkeeperOf(level);
    if (!shop || !shk) {
        say(state, "값을 받을 주인이 없다.");
        return false;
    }
    const close = Math.max(Math.abs(hero.x - shk.x), Math.abs(hero.y - shk.y)) <= 1;
    if (!inShop(level, hero.x, hero.y) && !close) {
        say(state, "주인이 곁에 없다 — 가게 안에서 치른다.");
        return false;
    }
    if (shop.angry) {
        if (hero.gold < shop.debt) {
            say(state, `빚 ${shop.debt} — 금화 ${hero.gold}로는 모자라다.`);
            return false;
        }
        hero.gold -= shop.debt;
        shop.till += shop.debt;
        say(state, `빚 ${shop.debt}을(를) 갚았다. 상점 주인이 누그러졌다.`);
        shop.debt = 0;
        shop.angry = false;
        shk.awake = false;
        shk.target = undefined;
        shk.hp = shk.maxHp;
        return true;
    }
    const owed = hero.pack.filter((it) => it.unpaid);
    if (!owed.length) {
        say(state, "치를 외상이 없다.");
        return false;
    }
    let paid = 0;
    for (const it of owed) {
        const p = price(it, hero.charisma);
        if (hero.gold < p) continue;
        hero.gold -= p;
        shop.till += p;
        paid += p;
        delete it.unpaid;
    }
    if (paid === 0) {
        say(state, `금화가 모자라다 — 외상 ${billOf(hero.pack, hero.charisma)}, 가진 금화 ${hero.gold}.`);
        return false;
    }
    const left = billOf(hero.pack, hero.charisma);
    say(state, `금화 ${paid}을(를) 치렀다${left > 0 ? ` — 남은 외상 ${left}` : ""}. 상점 주인: 「고맙소!」`);
    return true;
}

function sellItem(state: GameState, hero: Hero, letter: string): boolean {
    const level = state.level;
    const shop = level.shop;
    if (!shop || !shopkeeperOf(level) || shop.angry || !inShop(level, hero.x, hero.y)) {
        say(state, "가게 안에서만 판다.");
        return false;
    }
    const it = packItem(hero, letter);
    if (!it) return false;
    const name = describe(it, state.known, state.appearance);
    if (it.unpaid) {
        say(state, `${name} — 아직 가게 물건이다. 도로 내려놓으면 외상에서 뺀다.`);
        return false;
    }
    if (!isTradable(it)) {
        say(state, `상점 주인이 고개를 젓는다 — ${name}은(는) 안 산다.`);
        return false;
    }
    if (isWorn(hero, it) || it.id === hero.offWeaponId) {
        say(state, "몸에 걸친 것은 벗어야 판다.");
        return false;
    }
    const offer = sellPrice(it);
    if (shop.till < offer) {
        say(state, `상점 주인의 돈(${shop.till})이 모자라다 — ${offer}은(는) 못 준다.`);
        return false;
    }
    const spot = itemAt(level, hero.x, hero.y) ? shopFloorSpot(level) : { x: hero.x, y: hero.y };
    if (!spot) {
        say(state, "진열할 자리가 없다.");
        return false;
    }
    takeFromPack(hero, it, it.count);
    it.x = spot.x;
    it.y = spot.y;
    delete it.noCharge;
    level.items.push(it);
    hero.gold += offer;
    shop.till -= offer;
    say(state, `${name}을(를) 금화 ${offer}에 팔았다.`);
    return true;
}

function shopFloorSpot(level: Level): Pos | null {
    const shop = level.shop!;
    const r = level.rooms[shop.room];
    for (let y = r.y + 1; y < r.y + r.h - 1; y++) {
        for (let x = r.x + 1; x < r.x + r.w - 1; x++) {
            if ((x === shop.home.x && y === shop.home.y) || (x === shop.rest.x && y === shop.rest.y)) continue;
            if (!walkable(tileAt(level, x, y)) || itemAt(level, x, y)) continue;
            return { x, y };
        }
    }
    return null;
}

function useRelicCommand(state: GameState, hero: Hero, letter: string): boolean {
    const it = packItem(hero, letter);
    if (!it || it.kind !== "relic") {
        say(state, "사용할 수 있는 유물이 아니다.");
        return false;
    }
    if (it.type === "time_hourglass") {
        if (it.relicCooldown && it.relicCooldown > 0) {
            say(state, `시간의 모래시계가 충전 중입니다. (남은 턴: ${it.relicCooldown})`);
            return false;
        }
        hero.timeStop = 3;
        it.relicCooldown = 50;
        say(state, "⏳ 시간의 모래시계를 발동했습니다! 3턴 동안 모든 몬스터의 시간이 정지합니다.");
        return true;
    }
    const def = RELIC_DEFS[it.type as RelicType];
    say(state, `${def?.name ?? "유물"}은(는) 소지 시 상시 발동하는 패시브 유물입니다.`);
    return false;
}

function socketGemCommand(state: GameState, hero: Hero, gearLetter: string, gemLetter: string): boolean {
    const { level } = state;
    if (!level.anvil || hero.x !== level.anvil.x || hero.y !== level.anvil.y) {
        say(state, "보석을 장착하려면 모루 칸(&) 위에 서 있어야 합니다.");
        return false;
    }
    const gear = packItem(hero, gearLetter);
    const gem = packItem(hero, gemLetter);
    if (!gear || (gear.kind !== "weapon" && gear.kind !== "armor")) {
        say(state, "보석을 장착할 무기나 갑옷을 선택해야 합니다.");
        return false;
    }
    if (!gem || gem.kind !== "gem") {
        say(state, "장착할 원소 보석을 선택해야 합니다.");
        return false;
    }
    const res = socketGemIntoItem(hero, gear, gem);
    say(state, res.message);
    return res.ok;
}

export function perform(state: GameState, cmd: Command): GameState {
    sayTag = state.heroes.length > 1 ? `${(cmd.who ?? 0) + 1}P▸ ` : "";
    try {
        return act(state, cmd);
    } finally {
        sayTag = "";
    }
}

function useAltar(state: GameState, hero: Hero, choice: "blood" | "hunger" | "guardian", rng: Rng): boolean {
    const { level } = state;
    const onAltar = level.special?.kind === "altar" && level.anvil && hero.x === level.anvil.x && hero.y === level.anvil.y;
    if (!onAltar || level.altarUsed) {
        say(state, level.altarUsed ? "이 제단의 불빛은 이미 꺼졌다." : "제단 앞에 서야 한다.");
        return false;
    }
    if (choice === "blood") {
        const cost = Math.max(5, Math.ceil(hero.hp / 3));
        if (hero.hp <= cost || hero.pack.length >= PACK_CAPACITY) {
            say(state, hero.hp <= cost ? "바칠 피가 모자라다." : "배낭이 꽉 찼다.");
            return false;
        }
        hero.hp -= cost;
        const reward = makeItem("scroll", "blessed enchant", state.nextItemId++, -1, -1);
        reward.blessed = true;
        addToPack(hero, reward);
        say(state, `피 ${cost}를 바쳤다. 축복받은 강화 주문서를 얻었다.`);
    } else if (choice === "hunger") {
        if (hero.food <= 400 || hero.pack.length >= PACK_CAPACITY - 1) {
            say(state, hero.food <= 400 ? "바칠 식량이 모자라다." : "배낭에 두 장을 담을 자리가 없다.");
            return false;
        }
        hero.food -= 400;
        addToPack(hero, makeItem("scroll", "magic mapping", state.nextItemId++, -1, -1));
        addToPack(hero, makeItem("scroll", "identify", state.nextItemId++, -1, -1));
        say(state, "허기 400을 바쳤다. 지도와 감정 주문서를 얻었다.");
    } else {
        const room = level.rooms[level.special!.room];
        const [spot] = roomSpots(level, room, 1, rng, [hero]);
        if (!spot) {
            say(state, "제단방에 수호자가 설 자리가 없다.");
            return false;
        }
        for (const m of level.monsters) {
            if (m.x > room.x && m.x < room.x + room.w - 1 && m.y > room.y && m.y < room.y + room.h - 1) m.awake = true;
        }
        const guardian = spawnMonster(randomMonsterChar(level.depth, rng), spot.x, spot.y, rng, rollChampionPrefix(level.depth, rng) ?? "blazing");
        guardian.altarGuardian = true;
        level.monsters.push(guardian);
        say(state, `${monsterName(guardian)} 수호자가 깨어났다. 쓰러뜨리면 보석을 남긴다.`);
    }
    level.altarUsed = true;
    recordRunAchievement(state, "altar", "제단의 힘을 사용했다");
    return true;
}

function inspectStatus(state: GameState, hero: Hero, who: number, kind: "origin" | "str" | "dexterity" | "constitution" | "charisma" | "intelligence" | "defense" | "wisdom") {
    const tag = `${who + 1}P▸ `;
    if (kind === "origin") {
        const origin = ORIGINS[hero.origin ?? "knight"];
        const advancement = hero.level < ADVANCE_LEVEL
            ? `전직: Lv ${ADVANCE_LEVEL} ${origin.advancedSkillName} 해금까지 ${ADVANCE_LEVEL - hero.level}레벨`
            : `전직: ${origin.advancedName} · ${origin.advancedSkillName}`;
        const skills = Object.entries(hero.weaponSkills ?? {}).map(([type, level]) => `${type} ${weaponSkillName(level)}/${weaponSkillName(weaponSkillMax(hero, type))}`).join(", ") || "무기 훈련 없음";
        say(state, `${tag}직업 · ${origin.advancedName} | 무기 숙련: ${skills} | ${advancement}`);
    } else if (kind === "str") {
        say(state, `${tag}St:${heroStr(hero)} · 기본 ${hero.str} · 최대 ${hero.maxStr}`);
    } else if (kind === "dexterity") {
        say(state, `${tag}Dx:${heroDexterity(hero)} · 명중·회피에 능력 보정이 적용된다`);
    } else if (kind === "constitution") {
        const constitution = heroConstitution(hero);
        const regenAmount = hero.level > 9 && constitution > 12 ? `1~${Math.min(hero.level - 9, constitution)}HP` : "1HP";
        say(state, `${tag}Co:${constitution} · 레벨업 체력 +${hpGainPerLevel(hero)} · 자연 회복 ${regenEvery(hero)}턴마다 ${regenAmount}`);
    } else if (kind === "charisma") {
        const factor = charismaPriceFactor(hero.charisma);
        say(state, `${tag}Ch:${hero.charisma} · 상점 구매가 ${Math.round(factor * 100)}%`);
    } else if (kind === "intelligence") {
        say(state, `${tag}In:${hero.intelligence} · 마법책 학습과 마력 회복에 쓰인다. 마법 계열 직업은 주문 시전에도 쓴다`);
    } else if (kind === "defense") {
        say(state, `${tag}AC:${heroArmorClass(hero)} · ${heroArmorClassTerms(hero).map((term) => `${term.why} ${term.n >= 0 ? "+" : ""}${term.n}`).join(" · ")}`);
    } else {
        say(state, `${tag}Wi:${hero.wisdom} · 레벨업 마력·마력 회복에 쓰인다. 다른 직업은 주문 시전에도 쓴다`);
    }
}

function act(state: GameState, cmd: Command): GameState {
    if (state.phase !== "playing") return state;
    const rng = rngOf(state);

    const hero = state.heroes[cmd.who ?? 0];
    if (!hero) return state;
    if (cmd.t === "inspectStatus") {
        inspectStatus(state, hero, cmd.who ?? 0, cmd.kind);
        return { ...state };
    }
    if (cmd.t === "toggleAutopickup") {
        hero.autoPickup = !hero.autoPickup;
        say(state, `자동 줍기를 ${hero.autoPickup ? "켰다" : "껐다"}.`);
        return { ...state };
    }
    const turnStart = { x: hero.x, y: hero.y };
    if (hero.hp <= 0) return state;

    if (hero.asleep > 0) {
        hero.asleep -= 1;
        say(state, "움직일 수 없다.");
        return finishTurn(state, hero, rng, true);
    }

    if (hero.stuck > 0 && cmd.t === "move") {
        hero.stuck -= 1;
        const target = monsterAt(state.level, hero.x + cmd.dx, hero.y + cmd.dy);
        if (!target) {
            say(state, "덫에 걸려 발이 안 떨어진다.");
            return finishTurn(state, hero, rng, true);
        }
    }

    // **외상인 것은 못 쓴다** — 마시고 읽고 쥐고 던지는 것은 값을 치른 뒤다. NetHack 은 쓰고
    // 나서 값을 매기지만(usage fee), 여기서는 한 자리에서 막는다. 내려놓기(돌려주기)는 된다.
    const owed = unpaidIn(hero, cmd);
    if (owed) {
        say(state, `${describe(owed, state.known, state.appearance)} — 아직 가게 물건이다. 값을 치르거나 도로 내려놓는다.`);
        return finishTurn(state, hero, rng, false);
    }

    let acted = false;
    let heldGuard = false;
    if (cmd.t === "rest") {
        if (hero.origin === "knight" && isDualWielding(hero)) {
            say(state, "이도류를 쓰는 동안에는 철벽의 자세를 취할 수 없다.");
        } else if (hero.origin === "knight") {
            hero.guarded = true;
            hero.guardTurns = 3;
            const guardArmor = hero.level >= ADVANCE_LEVEL ? ADVANCED_GUARD_BONUS : 2;
            say(state, `🛡️ 철벽의 자세를 취했다 (제자리 전투 3턴 방어 등급 -${guardArmor} / 받는 피해 2 경감).`);
        }
        acted = true;
    } else {
        switch (cmd.t) {
            case "move": {
                const moved = heroMove(state, hero, cmd.dx, cmd.dy, rng);
                acted = moved.acted;
                heldGuard = hero.guarded === true && hero.origin === "knight" && moved.fought && (hero.guardTurns ?? 0) > 0;
                break;
            }
            case "pickup":
                acted = pickUp(state, hero);
                break;
            case "fountain":
                acted = drinkFountain(state, hero, rng);
                break;
            case "dip":
                acted = dipFountain(state, hero, cmd.letter, rng);
                break;
            case "pray":
                acted = pray(state, hero, rng);
                break;
            case "descend":
                acted = descend(state, hero, rng);
                break;
            case "ascend":
                acted = ascend(state, hero, rng);
                break;
            case "quaff":
                acted = quaff(state, hero, cmd.letter, rng, cmd.target);
                break;
            case "read":
                acted = read(state, hero, cmd.letter, rng, cmd.target);
                break;
            case "study":
                acted = study(state, hero, cmd.letter, rng);
                break;
            case "write":
                acted = writeWithMarker(state, hero, cmd.markerLetter, cmd.paperLetter, cmd.kind, cmd.type, rng);
                break;
            case "cast":
                acted = cast(state, hero, cmd.spell, rng);
                break;
            case "eat":
                acted = eat(state, hero, cmd.letter, rng);
                break;
            case "tin":
                acted = tinCorpse(state, hero, cmd.kitLetter, cmd.corpseLetter);
                break;
            case "wield":
                acted = wield(state, hero, cmd.letter);
                break;
            case "offHand":
                acted = offHand(state, hero, cmd.letter);
                break;
            case "wear":
                acted = wear(state, hero, cmd.letter);
                break;
            case "drop":
                acted = drop(state, hero, cmd.letter, rng, cmd.count);
                break;
            case "give":
                acted = give(state, hero, cmd.letter);
                break;
            case "melt":
                acted = melt(state, hero, cmd.letter, rng);
                break;
            case "stash":
                acted = stash(state, hero, cmd.letter);
                break;
            case "unstash":
                acted = unstash(state, hero, cmd.slot);
                break;
            case "classSkill":
                acted = useClassSkill(state, hero, rng, cmd.ingredients, cmd.element);
                break;
            case "putOn":
                acted = putOn(state, hero, cmd.letter);
                break;
            case "removeRing":
                acted = removeRing(state, hero, cmd.letter);
                break;
            case "zap":
                acted = zap(state, hero, cmd.letter, cmd.dx, cmd.dy, rng);
                break;
            case "throw":
                acted = throwItem(state, hero, cmd.letter, cmd.dx, cmd.dy, rng);
                break;
            case "search":
                acted = search(state, hero, rng);
                break;
            case "use_relic":
                acted = useRelicCommand(state, hero, cmd.letter);
                break;
            case "altar":
                acted = useAltar(state, hero, cmd.choice, rng);
                break;
            case "socket":
                acted = socketGemCommand(state, hero, cmd.gearLetter, cmd.gemLetter);
                break;
            case "pay":
                acted = payShop(state, hero);
                break;
            case "sell":
                acted = sellItem(state, hero, cmd.letter);
                break;
        }
        if (hero.guarded && hero.origin === "knight" && !heldGuard) {
            hero.guarded = false;
            hero.guardTurns = 0;
            say(state, "🛡️ 철벽의 자세가 풀렸다.");
        }
    }

    const fled = cmd.t === "move" && (hero.x !== turnStart.x || hero.y !== turnStart.y)
        ? { hero, ...turnStart }
        : undefined;
    return finishTurn(state, hero, rng, acted, heldGuard, fled);
}

function refreshStingGlow(state: GameState): void {
    updateStingGlow(state, (h, glowing) => say(state,
        `${h.nick ?? `${state.heroes.indexOf(h) + 1}P`} ${glowing ? "스팅이 푸른빛을 띤다. 주변에 오크가 있다!" : "스팅의 푸른빛이 잦아들었다."}`));
}

function finishTurn(state: GameState, hero: Hero, rng: Rng, acted: boolean, heldGuard = false, fled?: { hero: Hero; x: number; y: number }): GameState {
    sayTag = "";
    if (!acted) {
        refreshStingGlow(state);
        state.rngState = rng.state;
        return { ...state };
    }

    state.turn += 1;
    const trollBodies = [
        ...state.level.items.filter((it) => it.corpseOf === "트롤" && !it.corpseTinned).map((corpse) => ({ corpse, anchor: { x: corpse.x, y: corpse.y } })), // i18n-ignore
        ...state.heroes.flatMap((h) => h.pack.filter((it) => it.corpseOf === "트롤" && !it.corpseTinned).map((corpse) => ({ corpse, anchor: h }))), // i18n-ignore
    ];
    for (const { corpse, anchor } of trollBodies) {
        if (state.turn - (corpse.corpseTurn ?? state.turn) >= 12 && rng.rnd(3) === 0) reviveCorpse(state, corpse, anchor, rng);
    }
    const decayed = (it: Item) => !!it.corpseOf && !it.corpseTinned && !/도마뱀|이끼/.test(it.corpseOf) && state.turn - (it.corpseTurn ?? state.turn) >= 250;
    state.level.items = state.level.items.filter((it) => !decayed(it));
    for (const h of state.heroes) h.pack = h.pack.filter((it) => !decayed(it));
    hero.turns += 1;
    const luckDriftPeriod = hero.hasAmulet || hero.deityAnger > 0 ? 300 : 600;
    if (hero.turns % luckDriftPeriod === 0 && hero.luck !== 0) {
        hero.luck -= Math.sign(hero.luck);
        say(state, `행운이 시간에 씻겨 ${hero.luck > 0 ? "+" : ""}${hero.luck}이(가) 되었다.`);
    }
    if (inShop(state.level, hero.x, hero.y)) recordRunAchievement(state, "shop", "상점에 들어섰다");

    for (const h of state.heroes) {
        if (h.prayerTimeout > 0) h.prayerTimeout -= 1;
        if (h.hp <= 0) continue;
        tickHunger(state, h, rng);
        if (hasAmuletType(h, "amulet of strangulation")) {
            h.hp -= 1;
            say(state, "교살 목걸이가 목을 조른다!");
        }
        regenerate(state, h, rng);
        bearCurse(state, h);
        if (h.blind > 0) h.blind -= 1;
        if (h.confused > 0) h.confused -= 1;
        if (h.detect > 0) h.detect -= 1;
        if (h.seeInvisible && h.seeInvisible > 0) h.seeInvisible -= 1;
        if (h.blind > 0) h.detect = 0;

        if (h.burnTurns && h.burnTurns > 0) {
            h.hp -= 2;
            h.burnTurns -= 1;
            say(state, "몸에 붙은 불로 2의 화염 피해를 입었다! (화상)");
        }

        for (const it of h.pack) {
            if (it.relicCooldown && it.relicCooldown > 0) {
                it.relicCooldown -= 1;
            }
        }

    }

    for (const m of [...state.level.monsters]) {
        if (m.burnTurns && m.burnTurns > 0 && m.hp > 0) {
            m.hp -= 2;
            m.burnTurns -= 1;
            say(state, `${monsterName(m)}이(가) 불길로 2의 지속 피해를 입었다.`);
            if (m.hp <= 0) {
                killMonster(state, m, rng, state.heroes[m.burnBy ?? 0] ?? state.heroes[0]);
            }
        }
    }

    shopUpkeep(state, hero);

    if (state.phase === "playing" && hero.hp > 0) {
        const pace = Math.max(1, state.heroes.filter((h) => h.hp > 0).length);
        state.pendingSteps = (state.pendingSteps ?? 0) + 1;
        if (state.pendingSteps >= pace) {
            state.pendingSteps = 0;
            state.monsterRound = (state.monsterRound ?? 0) + 1;
            monsterTurns(state, rng, fled);
        }
    }

    if (heldGuard && hero.guarded && hero.origin === "knight") {
        hero.guardTurns = Math.max(0, (hero.guardTurns ?? 0) - 1);
        if (hero.guardTurns === 0) {
            hero.guarded = false;
            say(state, "🛡️ 철벽의 자세가 풀렸다.");
        }
    }

    const coOp = state.heroes.length > 1;
    for (let i = 0; i < state.heroes.length; i++) {
        const h = state.heroes[i];
        if (h.hp <= 0 || !hasRing(h, "teleportation") || (coOp && (h !== hero || !fled))) continue;
        const p = freeSpot(state.level, rng, [state.level.stairs, ...state.heroes.filter((o) => o !== h)]);
        h.x = p.x;
        h.y = p.y;
        say(state, coOp ? `${i + 1}P 순간이동 반지가 몸을 무작위 장소로 옮겼다.` : "순간이동 반지가 몸을 무작위 장소로 옮겼다.");
    }

    computeFov(state.level, state.heroes);
    updateSeenItems(state);
    refreshStingGlow(state);

    if (state.phase === "playing") {
        for (const h of state.heroes) {
            if (h.hp > 0) continue;
            const lifeSaving = h.pack.findIndex((it) => it.id === h.wornAmuletId && it.type === "amulet of life saving");
            if (lifeSaving >= 0) {
                h.pack.splice(lifeSaving, 1);
                h.wornAmuletId = null;
                h.hp = Math.max(1, Math.ceil(h.maxHp / 2));
                h.burnTurns = 0;
                h.asleep = 0;
                h.confused = 0;
                h.blind = 0;
                say(state, "생명 구명 목걸이가 산산이 부서지며 죽음을 막았다!");
            }
            if (h.hp > 0) continue;
            const featherIdx = h.pack.findIndex((it) => it.kind === "relic" && it.type === "phoenix_feather");
            if (featherIdx < 0) continue;
            h.pack.splice(featherIdx, 1);
            h.hp = h.maxHp;
            h.burnTurns = 0;
            h.asleep = 0;
            h.confused = 0;
            h.blind = 0;
            say(state, "🔥 불사조의 깃털이 타오르며 영웅을 최대 생명력으로 부활시켰습니다! 🔥");
            for (const m of state.level.monsters) {
                if (Math.abs(m.x - h.x) <= 1 && Math.abs(m.y - h.y) <= 1) {
                    const pushSpot = freeSpot(state.level, rng, [...state.heroes, { x: m.x, y: m.y }]);
                    m.x = pushSpot.x;
                    m.y = pushSpot.y;
                }
            }
        }
        const down = state.heroes.filter((h) => h.hp <= 0);
        const newlyDowned = down.some((h) => !h.downedLogged);
        for (const h of down) {
            h.hp = 0;
            h.downedLogged = true;
        }
        for (const h of state.heroes) {
            if (h.hp > 0) h.downedLogged = false;
        }
        if (down.length === state.heroes.length) {
            state.phase = "dead";
            if (!state.epitaph) {
                state.epitaph = `지하 ${state.level.depth}층에서 쓰러졌다. 금화 ${state.heroes[0].gold}.`;
            }
            revealAll(state.level);
        } else if (newlyDowned) {
            say(state, "동료가 쓰러졌다. 살아서 더 깊은 층에 닿으면 일으킬 수 있다.");
        }
    }

    state.rngState = rng.state;
    return { ...state };
}

export type Condition = "healthy" | "hurt" | "half" | "dying";

export interface Sighting {
    id: number;
    ch: string;
    name: string;
    known: boolean;
    kills: number;
    level?: number;
    defense?: number;
    damage?: string[];
    exp?: number;
    hp?: number;
    traits?: string[];
    mean?: boolean;
    condition: Condition;
    distance: number;
    awake: boolean;
}

function conditionOf(m: Monster): Condition {
    const r = m.hp / Math.max(1, m.maxHp);
    if (r > 0.99) return "healthy";
    if (r > 0.6) return "hurt";
    if (r > 0.25) return "half";
    return "dying";
}

export function survey(state: GameState): Sighting[] {
    const { level } = state;
    const hero = state.heroes[0];
    return level.monsters
        // 정령은 조사할 적이 아니다 — 도감의 몬스터 표 밖이기도 하다.
        .filter((m) => m.hp > 0 && !m.spirit && (isVisible(level, m.x, m.y) || hero.detect > 0))
        .map((m) => {
            const kills = state.bestiary[m.def.ch] ?? 0;
            const base: Sighting = {
                id: m.id,
                ch: m.def.ch,
                name: m.def.name,
                known: kills > 0,
                kills,
                condition: conditionOf(m),
                distance: Math.max(Math.abs(m.x - hero.x), Math.abs(m.y - hero.y)),
                awake: m.awake,
            };
            if (kills === 0) return base;
            return {
                ...base,
                level: m.def.level,
                defense: defenseOf(m.def.armor),
                damage: m.def.damage,
                exp: m.def.exp,
                hp: m.def.hp,
                mean: m.def.mean,
                traits: m.def.traits ?? [],
            };
        })
        .sort((a, b) => a.distance - b.distance);
}

export interface BestiaryRow {
    ch: string;
    name: string;
    kills: number;
    level: number;
    defense: number;
    damage: string[];
    exp: number;
    hp: number;
    mean: boolean;
    traits: string[];
    depths: { min: number; max: number } | null;
    special: string | null;
    hasSpecial: boolean;
    suffered: number;
}

export function bestiaryRows(
    bestiary: Record<string, number>,
    specials: Record<string, number> = {},
): BestiaryRow[] {
    return Object.keys(MONSTERS)
        .filter((ch) => (bestiary[ch] ?? 0) > 0)
        .map((ch) => {
            const d = MONSTERS[ch];
            const suffered = specials[ch] ?? 0;
            return {
                ch,
                name: d.name,
                kills: bestiary[ch],
                special: suffered > 0 ? (d.special ?? null) : null,
                hasSpecial: d.special !== undefined,
                suffered,
                level: d.level,
                defense: defenseOf(d.armor),
                damage: d.damage,
                exp: d.exp,
                hp: d.hp,
                depths: depthRange(ch),
                mean: d.mean,
                traits: d.traits ?? [],
            };
        })
        .sort((a, b) => a.level - b.level || a.ch.localeCompare(b.ch));
}

export type BestiarySlot = (BestiaryRow & { known: true }) | { ch: string; name: "???"; kills: 0; known: false };

export function bestiarySlots(bestiary: Record<string, number>, specials: Record<string, number> = {}): BestiarySlot[] {
    const known = new Map(bestiaryRows(bestiary, specials).map((row) => [row.ch, row]));
    return Object.keys(MONSTERS).sort().map((ch) => {
        const row = known.get(ch);
        return row ? { ...row, known: true } : { ch, name: "???", kills: 0, known: false };
    });
}

export function bestiaryProgress(bestiary: Record<string, number>): { found: number; total: number } {
    return {
        found: Object.keys(MONSTERS).filter((ch) => (bestiary[ch] ?? 0) > 0).length,
        total: Object.keys(MONSTERS).length,
    };
}

function scoreOf(gold: number, deepest: number, amulet: boolean): number {
    return gold + (amulet ? 10000 : 0) + deepest * 50;
}

export function score(state: GameState): number {
    return scoreOf(partyGold(state) + partyAdornmentValue(state), state.deepest, partyAmulet(state));
}

export function partyGold(state: GameState): number {
    return (
        state.heroes.reduce((n, h) => n + h.gold, 0) +
        (state.benched?.reduce((n, h) => n + h.gold, 0) ?? 0)
    );
}

function partyAdornmentValue(state: GameState): number {
    return [...state.heroes, ...(state.benched ?? [])]
        .flatMap((hero) => hero.pack)
        .filter((it) => it.kind === "ring" && it.type === "adornment").length * 10;
}

export function partyAmulet(state: GameState): boolean {
    return state.heroes.some((h) => h.hasAmulet) || !!state.benched?.some((h) => h.hasAmulet);
}

export function tombScore(t: Tomb): number {
    return scoreOf(t.gold, t.depth, t.amulet ?? t.won);
}

export interface Standing {
    /** 몇 등인가. **같은 점수는 같은 등수다** — 나란한 두 판의 순서를 시계가 정하면 안 된다. */
    place: number;
    total: number;
    best: number;
    shared: boolean;
}

export function standing(mine: number, tombs: Tomb[]): Standing {
    const scores = tombs.map(tombScore);
    return {
        place: scores.filter((s) => s > mine).length + 1,
        total: Math.max(1, scores.length),
        best: scores.length > 0 ? Math.max(...scores) : mine,
        shared: scores.filter((s) => s === mine).length > 1,
    };
}

function secretWallGlyph(level: Level, x: number, y: number): "-" | "|" {
    const horizontal = tileAt(level, x - 1, y) === T.WALL_H || tileAt(level, x + 1, y) === T.WALL_H;
    const vertical = tileAt(level, x, y - 1) === T.WALL_V || tileAt(level, x, y + 1) === T.WALL_V;
    return vertical && !horizontal ? "|" : "-";
}

export function glyphAt(
    state: GameState,
    x: number,
    y: number,
    who = 0,
): { ch: string; kind: string; ink?: string } | null {
    const { level } = state;
    const hero = state.heroes[who] ?? state.heroes[0];
    if (!inBounds(x, y)) return null;
    const flags = level.flags[idx(x, y)];
    const visible = (flags & 2) !== 0;
    const seen = (flags & 1) !== 0;
    if (!seen) return null;

    const face = (h: Hero) => (h.hp > 0 ? "@" : "†");
    if (hero.x === x && hero.y === y) return { ch: face(hero), kind: "hero" };
    const other = state.heroes.find((h) => h !== hero && h.x === x && h.y === y);
    if (other) return { ch: face(other), kind: "ally" };

    if (visible || hero.detect > 0 || hasRing(hero, "warning") || hasAmuletType(hero, "amulet of ESP")) {
        const m = monsterAt(level, x, y);
        if (m && (!m.def.invisible || hasRing(hero, "see invisible") || (hero.seeInvisible ?? 0) > 0 || hero.detect > 0) && (visible || hero.detect > 0 || hasRing(hero, "warning") || hasAmuletType(hero, "amulet of ESP"))) {
            if (visible && peacefulShk(level, m)) return { ch: m.def.ch, kind: "shopkeeper" };
            if (m.spirit) return { ch: m.def.ch, kind: visible ? `spirit-${m.spirit.element}` : "monster-sensed" };
            return { ch: m.def.ch, kind: visible ? "monster" : "monster-sensed" };
        }
    }
    const it = itemAt(level, x, y);
    if (it && (visible || seen)) return { ch: itemChar(it.kind), kind: `item-${it.kind}`, ink: itemInk(it, state.appearance) };

    const trap = level.traps.find((t) => t.x === x && t.y === y && t.found);
    if (trap) return { ch: "^", kind: visible ? "trap" : "trap-dim" };

    const t = tileAt(level, x, y);
    if (level.upStairs && level.upStairs.x === x && level.upStairs.y === y) {
        return { ch: "<", kind: "stairs" };
    }
    if (level.anvil && level.anvil.x === x && level.anvil.y === y) {
        return { ch: "&", kind: visible ? "anvil" : "anvil-dim" };
    }
    const altar = level.transmuteAltar;
    if (altar && altar.x === x && altar.y === y) {
        return { ch: "_", kind: visible && altar.uses > 0 ? "altar" : "altar-dim" };
    }
    if (fountainAt(level, x, y)) {
        return { ch: "{", kind: visible ? "fountain" : "fountain-dim" };
    }
    switch (t) {
        case T.FLOOR:
            return { ch: ".", kind: visible ? "floor" : "floor-dim" };
        case T.WALL_H:
            return { ch: "-", kind: visible ? "wall" : "wall-dim" };
        case T.WALL_V:
            return { ch: "|", kind: visible ? "wall" : "wall-dim" };
        case T.DOOR:
            return { ch: "+", kind: visible ? "door" : "door-dim" };
        case T.SECRET:
            return { ch: secretWallGlyph(level, x, y), kind: visible ? "wall" : "wall-dim" };
        case T.CORRIDOR:
        case T.PASSAGE:
            return { ch: "#", kind: visible ? "corridor" : "corridor-dim" };
        case T.STAIRS:
            return { ch: ">", kind: "stairs" };
        case T.POOL:
            return { ch: "}", kind: visible ? "pool" : "pool-dim" };
        default:
            return null;
    }
}

export { MAP_H, MAP_W };
