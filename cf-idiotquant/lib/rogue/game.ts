/**
 * 판이 도는 자리 — 명령 하나가 들어오면 턴 하나가 지나간다.
 *
 * **화면은 규칙을 계산하지 않는다.** `perform(state, cmd)` 하나로만 판이 바뀌고, 화면은
 * 돌아온 것을 그릴 뿐이다. 예전 게임이 무너진 자리가 그것이었다 — 판단이 화면에도
 * 있어서 규칙이 두 벌이 됐다.
 *
 * 턴의 차례는 언제나 같다:
 *   ① 내가 한다 → ② 배고픔·회복 → ③ 몬스터가 한다 → ④ 다시 본다(FOV) → ⑤ 죽었나
 *
 * 이 차례를 건너뛰는 길을 만들지 말 것. 「벽을 들이받았다」처럼 **아무 일도 안 일어난
 * 행동은 턴을 안 쓴다** — 그것이 원작이고, 그래야 배고픔 시계가 거짓말을 안 한다.
 */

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
// **타입만** 가져온다 — 지난 판의 모양일 뿐이라 실행할 때는 사라진다(저장소를 안 끌어온다).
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

/**
 * 명령 하나 — **누가 하는지**까지.
 *
 * `who` 는 `state.heroes` 의 칸 번호이고, 없으면 `0`(방장)이다. 그래서 **단독 플레이의
 * 명령은 한 글자도 안 바뀐다** — 옛 명령이 그대로 돌고, 테스트도 그대로 산다.
 *
 * 한 자리에 붙인다. 열아홉 갈래마다 적으면 새 명령을 더하는 날 하나를 빠뜨린다.
 */
export type Command = Action & { who?: number };

/**
 * ` (피해 3d4+2)` — 착용한 **그 물건의 성능.**
 *
 * 내 명중·피해·방어도가 아니라 **물건 몫**이다. 한때 갑옷을 입으면 내 방어 등급을
 * 적었는데, 그건 (ㄱ) 물건이 아니라 나의 값이고 (ㄴ) 화면의 「방어도」와 방향이
 * 반대인 옛 등급이라 「입었더니 숫자가 내려갔다」로 읽혔다.
 *
 * 배낭 줄과 **같은 자리**(`itemPower`)에서 낸다. 둘이 갈리면 배낭에는 18 이라 적히고
 * 입을 때는 다른 숫자가 뜬다.
 */
function withPower(it: Item, state: GameState): string {
    const p = itemPower(it, state.known);
    return p ? ` (${p})` : "";
}

/** 메시지는 여기로만 들어온다 — 화면이 직접 밀어 넣지 않는다. */
/**
 * 협동에서 **지금 말하는 사람** — `perform` 이 명령 동안만 켜 둔다(`1P▸ `). 몬스터의 차례
 * (`finishTurn`)에 나는 말에는 안 붙는다: 그 말은 누구의 행동도 아니다.
 * 계산 줄(`DETAIL`)에는 안 붙인다 — 화면이 그 앞머리로 계산 줄을 가린다.
 */
let sayTag = "";

function say(state: GameState, ...lines: string[]) {
    for (const l of lines) {
        if (!l) continue;
        // 전투 계산 줄은 `DETAIL` 표지로 화면이 따로 접어 그린다. 그 줄을 제외한 모든
        // 기록에는 그 순간의 턴을 앞에 남겨, 사건의 순서를 지난 판에서도 알 수 있게 한다.
        if (l.startsWith(DETAIL)) state.messages.push(l);
        else {
            // 허기처럼 **다른 사람의 상태**를 이미 `2P `로 밝힌 줄에는, 명령한 사람의
            // 표식을 한 번 더 붙이지 않는다. 그러면 `1P▸ 2P 시장…`이 되어 색도 주체도
            // 첫 사람에게 잘못 붙는다.
            const player = sayTag && !/^\d+P(?:▸)? /.test(l) ? sayTag : "";
            state.messages.push(`T:${state.turn} ${player}${l}`);
        }
    }
    // 기록은 판이 끝날 때까지 모두 남긴다. 위쪽 메시지 창은 두 줄만 보여 주지만,
    // 기록 판에서는 처음부터 끝까지 되짚을 수 있어야 한다.
}

/** 판 안의 업적은 결산을 위해서만 기록한다 — 보상이나 게임 규칙에는 영향을 주지 않는다. */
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

/**
 * 이 층에 몬스터와 물건을 흩뿌린다.
 *
 * 깊을수록 몬스터가 많다. **물건도 깊이를 탄다** — 개수가 아니라 **등급**이 (`items.ts`
 * 의 `depth` 와 `itemTier`). 금화는 액수가 는다.
 *
 * 종류를 고르는 확률(금화냐 물약이냐 무기냐)은 층을 안 탄다 — 그것까지 층에 맡기면
 * 깊은 층에서 식량이 안 나와 굶어 죽는 까닭이 운이 된다.
 */
/**
 * 한 층에 놓는 강화 주문서의 상한과, 가뭄 보정.
 *
 * **보정은 늦게 켠다**(`DROUGHT_GRACE`). 한 층에 물건이 서너 개뿐이라 「이번 층에 강화가
 * 없다」는 세 층에 두 번꼴로 일어나는 **보통 일**이다. 그걸 굶었다고 치고 곧바로 보정하면
 * 보정이 늘 켜져 있는 셈이 되어, 층별 가중치(6~11)를 12~14 로 밀어 올린다 — 실제로
 * 그랬다. 이 규칙이 없애려는 것은 평균이 아니라 **다섯 층 연속 없는 판**이다.
 */
const ENCHANT_PER_FLOOR = 2;
/** 일반 분배의 층 단위 상한 — 추가 식량은 이 통과 따로 선다. */
const FLOOR_ITEM_CAP = 8;
const FLOOR_GEAR_CAP = 5;
const FLOOR_RING_CAP = 1;
/** 식량 없이 이만큼 지나면 다음 층에 하나를 보장한다. */
const FOOD_GRACE = 4;
/** 추가 입 한 명당 일반 드롭과 별도로 놓는 식량 한 개. */
const FOOD_PER_EXTRA_MOUTH = 2;
/** 특수 방의 기본 몫과, 무기고의 등급 보너스. */
const SPECIAL_BASE = 2;
const ARMORY_TIER_UP = 2;
/** 금고 안에 놓는 물건 수 — 적게. 많으면 파는 것이 아니라 터는 것이 된다. */
const VAULT_ITEMS = 3;
/** 금고의 등급 보정 — 층보다 두 칸 위. 벽을 뚫은 값이다. */
const VAULT_TIER_UP = 2;
const DROUGHT_GRACE = 2;
const DROUGHT_STEP = 1.0;

/** 일부 기존 호출부와 외부 도구를 위한 파티의 자연 Luck 조회다. 아이템 생성에는 쓰지 않는다. */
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
    // **가게가 먼저다** — 주인과 진열품이 자리를 잡아야 몬스터(`freeSpot`)가 그 위에 안 선다.
    stockShop(state, level, rng);
    const monsterCount = level.bigRoom
        ? rng.between(12, 15)
        : rng.rnd(4) + 2 + Math.floor(level.depth / 3);
    for (let i = 0; i < monsterCount; i++) {
        const p = freeSpot(level, rng, [...state.heroes, level.stairs]);
        const prefix = rollChampionPrefix(level.depth, rng);
        const m = spawnMonster(randomMonsterChar(level.depth, rng), p.x, p.y, rng, prefix ?? undefined);
        // NetHack Rogue의 은신: 혼자 잠입한 도적 앞에서는 평범한 적 일부가 처음부터
        // 잠든 채 선다. 협동에서는 다른 동료가 곧바로 깨울 수 있으므로 이 값도 혼자일 때만 준다.
        if (state.heroes.length === 1 && state.heroes[0].origin === "rogue" && !prefix && m.awake && rng.chance(0.5)) {
            m.awake = false;
        }
        if (level.mutator === "frenzy") {
            m.speed = 1;
        }
        level.monsters.push(m);
    }

    // **총량은 층이 정하고, 자리는 방들이 넓이 몫만큼 나눠 갖는다.**
    const dry = Math.max(0, state.enchantDrought - DROUGHT_GRACE);
    const scale = level.depth === 1 ? 0 : 1 + DROUGHT_STEP * dry;

    const sp = level.special;
    const def = sp ? SPECIAL_ROOMS[sp.kind] : null;
    const quota = floorQuota(level.depth, rng);
    const ns = def ? Math.round(SPECIAL_BASE * def.kappa) : 0;
    const borrow = def ? Math.max(0, Math.floor((ns - SPECIAL_BASE) / 2)) : 0;
    // **금고도 층에서 꾸어 간다.** 처음에는 쿼터 밖에 얹었는데, 그러면 「총량은 층이
    // 정한다」가 깨져서 금고가 난 층만 물건이 불어난다(테스트가 바로 잡았다: 한 층에 12개).
    // 꾸어 가면 **양이 아니라 질**이 상이 된다 — 판 사람은 같은 개수를 두 칸 위 등급으로 받는다.
    // `+1` 은 굴착 지팡이 몫이다. 그것도 이 층에 놓는 물건이라 같이 센다.
    const vaultRoom = level.rooms.findIndex((r) => r.vault);
    const vaultBorrow = vaultRoom >= 0 ? VAULT_ITEMS + 1 : 0;
    const ng = Math.max(2, (def ? Math.max(2, quota - borrow) : quota) - vaultBorrow);

    let enchants = 0;
    let gear = 0;
    let rings = 0;
    let foods = 0;
    let placed = 0;
    let relicPlaced = false;

    /** 한 층의 상한들 — 넘으면 **버리지 않고 다른 것으로 바꾼다**(총량은 층이 정한다). */
    // 일반 드롭은 인원수와 무관하다. 식량 가중치를 키우면 무기·방어구를 비롯한 다른
    // 분류가 같이 깎이므로, 늘어난 입의 몫은 아래에서 별도 식량으로 더한다.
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

        // 희귀 전설 유물 스폰 (food나 enchant가 아닐 때만)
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

        // 2층 이상에서 8% 확률로 소모품 대신 원소 보석 스폰
        if ((cat === "potion" || cat === "scroll") && level.depth >= 2 && rng.rnd(100) < 8) {
            const gemType = rng.pick(GEMS) ?? "ruby";
            level.items.push(makeItem("gem", gemType, state.nextItemId++, p.x, p.y));
            return;
        }

        // 무기고는 **등급이 두 칸 위**다 — 무기고에서 단검이 나오면 무기고가 아니다.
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
        // **`put` 을 지난다** — 층의 상한(강화 장수·장비 수·총량)을 금고라고 비켜 가지 않는다.
        for (const p of roomSpots(level, level.rooms[vaultRoom], VAULT_ITEMS, rng, [])) {
            put(p, undefined, VAULT_TIER_UP);
        }
        // **열쇠도 일반 물건과 같은 분배를 타고, 같은 상한을 센다.** `freeSpot` 으로 아무
        // 데나 놓았더니 특수 방 안에까지 떨어져 그 방의 몫(κ)을 넘겼다 — 그것도 테스트가 잡았다.
        const [way] = itemSpots(level, 1, rng, avoid, sp ? sp.room : null);
        if (way && placed < FLOOR_ITEM_CAP) {
            // **충전을 굴려서 놓는다** — `makeItem` 만 부르면 `0회` 짜리가 나가고, 그러면
            // 금고를 여는 유일한 열쇠가 죽은 물건이라 그 방은 열 수 없다. 지도 검사는
            // 「지팡이가 놓여 있다」까지만 보므로 이 자리는 그쪽으로 안 잡힌다.
            const key = makeItem("wand", "digging", state.nextItemId++, way.x, way.y);
            key.charges = rollCharges(rng);
            level.items.push(key);
            placed++;
        }
    }

    for (const p of itemSpots(level, ng, rng, avoid, sp ? sp.room : null)) put(p);

    // 추가 식량은 일반 분배·장비 상한과 다른 통이다. 특수 방의 `food: 0`을 뒤집지 않도록
    // 그 방 밖의 빈 칸에만 놓는다. 그래서 파티가 커져도 장비 확률은 그대로다.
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

/**
 * 그 깊이의 층으로 옮겨 선다.
 *
 * **가 본 층이면 떠난 그대로 다시 펼친다** — 밝혀 둔 지도도, 두고 온 물건도, 잡다 만
 * 놈도 그 자리에 있다. 처음 가는 층이면 그때 판다.
 *
 * 층이 두 벌이 되지 않게 **떠나는 층을 먼저 넣고 들어갈 층을 뺀다.** 넣기만 하고 안
 * 빼면 `state.level` 과 `state.levels[depth]` 가 같은 층을 가리키고, 어느 날 한쪽만
 * 바뀐다.
 *
 * 서는 자리는 **온 방향**이 정한다. 내려왔으면 올라가는 계단 위, 올라왔으면 내려가는
 * 계단 위 — 온 길이 발밑에 있어야 지도가 읽힌다. `fall` 만 예외다: 바닥이 꺼져
 * 떨어진 것이라 계단을 안 거쳤고, 그래서 아무 데나 처박힌다.
 *
 * **새 판도 `above` 다.** 지하 1층은 지상에서 계단을 밟고 내려온 자리이고, 발밑의 그
 * 계단이 곧 나가는 문이다(`ascend`). 예전에는 새 판과 함정 추락이 `start` 한 값을
 * 같이 썼는데, 둘은 「계단을 거쳤나」가 정반대라 한 값으로 묶일 수 없다.
 */
function enterLevel(state: GameState, depth: number, rng: Rng, from: "above" | "below" | "fall") {
    // **외상을 든 채 층을 떠나면 훔친 것이다** — 구멍으로 떨어졌든 발밑을 팠든 같다.
    if (state.level) for (const h of state.heroes) if (h.pack.some((it) => it.unpaid)) robShop(state, h);
    if (state.level) {
        // **정령은 층을 못 넘는다** — 그 층에 매인 것이다(새 층에서는 곧바로 다시 부른다). 두고 온 층에
        // 남겨 두면 되돌아왔을 때 주인 없이 서 있다.
        state.level.monsters = state.level.monsters.filter((m) => !m.spirit);
        state.levels[state.level.depth] = state.level;
    }
    const seen = state.levels[depth];
    const level = seen ?? buildLevel(depth, rng, undefined, isBigRoomDepth(state.seed, depth));
    delete state.levels[depth];

    const back = from === "above" ? level.upStairs : from === "below" ? level.stairs : null;
    const start = back ?? freeSpot(level, rng, [level.stairs]);
    // **파티가 같이 옮겨 간다.** 층은 하나뿐이라(`state.level`) 둘이 다른 층에 있을 수 없고,
    // 쓰러진 사람도 업고 간다 — 두고 가면 살릴 길이 없다.
    // 먼저 전원을 판 밖으로 치워 두고 한 명씩 세운다 — 옛 층의 좌표가 곁 찾기를 막지 않게.
    for (const h of state.heroes) h.x = h.y = -1;
    state.level = level;
    // 첫 사람은 계단 위, 나머지는 **그 곁에** 선다 — 한 칸에 둘이 서지 않는다.
    state.heroes.forEach((h, i) => {
        const p = i === 0 ? start : besideFree(state, start, rng);
        h.x = p.x;
        h.y = p.y;
    });
    // **살아서 더 깊은 층에 닿으면 쓰러진 동료가 일어난다** — 최대 체력의 1/4 로.
    //
    // **내려갈 때만이다**(계단·함정으로 떨어지기). 올라가서 살리면 두 층 사이를 오르내리는
    // 것만으로 공짜 부활이 되고, 「깊이 들어가야 산다」는 무게가 사라진다.
    //
    // 협동일 때만이다. 혼자면 쓰러지는 순간 판이 끝나므로 여기까지 오지 않는다.
    // 이 규칙이 살아남은 사람에게 「계단까지 간다」는 구체적인 목표를 준다 — 판이 그냥
    // 끝나지 않고, 도망이 곧 동료를 살리는 길이 된다.
    if (state.heroes.length > 1 && from !== "below") {
        for (const h of state.heroes) {
            if (h.hp > 0) continue;
            h.hp = Math.max(1, Math.floor(h.maxHp / 4));
            // **배도 같이 일으킨다.** 굶어 쓰러진 사람은 `food` 가 죽음선(`-200`) 아래 그대로라
            // 체력만 채우면 **다음 한 걸음에 도로 쓰러진다** — 일으킨 것이 아니라 한 턴을
            // 빌려준 것이 된다. 올리는 것은 죽음선 위 딱 한 칸(`Faint`)까지다: 살아났을
            // 뿐이지 먹은 것은 아니다.
            h.food = Math.max(h.food, REVIVE_FOOD);
            h.burnTurns = 0;
            h.asleep = 0;
            h.confused = 0;
            h.blind = 0;
            // 「굶어 죽었다」는 **일어난 사람의 비문이 아니다.** 안 지우면 나중에 판이 끝날 때
            // `if (!state.epitaph)` 가 그 옛 문구를 그대로 쓴다.
            state.epitaph = "";
            say(state, tr("rogueGame.enterLevel.m1"));
        }
    }
    // 이미 살던 층에 몬스터와 물건을 또 뿌리면 갈 때마다 불어난다.
    if (!seen) {
        level.mutator = rollFloorMutator(depth, rng);
        populate(state, level, rng);
        if (level.mutator) {
            say(state, FLOOR_MUTATOR_DEFS[level.mutator].banner);
        }
    }
    computeFov(level, state.heroes);
    state.deepest = Math.max(state.deepest, depth);
    if (depth === 5) recordRunAchievement(state, "depth-5", tr("rogueGame.enterLevel.m2"));
    if (depth === 10) recordRunAchievement(state, "depth-10", tr("rogueGame.enterLevel.m3"));
    if (depth === AMULET_LEVEL) recordRunAchievement(state, "depth-26", tr("rogueGame.enterLevel.m4"));
}

/** 시야 내에 들어온 바닥의 물건들을 이번 판 목격 목록에 기록한다. */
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

/**
 * 지난 판에서 들고 온 상자를 **이 판의 물건으로 앉힌다.**
 *
 * 저장소에서 꺼낸 물건은 **지난 판의 `id`** 를 달고 있다. 그대로 두면 이 판이 새로 빚는
 * 물건과 번호가 겹치고, `takeFromPack`·`itemAt` 이 전부 `id` 로 찾으므로 **엉뚱한 것이
 * 사라진다.** 그래서 앉히는 자리에서 번호를 다시 매긴다.
 *
 * 칸 수 상한도 여기서 한 번 더 자른다 — 저장소의 값은 남이 고칠 수 있는 파일이다.
 */
function seatChest(state: GameState, hero: Hero, chest: Item[]): void {
    hero.chest = chest.slice(0, CHEST_SLOTS).map((it) => {
        const seated = { ...it, id: state.nextItemId++, x: -1, y: -1 };
        delete seated.letter;
        return seated;
    });
}

/**
 * 이 사람의 상자를 저장소의 것으로 **맞춘다.**
 *
 * 상자의 진짜 자리는 판이 아니라 **그 사람**이다. 한 사람이 판을 둘 들고 있을 수 있어서다 —
 * 혼자 하던 판을 세워 두고 남의 방에 손님으로 들어가면, 그 사람의 상자를 아는 판이 둘이 된다.
 * 둘을 화해시키는 규칙은 하나다: **저장소가 참이고, 판을 되읽을 때 그쪽에 맞춘다.**
 *
 * 판에도 상자를 적는 까닭은 온라인이다 — 손님은 방장이 보낸 판(`init`)으로만 제 상자를 본다.
 */
export function setChest(state: GameState, who: number, chest: Item[]): GameState {
    const hero = state.heroes[who];
    if (!hero) return state;
    seatChest(state, hero, chest);
    return { ...state };
}

/**
 * 새 판.
 *
 * `bestiary`, `specials`, `itemCodex`, `itemUsage`, `chest` 는 **지난 판에서 이어받는 것
 * 전부**다. 부르는 쪽(화면)이 저장소에서 꺼내 넘긴다 — 엔진이 `localStorage` 를 알면
 * 테스트가 브라우저를 필요로 하게 된다.
 */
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
        // 아래에서 곧바로 덮는다. 타입을 채우기 위한 빈 층.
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
    say(state, tr("rogueGame.newGame.m1"));
    return state;
}

/**
 * 영웅 하나를 빚고 **그가 아는 것을 판에 올린다.**
 *
 * `newGame` 과 `joinGame` 이 **같이 쓴다** — 갈라 두면 손님만 제 직업의 지식을 못 받는
 * 날이 온다.
 *
 * **아는 것(`known`)은 파티가 같이 든다.** 고서 연구자가 합류하면 방장도 주문서를 읽을
 * 줄 알게 된다 — 시야를 합치는 것과 같은 결이다(등을 맡긴 사람이 아는 것은 나도 안다).
 */
function makePartyHero(state: GameState, rng: Rng, origin: HeroOrigin): Hero {
    const hero = makeHero(rng, () => state.nextItemId++, origin);
    // 처음 쥔 것은 무엇인지 안다 — 손질 정도까지. 제 손에 들려 온 장비다.
    for (const it of hero.pack) {
        const k = `${it.kind}:${it.type}`;
        state.known[k] = true;
        state.itemCodex[k] = true;
        it.plusKnown = true;
    }
    // 연금술사는 시작부터 모든 물약의 정체를 안다.
    if (origin === "alchemist") {
        for (const pot of Object.keys(POTIONS)) {
            const k = `potion:${pot}`;
            state.known[k] = true;
            state.itemCodex[k] = true;
        }
    } else if (origin === "scholar") {
        // 고서 연구자는 시작부터 모든 주문서와 지팡이의 정체를 안다.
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

/**
 * 손님 하나를 판에 들인다 — **방장 곁에** 세운다.
 *
 * 핫시트도 온라인도 이 자리를 쓴다. 자리를 층 아무 데나(`freeSpot`) 주면 둘이 서로를
 * 못 찾은 채 시작한다 — **같이 들어왔으면 같이 서 있어야** 한다. 곁에 설 칸이 하나도
 * 없으면(벽장 같은 방) 그때는 층에서 찾는다. 그래도 판은 굴러가야 한다.
 *
 * **턴을 안 쓴다** — 합류는 세상을 바꾸는 행동이 아니라 사람이 하나 느는 일이다
 * (`survey` 와 같은 자리, 못 박은 규칙 3).
 */
/**
 * 동료 하나를 보낸다 — **그 자리만** 비운다. 방장(`heroes[0]`)은 못 보낸다.
 *
 * `who` 를 안 주면 옛 뜻 그대로 `heroes[1]`(핫시트 동료 · 온라인 손님이 하나뿐이던 시절의
 * 자리)이다. 한 화면 협동은 방장이 쓰러져 있으면 못 보낸다. 온라인 참가자(`guestKey`)의
 * 접속 종료는 방장의 생존 여부와 무관하게 처리한다.
 *
 * **가운데 자리가 빠지면 뒤엣사람들의 칸 번호가 하나씩 당겨진다.** 몬스터가 쥐고 있던
 * 어그로(`target`)는 사람의 **칸 번호**라 그대로 두면 엉뚱한 사람을 쫓는다 — 떠난 자리를
 * 쫓던 것은 지우고, 그 뒤를 쫓던 것은 하나씩 당긴다. 화면 쪽의 `who`(누가 조종하는가)는
 * 판의 값이 아니라 **화면이 따로 챙긴다**(온라인은 `guestKey` 로 제 칸을 다시 찾는다).
 */
export function leaveGame(state: GameState, who = 1): GameState {
    const hero = state.heroes[who];
    if (!hero || who === 0) return state;
    if (state.heroes[0].hp <= 0 && !hero.guestKey) {
        say(state, tr("rogueGame.leaveGame.m1"));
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
    say(state, tr("rogueGame.leaveGame.m2"));
    return { ...state };
}

/**
 * `at` 곁의 빈 칸 — 다른 영웅도 몬스터도 없는 곳. 곁이 다 찼으면 층 아무 데나.
 * **영웅은 한 칸에 둘이 안 선다** — 합류·층 이동이 다 이 자리를 쓴다.
 */
function besideFree(state: GameState, at: Pos, rng: Rng): Pos {
    const taken = (x: number, y: number) =>
        state.heroes.some((h) => h.x === x && h.y === y) ||
        state.level.monsters.some((m) => m.x === x && m.y === y);
    const beside = ALL_DIRS.map((d) => ({ x: at.x + d.dx, y: at.y + d.dy })).find(
        (p) => inBounds(p.x, p.y) && walkable(tileAt(state.level, p.x, p.y)) && !taken(p.x, p.y),
    );
    return beside ?? freeSpot(state.level, rng, state.heroes);
}

/** 지도 한 칸에 2×2 로 앉힐 수 있는 글자 수. */
export const NICK_MAX = 4;

/**
 * 지도에 적을 **이름 넉 자**로 다듬는다 — 길이·글자·대소문자를 **여기 한 자리**에서 정한다.
 *
 * 남이 보낸 값이 그대로 화면에 그려지는 자리다(온라인의 `hello`). 흘려보내면 한 칸에
 * 열 글자짜리가 들어와 지도를 덮거나, 줄바꿈 하나로 칸이 두 줄이 된다.
 *
 *   · **문자·숫자·기호**만 — 빈칸·줄바꿈·제어문자는 지도 한 칸을 깨므로 버린다.
 *   · **넉 자까지** — 2×2 로 그리는 자리라 그 이상은 그릴 데가 없다. 한글도 영문과
 *     똑같이 한 자로 센다(이름표가 글자마다 제 자리를 가로로 눌러 앉힌다).
 *
 * 남는 것이 없으면 `undefined` — 이름표를 안 달고 `@` 그대로 간다.
 */
export function cleanNick(raw: unknown): string | undefined {
    if (typeof raw !== "string") return undefined;
    const chars = Array.from(raw.normalize("NFC").toUpperCase()).filter((ch) => /[\p{L}\p{N}\p{P}\p{S}]/u.test(ch));
    return chars.slice(0, NICK_MAX).join("") || undefined;
}

/** 그 사람의 이름을 놓는다 — **판을 안 굴린다**(턴도 난수도 안 쓴다). */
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
    /**
     * 온라인 손님의 붙박이 자리표 — **이 값으로 「돌아온 그 사람」을 고른다.**
     * 핫시트 동료는 안 준다(`undefined`) — 대기석에도 그 값이 없는 자리를 고른다.
     */
    guestKey?: string,
): GameState {
    const rng = rngOf(state);
    const host = state.heroes[0];
    // **이 판에서 보냈던 동료 중 이 사람을 고른다** — 자리표가 같은 사람이 돌아온 것이고,
    // 없으면 새로 온 사람이다. 손님이 하나뿐이던 시절엔 「대기석에 있으면 그 사람」이었는데,
    // 손님이 여럿이면 **A 가 나간 자리에 B 가 들어와 A 의 캐릭터를 가로채는 일**이 생긴다.
    const benchIdx = state.benched?.findIndex((h) => h.guestKey === guestKey) ?? -1;
    const back = benchIdx >= 0 ? state.benched![benchIdx] : undefined;
    if (back) state.benched!.splice(benchIdx, 1);
    if (state.benched?.length === 0) delete state.benched;
    const guest = back ?? makePartyHero(state, rng, origin);
    guest.guestKey = guestKey;
    // **상자는 새로 앉는 사람만 들고 온다.** 돌아온 동료의 상자는 이 판에서 이미 굴러간
    // 것이라(맡겼다 꺼냈을 수 있다) 지난 판의 값으로 덮으면 그 사이의 일이 지워진다.
    if (!back && chest) seatChest(state, guest, chest);
    // **이름은 돌아온 동료도 새로 받는다** — 직업과 달리 그 판의 것이 아니라 그 사람의 것이다.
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
    say(state, back ? tr("rogueGame.joinGame.m1") : tr("rogueGame.joinGame.m2"));
    return { ...state };
}

/** 저장해 둔 난수 상태로 이어 굴린다 — 그래야 판이 재현된다. */
function rngOf(state: GameState): Rng {
    const rng = new Rng(state.seed);
    rng.state = state.rngState;
    return rng;
}

/** 문을 대각선으로 드나들 수 없다 — 원작의 규칙이다. */
function blockedDiagonal(level: Level, from: Pos, to: Pos): boolean {
    if (from.x === to.x || from.y === to.y) return false;
    return tileAt(level, from.x, from.y) === T.DOOR || tileAt(level, to.x, to.y) === T.DOOR;
}

/** 적은 벽 모서리를 대각선으로 못 넘는다 — 그래야 벽 너머로 못 때린다(NOTES 「쫓는 적」). */
function monsterBlockedDiagonal(level: Level, from: Pos, to: Pos): boolean {
    if (blockedDiagonal(level, from, to)) return true;
    if (from.x === to.x || from.y === to.y) return false;
    return !walkable(tileAt(level, to.x, from.y)) || !walkable(tileAt(level, from.x, to.y));
}

function heroMove(state: GameState, hero: Hero, dx: number, dy: number, rng: Rng): { acted: boolean; fought: boolean } {
    const level = state.level;

    // 헷갈리는 동안에는 가려던 곳으로 못 간다.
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
        // **부딪혀도 안 싸운다** — 말을 건다. 턴도 안 쓴다(아무 일도 안 일어났다).
        shopkeeperSays(state, hero);
        return { acted: false, fought: false };
    }
    if (target?.spirit) {
        // **정령과는 자리를 바꾼다** — 동료와 같은 까닭이다(폭 한 칸 복도). 대각선 문턱은 막힌다.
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
        say(state, tr("rogueGame.heroMove.m1"));
        return { acted: false, fought: false };
    }

    if (!walkable(tileAt(level, nx, ny))) {
        // **곡괭이를 쥐고 벽으로 걸으면 판다** — NetHack 의 autodig. 방향판을 꾹 누르면
        // 연타되므로 따로 단추가 없어도 계속 판다. 대각선으로는 안 판다 — 방 모서리가
        // 문이 되고, 대각선으로 이어진 복도는 문 규칙(`blockedDiagonal`)과 엇갈린다.
        if ((dx === 0 || dy === 0) && digStep(state, hero, dx, dy, rng)) return { acted: true, fought: false };
        return { acted: false, fought: false };
    }
    if (blockedDiagonal(level, hero, { x: nx, y: ny })) return { acted: false, fought: false };

    // **동료와는 자리를 바꾼다** — 막히게 두면 폭 한 칸 복도에서 둘이 영영 못 지나간다.
    const mate = state.heroes.find((h) => h !== hero && h.x === nx && h.y === ny);
    if (mate) {
        mate.x = hero.x;
        mate.y = hero.y;
    }
    hero.x = nx;
    hero.y = ny;

    // 갑옷과 반지 착용 걸음 수 누적 (도감 통달)
    if (hero.armorId) {
        const arm = hero.pack.find((p) => p.id === hero.armorId);
        if (arm) {
            const k = `armor:${arm.type}`;
            state.itemUsage[k] = (state.itemUsage[k] ?? 0) + 1;
            const promoted = trainArmorSkill(hero, arm);
            if (promoted) say(state, tr("rogueGame.heroMove.m2", { promoted }));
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
            // 이동 턴 안에서 그 칸의 아이템을 전부 줍는다. 용량이 다 차면 남은 것은 바닥에 둔다.
            if (forSale(level, it)) {
                say(state, tr("rogueGame.heroMove.m3", { describe: describe(it, state.known, state.appearance), price: price(it, hero.charisma) }));
            }
            while (it) {
                const before = level.items.length;
                if (!pickUp(state, hero) || level.items.length === before) break;
                it = itemAt(level, nx, ny);
            }
        } else {
            // 파는 물건이면 **값을 같이 말한다** — 이름을 모르는 물약도 값으로 무리를 짐작한다.
            const tag = forSale(level, it) ? tr("rogueGame.tag.m1", { price: price(it, hero.charisma) }) : "";
            say(state, tr("rogueGame.heroMove.m4", { describe: describe(it, state.known, state.appearance), tag }));
        }
    }
    if (tileAt(level, nx, ny) === T.STAIRS) say(state, tr("rogueGame.heroMove.m5"));
    if (level.upStairs && level.upStairs.x === nx && level.upStairs.y === ny) {
        say(state, level.depth === 1 ? tr("rogueGame.heroMove.m6") : tr("rogueGame.heroMove.m7"));
    }
    if (tileAt(level, nx, ny) === T.POOL) say(state, tr("rogueGame.heroMove.m8"));
    // **모루는 밟았을 때 말해 준다.** 「배낭 → 무기 → 녹인다」는 눌러 봐야 나오는 길이라,
    // 여기서 한 마디 안 하면 `&` 가 그냥 못 보던 글자로 남는다.
    if (level.anvil && level.anvil.x === nx && level.anvil.y === ny) {
        say(
            state,
            tr("rogueGame.heroMove.m9", { CHEST_SLOTS, length: hero.chest.length, CHEST_SLOTS2: CHEST_SLOTS }),
        );
    }
    // 변환 제단도 밟았을 때 말한다 — 「내려놓는다」가 곧 쓰는 법이라 말 안 하면 아무도 모른다.
    const altar = level.transmuteAltar;
    if (altar && altar.x === nx && altar.y === ny) {
        say(
            state,
            altar.uses > 0
                ? tr("rogueGame.heroMove.m10", { v1: ALIGNMENT_NAME[altar.alignment], v2: ALIGNMENT_NAME[hero.alignment], transmuteSwallowChance: transmuteSwallowChance(altar.uses), uses: altar.uses })
                : tr("rogueGame.heroMove.m11"),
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
        say(state, tr("rogueGame.pickUp.m1"));
        return false;
    }
    if (it.kind === "gold") {
        const gold = goldGain(hero, it.count);
        hero.gold += gold;
        level.items = level.items.filter((i) => i.id !== it.id);
        say(state, tr("rogueGame.pickUp.m2", { gold }));
        return true;
    }
    // 겹쳐 쌓이는 무기는 한 뭉치가 `STACK_MAX` 까지다. 바닥 더미가 그보다 크면(한 칸에
    // 계속 쏘아 쌓인 것) **한 뭉치 몫만** 떼어 줍고 나머지는 발밑에 둔다 — 새 번호를 준다.
    const pile = it.count;
    // 가게의 물건은 **집는 순간 외상**이다 — 값은 나가기 전에 치른다(`pay`).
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
    // **배낭에 있는 쪽**을 받는다. 겹쳐 쌓였으면 집은 물건과 다른 물건이고, 자리를
    // 가진 것은 배낭 쪽뿐이다.
    if (selling) picked.unpaid = true;
    const inPack = addToPack(hero, picked, true, true);
    // 외상과 「내가 내려놓은 것」은 **있는 자리에서만** 뜻이 있다 — 바닥에 남은 몫은 외상이
    // 아니고, 배낭에 든 것은 가게 바닥의 표(`noCharge`)를 안 든다.
    if (it.x >= 0) delete it.unpaid;
    else delete it.noCharge;
    if (!inPack) {
        const reason = encumbrance(hero, itemWeight(picked)) >= 5 ? tr("rogueGame.reason.m1") : tr("rogueGame.reason.m2");
        // 못 얹은 몫은 `picked.count` 에 남아 있다 — 떼어 온 것이면 더미로 돌려놓는다.
        if (split) it.count += picked.count;
        const took = pile - it.count;
        if (took === 0) {
            say(state, `${reason}.`);
            return false;
        }
        say(state, tr("rogueGame.pickUp.m3", { describe: describe(it, state.known, state.appearance), took, reason }));
        return true;
    }
    if (!split) level.items = level.items.filter((i) => i.id !== it.id);
    if (it.kind === "amulet" && it.type === "amulet") {
        hero.hasAmulet = true;
        recordRunAchievement(state, "amulet", tr("rogueGame.pickUp.m4"));
        state.known["amulet:amulet"] = true;
        state.itemCodex["amulet:amulet"] = true;
        state.itemUsage["amulet:amulet"] = Math.max(state.itemUsage["amulet:amulet"] ?? 0, 1);
        say(state, tr("rogueGame.pickUp.m5"));
    } else {
        const bill = selling ? tr("rogueGame.bill.m1", { v1: unitPrice(it, hero.charisma) * (split ? STACK_MAX : pile) }) : "";
        const loadWarning = encumbrance(hero) >= 3 ? tr("rogueGame.loadWarning.m1") : "";
        say(state, `${inPack.letter}) ${describe(inPack, state.known, state.appearance)}${bill}${loadWarning}`);
    }
    if (split) say(state, tr("rogueGame.pickUp.m6", { count: it.count }));
    return true;
}

/** 연금술사의 회복 배율 — 전직과 무관하게 기본 특성으로만 남는다. */
export function alchemistHealMult(hero: Hero): number {
    if (hero.origin !== "alchemist") return 1;
    return 1.5;
}

/** 연구자의 주문서 보존 확률 — 전직하면 `origins.ADVANCED_PRESERVE_CHANCE` 로 깊어진다. */
export function scholarPreserveChance(hero: Hero): number {
    if (hero.origin !== "scholar") return 0;
    return hero.level >= ADVANCE_LEVEL ? ADVANCED_PRESERVE_CHANCE : 0.25;
}

/** 되살리는 마법이 사체 하나를 근처의 빈 칸에서 다시 몬스터로 만든다. */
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
    say(state, tr("rogueGame.reviveCorpse.m1", { corpseName: corpseName(corpse.corpseOf) }));
    return true;
}

function quaff(state: GameState, hero: Hero, letter: string, rng: Rng, target?: string): boolean {
    const it = packItem(hero, letter);
    if (!it || it.kind !== "potion") {
        say(state, tr("rogueGame.quaff.m1"));
        return false;
    }
    if (it.type === "blessing") {
        const gear = target ? packItem(hero, target) : undefined;
        if (!gear || (gear.kind !== "weapon" && gear.kind !== "armor")) {
            say(state, tr("rogueGame.quaff.m2"));
            return false;
        }
        if (gear.blessed) {
            say(state, tr("rogueGame.quaff.m3"));
            return false;
        }
        takeFromPack(hero, it);
        gear.blessed = true;
        say(state, tr("rogueGame.quaff.m4", { describe: describe(gear, state.known, state.appearance) }));
        return true;
    }

    const key = `potion:${it.type}`;
    takeFromPack(hero, it);
    state.known[key] = true;
    state.itemCodex[key] = true;
    state.itemUsage[key] = (state.itemUsage[key] ?? 0) + 1;

    // 연금술사는 독성 물약을 비약으로 바꾼다. 세 결과 모두 이미 쓰는 수치라 별도 상태나
    // 예외 규칙을 외울 필요가 없다.
    if (hero.origin === "alchemist" && (it.type === "poison" || it.type === "blindness" || it.type === "confusion")) {
        switch (rng.rnd(3)) {
            case 0:
                hero.str = Math.min(31, hero.str + 1);
                hero.maxStr = Math.max(hero.maxStr, hero.str);
                say(state, tr("rogueGame.quaff.m5"));
                break;
            case 1:
                hero.food = Math.min(2000, Math.max(hero.food, 0) + 800);
                say(state, tr("rogueGame.quaff.m6"));
                break;
            default:
                hero.detect += 200;
                say(state, tr("rogueGame.quaff.m7"));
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
            say(state, tr("rogueGame.quaff.m8"));
            break;
        }
        case "water":
            say(state, tr("rogueGame.quaff.m9"));
            break;
        case "extra healing": {
            let heal = rng.roll(hero.level, 8);
            heal = Math.floor(heal * alchemistHealMult(hero));
            if (hero.hp + heal >= hero.maxHp) hero.maxHp += 2;
            hero.hp = Math.min(hero.maxHp, hero.hp + heal);
            hero.blind = 0;
            say(state, tr("rogueGame.quaff.m10"));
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
                say(state, tr("rogueGame.quaff.m11"));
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
                // 굶어 쓰러졌다면 그 비문은 일어난 사람의 것이 아니다(`enterLevel` 과 같은 자리).
                state.epitaph = "";
                say(state, tr("rogueGame.quaff.m12", { heroLabel: heroLabel(state, fallen) }));
                break;
            }
            hero.hp = hero.maxHp;
            hero.blind = 0;
            say(state, tr("rogueGame.quaff.m13"));
            break;
        }
        case "strength":
            hero.str = Math.min(31, hero.str + 1);
            hero.maxStr = Math.max(hero.maxStr, hero.str);
            say(state, tr("rogueGame.quaff.m14"));
            break;
        case "restore strength":
            hero.str = hero.maxStr;
            say(state, tr("rogueGame.quaff.m15"));
            break;
        case "poison":
            if (hasRing(hero, "sustain strength")) {
                say(state, tr("rogueGame.quaff.m16"));
                break;
            }
            hero.str = Math.max(3, hero.str - (rng.rnd(3) + 1));
            say(state, tr("rogueGame.quaff.m17"));
            break;
        case "blindness":
            hero.blind += rng.between(40, 80);
            say(state, tr("rogueGame.quaff.m18"));
            break;
        case "confusion":
            hero.confused += rng.between(15, 25);
            say(state, tr("rogueGame.quaff.m19"));
            break;
        case "detect monsters":
            hero.detect += rng.between(150, 300);
            say(
                state,
                state.level.monsters.length > 0
                    ? tr("rogueGame.quaff.m20")
                    : tr("rogueGame.quaff.m21"),
            );
            break;
    }
    return true;
}

/** 원작처럼 마법 분수는 처음 마셨을 때 행운이 0 이상이면 특별 효과를 낸다. */
function drinkFountain(state: GameState, hero: Hero, rng: Rng): boolean {
    const fountain = fountainAt(state.level, hero.x, hero.y);
    if (!fountain || fountain.x !== hero.x || fountain.y !== hero.y) {
        say(state, tr("rogueGame.drinkFountain.m1"));
        return false;
    }

    const fate = rng.rnd(30) + 1;
    const freshMagicFountain = fountain.magic && !fountain.magicUsed;
    const refresh = fate < 10;
    const magicEffect = freshMagicFountain && hero.luck >= 0 && !refresh;
    if (refresh) {
        hero.food = Math.min(2000, hero.food + rng.rnd(10) + 1);
        say(state, tr("rogueGame.drinkFountain.m2"));
    } else if (magicEffect) {
        // blessed restore ability + gain ability. 이 게임에 존재하는 능력치에 대응한다.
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
            say(state, tr("rogueGame.drinkFountain.m3"));
        } else {
            const start = rng.rnd(attributes.length);
            let gained = false;
            for (let i = 0; i < attributes.length; i++) {
                if (raise(attributes[(start + i) % attributes.length])) { gained = true; break; }
            }
            say(state, gained
                ? tr("rogueGame.drinkFountain.m4")
                : tr("rogueGame.drinkFountain.m5"));
        }
        fountain.magicUsed = true;
    } else {
        switch (fate) {
            case 19:
                say(state, tr("rogueGame.drinkFountain.m6", { hp: hero.hp, maxHp: hero.maxHp, str: hero.str, maxStr: hero.maxStr, wisdom: hero.wisdom }));
                break;
            case 20:
                hero.food = Math.max(0, hero.food - rng.between(11, 30));
                say(state, tr("rogueGame.drinkFountain.m7"));
                break;
            case 21: {
            const resisted = resistsPoison(hero);
                const loss = resisted ? 0 : rng.between(3, 6);
                if (loss) hero.str = Math.max(3, hero.str - loss);
                const damage = rng.between(1, resisted ? 4 : 10);
                hero.hp -= damage;
                say(state, tr("rogueGame.drinkFountain.m9", { damage, v1: loss ? tr("rogueGame.drinkFountain.m8", { loss }) : "" }));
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
                    say(state, tr("rogueGame.drinkFountain.m10"));
                    break;
                }
                // Water demon has no entry in this game's monster roster; use an existing hostile.
                const ch = fate === 22 ? "S" : fate === 23 ? randomMonsterChar(state.level.depth, rng) : "N";
                const count = fate === 22 ? rng.between(2, 6) : 1;
                for (let i = 0; i < count; i++) {
                    const spot = fountainMonsterSpot(state, fountain, rng);
                    const monster = spawnMonster(ch, spot.x, spot.y, rng);
                    monster.awake = true;
                    monster.target = state.heroes.indexOf(hero);
                    state.level.monsters.push(monster);
                }
                say(state, fate === 22 ? tr("rogueGame.drinkFountain.m11", { count }) : fate === 23 ? tr("rogueGame.drinkFountain.m12") : tr("rogueGame.drinkFountain.m13"));
                break;
            }
            case 24: {
                hero.food = Math.max(0, hero.food - rng.between(11, 30));
                let cursed = 0;
                for (const item of hero.pack) {
                    if (rng.rnd(5) === 0) { item.cursed = true; item.blessed = false; item.curseKnown = false; cursed++; }
                }
                say(state, cursed ? tr("rogueGame.drinkFountain.m14", { cursed }) : tr("rogueGame.drinkFountain.m15"));
                break;
            }
            case 25:
                hero.seeInvisible = Math.max(hero.seeInvisible ?? 0, 200);
                say(state, tr("rogueGame.drinkFountain.m16"));
                break;
            case 26:
                hero.detect = Math.max(hero.detect, rng.between(150, 300));
                say(state, tr("rogueGame.drinkFountain.m17"));
                break;
            case 29:
                for (const monster of state.level.monsters) {
                    if (monster.hp > 0 && !monster.spirit) {
                        monster.awake = true;
                        monster.target = state.heroes.indexOf(hero);
                        monster.fleeTurns = Math.max(monster.fleeTurns ?? 0, 5);
                    }
                }
                say(state, tr("rogueGame.drinkFountain.m18"));
                break;
            case 30: {
                const spots = fountainGushSpots(state, fountain.x, fountain.y, rng);
                for (const spot of spots) state.level.tiles[idx(spot.x, spot.y)] = T.POOL;
                say(state, spots.length ? tr("rogueGame.drinkFountain.m19", { length: spots.length }) : tr("rogueGame.drinkFountain.m20"));
                break;
            }
            default:
                say(state, tr("rogueGame.drinkFountain.m21"));
        }
    }

    fountain.drinks += 1;
    // NetHack's unused magic fountain returns early for its magical result, and also
    // for the ordinary refresh result (fate < 10). Those cases bypass the dry-up roll.
    if (!(magicEffect || (freshMagicFountain && refresh)) && rng.rnd(3) === 0) {
        state.level.fountains = (state.level.fountains ?? []).filter((candidate) => candidate !== fountain);
        if (state.level.fountain === fountain) state.level.fountain = null;
        say(state, tr("rogueGame.drinkFountain.m22"));
    }
    return true;
}

/** NetHack fountain.c의 담그기 사건표와 Excalibur 조건을 따른다. */
function dipFountain(state: GameState, hero: Hero, letter: string, rng: Rng): boolean {
    const item = packItem(hero, letter);
    const fountain = fountainAt(state.level, hero.x, hero.y);
    const pool = tileAt(state.level, hero.x, hero.y) === T.POOL;
    if (!item || (!fountain && !pool)) {
        say(state, tr("rogueGame.dipFountain.m1"));
        return false;
    }
    if (item.count > 1 && hero.pack.length >= PACK_CAPACITY) {
        say(state, tr("rogueGame.dipFountain.m2"));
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
            say(state, tr("rogueGame.dipFountain.m3"));
        } else {
            dipped.cursed = true;
            dipped.blessed = false;
            dipped.curseKnown = true;
            if (enchantOf(dipped) > -6 && rng.rnd(3) === 0) setEnchant(dipped, enchantOf(dipped) - 1);
            dipped.erosionProof = false;
            say(state, tr("rogueGame.dipFountain.m4"));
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
            say(state, tr("rogueGame.dipFountain.m5"));
        } else {
            dipped.diluted = true;
            say(state, tr("rogueGame.dipFountain.m6"));
        }
        wetEffect = true;
    } else if (dipped.kind === "scroll" && dipped.type !== "blank") {
        dipped.type = "blank";
        say(state, tr("rogueGame.dipFountain.m7"));
        wetEffect = true;
    } else if (dipped.kind === "spellbook" && dipped.type !== "blank") {
        dipped.type = "blank";
        say(state, tr("rogueGame.dipFountain.m8"));
        wetEffect = true;
    } else if (dipped.kind === "weapon" && WEAPONS[dipped.type]?.material === "iron" && !dipped.erosionProof) {
        const plus = enchantOf(dipped);
        if (plus > -3) setEnchant(dipped, plus - 1);
        dipped.plusKnown = true;
        say(state, plus > -3 ? tr("rogueGame.dipFountain.m9") : tr("rogueGame.dipFountain.m10"));
        wetEffect = true;
    }

    if (fountain) {
        if (wetEffect && rng.rnd(2) === 0) {
            say(state, tr("rogueGame.dipFountain.m11"));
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

function dryFountain(state: GameState, fountain?: NonNullable<ReturnType<typeof fountainAt>>, message = tr("rogueGame.dryFountain.m1")): void {
    if (!fountain) return;
    state.level.fountains = (state.level.fountains ?? []).filter((candidate) => candidate !== fountain);
    if (state.level.fountain === fountain) state.level.fountain = null;
    say(state, message);
}

function resolveDipEvent(state: GameState, hero: Hero, item: Item, fountain: NonNullable<ReturnType<typeof fountainAt>>, rng: Rng): void {
    const result = rng.rnd(30) + 1;
    if (result === 16) {
        item.cursed = true; item.blessed = false; item.curseKnown = false;
        say(state, tr("rogueGame.resolveDipEvent.m1"));
    } else if (result >= 17 && result <= 20) {
        if (item.cursed) { item.cursed = false; item.curseKnown = false; say(state, tr("rogueGame.resolveDipEvent.m2")); }
        else say(state, tr("rogueGame.resolveDipEvent.m3"));
    } else if (result === 21 || result === 22 || result === 23) {
        const ch = result === 21 ? randomMonsterChar(state.level.depth, rng) : result === 22 ? "N" : "S";
        const count = result === 23 ? rng.between(2, 6) : 1;
        for (let i = 0; i < count; i++) {
            const spot = fountainMonsterSpot(state, fountain, rng);
            const monster = spawnMonster(ch, spot.x, spot.y, rng);
            monster.awake = true; monster.target = state.heroes.indexOf(hero); state.level.monsters.push(monster);
        }
        say(state, result === 22 ? tr("rogueGame.resolveDipEvent.m4") : result === 23 ? tr("rogueGame.resolveDipEvent.m5") : tr("rogueGame.resolveDipEvent.m6"));
    } else if (result === 24 && !fountain.looted) {
        const gem = rng.pick(["ruby", "sapphire", "emerald", "topaz"] as const)!;
        state.level.items.push(makeItem("gem", gem, state.nextItemId++, fountain.x, fountain.y));
        fountain.looted = true;
        say(state, tr("rogueGame.resolveDipEvent.m7"));
    } else if (result === 24 || result === 25) {
        const spots = fountainGushSpots(state, fountain.x, fountain.y, rng);
        for (const spot of spots) state.level.tiles[idx(spot.x, spot.y)] = T.POOL;
        say(state, spots.length ? tr("rogueGame.resolveDipEvent.m8", { length: spots.length }) : tr("rogueGame.resolveDipEvent.m9"));
    } else if (result === 28 && hero.gold > 10) {
        const loss = Math.max(1, Math.floor(hero.gold / 10));
        hero.gold -= loss;
        fountain.looted = false;
        say(state, tr("rogueGame.resolveDipEvent.m10", { loss }));
    } else if (result === 29 && !fountain.looted) {
        const count = rng.rnd(Math.max(1, 2 * (27 - state.level.depth + 1) + 5)) + 1;
        const gold = makeItem("gold", "gold", state.nextItemId++, fountain.x, fountain.y);
        gold.count = count;
        state.level.items.push(gold);
        fountain.looted = true;
        say(state, tr("rogueGame.resolveDipEvent.m11", { count }));
    } else {
        say(state, tr("rogueGame.resolveDipEvent.m12"));
    }
}

/** 분수에서 나온 적은 먼저 분수 주변에 나타나며, 주변이 막혔을 때만 다른 빈칸을 찾는다. */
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
    // 주변이 모두 막혔을 때는 적을 아예 누락하지 않도록 층의 다른 빈칸으로 보낸다.
    return freeSpot(level, rng, avoid);
}

/** 넷핵식 기도: 대기 시간이 끝나고 Luck이 중립 이상일 때 위기를 걷어낸다. */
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
            say(state, tr("rogueGame.pray.m1"));
        }
        say(state, tr("rogueGame.pray.m5", { v1: tooSoon ? tr("rogueGame.pray.m2") : misalignedAltar ? tr("rogueGame.pray.m3") : tr("rogueGame.pray.m4"), deityAnger: hero.deityAnger, damage }));
        return true;
    }

    // NetHack의 pleased()처럼 한 번에 모든 상태를 지우지 않고, 위기가 큰 것부터 돕는다.
    // 제단과 행운은 도움의 폭을 넓힌다. 이 게임에 없는 상태 이상은 판정에서 뺀다.
    const major: Array<() => boolean> = [
        // 반복 도움 판정이 있으므로 처음의 criticalHealth 상수를 다시 쓰지 않는다.
        // 회복 뒤에도 그 상수가 true면 높은 호의의 기도가 이 while 에서 멈추지 않는다.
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
        ? tr("rogueGame.pray.m6", { curedCurses })
        : helped
            ? tr("rogueGame.pray.m7")
            : unresolved
                ? tr("rogueGame.pray.m8")
                : tr("rogueGame.pray.m9"));
    if (coAltar) say(state, tr("rogueGame.pray.m10", { deityAnger: hero.deityAnger, prayerTimeout: hero.prayerTimeout }));
    if (altarWater && coAltar) say(state, tr("rogueGame.pray.m11"));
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

/** NetHack fountain gush: visible checkerboard cells within radius 7, with 1/(1+d) chance. */
function fountainGushSpots(state: GameState, x: number, y: number, rng: Rng): Pos[] {
    return poolSpots(state, x, y, 7).filter((p) => {
        const distance = Math.max(Math.abs(p.x - x), Math.abs(p.y - y));
        return (p.x + p.y) % 2 === 0 && rng.rnd(distance + 1) === 0;
    });
}

/**
 * 이 주문서가 **고를 것을 묻는가** — 무엇 중에서 고르는가.
 *
 * 화면이 「고르기를 한 번 더 띄울까」를 정하는 데 쓴다. **판단이 아니라 값 읽기**라
 * 규칙이 두 벌이 되지 않는다(`onStairs` 와 같은 자리 — 못 박은 규칙 1). 눌러도
 * `read` 가 한 번 더 본다: 대상 없이 들어오면 아무 일도 안 난다.
 */
export function scrollTargetKinds(state: GameState, letter: string, who = 0): ItemKind[] | null {
    const it = packItem(state.heroes[who] ?? state.heroes[0], letter);
    if (!it || it.kind !== "scroll") return null;
    // **정체를 모르면 안 묻는다.** 고르기 창이 뜨는 것만으로, 그리고 목록이 무기로
    // 좁혀지는 것만으로 그 주문서가 무엇인지 드러난다 — 취소하면 주문서도 턴도 안 쓰니
    // 「읽고 제목만 보고 닫기」로 **공짜 감정**이 된다. 모르는 것은 원작 그대로 쥔 것·입은
    // 것에 걸리고, 무엇이었는지는 **걸린 뒤에** 안다.
    if (!state.known[`scroll:${it.type}`]) return null;
    return targetKindsOf(it);
}

/** 이 주문서가 무엇에 걸리는가 — **정체를 아는지와 상관없는 규칙**이다. */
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
        // **걸 수 없는 것은 「걸친 것이 없다」와 같이 친다.** 표창을 쥔 채 정체 모르는 강화
        // 주문서를 읽으면 부르는 쪽이 「걸 것이 없었다」로 보내 주문서가 타고 정체가 밝혀진다 —
        // 아무 일도 안 일어나고 턴도 안 쓰는 막다른 길보다 낫다.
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

/**
 * 재련 한 번. 대상 장비(무기·갑옷·반지)를 같은 분류의 다른 무작위 장비로 바꾼다.
 * 25% 확률로 +1 강화 보너스를 획득한다 (축복 재련은 100% 확정 +1 및 상위 티어 변환).
 */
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
        // **겹치는 것이 되었으면 강화는 안 얹는다.** 여기로 얹으면 「겹치는 것은 강화를 안
        // 가진다」가 재련 한 자리에서만 뚫려, 표창으로 재련해 놓고 녹이는 길이 도로 열린다.
        // 바뀐 종류가 강화를 못 가지면 **들고 있던 것도 내린다** — 장검 `+3` 이 표창이 되면
        // 그 `+3` 은 갈 데가 없다.
        if (!canHoldEnchant(it)) {
            setEnchant(it, 0);
        } else if (isBlessed || rng.chance(0.25)) {
            it.plusHit = (it.plusHit ?? 0) + 1;
            it.plusDam = (it.plusDam ?? 0) + 1;
            say(state, tr("rogueGame.transmute.m1"));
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
            say(state, tr("rogueGame.transmute.m1"));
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
            say(state, tr("rogueGame.transmute.m1"));
        }
    }

    if (isBlessed) it.blessed = true;
    const key = `${it.kind}:${it.type}`;
    state.known[key] = true;
    state.itemCodex[key] = true;
    it.plusKnown = true;
    say(
        state,
        tr("rogueGame.transmute.m2", { oldDesc, describe: describe(it, state.known, state.appearance) }),
    );
}

/**
 * 강화 한 번. 성공하면 `+1`(축복 시 +2~+3), **실패하면 부서진다(축복 시 보호).**
 *
 * 확률은 `items.enchantOdds` **한 자리**에서 온다 — 화면이 고르기 줄에 적는 것과 같은
 * 값이다. 갈리면 사람은 자기가 본 숫자를 믿고 걸었다가 영문을 모른 채 물건을 잃는다.
 *
 * **저주받은 것도 걸 수 있다.** 부서지면 저주에서 풀려나는데, 그것이 벗을 수 없는
 * 물건을 떼는 유일한 길이고 대가도 분명하다(물건이 사라진다).
 */
function enchant(state: GameState, hero: Hero, it: Item, rng: Rng, blessed: boolean): void {
    const plus = enchantOf(it);
    // **정체를 알게 된다.** 걸어 본 물건의 속을 모른 채로 둘 수는 없다.
    const key = `${it.kind}:${it.type}`;
    state.known[key] = true;
    state.itemCodex[key] = true;
    it.plusKnown = true;

    // ── 축복 — **안전 구간 안에서만 여러 칸을 한 번에 올린다** ────────────────────
    //
    // 천장을 넘는 눈이 나오면 **천장에서 자른다.** 천장 위에서는 이 갈래를 안 타고 아래
    // 굴림으로 그대로 떨어진다 — 굴림도 대가도 일반과 똑같다. 그래서 축복은 「안 부서지는
    // 주문서」가 아니라 **「안전 구간을 빨리 지나는 주문서」**다. 끝점(`+9`)은 안 움직인다.
    const safeMax = enchantSafeMax(it.kind);
    if (blessed && plus < safeMax) {
        const step = rng.between(1, 3);
        const next = Math.min(plus + step, safeMax);
        say(
            state,
            tr("rogueGame.enchant.m1", { DETAIL, describe: describe(it, state.known, state.appearance), next }) +
            `   d3 ${step}${plus + step > safeMax ? tr("rogueGame.enchant.m2", { safeMax }) : ""}`,
        );
        setEnchant(it, next);
        say(
            state,
            tr("rogueGame.enchant.m3", { describe: describe(it, state.known, state.appearance) }) +
            `${withPower(it, state)}`,
        );
        return;
    }

    const odds = enchantOdds(plus, it.kind);
    // 굴린 눈을 남긴다 — 싸움의 굴림 줄과 같은 모양이다(`combat.DETAIL`).
    const roll = rng.rnd(100) + 1;
    const ok = roll <= Math.round(odds * 100);
    say(
        state,
        tr("rogueGame.enchant.m4", { DETAIL, describe: describe(it, state.known, state.appearance), v1: plus + 1 }) +
        `   d100 ${roll}  vs  ${Math.round(odds * 100)}%  → ${ok ? tr("rogueGame.enchant.m5") : tr("rogueGame.enchant.m6")}`,
    );
    if (!ok) {
        if (it.blessed) {
            it.blessed = false;
            say(state, tr("rogueGame.enchant.m7", { describe: describe(it, state.known, state.appearance) }));
            return;
        }
        // 쥐고/입고 있던 것이면 그 자리도 같이 빈다(`takeFromPack` 이 한다).
        takeFromPack(hero, it, it.count);
        say(state, tr("rogueGame.enchant.m8", { describe: describe(it, state.known, state.appearance) }));
        return;
    }
    setEnchant(it, plus + 1);
    say(
        state,
        tr("rogueGame.enchant.m9", { describe: describe(it, state.known, state.appearance) }) +
        `${it.kind === "armor" ? tr("rogueGame.enchant.m10") : tr("rogueGame.enchant.m11")}.${withPower(it, state)}`,
    );
}

function read(state: GameState, hero: Hero, letter: string, rng: Rng, target?: string): boolean {
    const { level } = state;
    if (hero.blind > 0) {
        say(state, tr("rogueGame.read.m1"));
        return false;
    }
    const it = packItem(hero, letter);
    if (!it || it.kind !== "scroll") {
        say(state, tr("rogueGame.read.m2"));
        return false;
    }

    // ── 대상이 필요한 주문서(강화/재련)는 **고를 것을 먼저 묻는다** ──────────────
    // 대상 없이 들어오면 **아무 일도 안 난다** — 주문서도 턴도 안 쓴다(못 박은 규칙 3).
    // 화면이 고르기를 띄우는 사이에 판이 한 턴 흐르면 안 된다.
    const targetKinds = targetKindsOf(it);
    if (targetKinds) {
        // **정체를 아는 주문서만 고르게 한다**(`scrollTargetKinds` 와 같은 갈래).
        // 모르는 것은 고르기 창이 안 떴으므로 여기서도 묻지 않고 몸에 걸친 것에 건다.
        const known = !!state.known[`scroll:${it.type}`];
        if (known && !target) return false;
        // 재련은 겹치는 것에도 걸린다 — 표창 열 자루가 **한 자루**의 딴 무기가 되므로
        // (`transmute` 가 `count` 를 1 로 내린다) 불어나지 않는다. 거르는 것은 강화뿐이다.
        const on = known
            ? packItem(hero, target!)
            : defaultTarget(hero, targetKinds, ENCHANT_SCROLLS.includes(it.type) ? canHoldEnchant : undefined);
        if (!on || !targetKinds.includes(on.kind)) {
            if (known) {
                say(state, tr("rogueGame.read.m3"));
                return false;
            }
            // 모르는 주문서인데 걸 것이 없다 — **주문서는 탄다.** 그래야 무엇이었는지 안다.
            takeFromPack(hero, it);
            const k = `scroll:${it.type}`;
            state.known[k] = true;
            state.itemCodex[k] = true;
            state.itemUsage[k] = (state.itemUsage[k] ?? 0) + 1;
            say(state, tr("rogueGame.read.m4", { describe: describe(it, state.known, state.appearance) }));
            return true;
        }
        if (ENCHANT_SCROLLS.includes(it.type)) {
            // **겹쳐 쌓이는 것에는 못 건다**(`canHoldEnchant`). 한 장이 열 자루를 한꺼번에
            // 올리는데 모루는 한 자루씩 녹이므로, 거기서 주문서가 불어났다.
            // 화면도 목록에서 빼지만 **자물쇠는 둘이다** — 정체를 모르는 주문서는 고르기
            // 창을 안 지나고 몸에 걸친 것에 곧장 걸리므로, 표창을 쥔 채 읽으면 이쪽으로만
            // 걸러진다(`defaultTarget` 이 그 경우를 「걸 것이 없다」로 보낸다).
            if (!canHoldEnchant(on)) {
                say(state, tr("rogueGame.read.m5"));
                return false;
            }
            const plus = enchantOf(on);
            if (plus >= ENCHANT_MAX) {
                say(state, tr("rogueGame.read.m6"));
                return false;
            }
            // `rng.chance` 는 **확률이 0보다 클 때만** 부른다 — 안 그러면 연구자가
            // 아닌 사람도 이 자리에서 난수를 하나씩 태워, 「시드가 같으면 판도 같다」가
            // 직업에 따라 갈린다.
            const scholarChance = scholarPreserveChance(hero);
            const preserved = scholarChance > 0 && rng.chance(scholarChance);
            if (preserved) {
                say(state, tr("rogueGame.read.m7"));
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
            // `rng.chance` 는 **확률이 0보다 클 때만** 부른다 — 안 그러면 연구자가
            // 아닌 사람도 이 자리에서 난수를 하나씩 태워, 「시드가 같으면 판도 같다」가
            // 직업에 따라 갈린다.
            const scholarChance = scholarPreserveChance(hero);
            const preserved = scholarChance > 0 && rng.chance(scholarChance);
            if (preserved) {
                say(state, tr("rogueGame.read.m7"));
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
                say(state, tr("rogueGame.read.m8", { describe: describe(on, state.known, state.appearance), MAX_WAND_CHARGES }));
                return true;
            }
            const scholarChance = scholarPreserveChance(hero);
            const preserved = scholarChance > 0 && rng.chance(scholarChance);
            if (preserved) {
                say(state, tr("rogueGame.read.m7"));
            } else {
                takeFromPack(hero, it);
            }
            const scrKey = `scroll:${it.type}`;
            state.known[scrKey] = true;
            state.itemCodex[scrKey] = true;
            state.itemUsage[scrKey] = (state.itemUsage[scrKey] ?? 0) + 1;
            on.charges = Math.min(MAX_WAND_CHARGES, currentCharges + WAND_RECHARGE);
            const gained = on.charges - currentCharges;
            say(state, tr("rogueGame.read.m9", { describe: describe(on, state.known, state.appearance), gained, MAX_WAND_CHARGES }));
            return true;
        }
    }

    const key = `scroll:${it.type}`;
    const scholarChance = scholarPreserveChance(hero);
    const preserved = scholarChance > 0 && rng.chance(scholarChance);
    if (preserved) {
        say(state, tr("rogueGame.read.m7"));
    } else {
        takeFromPack(hero, it);
    }
    state.known[key] = true;
    state.itemCodex[key] = true;
    state.itemUsage[key] = (state.itemUsage[key] ?? 0) + 1;

    switch (it.type) {
        case "blank":
            say(state, tr("rogueGame.read.m10"));
            break;
        case "magic mapping":
            revealAll(level);
            if (it.blessed) {
                for (const t of level.traps) t.found = true;
                hero.detect = Math.max(hero.detect, 30);
                say(state, tr("rogueGame.read.m11"));
            } else {
                say(state, tr("rogueGame.read.m12"));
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
                say(state, tr("rogueGame.read.m13"));
            } else {
                const p = freeSpot(level, rng, [level.stairs, ...state.heroes.filter((h) => h !== hero)]);
                hero.x = p.x;
                hero.y = p.y;
                say(state, tr("rogueGame.read.m14"));
            }
            break;
        }
        // 강화 주문서(`ENCHANT_SCROLLS` — 축복 포함) 및 재련(`transmutation`)은
        // 위에서 이미 끝났다 — 고를 것을 묻고 굴려야 해서 갈래가 다르다.
        case "identify":
            for (const p of hero.pack) {
                const k = `${p.kind}:${p.type}`;
                state.known[k] = true;
                state.itemCodex[k] = true;
                // 무기·갑옷의 손질 정도는 **물건마다** 드는 값이라 여기서 같이 연다 —
                // 종류만 열면 감정 주문서가 무기·갑옷에는 아무 일도 안 하는 것이 된다.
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
                say(state, tr("rogueGame.read.m15", { doorsOpened }));
            } else {
                say(state, tr("rogueGame.read.m16"));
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
                say(state, tr("rogueGame.read.m17"));
            } else {
                say(state, freed.length ? tr("rogueGame.read.m18") : tr("rogueGame.read.m19"));
            }
            break;
        }
        case "aggravate monsters":
            for (const m of level.monsters) m.awake = true;
            say(state, tr("rogueGame.read.m20"));
            break;
        case "sleep":
            if (it.blessed) {
                for (const m of level.monsters) {
                    m.awake = false;
                }
                say(state, tr("rogueGame.read.m21"));
            } else {
                hero.asleep += rng.between(4, 9);
                say(state, tr("rogueGame.read.m22"));
            }
            break;
    }
    return true;
}

/** NetHack의 지능 독서 판정과 20,000턴 주문 기억을 적용한다. */
function study(state: GameState, hero: Hero, letter: string, rng: Rng): boolean {
    const book = packItem(hero, letter);
    if (!book || book.kind !== "spellbook" || !SPELLBOOKS[book.type] || book.type === "blank") return false;
    if (hero.blind > 0) { say(state, tr("rogueGame.study.m1")); return false; }
    if ((book.studyCount ?? 0) >= 3) { say(state, tr("rogueGame.study.m2")); return false; }
    const def = SPELLBOOKS[book.type];
    const threshold = hero.intelligence + 4 + Math.floor(hero.level / 2) - 2 * def.level;
    if (rng.between(1, 20) > threshold) {
        hero.confused = Math.max(hero.confused, rng.between(2, 5));
        say(state, tr("rogueGame.study.m3", { name: def.name }));
        return true;
    }
    book.studyCount = (book.studyCount ?? 0) + 1;
    hero.spells[book.type] = state.turn + 20_000;
    state.itemCodex[`spellbook:${book.type}`] = true;
    state.itemUsage[`spellbook:${book.type}`] = (state.itemUsage[`spellbook:${book.type}`] ?? 0) + 1;
    say(state, tr("rogueGame.study.m4", { name: def.name }));
    return true;
}

/** NetHack 표식기: 빈 종이에 이미 알아낸 주문서·마법책을 쓰며 잉크와 종이를 소모한다. */
function writeWithMarker(state: GameState, hero: Hero, markerLetter: string, paperLetter: string, kind: "scroll" | "spellbook", type: string, rng: Rng): boolean {
    const marker = packItem(hero, markerLetter);
    const paper = packItem(hero, paperLetter);
    const table = kind === "scroll" ? SCROLLS : SPELLBOOKS;
    if (!marker || marker.kind !== "tool" || marker.type !== "magic marker" || !paper || paper.kind !== kind || paper.type !== "blank" || !table[type] || type === "blank") return false;
    if (kind === "spellbook" && hero.blind > 0) { say(state, tr("rogueGame.writeWithMarker.m1")); return false; }
    // NetHack write.c: book base cost is 10 × spell level; scroll costs are by kind.
    const [minimumCost, lastCost] = markerInkRange(kind, type);
    const ink = marker.charges ?? 0;
    if (ink < minimumCost) { say(state, tr("rogueGame.writeWithMarker.m2")); return true; }
    const cost = rng.between(minimumCost, lastCost);
    if (ink < cost) {
        marker.charges = 0;
        if (kind === "scroll") hero.pack = hero.pack.filter((item) => item.id !== paper.id);
        say(state, kind === "scroll" ? tr("rogueGame.writeWithMarker.m3") : tr("rogueGame.writeWithMarker.m4"));
        return true;
    }
    marker.charges = ink - cost;
    paper.type = type;
    const blessing = (marker.blessed ? 1 : marker.cursed ? -1 : 0) + (paper.blessed ? 1 : paper.cursed ? -1 : 0);
    paper.blessed = blessing > 0;
    paper.cursed = blessing < 0;
    state.known[`${kind}:${type}`] = true;
    state.itemCodex[`${kind}:${type}`] = true;
    say(state, tr("rogueGame.writeWithMarker.m7", { v1: kind === "scroll" ? SCROLLS[type].name + tr("rogueGame.writeWithMarker.m5") : SPELLBOOKS[type].name + tr("rogueGame.writeWithMarker.m6"), cost }));
    return true;
}

/** NetHack에서는 마법 계열이 지능, 성직 계열이 지혜로 시전한다. */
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
    if (!def || (hero.spells[spell] ?? 0) <= state.turn) { say(state, tr("rogueGame.cast.m1")); return false; }
    if (hero.power < def.cost) { say(state, tr("rogueGame.cast.m2", { power: hero.power, cost: def.cost })); return false; }
    if (spell === "healing" && hero.hp >= hero.maxHp) { say(state, tr("rogueGame.cast.m3")); return false; }
    hero.food = Math.max(0, hero.food - 2 * def.level);
    if (rng.rnd(100) >= spellCastingChance(hero, spell)) {
        hero.power -= Math.floor(def.cost / 2);
        say(state, tr("rogueGame.cast.m4", { name: def.name }));
        return true;
    }
    hero.power -= def.cost;
    if (spell === "healing") hero.hp = Math.min(hero.maxHp, hero.hp + rng.roll(1, 8) + Math.floor(hero.level / 3));
    else if (spell === "detect monsters") hero.detect = Math.max(hero.detect, 30);
    else if (spell === "magic mapping") revealAll(state.level);
    say(state, tr("rogueGame.cast.m5", { name: def.name }));
    return true;
}

function eat(state: GameState, hero: Hero, letter: string, rng: Rng): boolean {
    const it = packItem(hero, letter);
    if (!it || it.kind !== "food") {
        say(state, tr("rogueGame.eat.m1"));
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
        say(state, tr("rogueGame.eat.m5", { corpseName: corpseName(corpse), v1: rotten ? tr("rogueGame.eat.m2") : tr("rogueGame.eat.m3"), v2: rotten ? tr("rogueGame.eat.m4") : "." }));
        // 시체의 종명은 저장된 한국어 원문이다(`inKorean`).
        const cannibal = (hero.race === "orc" && corpse === "오크") // i18n-ignore
            || (hero.race === "human" && corpse === "사람") // i18n-ignore
            || (hero.race === "elf" && corpse === "엘프") // i18n-ignore
            || (hero.race === "dwarf" && corpse === "드워프") // i18n-ignore
            || (hero.race === "gnome" && corpse === "노움"); // i18n-ignore
        if (cannibal) {
            const oldLuck = hero.luck;
            hero.luck = Math.max(-13, hero.luck - 2);
            say(state, tr("rogueGame.eat.m6", { v1: oldLuck - hero.luck, luck: hero.luck }));
        }
        // 독을 가진 뱀·전갈 고기는 원작처럼 위험한 음식으로 취급한다.
        if (!it.corpseTinned && /방울뱀|뱀|전갈|용/.test(corpse)) {
            if (resistsPoison(hero)) {
                say(state, tr("rogueGame.eat.m7"));
            } else {
                const damage = rng.between(1, 6);
                hero.hp -= damage;
                if (hero.str > 3) hero.str -= 1;
                say(state, tr("rogueGame.eat.m8", { damage }));
                if (hero.hp > 0 && rng.rnd(3) === 0) {
                    hero.poisonResistant = true;
                    say(state, tr("rogueGame.eat.m9"));
                }
            }
        } else if (rotten && rng.rnd(2) === 1) {
            const damage = rng.between(1, 4);
            hero.hp -= damage;
            say(state, tr("rogueGame.eat.m10", { damage }));
        }
        if (corpse === "망령" && hero.hp > 0 && hero.level - 1 < EXP_LEVELS.length) { // i18n-ignore
            const nextLevel = hero.level + 1;
            gainExp(hero, Math.max(0, EXP_LEVELS[hero.level - 1] - hero.exp), rng);
            if (hero.level >= nextLevel) say(state, tr("rogueGame.eat.m11", { level: hero.level }));
        }
        if (corpse === "용" && hero.hp > 0 && !resistsFire(hero)) { // i18n-ignore
            hero.fireResistant = true;
            say(state, tr("rogueGame.eat.m12"));
        }
        if (corpse === "예티" && hero.hp > 0 && !hero.coldResistant && rng.rnd(3) === 0) { // i18n-ignore
            hero.coldResistant = true;
            say(state, tr("rogueGame.eat.m13"));
        }
    } else {
        say(state, tr("rogueGame.eat.m14"));
    }
    return true;
}

/** 배낭의 시체 더미를 통조림으로 보존한다. */
function tinCorpse(state: GameState, hero: Hero, kitLetter: string, corpseLetter: string): boolean {
    const kit = packItem(hero, kitLetter);
    const corpse = packItem(hero, corpseLetter);
    if (!kit || kit.kind !== "tool" || kit.type !== "tinning kit" || !corpse?.corpseOf || corpse.kind !== "food") {
        say(state, tr("rogueGame.tinCorpse.m1"));
        return false;
    }
    if (kit.id === corpse.id || (kit.charges ?? 0) < 1 || corpse.corpseTinned) {
        say(state, corpse.corpseTinned ? tr("rogueGame.tinCorpse.m2") : tr("rogueGame.tinCorpse.m3"));
        return false;
    }
    if (corpse.count > 1) {
        const preserved: Item = { ...corpse, id: state.nextItemId++, count: 1, corpseTinned: true };
        corpse.count -= 1;
        if (!addToPack(hero, preserved)) {
            corpse.count += 1;
            say(state, tr("rogueGame.tinCorpse.m4"));
            return false;
        }
    } else corpse.corpseTinned = true;
    kit.charges = (kit.charges ?? 0) - 1;
    state.itemUsage["tool:tinning kit"] = (state.itemUsage["tool:tinning kit"] ?? 0) + 1;
    state.itemCodex["tool:tinning kit"] = true;
    state.known["tool:tinning kit"] = true;
    say(state, tr("rogueGame.tinCorpse.m5", { corpseName: corpseName(corpse.corpseOf) }));
    return true;
}

/**
 * 저주는 **쥐거나 입는 순간에** 드러난다.
 *
 * 겉모습으로는 못 가른다. 그래서 바닥의 좋아 보이는 갑옷을 집어 입는 일이 도박이 되고,
 * 그 도박이 없으면 이 게임의 물건은 전부 그냥 이득이다.
 */
function revealCurse(state: GameState, it: Item): boolean {
    if (!it.cursed) return false;
    it.curseKnown = true;
    return true;
}

function wield(state: GameState, hero: Hero, letter: string): boolean {
    const it = packItem(hero, letter);
    if (!it || (it.kind !== "weapon" && it.kind !== "wand")) {
        say(state, tr("rogueGame.wield.m1"));
        return false;
    }
    if (it.kind === "wand") {
        const current = equippedWeapon(hero);
        if (current?.cursed) {
            current.curseKnown = true;
            say(state, tr("rogueGame.wield.m2", { describe: describe(current, state.known, state.appearance) }));
            return false;
        }
        if (hero.weaponId === it.id) {
            hero.weaponId = null;
            say(state, tr("rogueGame.wield.m3", { describe: describe(it, state.known, state.appearance) }));
            return true;
        }
        hero.weaponId = it.id;
        hero.offWeaponId = null;
        state.known[`wand:${it.type}`] = true;
        state.itemCodex[`wand:${it.type}`] = true;
        say(state, tr("rogueGame.wield.m4", { describe: describe(it, state.known, state.appearance) }));
        if (revealCurse(state, it)) say(state, tr("rogueGame.wield.m5"));
        return true;
    }
    // 화살통 — 활로 쏠 수 있는 화살 뭉치 하나를 골라 둔다.
    if (WEAPONS[it.type]?.launcher === "bow") {
        const currentAmmo = hero.pack.find((p) => p.id === hero.ammoId);
        if (currentAmmo?.cursed) {
            currentAmmo.curseKnown = true;
            say(state, tr("rogueGame.wield.m6", { describe: describe(currentAmmo, state.known, state.appearance) }));
            return false;
        }
        if (hero.ammoId === it.id) {
            hero.ammoId = null;
            say(state, tr("rogueGame.wield.m7", { describe: describe(it, state.known, state.appearance) }));
            return true;
        }
        hero.ammoId = it.id;
        state.known[`weapon:${it.type}`] = true;
        state.itemCodex[`weapon:${it.type}`] = true;
        say(state, tr("rogueGame.wield.m8", { describe: describe(it, state.known, state.appearance) }));
        if (revealCurse(state, it)) say(state, tr("rogueGame.wield.m9"));
        return true;
    }
    if (!canWieldWeapon(hero, it) && hero.weaponId !== it.id) {
        const only = WEAPONS[it.type]?.origin;
        say(state, tr("rogueGame.wield.m11", { describe: describe(it, state.known, state.appearance), v1: only ? ORIGINS[only].name : tr("rogueGame.wield.m10") }));
        return false;
    }
    const cur = equippedWeapon(hero);
    if (cur && cur.cursed) {
        cur.curseKnown = true;
        say(state, tr("rogueGame.wield.m2", { describe: describe(cur, state.known, state.appearance) }));
        return false;
    }
    if (hero.weaponId === it.id) {
        hero.weaponId = null;
        if (hero.offWeaponId !== null) {
            const off = offHandWeapon(hero);
            hero.offWeaponId = null;
            if (off) say(state, tr("rogueGame.wield.m12", { describe: describe(off, state.known, state.appearance) }));
        }
        say(state, tr("rogueGame.wield.m13", { describe: describe(it, state.known, state.appearance) }));
        return true;
    }
    hero.weaponId = it.id;
    // **써 봤으니 안다** — 종류가 아니라 이 물건의 손질 정도를 안다(`Item.plusKnown`).
    it.plusKnown = true;
    // **주손을 바꾸면 보조손이 어긋날 수 있다.** 장검을 쥐고 단검을 보조손에 들 수는
    // 없는데, 정리를 안 하면 「짝이 안 맞는 이도류」가 조용히 남는다.
    const off = offHandWeapon(hero);
    if (off && !canOffHand(hero, off)) {
        hero.offWeaponId = null;
        say(state, tr("rogueGame.wield.m12", { describe: describe(off, state.known, state.appearance) }));
    }
    const key = `weapon:${it.type}`;
    state.known[key] = true;
    state.itemCodex[key] = true;
    // **그 물건의 성능**을 적는다 — 내 명중·피해가 아니라. 무엇을 쥐었는지가 바로 보여야
    // 「이게 지금 것보다 나은가」를 그 자리에서 판단할 수 있다.
    say(state, tr("rogueGame.wield.m14", { describe: describe(it, state.known, state.appearance), withPower: withPower(it, state) }));
    if (revealCurse(state, it)) say(state, tr("rogueGame.wield.m5"));
    return true;
}

/**
 * 보조손에 쥔다 — **이도류.**
 *
 * 쥘 수 있는지는 `canOffHand` **한 자리**가 답한다(화면도 그것만 본다). 같은 글자를
 * 다시 주면 내려놓는다 — 따로 명령을 만들 까닭이 없다.
 */
function offHand(state: GameState, hero: Hero, letter: string): boolean {
    const it = packItem(hero, letter);
    if (!it) {
        say(state, tr("rogueGame.offHand.m1"));
        return false;
    }
    // 이미 보조손에 든 것을 다시 고르면 내려놓는다.
    if (hero.offWeaponId === it.id) {
        if (it.cursed) {
            it.curseKnown = true;
            say(state, tr("rogueGame.offHand.m2", { describe: describe(it, state.known, state.appearance) }));
            return false;
        }
        hero.offWeaponId = null;
        say(state, tr("rogueGame.offHand.m3", { describe: describe(it, state.known, state.appearance) }));
        return true;
    }
    if (!canOffHand(hero, it)) {
        say(state, tr("rogueGame.offHand.m4"));
        return false;
    }
    hero.offWeaponId = it.id;
    const key = `weapon:${it.type}`;
    state.known[key] = true;
    state.itemCodex[key] = true;
    say(state, tr("rogueGame.offHand.m5", { describe: describe(it, state.known, state.appearance), withPower: withPower(it, state) }));
    if (revealCurse(state, it)) say(state, tr("rogueGame.offHand.m6"));
    return true;
}

function wear(state: GameState, hero: Hero, letter: string): boolean {
    const cur = equippedArmor(hero);
    if (cur && cur.cursed) {
        cur.curseKnown = true;
        say(state, tr("rogueGame.wear.m1", { describe: describe(cur, state.known, state.appearance) }));
        return false;
    }
    const it = packItem(hero, letter);
    if (!it || it.kind !== "armor") {
        say(state, tr("rogueGame.wear.m2"));
        return false;
    }
    if (hero.armorId === it.id) {
        hero.armorId = null;
        say(state, tr("rogueGame.wear.m3", { describe: describe(it, state.known, state.appearance) }));
        return true;
    }
    hero.armorId = it.id;
    it.plusKnown = true;
    const key = `armor:${it.type}`;
    state.known[key] = true;
    state.itemCodex[key] = true;
    say(state, tr("rogueGame.wear.m4", { describe: describe(it, state.known, state.appearance), withPower: withPower(it, state) }));
    if (revealCurse(state, it)) say(state, tr("rogueGame.wear.m5"));
    return true;
}

/** 반지는 양손에 하나씩, 목걸이는 한 칸에 하나만 착용한다. */
function putOn(state: GameState, hero: Hero, letter: string): boolean {
    const it = packItem(hero, letter);
    if (!it || (it.kind !== "ring" && !(it.kind === "amulet" && it.type !== "amulet"))) {
        say(state, tr("rogueGame.putOn.m1"));
        return false;
    }
    if (it.kind === "amulet") {
        if (hero.wornAmuletId === it.id) {
            say(state, tr("rogueGame.putOn.m2"));
            return false;
        }
        const current = wornAmulet(hero);
        if (current?.cursed) {
            current.curseKnown = true;
            say(state, tr("rogueGame.putOn.m3", { describe: describe(current, state.known, state.appearance) }));
            return false;
        }
        if (current) {
            say(state, tr("rogueGame.putOn.m4"));
            return false;
        }
        hero.wornAmuletId = it.id;
        const key = `amulet:${it.type}`;
        state.known[key] = true;
        state.itemCodex[key] = true;
        say(state, tr("rogueGame.putOn.m5", { describe: describe(it, state.known, state.appearance), withPower: withPower(it, state) }));
        if (revealCurse(state, it)) say(state, tr("rogueGame.putOn.m6"));
        if (it.type === "amulet of restful sleep") hero.asleep = Math.max(hero.asleep, 8);
        if (it.type === "amulet of change") say(state, tr("rogueGame.putOn.m7"));
        return true;
    }
    if (it.id === hero.leftRingId || it.id === hero.rightRingId) {
        say(state, tr("rogueGame.putOn.m8"));
        return false;
    }
    const hand = hero.leftRingId === null ? "left" : hero.rightRingId === null ? "right" : null;
    if (!hand) {
        say(state, tr("rogueGame.putOn.m9"));
        return false;
    }
    if (hand === "left") hero.leftRingId = it.id;
    else hero.rightRingId = it.id;
    const key = `ring:${it.type}`;
    state.known[key] = true;
    state.itemCodex[key] = true;
    say(state, tr("rogueGame.putOn.m10", { describe: describe(it, state.known, state.appearance), withPower: withPower(it, state) }));
    if (revealCurse(state, it)) say(state, tr("rogueGame.putOn.m11"));
    else if (it.type === "slow digestion") {
        say(state, tr("rogueGame.putOn.m12"));
    }
    return true;
}

function removeRing(state: GameState, hero: Hero, letter: string): boolean {
    const it = packItem(hero, letter);
    if (!it || (it.kind !== "ring" && !(it.kind === "amulet" && it.type !== "amulet"))) return false;
    if (it.kind === "amulet") {
        if (it.id !== hero.wornAmuletId) {
            say(state, tr("rogueGame.removeRing.m1"));
            return false;
        }
        if (it.cursed) {
            it.curseKnown = true;
            say(state, tr("rogueGame.removeRing.m2"));
            return false;
        }
        hero.wornAmuletId = null;
        say(state, tr("rogueGame.removeRing.m3", { describe: describe(it, state.known, state.appearance) }));
        return true;
    }
    if (it.id !== hero.leftRingId && it.id !== hero.rightRingId) {
        say(state, tr("rogueGame.removeRing.m4"));
        return false;
    }
    if (it.cursed) {
        it.curseKnown = true;
        say(state, tr("rogueGame.removeRing.m5"));
        return false;
    }
    if (hero.leftRingId === it.id) hero.leftRingId = null;
    else hero.rightRingId = null;
    say(state, tr("rogueGame.removeRing.m3", { describe: describe(it, state.known, state.appearance) }));
    return true;
}

/** 변환 제단이 올린 물건을 삼킬 확률(%). 삼켜도 횟수는 하나 준다. */
export const TRANSMUTE_SWALLOW_CHANCE = 30;
const TRANSMUTE_SWALLOW_STEP = 20;

/** 제단은 쓸수록 더 많은 것을 요구한다 — 세 번의 위험은 30% · 50% · 70%다. */
export function transmuteSwallowChance(usesRemaining: number): number {
    const used = TRANSMUTE_ALTAR_USES - Math.max(1, Math.min(TRANSMUTE_ALTAR_USES, usesRemaining));
    return TRANSMUTE_SWALLOW_CHANCE + used * TRANSMUTE_SWALLOW_STEP;
}

/**
 * 변환 제단이 받는 물건의 분류 — `randomItem` 의 분류로 옮긴다. 강화 주문서는 강화
 * 주문서끼리만 바뀐다(`"enchant"`). **안 받는 것은 `null`** — 식량(바꿔도 식량이다)·금화·
 * 증표(이기는 조건이 사라진다)·유물·보석은 제단에 올려도 그냥 내려놓은 것이다.
 */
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

/**
 * 변환 제단에 올린다 — 식량은 기도 제물, 물은 기도 때 축복 대상으로 두고, 그 밖의 받는
 * 물건은 삼키거나 같은 분류의 새 물건으로 바꾼다. 새 물건은 그 층의 드롭 규칙을 탄다.
 */
function offerAtAltar(state: GameState, hero: Hero, it: Item, rng: Rng): boolean {
    const altar = state.level.transmuteAltar;
    if (!altar || altar.x !== hero.x || altar.y !== hero.y || altar.uses <= 0) return false;
    if (it.corpseTinned) return false;
    if (it.kind === "potion" && it.type === "water") return false;
    if (it.kind === "food" && it.corpseOf && !it.corpseTinned && !it.unpaid) {
        const corpseName = describe(it, state.known, state.appearance);
        if (state.turn - (it.corpseTurn ?? state.turn) > 50) {
            say(state, tr("rogueGame.offerAtAltar.m1", { corpseName }));
            return true;
        }
        if (hero.alignment !== altar.alignment) {
            hero.deityAnger = Math.min(3, hero.deityAnger + 1);
            altar.uses -= 1;
            say(state, tr("rogueGame.offerAtAltar.m2", { corpseName, deityAnger: hero.deityAnger }));
        } else {
            const timeout = hero.prayerTimeout;
            const offering = Math.min(300, 100 + Math.max(1, it.corpseValue ?? 1) * 10);
            hero.prayerTimeout = Math.max(0, timeout - offering);
            const afterTurnTimeout = Math.max(0, hero.prayerTimeout - 1);
            hero.deityAnger = Math.max(0, hero.deityAnger - 1);
            const gainedLuck = (timeout === 0 || afterTurnTimeout === 0) && hero.deityAnger === 0 && hero.luck < 13;
            if (gainedLuck) hero.luck += 1;
            altar.uses -= 1;
            say(state, tr("rogueGame.offerAtAltar.m4", { corpseName, timeout, afterTurnTimeout, deityAnger: hero.deityAnger, v1: gainedLuck ? tr("rogueGame.offerAtAltar.m3", { v1: hero.luck > 0 ? "+" : "", luck: hero.luck }) : "" }));
        }
        if (altar.uses === 0) say(state, tr("rogueGame.offerAtAltar.m5"));
        return true;
    }
    if (it.kind === "food" && !it.unpaid) {
        const name = describe(it, state.known, state.appearance);
        if (hero.alignment !== altar.alignment) {
            hero.deityAnger = Math.min(3, hero.deityAnger + 1);
            altar.uses -= 1;
            say(state, tr("rogueGame.offerAtAltar.m6", { name, deityAnger: hero.deityAnger }));
            if (altar.uses === 0) say(state, tr("rogueGame.offerAtAltar.m5"));
            return true;
        }
        const timeout = hero.prayerTimeout;
        hero.prayerTimeout = Math.max(0, timeout - 100);
        const afterTurnTimeout = Math.max(0, hero.prayerTimeout - 1);
        hero.deityAnger = Math.max(0, hero.deityAnger - 1);
        const gainedLuck = (timeout === 0 || afterTurnTimeout === 0) && hero.deityAnger === 0 && hero.luck < 13;
        if (gainedLuck) hero.luck += 1;
        altar.uses -= 1;
        const timeoutText = timeout > 0 ? tr("rogueGame.timeoutText.m1", { timeout, afterTurnTimeout }) : tr("rogueGame.timeoutText.m2");
        say(state, tr("rogueGame.offerAtAltar.m7", { name, timeoutText, deityAnger: hero.deityAnger, v1: gainedLuck ? tr("rogueGame.offerAtAltar.m3", { v1: hero.luck > 0 ? "+" : "", luck: hero.luck }) : "" }));
        if (altar.uses === 0) say(state, tr("rogueGame.offerAtAltar.m5"));
        return true;
    }
    const cat = it.unpaid ? null : transmuteCategory(it);
    if (!cat) return false;
    const name = describe(it, state.known, state.appearance);
    const swallowChance = transmuteSwallowChance(altar.uses);
    altar.uses -= 1;
    if (rng.rnd(100) < swallowChance) {
        say(state, tr("rogueGame.offerAtAltar.m8", { name }));
    } else {
        const made = randomItem(state.level.depth, state.nextItemId++, altar.x, altar.y, rng, cat);
        state.level.items.push(made);
        say(state, tr("rogueGame.offerAtAltar.m9", { name, describe: describe(made, state.known, state.appearance) }));
    }
    if (altar.uses === 0) say(state, tr("rogueGame.offerAtAltar.m5"));
    return true;
}

function drop(state: GameState, hero: Hero, letter: string, rng: Rng, requestedCount = 1): boolean {
    const { level } = state;
    const it = packItem(hero, letter);
    if (!it) return false;
    if (it.cursed && isWorn(hero, it)) {
        it.curseKnown = true;
        say(state, tr("rogueGame.drop.m1"));
        return false;
    }
    if (itemAt(level, hero.x, hero.y)) {
        say(state, tr("rogueGame.drop.m2"));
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
        // 외상인 것을 내려놓으면 **돌려준 것**이다 — 다시 파는 물건이 된다.
        delete dropped.unpaid;
        say(state, tr("rogueGame.drop.m3", { name }));
    } else if (inShop(level, hero.x, hero.y) && shopkeeperOf(level) && !level.shop!.angry) {
        // 내 물건은 가게 바닥에 놓아도 내 것이다 — 안 그러면 제 물건을 되사야 한다.
        dropped.noCharge = true;
        say(state, tr("rogueGame.drop.m4", { name }));
    } else {
        delete dropped.noCharge;
        say(state, tr("rogueGame.drop.m5", { name }));
    }
    return true;
}

/**
 * **곁에 선 동료에게 건넨다.**
 *
 * 바닥에 놓고 상대가 줍는 길은 두 턴이 들고, 한 칸에 둘이 못 서므로(`heroMove`) 좁은
 * 복도에서는 그마저 어렵다. 물약 한 병을 나누는 것이 협동의 기본이라 길을 하나 낸다.
 *
 * 규칙은 바닥에 놓는 것(`drop`)과 같은 자리를 지킨다: **저주받아 몸에 붙은 것은 못 준다.**
 * 상대의 배낭이 꽉 찼으면 아무 일도 안 난다 — 그러면 턴도 안 쓴다.
 */
function give(state: GameState, hero: Hero, letter: string): boolean {
    const mate = state.heroes.find((h) => h !== hero && h.hp > 0);
    if (!mate) {
        say(state, tr("rogueGame.give.m1"));
        return false;
    }
    if (Math.max(Math.abs(mate.x - hero.x), Math.abs(mate.y - hero.y)) > 1) {
        say(state, tr("rogueGame.give.m2"));
        return false;
    }
    const it = packItem(hero, letter);
    if (!it) return false;
    if (it.cursed && isWorn(hero, it)) {
        it.curseKnown = true;
        say(state, tr("rogueGame.give.m3"));
        return false;
    }
    takeFromPack(hero, it, it.count);
    if (!addToPack(mate, it)) {
        // 못 받으면 **없던 일로 한다** — 돌려놓지 않으면 물건이 사라진다.
        addToPack(hero, it);
        say(state, tr("rogueGame.give.m4"));
        return false;
    }
    say(state, tr("rogueGame.give.m5", { describe: describe(it, state.known, state.appearance) }));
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
        say(state, tr("rogueGame.melt.m1"));
        return false;
    }
    const it = packItem(hero, letter);
    if (!it || (it.kind !== "weapon" && it.kind !== "armor" && it.kind !== "wand")) {
        say(state, tr("rogueGame.melt.m2"));
        return false;
    }
    if (it.cursed && isWorn(hero, it)) {
        it.curseKnown = true;
        say(state, tr("rogueGame.melt.m3"));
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
        say(state, tr("rogueGame.melt.m4", { name }));
        if (inPack) say(state, tr("rogueGame.melt.m5", { WAND_RECHARGE }));
        else {
            made.x = hero.x;
            made.y = hero.y;
            level.items.push(made);
            say(state, tr("rogueGame.melt.m6"));
        }
        return true;
    }
    const { sure, risky } = meltYield(it);
    if (sure + risky <= 0) {
        say(state, tr("rogueGame.melt.m7"));
        return false;
    }

    // **하나만 녹인다.** 표창처럼 겹쳐 쌓인 것도 한 번에 하나다 — 손질은 자루마다 같은
    // 값이므로 뭉텅이째 태우면 같은 주문서가 갑절로 쏟아진다.
    const name = describe(it, state.known, state.appearance);
    const kind = it.kind;
    const got = meltRoll(it, rng);
    takeFromPack(hero, it, 1);
    const type = kind === "armor" ? "enchant armor" : "enchant weapon";
    const label = kind === "armor" ? tr("rogueGame.label.m1") : tr("rogueGame.label.m2");
    say(state, tr("rogueGame.melt.m8", { name }));
    // **굴린 것을 적는다.** 확률이 걸린 자리는 기록에 남아야 「왜 두 장뿐인가」에 답이 된다.
    if (risky > 0) {
        say(state, tr("rogueGame.melt.m9", { DETAIL, risky, round: Math.round(MELT_RETURN * 100), v1: got - sure }));
    }
    if (got <= 0) {
        say(state, tr("rogueGame.melt.m10", { label }));
        return true;
    }
    const made = makeItem("scroll", type, state.nextItemId++, -1, -1, got);
    const inPack = addToPack(hero, made);
    const scrKey = `scroll:${type}`;
    state.known[scrKey] = true;
    state.itemCodex[scrKey] = true;
    say(state, inPack ? tr("rogueGame.melt.m11", { label, got }) : tr("rogueGame.melt.m12", { got }));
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
        say(state, tr("rogueGame.stash.m1"));
        return false;
    }
    const it = packItem(hero, letter);
    if (!it) return false;
    if (!isStashable(it)) {
        say(state, it.kind === "amulet" ? tr("rogueGame.stash.m2") : tr("rogueGame.stash.m3"));
        return false;
    }
    if (hero.chest.length >= CHEST_SLOTS) {
        say(state, tr("rogueGame.stash.m4", { CHEST_SLOTS }));
        return false;
    }
    if (it.cursed && isWorn(hero, it)) {
        it.curseKnown = true;
        say(state, tr("rogueGame.stash.m5"));
        return false;
    }

    const name = describe(it, state.known, state.appearance);
    // 화살·은화살·상위 화살·볼트는 탄약 한 묶음으로 다룬다. 표창 등 나머지
    // 겹치는 물건은 기존 규칙대로 한 개씩만 맡겨 상자 칸 수의 제한을 지킨다.
    const ammoStack = it.kind === "weapon" && !!WEAPONS[it.type]?.stack && !!WEAPONS[it.type]?.launcher && !!WEAPONS[it.type]?.ammunition;
    const stashCount = ammoStack ? it.count : 1;
    // 화살 묶음 전체를 옮길 땐 별도 객체와 번호를 만들어 배낭과 상자가 같은
    // 객체/ID를 공유하지 않게 한다. 다른 겹치는 물건은 한 개만 떼어 낸다.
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
    say(state, tr("rogueGame.stash.m7", { name, v1: ammoStack ? tr("rogueGame.stash.m6", { stashCount }) : "", length: hero.chest.length, CHEST_SLOTS }));
    return true;
}

/** 캠프 상자의 칸 하나를 배낭으로 꺼낸다. 배낭이 꽉 찼으면 **상자에 그대로 둔다.** */
function unstash(state: GameState, hero: Hero, slot: number): boolean {
    if (!atCamp(state, hero)) {
        say(state, tr("rogueGame.unstash.m1"));
        return false;
    }
    const it = hero.chest[slot];
    if (!it) return false;
    const name = describe(it, state.known, state.appearance);
    // **넣을 자리부터 본다.** 먼저 상자에서 빼고 나서 배낭이 꽉 찬 것을 알면 그 물건은
    // 어디에도 없는 것이 된다 — 바닥에 떨구는 갈래를 만드느니 아예 안 꺼낸다.
    if (!addToPack(hero, it)) {
        say(state, tr("rogueGame.unstash.m2"));
        return false;
    }
    hero.chest.splice(slot, 1);
    say(state, tr("rogueGame.unstash.m3", { name }));
    return true;
}

/**
 * 전직 기술 — 새 자원이나 쿨다운 시계를 만들지 않고 **층마다 한 번**만 쓴다.
 * 실제로 효과가 생긴 뒤에만 사용한 층을 적고 턴을 쓴다.
 */
function useClassSkill(state: GameState, hero: Hero, rng: Rng, ingredients?: [string, string], element?: SpiritElement): boolean {
    // 정령술사의 소환은 **직업 특성**이라 레벨 1부터 쓴다. 부른 층은 전직 기술과 같은 칸(`classSkillDepth`)에
    // 적는다 — 정령술사의 전직 기술은 지속 효과(정령 화신)라 칸이 겹치지 않는다. 같은 층의 재소환은 `spiritWait`.
    if (hero.origin === "elementalist") return summonSpirit(state, hero, rng, element);
    if (hero.level < ADVANCE_LEVEL) {
        say(state, tr("rogueGame.useClassSkill.m1", { ADVANCE_LEVEL }));
        return false;
    }
    if (hero.classSkillDepth === state.level.depth) {
        say(state, tr("rogueGame.useClassSkill.m2"));
        return false;
    }

    switch (hero.origin ?? "knight") {
        case "knight": {
            say(state, tr("rogueGame.useClassSkill.m3"));
            return false;
        }
        case "ranger": {
            say(state, tr("rogueGame.useClassSkill.m4"));
            return false;
        }
        case "rogue": {
            const seen = state.level.monsters.filter(
                (m) => isVisible(state.level, m.x, m.y) && !m.champion,
            );
            if (seen.length === 0) {
                say(state, tr("rogueGame.useClassSkill.m5"));
                return false;
            }
            for (const m of seen) {
                m.awake = false;
                // 이 기술을 쓰는 턴에 곧바로 다시 보고 깨어나면 아무 효과도 없다.
                m.frozenTurns = Math.max(m.frozenTurns ?? 0, 1);
                delete m.target;
            }
            say(state, tr("rogueGame.useClassSkill.m6", { length: seen.length }));
            break;
        }
        case "alchemist": {
            if (!ingredients) {
                say(state, tr("rogueGame.useClassSkill.m7"));
                return false;
            }
            const first = packItem(hero, ingredients[0]);
            const second = packItem(hero, ingredients[1]);
            if (!first || !second || first.kind !== "potion" || second.kind !== "potion" || first.type === "blessing" || second.type === "blessing" || (first === second && first.count < 2)) {
                say(state, tr("rogueGame.useClassSkill.m8"));
                return false;
            }
            if (hero.pack.length >= PACK_CAPACITY && first.count === 1 && second.count === 1) {
                say(state, tr("rogueGame.useClassSkill.m9"));
                return false;
            }
            takeFromPack(hero, first);
            takeFromPack(hero, second);
            const blessing = makeItem("potion", "blessing", state.nextItemId++, -1, -1);
            if (!addToPack(hero, blessing)) {
                // 위의 자리 검사 뒤에는 닿지 않는 방어막이다.
                say(state, tr("rogueGame.useClassSkill.m9"));
                return false;
            }
            state.known["potion:blessing"] = true;
            state.itemCodex["potion:blessing"] = true;
            say(state, tr("rogueGame.useClassSkill.m10"));
            break;
        }
        case "scholar":
            revealAll(state.level);
            hero.detect = Math.max(hero.detect, 12);
            say(state, tr("rogueGame.useClassSkill.m11"));
            break;
    }
    hero.classSkillDepth = state.level.depth;
    return true;
}

/**
 * 겨눈 방향으로 한 칸씩 나아가며 처음 걸리는 것을 찾는다.
 *
 * 지팡이도 던진 물건도 같은 길을 쓴다 — 길이 둘이면 「벽을 뚫고 맞았다」 같은 일이
 * 한쪽에만 생긴다.
 */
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
        // 정령은 **내 편이라 지나간다** — 지팡이도 던진 것도 정령 너머의 적에게 간다.
        if (m && !m.spirit) return { x, y, monster: m, cells };
        const targetHero = heroes.find((h) => h !== from && h.hp > 0 && h.x === x && h.y === y);
        if (targetHero) return { x, y, hero: targetHero, cells };
    }
    return { x, y, cells };
}

/** 기록 줄에 적을 그 사람의 이름 — 지은 이름이 있으면 그것, 없으면 `1P`·`2P`. */
function heroLabel(state: GameState, hero: Hero): string {
    return hero.nick ?? `${state.heroes.indexOf(hero) + 1}P`;
}

/**
 * 경험치를 **나눠 갖는 사람들**과 각자의 몫.
 *
 * ── 누가 받나 ────────────────────────────────────────────────────────
 * **잡은 사람**과, 그 자리를 **알아보고 서 있는 동료**다. 「같은 방인가」를 따로 세지
 * 않고 `monsterSees` 를 그대로 쓴다 — 그 함수가 이미 같은 질문에 답한다(같은 방이면
 * 참, 어두운 방이면 두 칸 안, 방 밖이면 바로 곁). 자를 두 벌 두면 어느 날 한쪽만 고쳐진다.
 *
 * 쓰러진 사람은 못 받는다. 누워 있는 동안 공짜로 크면 「살아서 층을 넘어야 일어난다」가
 * 무게를 잃는다.
 *
 * ── 얼마씩 ──────────────────────────────────────────────────────────
 * **총량은 안 늘어난다.** 같은 방에 둘이 서 있다고 판이 두 배로 후해지면, 동료를 부르는
 * 것이 곧 경험치 두 배가 된다. 나누어떨어지지 않는 나머지는 **잡은 사람**이 갖는다 —
 * 마지막 일격의 몫이고, 이렇게 해야 합이 정확히 맞는다.
 *
 * 혼자면 나눌 사람이 저뿐이라 몫이 통째로 간다 — 단독 플레이는 한 글자도 안 바뀐다.
 */
function expShares(state: GameState, m: Monster, by: Hero, total: number): [Hero, number][] {
    const shared = state.heroes.filter(
        (h) => h === by || (h.hp > 0 && monsterSees(state.level, m.x, m.y, h)),
    );
    const each = Math.floor(total / shared.length);
    const rest = total - each * shared.length;
    return shared.map((h) => [h, each + (h === by ? rest : 0)]);
}

/**
 * 쓰러뜨린 자리 — **손으로 때리든 지팡이로 쏘든 던져서 맞히든 전부 여기를 지난다.**
 *
 * 예전에는 손으로 때린 것만 따로 세고 있었다. 그 상태로 도감을 붙이면 「지팡이로만
 * 잡아 본 종은 영영 모른다」가 되는데, 그건 규칙이 아니라 빠뜨린 자리다.
 */
function killMonster(state: GameState, m: Monster, rng: Rng, by: Hero) {
    state.level.monsters = state.level.monsters.filter((o) => o.id !== m.id);
    if (!m.shk && !m.spirit && !hasRelic(by, "midas_gauntlet") && shouldDropCorpse(m.def, rng)) {
        const corpse = makeItem("food", "food", state.nextItemId++, m.x, m.y);
        // 좀비와 흡혈귀는 넷핵처럼 본래 종의 신선한 사체 대신 오래된 사람 시체를 남긴다.
        corpse.corpseOf = m.def.ch === "Z" || m.def.ch === "V" ? "사람" : inKorean(() => m.def.name); // i18n-ignore
        corpse.corpseTurn = state.turn - (m.def.ch === "Z" || m.def.ch === "V" ? 100 : 0);
        corpse.corpseValue = m.def.level;
        corpse.corpseWeight = m.def.corpseWeight ?? 0;
        state.level.items.push(corpse);
        if (m.def.ch === "T") say(state, tr("rogueGame.killMonster.m1"));
    }
    // 상점 주인은 도감의 몬스터 표 밖이다 — 세지 않는다. 대신 가게가 닫힌다.
    if (m.shk) closeShop(state, m);
    else {
        state.bestiary[m.def.ch] = (state.bestiary[m.def.ch] ?? 0) + 1;
        recordRunAchievement(state, "first-kill", tr("rogueGame.killMonster.m2"));
    }
    // 무기 처치 수 누적 (도감 통달) — **잡은 사람이 쥔 칼**이다.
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
        // 둘이면 **누가 올랐는지**를 적는다 — 한 줄만 뜨면 제 레벨이 오른 줄 안다.
        const tag = state.heroes.length > 1 ? `${heroLabel(state, h)} ` : "";
        for (const l of levels) {
            say(state, tr("rogueGame.killMonster.m3", { tag, l }));
            // **전직은 그 레벨에서 한 번만** 말한다 — 여러 레벨을 한꺼번에 건너뛰어도
            // `l === ADVANCE_LEVEL` 은 그 판에 정확히 한 번만 참이다.
            if (l === ADVANCE_LEVEL) {
                const def = ORIGINS[h.origin ?? "knight"];
                say(state, tr("rogueGame.killMonster.m4", { tag, advancedName: def.advancedName, advancedTitle: def.advancedTitle }));
            }
        }
        if (levels.length > 0) for (const skill of enhanceWeaponSkills(h)) say(state, tr("rogueGame.killMonster.m5", { tag, skill }));
    }

    // 챔피언 처치 시 100% 확정 전리품 드랍
    if (m.champion) {
        const dropped = dropChampionLoot(state, m, rng);
        state.level.items.push(...dropped);
        say(state, tr("rogueGame.killMonster.m6", { monsterName: monsterName(m) }));
    }
    if (m.altarGuardian) {
        const gem = makeItem("gem", rng.pick(GEMS) ?? "ruby", state.nextItemId++, m.x, m.y);
        state.level.items.push(gem);
        say(state, tr("rogueGame.killMonster.m7"));
    }

    // 미다스의 건틀릿 소지 시 추가 금화 생성 — **잡은 사람이 낀 것**이다.
    if (hasRelic(by, "midas_gauntlet")) {
        const midasGold = m.def.level * 15 + rng.between(10, 30);
        state.level.items.push(makeItem("gold", "gold", state.nextItemId++, m.x, m.y, midasGold));
        say(state, tr("rogueGame.killMonster.m8", { midasGold }));
    }

    if (state.bestiary[m.def.ch] === 1) {
        say(state, tr("rogueGame.killMonster.m9", { name: m.def.name }));
    }
}

/** 지팡이를 쏜다. 남은 횟수가 없으면 아무 일도 안 난다 — 그것도 정보다. */
function zap(state: GameState, hero: Hero, letter: string, dx: number, dy: number, rng: Rng): boolean {
    const { level } = state;
    const it = equippedWand(hero) ?? packItem(hero, letter);
    if (!it || it.kind !== "wand") {
        say(state, tr("rogueGame.zap.m1"));
        return false;
    }
    if (dx === 0 && dy === 0) {
        say(state, tr("rogueGame.zap.m2"));
        return false;
    }
    const wandKey = `wand:${it.type}`;
    // ── 빈 지팡이 — **처음 한 번만** 턴을 쓴다
    //
    // 정체를 모르는 지팡이는 빈 것도 겨눠 봐야 안다. 그 한 번은 「아무 반응이 없다」는
    // **것을 알아낸** 것이므로 값이 있고, 턴을 쓴다.
    //
    // 이미 아는 지팡이를 또 쏘는 것은 **정말로 아무 일도 안 일어난다** — 그런데도 턴을
    // 쓰면 배가 고파진다. 벽을 들이받는 것과 같은 자리다(못 박은 규칙 셋째). 사용 횟수도
    // 같이 멈춘다 — 안 그러면 다 쓴 지팡이를 허공에 난사해서 도감의 숫자를 올릴 수 있다.
    if ((it.charges ?? 0) <= 0) {
        say(state, tr("rogueGame.zap.m3"));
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
        // 공격 지팡이도 무기와 같은 기록 문법을 쓴다. 요약 줄에는 결과, 펼친 기록에는
        // 어느 주사위가 얼마였는지가 남아야 지혜가 실제로 무엇을 더했는지 읽을 수 있다.
        say(state, tr("rogueGame.saySpellDamage.m1", { DETAIL, rolled: damage.rolled, dice: damage.dice, total: damage.total }));
        say(state, withDamage(line, damage.total));
    };

    // ── 굴착의 지팡이 (digging) : 최대 4칸 벽을 부수고 관통 파편 피해(2d6)를 줌 ──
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
                saySpellDamage(tr("rogueGame.zap.m4", { name: m.def.name }), dmg);
                if (m.hp <= 0) {
                    say(state, tr("rogueGame.zap.m5", { name: m.def.name }));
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
            say(state, tr("rogueGame.zap.m6", { length: broke.length }));
        } else {
            say(state, tr("rogueGame.zap.m7"));
        }
        return true;
    }

    const hit = ray(level, hero, dx, dy, 12, it.type === "swapping" ? state.heroes : []);
    // 맞든 빗나가든 **모든 지팡이가 제 궤적을 남긴다** — 무엇을 쐈는지가 화면에서 갈린다.
    zapTrail(state, hero, hit.cells, def?.effect ?? it.type, dx, dy);

    // ── 위치 교환의 지팡이 (swapping) ───────────────────────────────────────────
    if (it.type === "swapping") {
        const target = hit.monster ?? hit.hero;
        if (!target) {
            say(state, tr("rogueGame.zap.m8", { name: name() }));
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
            ? tr("rogueGame.zap.m9", { heroLabel: heroLabel(state, hero), heroLabel2: heroLabel(state, hit.hero) })
            : tr("rogueGame.zap.m11", { v1: hit.monster?.def.name ?? tr("rogueGame.zap.m10") }));
        return true;
    }

    // ── 돌풍의 지팡이 (gust) : 3칸 넉백 및 벽 충돌 시 3d4 피해 + 둔화 ────────────
    if (it.type === "gust") {
        if (!hit.monster) {
            say(state, tr("rogueGame.zap.m12", { name: name() }));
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
            // `finishTurn` 에서 이번 턴의 동작을 처리하기 전에 한 번 줄이므로 2 를 넣는다.
            m.frozenTurns = Math.max(m.frozenTurns ?? 0, 2);
            saySpellDamage(tr("rogueGame.zap.m13", { name: m.def.name }), dmg);
            if (m.hp <= 0) {
                say(state, tr("rogueGame.zap.m5", { name: m.def.name }));
                killMonster(state, m, rng, hero);
            }
        } else {
            say(state, tr("rogueGame.zap.m14", { name: m.def.name, pushed }));
        }
        return true;
    }

    if (!hit.monster) {
        say(state, tr("rogueGame.zap.m15", { name: name() }));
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
        saySpellDamage(tr("rogueGame.zap.m17", { name: m.def.name, v1: def.noDrop ? tr("rogueGame.zap.m16", { name: def.name }) : def.name }), dmg);
        if (m.hp <= 0) {
            say(state, tr("rogueGame.zap.m5", { name: m.def.name }));
            killMonster(state, m, rng, hero);
        }
        return true;
    }

    switch (it.type) {
        case "slow monster":
            m.speed = -1;
            say(state, tr("rogueGame.zap.m18", { name: m.def.name }));
            break;
        case "haste monster":
            m.speed = 1;
            m.awake = true;
            say(state, tr("rogueGame.zap.m19", { name: m.def.name }));
            break;
        case "teleport away": {
            const p = freeSpot(level, rng, state.heroes);
            m.x = p.x;
            m.y = p.y;
            say(state, tr("rogueGame.zap.m20", { name: m.def.name }));
            break;
        }
        case "cancel":
            m.cancelled = true;
            say(state, tr("rogueGame.zap.m21", { name: m.def.name }));
            break;
    }
    return true;
}

/** 던지기 — 멀리서 때리는 유일한 길이다. */
function throwItem(state: GameState, hero: Hero, letter: string, dx: number, dy: number, rng: Rng, volley = true): boolean {
    const { level } = state;
    const it = packItem(hero, letter);
    if (!it) return false;
    if (!isThrowable(it)) {
        say(state, tr("rogueGame.throwItem.m1"));
        return false;
    }
    if (it.cursed && isWorn(hero, it)) {
        it.curseKnown = true;
        say(state, tr("rogueGame.throwItem.m2"));
        return false;
    }
    if (dx === 0 && dy === 0) {
        say(state, tr("rogueGame.throwItem.m3"));
        return false;
    }

    // NetHack Rogue는 단검을 던질 때 +1 multishot을 얻는다. 이 게임의 던지기는 한 번에
    // 한 글자 묶음에서 하나씩 빼므로, 두 번째 단검도 같은 조준선으로 즉시 보낸다.
    if (volley && hero.origin === "rogue" && it.type === "dagger" && it.count > 1) {
        say(state, tr("rogueGame.throwItem.m4"));
        throwItem(state, hero, letter, dx, dy, rng, false);
        if (packItem(hero, letter)) throwItem(state, hero, letter, dx, dy, rng, false);
        return true;
    }

    // **활로 쏘면(레인저는 표창도) 연사를 굴린다** — NetHack 의 multishot. 발 수는
    // `1..volleyMax` 이고 남은 개수보다 많을 수 없다. 몇 발이 나가도 **턴은 하나**다(도적의
    // 단검 2연사와 같다). 최대가 1 이면 굴리지 않는다 — 연사가 없는 사람의 난수 흐름을 안 바꾼다.
    const bow = launcherFor(hero, it);
    const most = volley ? Math.min(volleyMax(hero, it), it.count) : 1;
    if (most > 1) {
        const shots = 1 + rng.rnd(most);
        if (shots > 1) say(state, tr("rogueGame.throwItem.m6", { v1: bow ? "🏹" : "🎯", v2: WEAPONS[it.type]?.name ?? tr("rogueGame.throwItem.m5"), shots }));
        for (let i = 0; i < shots && packItem(hero, letter); i++) throwItem(state, hero, letter, dx, dy, rng, false);
        return true;
    }
    // 활 없이 던진 화살 — 맞히기도 어렵고 긁히는 정도다(`HAND_THROWN_AMMO`).
    const byHand = needsBow(it) && !bow;

    // **하나만 던진다.** 남은 개수를 따로 적어 준다 — 안 적으면 줄었는지 알 수 없다.
    const name = describe(it, state.known, state.appearance);
    takeFromPack(hero, it, 1);
    const left = hero.pack.find((p) => p.id === it.id)?.count ?? 0;
    const rest = left > 0 ? tr("rogueGame.rest.m1", { left }) : "";
    const hit = ray(level, hero, dx, dy, 8);
    // 원작은 던진 물건의 문자 자체를 한 칸씩 옮겼다. 착탄 뒤의 물건 처리와는 분리해
    // 경로만 남겨, 화면이 지나간 자리에 있던 지형을 그대로 되돌려 그릴 수 있게 한다.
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
        // 가게 안에 떨어져도 **던진 사람의 것**이다 — 제 화살을 되사게 두지 않는다.
        if (inShop(level, dropped.x, dropped.y)) dropped.noCharge = true;
        level.items.push(dropped);
    };

    if (!hit.monster) {
        say(state, tr("rogueGame.throwItem.m9", { name, v1: bow ? tr("rogueGame.throwItem.m7") : tr("rogueGame.throwItem.m8"), rest }));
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
        say(state, tr("rogueGame.throwItem.m10", { name: m.def.name, rest }));
        if (it.type === "confusion") {
            m.speed = -1;
            say(state, tr("rogueGame.throwItem.m11", { name: m.def.name }));
        }
        return true;
    }

    // 던진 것도 D&D 의 공격 굴림을 거친다. 손에 쥔 것보다 보정이 적다 — **힘이 안 붙는다.**
    // 활로 쏘면 **활의 손질이 명중과 피해 둘 다에** 붙는다. NetHack 은 발사기의 손질을 명중에만
    // 쓰고 피해는 화살의 손질로 올리지만, 여기서는 겹치는 화살이 강화를 못 가진다
    // (`canHoldEnchant`) — 활에 안 실으면 활잡이가 키울 자리가 없다.
    const hitTerms: Term[] = [
        { n: proficiency(hero.level), why: tr("rogueGame.hitTerms.m1") },
        ...(byHand ? [{ n: HAND_THROWN_AMMO.hit, why: tr("rogueGame.hitTerms.m2") }] : weaponSkillTerms(hero, it).slice(0, 1)),
        ...(bow ? [{ n: bow.plusHit ?? 0, why: tr("rogueGame.hitTerms.m3") }] : []),
        { n: it.plusHit ?? 0, why: "enchant" },
    ];
    const seen = seenBefore(state, m);
    const a = attackRoll(hitTerms.reduce((t, b) => t + b.n, 0), hitDifficulty(monsterDodgeBonus(m)), rng);
    if (!a.hit) {
        say(state, attackLine(bow ? tr("rogueGame.throwItem.m12") : tr("rogueGame.throwItem.m13"), a, hitTerms));
        say(state, tr("rogueGame.throwItem.m14", { name, name2: m.def.name, rest }));
        land();
        return true;
    }
    const dice = byHand ? HAND_THROWN_AMMO.damage : weaponDamageOf(it);
    // **활의 주사위도 굴려 더한다** — 쥔 활이 쏠 때 얹는 주사위(`WeaponDef.fireDamage`)가
    // 화살에 실린다. 치명타면 화살 주사위처럼 **활 주사위도 두 번** 굴린다(「치명타는 주사위만 두 배」).
    const bowDice = launcherDamageOf(bow);
    const bowRoll = bowDice ? damageRoll(bowDice, 0, a.crit, rng) : null;
    const damTerms: Term[] = [
        ...(byHand ? [] : weaponSkillTerms(hero, it).slice(1)),
        ...(bowRoll ? [{ n: bowRoll.total, why: `${WEAPONS[bow!.type]?.name ?? tr("rogueGame.damTerms.m1")} ${bowDice}`, showZero: true, rolled: bowRoll.rolled }] : []),
        ...(bow ? [{ n: bow.plusDam ?? 0, why: tr("rogueGame.damTerms.m2") }] : []),
        { n: it.plusDam ?? 0, why: "enchant" },
    ];
    // 은화살이 은에 약한 놈에게 박히면 — 손으로 던졌어도 은은 은이다(NetHack 도 그렇다).
    const silver = silverTerm(m, it, rng);
    if (silver) damTerms.push(silver);
    const d = damageRoll(dice, damTerms.reduce((sum, term) => sum + term.n, 0), a.crit, rng);
    // 던진 것도 갑옷에 깎인다 — 손에 쥔 것과 다를 까닭이 없다.
    // 단, **활·석궁으로 쏜 것이 대성공(명중 합 20 이상)이면 갑옷 틈을 꿰뚫어 방어력을 무시한다.**
    // 대성공은 이미 주사위를 두 번 굴리는 자리라, 기준을 새로 만들지 않고 그 판정을 그대로 쓴다 —
    // 활 강화·숙련으로 명중이 오를수록 자주 난다. 손으로 던진 것·표창은 안 꿰뚫는다.
    const armorPierce = !!bow && a.crit;
    const guard = armorPierce ? 0 : monsterDefense(m);
    if (armorPierce && monsterDefense(m) > 0) say(state, tr("rogueGame.throwItem.m15", { v1: WEAPONS[it.type]?.name ?? tr("rogueGame.throwItem.m5") }));
    const got = pierce(d.total, guard);
    pullAggro(state, m, hero);
    m.hp -= got;
    // 손으로 던진 화살은 활 숙련을 안 쌓는다 — 활 없이 활이 늘면 활을 쥘 까닭이 없다.
    const advanced = byHand ? null : trainWeaponSkill(hero, it, d.rolled.reduce((sum, roll) => sum + roll, 0) > 1);
    if (advanced) say(state, tr("rogueGame.throwItem.m16", { advanced }));
    say(state, seen ? damageLine(dice, d.rolled, damTerms, d.total, guard, got) : damageLine(null, [], [], 0, 0, got));
    say(state, attackLine(bow ? tr("rogueGame.throwItem.m12") : tr("rogueGame.throwItem.m13"), a, hitTerms));
    if (silver) say(state, silverLine(m.def.name));
    // 남은 개수보다 피해가 먼저다 — 둘 다 붙으면 「(5개 남음) 피해 3」 순서가 어색하다.
    say(
        state,
        `${withDamage(
            got === 0
                ? tr("rogueGame.throwItem.m17", { name, name2: m.def.name })
                : tr("rogueGame.throwItem.m18", { name, name2: m.def.name }),
            got,
        )}${rest}`,
    );
    m.awake = true;
    if (m.hp <= 0) {
        say(state, tr("rogueGame.throwItem.m19", { name: m.def.name }));
        killMonster(state, m, rng, hero);
    }
    // 쏘아 **맞힌** 화살은 부러지기도 한다(NetHack 의 `!rn2(4)`). 빗나간 것과 손으로
    // 던진 것은 그대로 떨어진다 — 줍는 수고가 곧 탄약의 값이다.
    if (bow && rng.chance(ARROW_BREAK_CHANCE)) {
        say(state, tr("rogueGame.throwItem.m20", { v1: WEAPONS[it.type]?.name ?? tr("rogueGame.throwItem.m5") }));
        return true;
    }
    land();
    return true;
}

/**
 * 곡괭이로 옆을 팔 수 있는 칸 — 바위·벽·숨은 문. **지도 테두리는 안 판다** — 뚫으면
 * 판 밖(`inBounds` 바깥)이 한 칸 옆에 붙은 길이 된다.
 */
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
            say(state, tr("rogueGame.digStep.m1"));
            return false;
        }
        if (onUp || !(t === T.FLOOR || t === T.CORRIDOR || t === T.PASSAGE)) {
            say(state, tr("rogueGame.digStep.m2"));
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
        say(state, tr("rogueGame.digStep.m5", { v1: down ? tr("rogueGame.digStep.m3") : tr("rogueGame.digStep.m4"), floor: Math.floor((effort / goal) * 100) }));
        return true;
    }

    delete hero.dig;
    if (down) {
        const fountain = fountainAt(level, x, y);
        if (fountain) {
            dryFountain(state, fountain, tr("rogueGame.digStep.m6"));
            const candidates = poolSpots(state, x, y);
            const chosen = rng.shuffle(candidates).slice(0, rng.between(3, 6));
            for (const p of chosen) level.tiles[idx(p.x, p.y)] = T.POOL;
            say(state, tr("rogueGame.digStep.m7", { length: chosen.length }));
            computeFov(level, state.heroes);
            return true;
        }
        say(state, tr("rogueGame.digStep.m8"));
        enterLevel(state, level.depth + 1, rng, "fall");
        say(state, tr("rogueGame.digStep.m9", { depth: state.level.depth }));
        return true;
    }
    const was = tileAt(level, x, y);
    level.tiles[idx(x, y)] = was === T.ROCK ? T.CORRIDOR : T.DOOR;
    computeFov(level, state.heroes);
    say(state, was === T.ROCK ? tr("rogueGame.digStep.m10") : was === T.SECRET ? tr("rogueGame.digStep.m11") : tr("rogueGame.digStep.m12"));
    return true;
}

/**
 * 벽을 뒤진다 — 비밀문과 함정이 여기서 드러난다.
 *
 * 한 번에 찾을 확률은 낮다(탐색 반지가 크게 올린다). 여러 번 뒤져야 하므로
 * **시간과 식량을 쓴다** — 그것이 비밀문의 값이다.
 */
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
                say(state, tr("rogueGame.search.m1"));
            }
            const trap = level.traps.find((t) => t.x === x && t.y === y && !t.found);
            if (trap && rng.rnl(100, hero.luck) < Math.round(chance * 100)) {
                trap.found = true;
                found++;
                say(state, tr("rogueGame.search.m2", { v1: TRAP_NAME[trap.kind] }));
            }
        }
    }
    if (found === 0) say(state, tr("rogueGame.search.m3"));
    return true;
}

const TRAP_NAME: Record<Trap["kind"], string> = {
    get trapdoor() { return tr("rogueGame.TRAP_NAME.m1"); },
    get arrow() { return tr("rogueGame.TRAP_NAME.m2"); },
    get sleep() { return tr("rogueGame.TRAP_NAME.m3"); },
    get beartrap() { return tr("rogueGame.TRAP_NAME.m4"); },
    get teleport() { return tr("rogueGame.TRAP_NAME.m5"); },
    get dart() { return tr("rogueGame.TRAP_NAME.m6"); },
};

/** 도적의 함정 회피 확률 — 전직(`ADVANCE_LEVEL`)하면 `origins.ADVANCED_TRAP_EVADE` 로 깊어진다. */
export function rogueTrapEvade(hero: Hero): number {
    if (hero.origin !== "rogue") return 0;
    return hero.level >= ADVANCE_LEVEL ? ADVANCED_TRAP_EVADE : 0.5;
}

/** 함정을 밟았다. **찾아 둔 함정도 밟으면 터진다** — 아는 것과 피하는 것은 다르다. */
function springTrap(state: GameState, hero: Hero, trap: Trap, rng: Rng) {
    const { level } = state;
    trap.found = true;
    const evade = rogueTrapEvade(hero);
    if (evade > 0 && rng.rnl(100, hero.luck) < Math.round(evade * 100)) {
        say(state, tr("rogueGame.springTrap.m1"));
        return;
    }
    switch (trap.kind) {
        case "trapdoor":
            say(state, tr("rogueGame.springTrap.m2"));
            // 떨어진 것이라 계단 위가 아니다 — 아무 데나 처박힌다.
            enterLevel(state, level.depth + 1, rng, "fall");
            say(state, tr("rogueGame.springTrap.m3", { depth: state.level.depth }));
            break;
        case "arrow": {
            const dmg = rng.roll(1, 6);
            hero.hp -= dmg;
            say(state, withDamage(tr("rogueGame.springTrap.m4"), dmg));
            break;
        }
        case "sleep":
            if (hasRing(hero, "free action")) {
                say(state, tr("rogueGame.springTrap.m5"));
                break;
            }
            hero.asleep += rng.between(3, 6);
            say(state, tr("rogueGame.springTrap.m6"));
            break;
        case "beartrap":
            if (hasRing(hero, "free action")) {
                say(state, tr("rogueGame.springTrap.m7"));
                break;
            }
            hero.stuck += rng.between(2, 5);
            say(state, tr("rogueGame.springTrap.m8"));
            break;
        case "teleport": {
            const p = freeSpot(level, rng, [level.stairs, ...state.heroes.filter((h) => h !== hero)]);
            hero.x = p.x;
            hero.y = p.y;
            say(state, tr("rogueGame.springTrap.m9"));
            break;
        }
        case "dart": {
            const dmg = rng.roll(1, 4);
            hero.hp -= dmg;
            if (hasRing(hero, "sustain strength")) {
                say(state, withDamage(tr("rogueGame.springTrap.m10"), dmg));
            } else {
                hero.str = Math.max(3, hero.str - 1);
                say(state, withDamage(tr("rogueGame.springTrap.m11"), dmg));
            }
            break;
        }
    }
}

function descend(state: GameState, hero: Hero, rng: Rng): boolean {
    const { level } = state;
    if (tileAt(level, hero.x, hero.y) !== T.STAIRS) {
        // 계단이 아닌 곳에서 내려가려 하면 **곡괭이로 발밑을 판다**(NetHack 의 apply → `>`).
        if (heldPickAxe(hero)) return digStep(state, hero, 0, 0, rng);
        say(state, tr("rogueGame.descend.m1"));
        return false;
    }
    enterLevel(state, level.depth + 1, rng, "above");
    say(state, tr("rogueGame.descend.m2", { depth: state.level.depth }));
    return true;
}

/**
 * 위로 간다.
 *
 * **막히는 자리는 밖으로 나가는 문 하나뿐이다.** 1층의 계단은 곧 끝이라 증표가
 * 있어야 오르지만, 그 아래에서는 언제든 물러설 수 있다. 물러설 길이 없으면 「도망」이
 * 선택지에서 빠지고, 그러면 깊이를 고르는 일이 결정이 아니라 그냥 내려가기가 된다.
 *
 * **올라간 층은 떠난 그대로다.** 밝혀 둔 지도도, 두고 온 물건도, 잡다 만 놈도 그 자리에
 * 있다(`state.levels`). 그래서 물러서기가 「없던 일로 하기」가 아니라 **두고 온 것을
 * 가지러 가기**가 된다. 점수는 `deepest` 로 재므로 물러선다고 깎이지 않는다.
 *
 * 대신 층을 다시 굴려 뽑는 짓도 못 한다 — 맘에 안 드는 층은 그대로 거기 있다.
 */
function ascend(state: GameState, hero: Hero, rng: Rng): boolean {
    const { level } = state;
    const up = level.upStairs;
    if (!up || up.x !== hero.x || up.y !== hero.y) {
        say(state, tr("rogueGame.ascend.m1"));
        return false;
    }
    if (level.depth === 1) {
        if (!hero.hasAmulet) {
            say(state, tr("rogueGame.ascend.m2"));
            return false;
        }
        state.phase = "won";
        state.epitaph = tr("rogueGame.ascend.m3", { gold: hero.gold });
        revealAll(level);
        say(state, tr("rogueGame.ascend.m4"));
        return true;
    }
    enterLevel(state, level.depth - 1, rng, "below");
    say(state, tr("rogueGame.ascend.m5", { depth: state.level.depth }));
    return true;
}

/** 굶어 죽는 선. */
const STARVE_AT = -200;
/**
 * 층을 넘어 일어난 사람의 배.
 *
 * **죽음선 위 딱 한 칸**이다(`hungerOf` 로는 여전히 `Faint`). 0 으로 두면 `food <= 0` 의
 * 정신 잃기가 곧바로 돌고, 넉넉히 채우면 굶어 쓰러지는 것이 **공짜 식사**가 된다.
 */
const REVIVE_FOOD = 1;

/** 배고픔 시계. 넘어서는 순간에만 말한다 — 매 턴 말하면 그 말이 안 읽힌다. */
function tickHunger(state: GameState, hero: Hero, rng: Rng) {
    const before = hungerOf(hero);
    hero.food -= hungerRate(hero);
    const after = hungerOf(hero);
    if (after !== before && after) {
        const msg =
            after === "Hungry"
                ? tr("rogueGame.msg.m1")
                : after === "Weak"
                    ? tr("rogueGame.msg.m2")
                    : tr("rogueGame.msg.m3");
        // 배고픔은 움직인 사람만의 일이 아니다 — 파티 모두의 시계가 돈다. 그래서 1P도
        // 명시해야 같은 턴에 둘 이상이 허기져도 누구의 몸 상태인지 기록에서 가려진다.
        say(state, `${heroLabel(state, hero)} ${msg}`);
    }
    if (hero.food <= 0 && rng.chance(0.2)) {
        hero.asleep += 1;
        say(state, tr("rogueGame.tickHunger.m1", { heroLabel: heroLabel(state, hero) }));
    }
    if (hero.food <= STARVE_AT) {
        hero.hp = 0;
        state.epitaph = tr("rogueGame.tickHunger.m2");
    }
}

/** 저주를 견뎌 내는 데 드는 걸음 수. 식량 한 덩이가 1300 걸음쯤이니 **한 끼 몫**이다. */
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
            say(state, tr("rogueGame.bearCurse.m1", { describe: describe(it, state.known, state.appearance) }));
            continue;
        }
        // 수치를 놓는 자리는 `setEnchant` 하나다 — 무기는 명중과 피해 **둘 다**여서
        // 여기서 직접 더하면 한쪽만 오른다.
        setEnchant(it, Math.min(ENCHANT_MAX, enchantOf(it) + 1));
        it.blessed = true;
        it.plusKnown = true;
        say(state, tr("rogueGame.bearCurse.m2", { describe: describe(it, state.known, state.appearance) }));
    }
}

/** 회복 — 레벨이 높을수록 빠르다. */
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
        say(state, tr("rogueGame.regenerate.m1", { describe: describe(wand, state.known, state.appearance) }));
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

/** 겁먹은 적이 목표에서 가장 멀어지는 합법 칸을 고른다. */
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

/**
 * 몬스터의 차례. 자는 놈은 나를 알아보면 깬다.
 *
 * **빠른 놈은 두 번, 느린 놈은 두 턴에 한 번** 움직인다(지팡이가 그 값을 바꾼다).
 * 그래서 둔화 지팡이가 도망갈 시간을 실제로 벌어 준다.
 */
/**
 * **때린 사람에게 어그로가 옮는다.**
 *
 * 근접이든 지팡이든 던지기든 **같다.** 뒤에서 지팡이만 쏘는 사람이 안전하면 딜러가
 * 무적이 되고, 그러면 「한 명이 버티고 한 명이 때린다」가 아니라 그냥 한 명이 미끼다.
 *
 * 때리는 자리마다 흩어 적으면 새 공격 수단이 생기는 날 하나를 빠뜨린다 — 여기 한 자리다.
 */
function pullAggro(state: GameState, m: Monster, by: Hero): void {
    const i = state.heroes.indexOf(by);
    if (i >= 0) m.target = i;
}

/**
 * 그 몬스터가 **쫓는 사람.**
 *
 * **마지막에 자기를 때린 쪽**(`m.target`)을 쫓는다. 그래야 한 명이 버티고 한 명이 딜을
 * 넣는 역할이 생긴다. 어그로가 없거나 목표가 쓰러졌으면 **가까운 쪽**을 본다.
 *
 * **쓰러진 사람은 안 쫓는다.** 눕힌 사람을 계속 때리면 살아남은 쪽은 아무것도 못 하고,
 * 협동이 「한 명이 먼저 죽으면 끝」이 된다.
 */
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
    // 저주받은 도발 반지는 원작처럼 모든 적을 깨운다. 가까운 적만 건드리는 대신,
    // 반지 주인을 목표로 고정해 "더 공격적"이라는 값이 분명하게 남는다.
    const provocateur = state.heroes.find((h) => h.hp > 0 && hasRing(h, "aggravate monsters"));
    if (provocateur) {
        const target = state.heroes.indexOf(provocateur);
        for (const m of level.monsters) {
            m.awake = true;
            m.target = target;
        }
    }
    // **누구 하나라도 시간을 세웠으면 세상이 선다.** 파티의 것이지 한 사람의 것이 아니다.
    const stopper = state.heroes.find((h) => (h.timeStop ?? 0) > 0);
    if (stopper) {
        for (const h of state.heroes) if ((h.timeStop ?? 0) > 0) h.timeStop! -= 1;
        say(state, tr("rogueGame.monsterTurns.m1", { timeStop: stopper.timeStop }));
        return;
    }
    for (const m of [...level.monsters]) {
        if (m.hp <= 0) continue;
        // NetHack의 자연 회복은 20턴에 1HP, 재생 특성은 매 턴 1HP다.
        // 이 게임의 몬스터 시계(`monsterRound`)에 맞춰 회복시켜 협동 인원에 따라
        // 회복 속도가 달라지지 않게 한다. 이미 가득 찬 체력은 넘기지 않는다.
        if (m.hp < m.maxHp && ((m.def.traits ?? []).includes("R") || (state.monsterRound ?? 0) % 20 === 0)) {
            m.hp += 1;
        }
        if (m.splitNewborn) {
            m.splitNewborn = false;
            continue;
        }
        if (m.frozenTurns && m.frozenTurns > 0) {
            m.frozenTurns -= 1;
            say(state, tr("rogueGame.monsterTurns.m2", { monsterName: monsterName(m) }));
            continue;
        }
        // 격턴으로 움직이는 놈은 **적이 움직인 횟수**를 센다 — `turn` 을 보면 둘일 때
        // 「적이 도는 턴」과 짝이 어긋나 한 걸음도 못 움직인다.
        if (m.speed < 0 && (state.monsterRound ?? state.turn) % 2 === 0) continue;
        const acts = m.speed > 0 ? 2 : 1;
        for (let n = 0; n < acts; n++) {
            if (m.hp <= 0 || state.heroes.every((h) => h.hp <= 0)) break;
            monsterAct(state, m, rng, fled);
        }
    }
    // 특수 공격으로 스스로 사라진 놈들(레프러콘·님프)을 치운다.
    level.monsters = level.monsters.filter((m) => m.hp > 0);
}

/**
 * 지팡이마다 날아가는 글자 — 원작처럼 마법 화살은 `*`, 세 원소 지팡이는 방향에 맞춘
 * 광선 문자다. 나머지는 무엇을 쐈는지 궤적만 보고 갈리도록 한 글자씩 붙였다.
 */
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

/** 지팡이의 궤적을 남긴다 — 화면은 `fx`(지팡이 종류)로 색과 착탄 연출을 고른다. */
function zapTrail(state: GameState, hero: Hero, cells: { x: number; y: number }[], type: string, dx: number, dy: number): void {
    const ch = WAND_GLYPH[type] ?? boltGlyph(dx, dy);
    state.projectile = { id: `${state.turn}:${hero.x},${hero.y}:${state.messages.length}`, cells: cells.map((cell) => ({ ...cell, ch })), fx: type, from: { x: hero.x, y: hero.y } };
}

function boltGlyph(dx: number, dy: number): string {
    if (dx === 0) return "|";
    if (dy === 0) return "-";
    return dx === dy ? "\\" : "/";
}

/** 원작의 용 숨결 — 직선·대각선 여섯 칸, 벽에서는 꺾여 돌아온다. */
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
    // 화나지 않은 상점 주인은 **가게를 지킬 뿐** 싸우지 않는다. 화나면 아래의 보통 길로 쫓는다.
    if (peacefulShk(level, m)) {
        shopkeeperAct(state, m);
        return;
    }
    {
        if (!m.awake) {
            // **누구든 하나를 보면 깨어난다** — 곁의 성한 사람이 안 보인다고 자는 것은
            // 아니다. 깨울 때 본 사람이 첫 목표가 된다.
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
        // **목표가 곁에 없고 정령이 곁에 있으면 정령을 친다** — 길을 막고 선 것을 치운다.
        // 정령이 몸으로 막아 주는 값이 여기서 난다. 목표가 곁에 있으면 목표가 먼저다 —
        // **땅의 정령만은 예외**로, 곁에 있으면 목표가 곁에 있어도 그것을 먼저 친다(끌어당긴다).
        {
            const guards = level.monsters.filter((o) => o.spirit && o.hp > 0 && adjacent(m, o) && !monsterBlockedDiagonal(level, m, o));
            const earth = guards.find((o) => o.spirit!.element === "earth");
            const guard = earth ?? (adjacent(m, victim) ? undefined : guards[0]);
            if (guard) {
                // 목표를 두고 땅에 끌려간 때만 적는다 — 도발이 기록에서 드러나는 자리.
                if (earth && adjacent(m, victim)) say(state, tr("rogueGame.monsterAct.m1", { monsterName: monsterName(m), monsterName2: monsterName(earth) }));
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

        // 원작처럼 용은 직선·대각선 6칸 안의 목표에게 20% 확률로 6d6 불꽃을 쏜다.
        // 벽에 꺾여 돌아오는 숨결도 그대로 두되, 무력화된 용은 이 수법을 잃는다.
        const dragonInLine = m.def.ch === "D" && !m.cancelled
            && (m.x === victim.x || m.y === victim.y || Math.abs(m.x - victim.x) === Math.abs(m.y - victim.y))
            && Math.max(Math.abs(m.x - victim.x), Math.abs(m.y - victim.y)) <= 6;
        if (dragonInLine && rng.chance(0.2)) {
            const victimIndex = state.heroes.indexOf(victim);
            const target = state.heroes.length > 1
                ? `${victimIndex + 1}P${victim.nick ? `(${victim.nick})` : ""}`
                : tr("rogueGame.target.m1");
            const flame = dragonFlamePath(level, m, victim);
            state.projectile = { id: `${state.turn}:${m.id}:${state.messages.length}`, cells: flame.cells };
            say(state, tr("rogueGame.monsterAct.m3", { monsterName: monsterName(m), target, v1: flame.bounced ? tr("rogueGame.monsterAct.m2") : "" }));
            if (flame.hit) {
                if (resistsFire(victim)) say(state, tr("rogueGame.monsterAct.m4", { target }));
                else {
                    const dmg = rng.rollDice("6d6");
                    victim.hp -= dmg;
                    say(state, withDamage(tr("rogueGame.monsterAct.m5"), dmg));
                }
            } else say(state, tr("rogueGame.monsterAct.m6"));
            return;
        }

        // 적은 이번 행동에 **실제로** 내 칸에 들어갈 수 있을 때 때린다. 단, 바로 앞
        // 칸으로 달아난 표적을 쫓아 방금 떠난 칸에 닿을 때도 추격 공격이 들어간다.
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

// ── 정령 ─────────────────────────────────────────────────────────────────────
//
// 정령술사가 부르는 편 — 새 층에서는 곧바로, 같은 층에서는 `SPIRIT_COOLDOWN` 턴 뒤 다시.
// **몬스터의 한 칸을 빌려 쓴다**(`Monster.spirit`) — 적의
// 차례(`monsterTurns`)에 같이 움직이고, 같은 명중·피해 규칙(`strikeMonster`)으로 싸운다.
//
//   ① 가까운 **보이는** 적을 쫓아 친다. 적이 없으면 주인 곁으로 돌아온다.
//   ② 적은 목표가 곁에 없을 때 곁의 정령을 친다 — 몸으로 막아 주는 값.
//   ③ 흩어지는 때: 턴이 다 됐을 때 · 맞아 쓰러졌을 때 · 주인이 쓰러졌을 때 · 층을 떠날 때.
//   ④ 정령이 잡은 몫(경험치)은 주인에게 간다. 지팡이·던진 것은 정령을 지나간다(`ray`).

function adjacent(a: Pos, b: Pos): boolean {
    return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) === 1;
}

/** 곁의 빈 칸 하나 — 벽·몬스터·사람이 없고 대각선 문턱도 아닌 곳. */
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

/**
 * 정령을 다시 부르기까지 남은 턴 — `0` 이면 지금 부를 수 있다. 새 층에서는 기다리지 않고,
 * 같은 층에서는 마지막으로 부른 턴에서 `SPIRIT_COOLDOWN` 이 지나야 한다. 화면의 ★ 단추도 이 값을 읽는다.
 */
export function spiritWait(state: GameState, hero: Hero): number {
    if (hero.classSkillDepth !== state.level.depth) return 0;
    return Math.max(0, (hero.spiritTurn ?? 0) + SPIRIT_COOLDOWN - state.turn);
}

/**
 * 정령 소환. 아직 기다려야 하거나 설 자리가 없으면 턴도 기회도 안 쓴다. 원소는 부르는 사람이
 * 고른다(`SPIRIT_GLYPHS`) — 안 골랐거나 모르는 값이면(남이 보낸 명령) 굴린다.
 */
function summonSpirit(state: GameState, hero: Hero, rng: Rng, element?: SpiritElement): boolean {
    const wait = spiritWait(state, hero);
    if (wait > 0) {
        say(state, tr("rogueGame.summonSpirit.m1", { wait }));
        return false;
    }
    const spot = spiritSpot(state, hero, rng);
    if (!spot) {
        say(state, tr("rogueGame.summonSpirit.m2"));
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
    say(state, tr("rogueGame.summonSpirit.m3", { v1: SPIRIT_GLYPHS[spirit.spirit!.element], name: spirit.def.name, hp: spirit.hp, turns: spirit.spirit!.turns }));
    return true;
}

/**
 * 몬스터가 몬스터를 친다 — 정령과 적 사이의 싸움. **영웅 싸움과 같은 주사위**다: d20 명중
 * (`attackRoll` · 숙련 난이도), 공격력(`damageRoll`)에서 방어력을 뺀다(`pierce`). 피해 없는
 * 수법(`0d0`)은 사람에게만 쓰는 것이라 정령에게는 안 든다.
 */
function strikeMonster(state: GameState, attacker: Monster, defender: Monster, rng: Rng) {
    const aName = monsterName(attacker);
    const dName = monsterName(defender);
    // 정령이 낀 싸움은 줄 끝에 **정령의 체력**을 적는다 — 언제 흩어질지 기록만 보고도 안다.
    const spirit = attacker.spirit ? attacker : defender.spirit ? defender : undefined;
    const spiritHp = () => (spirit ? tr("rogueGame.spiritHp.m1", { max: Math.max(0, spirit.hp), maxHp: spirit.maxHp }) : "");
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
        say(state, tr("rogueGame.strikeMonster.m1", { aName, dName, spiritHp: spiritHp() }));
        return;
    }
    defender.hp -= total;
    defender.awake = true;
    // 정령이 친 줄은 원소의 말로 적는다(`SPIRIT_VERBS`) — 설명 없이 기록에서 원소가 드러난다. 두 번 맞으면 그렇게 적는다.
    const verb = attacker.spirit ? `${hits > 1 ? tr("rogueGame.verb.m1") : ""}${SPIRIT_VERBS[attacker.spirit.element]}` : tr("rogueGame.verb.m2");
    say(state, withDamage(tr("rogueGame.strikeMonster.m2", { aName, dName, verb }), total) + spiritHp());
    // 물의 정령은 친 피해의 절반(적어도 1)만큼 주인을 고친다 — 전직 뒤에는 다. 피해가 0이면 안 고친다.
    const healer = attacker.spirit?.element === "water" ? state.heroes[attacker.spirit.owner] : undefined;
    if (healer && healer.hp > 0 && total > 0 && healer.hp < healer.maxHp) {
        const heal = attacker.spirit!.advanced ? total : Math.max(1, Math.floor(total / 2));
        const gain = Math.min(healer.maxHp - healer.hp, heal);
        healer.hp += gain;
        say(state, tr("rogueGame.strikeMonster.m3", { gain }));
    }
    if (defender.hp > 0) {
        // 전직한 땅의 정령은 맞고 버티면 되받아친다 — 적이 친 때만이라 되받기가 되받기를 안 부른다.
        if (defender.spirit?.element === "earth" && defender.spirit.advanced && !attacker.spirit && attacker.hp > 0) {
            say(state, tr("rogueGame.strikeMonster.m4", { dName }));
            strikeMonster(state, defender, attacker, rng);
        }
        return;
    }
    if (defender.spirit) {
        say(state, tr("rogueGame.strikeMonster.m5", { dName }));
        return;
    }
    say(state, tr("rogueGame.strikeMonster.m6", { dName }));
    const owner = attacker.spirit ? state.heroes[attacker.spirit.owner] : undefined;
    killMonster(state, defender, rng, owner ?? state.heroes[0]);
}

function spiritAct(state: GameState, m: Monster, rng: Rng) {
    const bond = m.spirit!;
    const owner = state.heroes[bond.owner];
    bond.turns -= 1;
    if (!owner || owner.hp <= 0 || bond.turns <= 0) {
        m.hp = 0;
        say(state, tr("rogueGame.spiritAct.m1", { monsterName: monsterName(m) }));
        return;
    }
    // 바람의 정령은 한 턴에 두 번 움직인다 — 머무는 턴(`turns`)은 한 번만 준다. 몬스터의 빠르기(`speed`)로
    // 두면 이 첫머리까지 두 번 돌아 수명이 반으로 준다.
    const moves = bond.element === "air" ? 2 : 1;
    for (let n = 0; n < moves && m.hp > 0; n++) spiritStep(state, m, owner, rng);
}

/** 정령의 한 걸음 — 가까운 보이는 적을 치거나 쫓고, 적이 없으면 주인 곁으로 온다. */
function spiritStep(state: GameState, m: Monster, owner: Hero, rng: Rng) {
    const { level } = state;
    // 보이는 적 중 가장 가까운 놈. 화나지 않은 상점 주인은 적이 아니다.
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
    // 사람을 밀치고 들어서지는 않는다.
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

/** 가게에 놓는 진열품 수 — 깊을수록 조금 는다. 층의 공짜 몫(`floorQuota`)과는 따로 센다. */
const SHOP_STOCK_BASE = 6;
const SHOP_STOCK_MAX = 12;

/** 가게의 주인과 진열품 — 새 층을 채울 때 한 번. */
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
        // 금화는 안 판다 — 돈을 돈으로 사는 가게는 없다.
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

/** 주인에게 부딪혔을 때 — 까닭에 맞는 한 마디. */
function shopkeeperSays(state: GameState, hero: Hero) {
    const bill = billOf(hero.pack, hero.charisma);
    if (bill > 0) say(state, tr("rogueGame.shopkeeperSays.m1", { bill, gold: hero.gold }));
    else if (!inShop(state.level, hero.x, hero.y) && carriesPickAxe(hero)) say(state, tr("rogueGame.shopkeeperSays.m2"));
    else say(state, tr("rogueGame.shopkeeperSays.m3"));
}

/**
 * 화나지 않은 주인의 걸음 — **막아야 할 때는 문 안쪽(`home`)에, 아니면 비켜 선 자리(`rest`)에.**
 * 막을 때: 누구든 외상을 들고 있거나, 곡괭이를 든 사람이 문 앞에 왔을 때.
 */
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
    // 사람을 밀치고 들어서지는 않는다 — 비켜 줄 때까지 기다린다.
    if (!next || state.heroes.some((h) => h.x === next.x && h.y === next.y)) return;
    m.x = next.x;
    m.y = next.y;
}

/** 주인을 화나게 한다 — 그 사람을 쫓는다. */
function angerShopkeeper(state: GameState, level: Level, by: Hero) {
    const shk = shopkeeperOf(level);
    if (!level.shop || !shk) return;
    level.shop.angry = true;
    shk.awake = true;
    const i = state.heroes.indexOf(by);
    if (i >= 0) shk.target = i;
}

/** **훔쳤다** — 외상을 지우고 그 값을 빚으로 세운다. 주인은 화낸다. */
function robShop(state: GameState, hero: Hero) {
    const level = state.level;
    const stolen = billOf(hero.pack, hero.charisma);
    for (const it of hero.pack) delete it.unpaid;
    if (!level.shop || stolen === 0) return;
    level.shop.debt += stolen;
    angerShopkeeper(state, level, hero);
    say(state, tr("rogueGame.robShop.m1", { stolen, debt: level.shop.debt }));
}

/** 턴마다 — 가게를 벗어난 외상, 다친 주인. */
function shopUpkeep(state: GameState, actor: Hero) {
    const level = state.level;
    const shk = shopkeeperOf(level);
    if (!level.shop || !shk) return;
    if (!level.shop.angry && shk.hp < shk.maxHp) {
        angerShopkeeper(state, level, actor);
        say(state, tr("rogueGame.shopUpkeep.m1"));
    }
    for (const h of state.heroes) {
        if (h.pack.some((it) => it.unpaid) && !inShop(level, h.x, h.y)) robShop(state, h);
    }
}

/** 주인이 쓰러졌다 — 가게가 닫히고, 금고의 돈이 바닥에 쏟아진다. 외상도 없던 것이 된다. */
function closeShop(state: GameState, m: Monster) {
    const level = state.level;
    const till = level.shop?.till ?? 0;
    level.shop = null;
    for (const h of state.heroes) for (const it of h.pack) delete it.unpaid;
    if (till > 0) level.items.push(makeItem("gold", "gold", state.nextItemId++, m.x, m.y, till));
    say(state, tr("rogueGame.closeShop.m2", { v1: till > 0 ? tr("rogueGame.closeShop.m1", { till }) : "" }));
}

/** 명령이 짚는 배낭 물건 중 **외상인 것** — 내려놓기·값 치르기·팔기는 뺀다(따로 본다). */
function unpaidIn(hero: Hero, cmd: Command): Item | undefined {
    if (cmd.t === "drop" || cmd.t === "pay" || cmd.t === "sell") return undefined;
    const c = cmd as Record<string, unknown>;
    const letters = [c.letter, c.target, c.gearLetter, c.gemLetter, c.kitLetter, c.corpseLetter, ...(Array.isArray(c.ingredients) ? c.ingredients : [])];
    return hero.pack.find((it) => it.unpaid && letters.includes(it.letter));
}

/** 외상을 치른다 — 화난 주인이면 빚을 갚는다. */
function payShop(state: GameState, hero: Hero): boolean {
    const level = state.level;
    const shop = level.shop;
    const shk = shopkeeperOf(level);
    if (!shop || !shk) {
        say(state, tr("rogueGame.payShop.m1"));
        return false;
    }
    const close = Math.max(Math.abs(hero.x - shk.x), Math.abs(hero.y - shk.y)) <= 1;
    if (!inShop(level, hero.x, hero.y) && !close) {
        say(state, tr("rogueGame.payShop.m2"));
        return false;
    }
    if (shop.angry) {
        if (hero.gold < shop.debt) {
            say(state, tr("rogueGame.payShop.m3", { debt: shop.debt, gold: hero.gold }));
            return false;
        }
        hero.gold -= shop.debt;
        shop.till += shop.debt;
        say(state, tr("rogueGame.payShop.m4", { debt: shop.debt }));
        shop.debt = 0;
        shop.angry = false;
        shk.awake = false;
        shk.target = undefined;
        shk.hp = shk.maxHp;
        return true;
    }
    const owed = hero.pack.filter((it) => it.unpaid);
    if (!owed.length) {
        say(state, tr("rogueGame.payShop.m5"));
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
        say(state, tr("rogueGame.payShop.m6", { billOf: billOf(hero.pack, hero.charisma), gold: hero.gold }));
        return false;
    }
    const left = billOf(hero.pack, hero.charisma);
    say(state, tr("rogueGame.payShop.m8", { paid, v1: left > 0 ? tr("rogueGame.payShop.m7", { left }) : "" }));
    return true;
}

/** 가게에 판다 — 사는 값의 절반. 판 물건은 그 자리에 진열된다. */
function sellItem(state: GameState, hero: Hero, letter: string): boolean {
    const level = state.level;
    const shop = level.shop;
    if (!shop || !shopkeeperOf(level) || shop.angry || !inShop(level, hero.x, hero.y)) {
        say(state, tr("rogueGame.sellItem.m1"));
        return false;
    }
    const it = packItem(hero, letter);
    if (!it) return false;
    const name = describe(it, state.known, state.appearance);
    if (it.unpaid) {
        say(state, tr("rogueGame.sellItem.m2", { name }));
        return false;
    }
    if (!isTradable(it)) {
        say(state, tr("rogueGame.sellItem.m3", { name }));
        return false;
    }
    if (isWorn(hero, it) || it.id === hero.offWeaponId) {
        say(state, tr("rogueGame.sellItem.m4"));
        return false;
    }
    const offer = sellPrice(it);
    if (shop.till < offer) {
        say(state, tr("rogueGame.sellItem.m5", { till: shop.till, offer }));
        return false;
    }
    const spot = itemAt(level, hero.x, hero.y) ? shopFloorSpot(level) : { x: hero.x, y: hero.y };
    if (!spot) {
        say(state, tr("rogueGame.sellItem.m6"));
        return false;
    }
    takeFromPack(hero, it, it.count);
    it.x = spot.x;
    it.y = spot.y;
    delete it.noCharge;
    level.items.push(it);
    hero.gold += offer;
    shop.till -= offer;
    say(state, tr("rogueGame.sellItem.m7", { name, offer }));
    return true;
}

/** 가게 안의 빈 바닥 한 칸 — 주인이 서는 두 자리는 뺀다. */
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
        say(state, tr("rogueGame.useRelicCommand.m1"));
        return false;
    }
    if (it.type === "time_hourglass") {
        if (it.relicCooldown && it.relicCooldown > 0) {
            say(state, tr("rogueGame.useRelicCommand.m2", { relicCooldown: it.relicCooldown }));
            return false;
        }
        hero.timeStop = 3;
        it.relicCooldown = 50;
        say(state, tr("rogueGame.useRelicCommand.m3"));
        return true;
    }
    const def = RELIC_DEFS[it.type as RelicType];
    say(state, tr("rogueGame.useRelicCommand.m5", { v1: def?.name ?? tr("rogueGame.useRelicCommand.m4") }));
    return false;
}

function socketGemCommand(state: GameState, hero: Hero, gearLetter: string, gemLetter: string): boolean {
    const { level } = state;
    if (!level.anvil || hero.x !== level.anvil.x || hero.y !== level.anvil.y) {
        say(state, tr("rogueGame.socketGemCommand.m1"));
        return false;
    }
    const gear = packItem(hero, gearLetter);
    const gem = packItem(hero, gemLetter);
    if (!gear || (gear.kind !== "weapon" && gear.kind !== "armor")) {
        say(state, tr("rogueGame.socketGemCommand.m2"));
        return false;
    }
    if (!gem || gem.kind !== "gem") {
        say(state, tr("rogueGame.socketGemCommand.m3"));
        return false;
    }
    const res = socketGemIntoItem(hero, gear, gem);
    say(state, res.message);
    return res.ok;
}

/**
 * 명령 하나. **돌아온 것이 새 판**이다 — 화면은 이것만 보고 다시 그린다.
 */
export function perform(state: GameState, cmd: Command): GameState {
    sayTag = state.heroes.length > 1 ? `${(cmd.who ?? 0) + 1}P▸ ` : "";
    try {
        return act(state, cmd);
    } finally {
        sayTag = "";
    }
}

/** 선택 제단 — 화면은 고르는 것만, 비용·보상·한 번 사용은 이 엔진 자리가 맡는다. */
function useAltar(state: GameState, hero: Hero, choice: "blood" | "hunger" | "guardian", rng: Rng): boolean {
    const { level } = state;
    const onAltar = level.special?.kind === "altar" && level.anvil && hero.x === level.anvil.x && hero.y === level.anvil.y;
    if (!onAltar || level.altarUsed) {
        say(state, level.altarUsed ? tr("rogueGame.useAltar.m1") : tr("rogueGame.useAltar.m2"));
        return false;
    }
    if (choice === "blood") {
        const cost = Math.max(5, Math.ceil(hero.hp / 3));
        if (hero.hp <= cost || hero.pack.length >= PACK_CAPACITY) {
            say(state, hero.hp <= cost ? tr("rogueGame.useAltar.m3") : tr("rogueGame.useAltar.m4"));
            return false;
        }
        hero.hp -= cost;
        const reward = makeItem("scroll", "blessed enchant", state.nextItemId++, -1, -1);
        reward.blessed = true;
        addToPack(hero, reward);
        say(state, tr("rogueGame.useAltar.m5", { cost }));
    } else if (choice === "hunger") {
        if (hero.food <= 400 || hero.pack.length >= PACK_CAPACITY - 1) {
            say(state, hero.food <= 400 ? tr("rogueGame.useAltar.m6") : tr("rogueGame.useAltar.m7"));
            return false;
        }
        hero.food -= 400;
        addToPack(hero, makeItem("scroll", "magic mapping", state.nextItemId++, -1, -1));
        addToPack(hero, makeItem("scroll", "identify", state.nextItemId++, -1, -1));
        say(state, tr("rogueGame.useAltar.m8"));
    } else {
        const room = level.rooms[level.special!.room];
        const [spot] = roomSpots(level, room, 1, rng, [hero]);
        if (!spot) {
            say(state, tr("rogueGame.useAltar.m9"));
            return false;
        }
        for (const m of level.monsters) {
            if (m.x > room.x && m.x < room.x + room.w - 1 && m.y > room.y && m.y < room.y + room.h - 1) m.awake = true;
        }
        const guardian = spawnMonster(randomMonsterChar(level.depth, rng), spot.x, spot.y, rng, rollChampionPrefix(level.depth, rng) ?? "blazing");
        guardian.altarGuardian = true;
        level.monsters.push(guardian);
        say(state, tr("rogueGame.useAltar.m10", { monsterName: monsterName(guardian) }));
    }
    level.altarUsed = true;
    recordRunAchievement(state, "altar", tr("rogueGame.useAltar.m11"));
    return true;
}

function inspectStatus(state: GameState, hero: Hero, who: number, kind: "origin" | "str" | "dexterity" | "constitution" | "charisma" | "intelligence" | "defense" | "wisdom") {
    const tag = `${who + 1}P▸ `;
    if (kind === "origin") {
        const origin = ORIGINS[hero.origin ?? "knight"];
        const advancement = hero.level < ADVANCE_LEVEL
            ? tr("rogueGame.advancement.m1", { ADVANCE_LEVEL, advancedSkillName: origin.advancedSkillName, v1: ADVANCE_LEVEL - hero.level })
            : tr("rogueGame.advancement.m2", { advancedName: origin.advancedName, advancedSkillName: origin.advancedSkillName });
        const skills = Object.entries(hero.weaponSkills ?? {}).map(([type, level]) => `${type} ${weaponSkillName(level)}/${weaponSkillName(weaponSkillMax(hero, type))}`).join(", ") || tr("rogueGame.skills.m1");
        say(state, tr("rogueGame.inspectStatus.m1", { tag, advancedName: origin.advancedName, skills, advancement }));
    } else if (kind === "str") {
        say(state, `${tag}St:${heroStr(hero)} · ${tr("rogueGame.inspectStatus.m2", { str: hero.str, maxStr: hero.maxStr })}`);
    } else if (kind === "dexterity") {
        say(state, tr("rogueGame.inspectStatus.m3", { tag, heroDexterity: heroDexterity(hero) }));
    } else if (kind === "constitution") {
        const constitution = heroConstitution(hero);
        const regenAmount = hero.level > 9 && constitution > 12 ? `1~${Math.min(hero.level - 9, constitution)}HP` : "1HP";
        say(state, tr("rogueGame.inspectStatus.m4", { tag, constitution, hpGainPerLevel: hpGainPerLevel(hero), regenEvery: regenEvery(hero), regenAmount }));
    } else if (kind === "charisma") {
        const factor = charismaPriceFactor(hero.charisma);
        say(state, tr("rogueGame.inspectStatus.m5", { tag, charisma: hero.charisma, round: Math.round(factor * 100) }));
    } else if (kind === "intelligence") {
        say(state, tr("rogueGame.inspectStatus.m6", { tag, intelligence: hero.intelligence }));
    } else if (kind === "defense") {
        say(state, `${tag}AC:${heroArmorClass(hero)} · ${heroArmorClassTerms(hero).map((term) => `${term.why} ${term.n >= 0 ? "+" : ""}${term.n}`).join(" · ")}`);
    } else {
        say(state, tr("rogueGame.inspectStatus.m7", { tag, wisdom: hero.wisdom }));
    }
}

function act(state: GameState, cmd: Command): GameState {
    if (state.phase !== "playing") return state;
    const rng = rngOf(state);

    // **누가 하는 명령인지를 여기서 한 번 정하고 아래로 넘긴다.** `who` 가 없으면 방장이라,
    // 단독 플레이의 옛 명령이 한 글자도 안 바뀌고 그대로 돈다. 아래의 어느 처리기도
    // 「누구 차례인가」를 다시 판단하지 않는다 — 그러면 규칙이 두 벌이 된다.
    const hero = state.heroes[cmd.who ?? 0];
    if (!hero) return state;
    if (cmd.t === "inspectStatus") {
        inspectStatus(state, hero, cmd.who ?? 0, cmd.kind);
        return { ...state };
    }
    if (cmd.t === "toggleAutopickup") {
        hero.autoPickup = !hero.autoPickup;
        say(state, tr("rogueGame.act.m3", { v1: hero.autoPickup ? tr("rogueGame.act.m1") : tr("rogueGame.act.m2") }));
        return { ...state };
    }
    const turnStart = { x: hero.x, y: hero.y };
    // **쓰러진 사람은 못 움직인다.** 화면이 조종을 안 넘기지만 엔진도 한 번 더 본다.
    if (hero.hp <= 0) return state;

    // 얼어붙었거나 자는 동안에는 내 차례가 없다. 그래도 시간은 간다.
    if (hero.asleep > 0) {
        hero.asleep -= 1;
        say(state, tr("rogueGame.act.m4"));
        return finishTurn(state, hero, rng, true);
    }

    // **곰덫은 다르다** — 자리를 못 뜰 뿐, 싸우고 마시고 읽는 것은 할 수 있다.
    if (hero.stuck > 0 && cmd.t === "move") {
        hero.stuck -= 1;
        const target = monsterAt(state.level, hero.x + cmd.dx, hero.y + cmd.dy);
        if (!target) {
            say(state, tr("rogueGame.act.m5"));
            return finishTurn(state, hero, rng, true);
        }
    }

    // **외상인 것은 못 쓴다** — 마시고 읽고 쥐고 던지는 것은 값을 치른 뒤다. NetHack 은 쓰고
    // 나서 값을 매기지만(usage fee), 여기서는 한 자리에서 막는다. 내려놓기(돌려주기)는 된다.
    const owed = unpaidIn(hero, cmd);
    if (owed) {
        say(state, tr("rogueGame.act.m6", { describe: describe(owed, state.known, state.appearance) }));
        return finishTurn(state, hero, rng, false);
    }

    let acted = false;
    let heldGuard = false;
    if (cmd.t === "rest") {
        if (hero.origin === "knight" && isDualWielding(hero)) {
            say(state, tr("rogueGame.act.m7"));
        } else if (hero.origin === "knight") {
            hero.guarded = true;
            hero.guardTurns = 3;
            const guardArmor = hero.level >= ADVANCE_LEVEL ? ADVANCED_GUARD_BONUS : 2;
            say(state, tr("rogueGame.act.m8", { guardArmor }));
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
            say(state, tr("rogueGame.act.m9"));
        }
    }

    const fled = cmd.t === "move" && (hero.x !== turnStart.x || hero.y !== turnStart.y)
        ? { hero, ...turnStart }
        : undefined;
    return finishTurn(state, hero, rng, acted, heldGuard, fled);
}

function refreshStingGlow(state: GameState): void {
    updateStingGlow(state, (h, glowing) => say(state,
        `${h.nick ?? `${state.heroes.indexOf(h) + 1}P`} ${glowing ? tr("rogueGame.refreshStingGlow.m1") : tr("rogueGame.refreshStingGlow.m2")}`));
}

function finishTurn(state: GameState, hero: Hero, rng: Rng, acted: boolean, heldGuard = false, fled?: { hero: Hero; x: number; y: number }): GameState {
    sayTag = "";
    if (!acted) {
        refreshStingGlow(state);
        // 아무 일도 안 일어났으면 턴을 안 쓴다. 난수 상태만 저장한다.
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
    // 전체 턴은 파티가 쓴 행동 하나씩, 이 값은 그중 이 사람이 실제로 쓴 몫이다.
    // 벽을 들이받은 행동(`acted=false`)은 둘 다 늘지 않는다.
    hero.turns += 1;
    // NetHack natural Luck drifts toward neutral every 600 player actions. The counter is
    // per hero so co-op turns by another player do not silently change this hero's Luck.
    const luckDriftPeriod = hero.hasAmulet || hero.deityAnger > 0 ? 300 : 600;
    if (hero.turns % luckDriftPeriod === 0 && hero.luck !== 0) {
        hero.luck -= Math.sign(hero.luck);
        say(state, tr("rogueGame.finishTurn.m1", { v1: hero.luck > 0 ? "+" : "", luck: hero.luck }));
    }
    if (inShop(state.level, hero.x, hero.y)) recordRunAchievement(state, "shop", tr("rogueGame.finishTurn.m2"));

    // ── 영웅에게 붙은 것은 **누가 움직이든** 한 칸씩 돈다 ────────────────────────
    //
    // 값은 사람마다 따로 들되(배고픔은 제 주머니 사정이고, 반지도 제 것이 제 배를 곯린다),
    // **시계는 하나다.** 움직인 사람만 치르게 하면 **가만히 있는 사람이 공짜**가 된다 —
    // 상대가 층을 다 뒤지는 동안 굶지도, 불타지도, 눈이 풀리지도 않는다. 그건 협동이
    // 아니라 얌체다.
    for (const h of state.heroes) {
        if (h.prayerTimeout > 0) h.prayerTimeout -= 1;
        // **쓰러진 사람의 시계는 선다.** 누워 있는 사람이 굶어 죽으면 살릴 길이 없다.
        if (h.hp <= 0) continue;
        tickHunger(state, h, rng);
        if (hasAmuletType(h, "amulet of strangulation")) {
            h.hp -= 1;
            say(state, tr("rogueGame.finishTurn.m3"));
        }
        regenerate(state, h, rng);
        bearCurse(state, h);
        if (h.blind > 0) h.blind -= 1;
        if (h.confused > 0) h.confused -= 1;
        if (h.detect > 0) h.detect -= 1;
        if (h.seeInvisible && h.seeInvisible > 0) h.seeInvisible -= 1;
        // 눈이 멀면 탐지가 꺼진다 — 안 보이는데 생명만 짚어 낼 수는 없다.
        if (h.blind > 0) h.detect = 0;

        // 화상 틱 (영웅)
        if (h.burnTurns && h.burnTurns > 0) {
            h.hp -= 2;
            h.burnTurns -= 1;
            say(state, tr("rogueGame.finishTurn.m4"));
        }

        // 유물 쿨다운 감소
        for (const it of h.pack) {
            if (it.relicCooldown && it.relicCooldown > 0) {
                it.relicCooldown -= 1;
            }
        }

    }

    // 화상 틱 (몬스터)
    for (const m of [...state.level.monsters]) {
        if (m.burnTurns && m.burnTurns > 0 && m.hp > 0) {
            m.hp -= 2;
            m.burnTurns -= 1;
            say(state, tr("rogueGame.finishTurn.m5", { monsterName: monsterName(m) }));
            if (m.hp <= 0) {
                // **불을 붙인 사람의 몫**이다 — 이 턴에 움직인 사람이 아니다. 여기서
                // `hero` 를 쓰면 동료가 붙인 불로 내가 경험치를 받는다.
                killMonster(state, m, rng, state.heroes[m.burnBy ?? 0] ?? state.heroes[0]);
            }
        }
    }

    // 가게 — 훔쳐 나갔는가, 주인을 다치게 했는가. **적이 움직이기 전에** 본다 — 그래야
    // 화난 주인이 바로 이번 차례부터 쫓는다.
    shopUpkeep(state, hero);

    // ── 적은 **파티의 걸음**에 맞춰 움직인다 ──────────────────────────────────────
    //
    // 배고픔·회복은 위에서 **사람마다** 돈다 — 제 몸의 것이라 그렇다. 적은 다르다:
    // 적은 파티 **하나**를 상대하는 판의 것이다. 걸음마다 한 칸씩 따라오게 두면 둘일 때
    // 사람은 각자 한 걸음인데 적은 두 걸음이라, 동료를 부르는 것이 **세상을 두 배로
    // 빠르게 만드는 일**이 된다. 그래서 **서 있는 사람 수만큼 걸음이 모여야** 한 번 움직인다.
    //
    // 혼자면 `pace` 가 1 이라 걸음마다 그대로 돈다 — 단독 플레이는 한 글자도 안 바뀐다.
    if (state.phase === "playing" && hero.hp > 0) {
        const pace = Math.max(1, state.heroes.filter((h) => h.hp > 0).length);
        state.pendingSteps = (state.pendingSteps ?? 0) + 1;
        if (state.pendingSteps >= pace) {
            state.pendingSteps = 0;
            state.monsterRound = (state.monsterRound ?? 0) + 1;
            monsterTurns(state, rng, fled);
        }
    }

    // 철벽 자세는 이동하지 않고 맞붙어 싸운 뒤의 적 턴까지 지킨다. 세 번째 전투가
    // 끝나면 바로 풀어 다음 행동에는 보너스가 남지 않는다.
    if (heldGuard && hero.guarded && hero.origin === "knight") {
        hero.guardTurns = Math.max(0, (hero.guardTurns ?? 0) - 1);
        if (hero.guardTurns === 0) {
            hero.guarded = false;
            say(state, tr("rogueGame.finishTurn.m6"));
        }
    }

    // 원작의 순간이동 반지는 솔로에서 착용 중 매 턴 무작위 위치로 보낸다.
    // 협동에서는 플레이어마다 행동하므로, **움직인 착용자만** 순간이동한다 —
    // 다른 사람의 행동에 끌려가거나 제자리에서 행동해도 발동하지 않는다.
    const coOp = state.heroes.length > 1;
    for (let i = 0; i < state.heroes.length; i++) {
        const h = state.heroes[i];
        if (h.hp <= 0 || !hasRing(h, "teleportation") || (coOp && (h !== hero || !fled))) continue;
        const p = freeSpot(state.level, rng, [state.level.stairs, ...state.heroes.filter((o) => o !== h)]);
        h.x = p.x;
        h.y = p.y;
        say(state, coOp ? tr("rogueGame.finishTurn.m7", { v1: i + 1 }) : tr("rogueGame.finishTurn.m8"));
    }

    computeFov(state.level, state.heroes);
    updateSeenItems(state);
    refreshStingGlow(state);

    // **쓰러진 사람을 훑는다** — 행동한 사람만이 아니다. 불길에도 몬스터에게도 누구나
    // 쓰러질 수 있고, 그 턴에 움직인 사람이 아닐 수 있다.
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
                say(state, tr("rogueGame.finishTurn.m9"));
            }
            if (h.hp > 0) continue;
            const featherIdx = h.pack.findIndex((it) => it.kind === "relic" && it.type === "phoenix_feather");
            if (featherIdx < 0) continue;
            // 깃털은 **그 자리에서 즉시** 일으킨다 — 층을 넘어야 하는 부활보다 먼저다.
            h.pack.splice(featherIdx, 1);
            h.hp = h.maxHp;
            h.burnTurns = 0;
            h.asleep = 0;
            h.confused = 0;
            h.blind = 0;
            say(state, tr("rogueGame.finishTurn.m10"));
            for (const m of state.level.monsters) {
                if (Math.abs(m.x - h.x) <= 1 && Math.abs(m.y - h.y) <= 1) {
                    const pushSpot = freeSpot(state.level, rng, [...state.heroes, { x: m.x, y: m.y }]);
                    m.x = pushSpot.x;
                    m.y = pushSpot.y;
                }
            }
        }
        // **둘 다 쓰러져야 판이 끝난다.** 혼자면 한 명이 곧 전부라 규칙이 한 벌로 남는다 —
        // 「혼자일 때」를 따로 적으면 어느 날 한쪽만 고쳐진다.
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
                state.epitaph = tr("rogueGame.finishTurn.m11", { depth: state.level.depth, gold: state.heroes[0].gold });
            }
            revealAll(state.level);
        } else if (newlyDowned) {
            say(state, tr("rogueGame.finishTurn.m12"));
        }
    }

    state.rngState = rng.state;
    return { ...state };
}

/**
 * 조사 — **한 번이라도 잡아 본 종이면 속을 안다.**
 *
 * ── 왜 턴을 안 쓰나 ──────────────────────────────────────────────────
 * 조사는 세상을 바꾸지 않는다. **내 수첩을 읽는 것**이고, 거기 적힌 것은 이미 내가
 * 값을 치르고 얻은 것이다(한 마리를 잡았다). 그래서 이 함수는 `perform` 을 안 지나고
 * 아무것도 안 바꾼다 — 문서의 규칙 3 「아무 일도 안 일어난 행동은 턴을 안 쓴다」가
 * 그대로 적용되는 자리다.
 *
 * 값은 **먼저 한 마리를 잡아야 한다**는 것 하나다. 처음 보는 글자 앞에서는 여전히
 * 아무것도 모른 채 결정해야 하고, 그 한 번이 이 게임에서 제일 무서운 순간이다.
 *
 * ── 지금 체력은 숫자로 안 준다 ───────────────────────────────────────
 * 표에 적힌 것(레벨·방어·피해·경험)은 **세상의 사실**이라 그대로 준다. 하지만 눈앞의
 * 이 한 마리가 몇 대 남았는지는 수첩에 없는 것이다. 그건 **보이는 만큼**만 — 성한지
 * 다쳤는지 정도로 준다. 숫자로 주면 「몇 대 더 때리면 죽는다」가 되어 싸움이 산수가 된다.
 */
export type Condition = "healthy" | "hurt" | "half" | "dying";

export interface Sighting {
    id: number;
    ch: string;
    name: string;
    /** 여태 잡아 본 적이 있는가. 없으면 아래 값들이 비어 있다. */
    known: boolean;
    kills: number;
    level?: number;
    /** 방어도(AC) — 공격 굴림이 넘어야 할 문턱이다. */
    defense?: number;
    damage?: string[];
    exp?: number;
    hp?: number;
    /** 원작 Rogue 몬스터 특성 기호. */
    traits?: string[];
    /** 사납게 구는 놈인가 — 잡아 봐야 안다. */
    mean?: boolean;
    /** 눈으로 보이는 것. 잡아 본 적이 없어도 이건 안다. */
    condition: Condition;
    /** 몇 칸 떨어져 있나 (대각선도 한 칸). */
    distance: number;
    /** 지금 나를 쫓고 있는가 — 이것도 보면 안다. */
    awake: boolean;
}

function conditionOf(m: Monster): Condition {
    const r = m.hp / Math.max(1, m.maxHp);
    if (r > 0.99) return "healthy";
    if (r > 0.6) return "hurt";
    if (r > 0.25) return "half";
    return "dying";
}

/**
 * 지금 보이는 몬스터들. 화면이 이것을 그대로 늘어놓는다.
 *
 * **보이는 범위는 지도와 같은 규칙**이다(`isVisible` · 감지 물약). 조사만 벽을 뚫으면
 * 지도와 조사가 서로 다른 말을 하게 된다.
 */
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
                // **`0d0` 을 버리지 않는다.** 그게 곧 「대를 몇 번 치나」다 — 아쿠에이터는
                // `0d0` 이 둘이라 **한 턴에 갑옷을 두 칸** 녹인다. 걸러 내면 도감이 「Dmg 없음」
                // 이라고 적어, 왜 두 칸이 녹는지 어디에도 안 적힌 판이 된다. 무엇을 하는
                // 수법인지는 여전히 **당해 봐야**(`special`) 열린다 — 여기 적는 것은 대의 수다.
                damage: m.def.damage,
                exp: m.def.exp,
                hp: m.def.hp,
                mean: m.def.mean,
                traits: m.def.traits ?? [],
            };
        })
        .sort((a, b) => a.distance - b.distance);
}

/** 도감 — 여태 잡아 본 것 전부. 몬스터 표의 몇 종을 채웠는지가 곧 진행이다. */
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
    /** 몇 층에서 나오는가. 능력치는 층을 안 타고, 층이 정하는 것은 **어느 종이 나오는가**다. */
    depths: { min: number; max: number } | null;
    /**
     * 수법 — **당해 본 것만 적힌다.** 안 당해 봤으면 `null` 이고, 그러면 화면은
     * 「아직 모르는 수가 있다」를 대신 적는다. 수법이 아예 없는 종은 둘 다 `null` 이다.
     */
    special: string | null;
    /** 수법이 있는 종인가 — 모르는 것과 없는 것을 가르는 칸이다. */
    hasSpecial: boolean;
    /** 그 수법에 몇 번 당했나. */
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
                // **`0d0` 을 버리지 않는다.** 그게 곧 「대를 몇 번 치나」다 — 아쿠에이터는
                // `0d0` 이 둘이라 **한 턴에 갑옷을 두 칸** 녹인다. 걸러 내면 도감이 「Dmg 없음」
                // 이라고 적어, 왜 두 칸이 녹는지 어디에도 안 적힌 판이 된다. 무엇을 하는
                // 수법인지는 여전히 **당해 봐야**(`special`) 열린다 — 여기 적는 것은 대의 수다.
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

/** 미발견 칸에는 이름과 제원을 넣지 않는다. 검색·정렬에서도 숨은 정보가 새지 않는다. */
export type BestiarySlot = (BestiaryRow & { known: true }) | { ch: string; name: "???"; kills: 0; known: false };

export function bestiarySlots(bestiary: Record<string, number>, specials: Record<string, number> = {}): BestiarySlot[] {
    const known = new Map(bestiaryRows(bestiary, specials).map((row) => [row.ch, row]));
    return Object.keys(MONSTERS).sort().map((ch) => {
        const row = known.get(ch);
        return row ? { ...row, known: true } : { ch, name: "???", kills: 0, known: false };
    });
}

/** 도감을 몇 칸 채웠나 — 몬스터 표를 센다. */
export function bestiaryProgress(bestiary: Record<string, number>): { found: number; total: number } {
    return {
        found: Object.keys(MONSTERS).filter((ch) => (bestiary[ch] ?? 0) > 0).length,
        total: Object.keys(MONSTERS).length,
    };
}

/**
 * 점수 — 금화에 증표와 깊이를 얹는다.
 *
 * **식은 여기 하나뿐이다.** 지난 판 목록도 이걸 다시 쓴다(`tombScore`) — 둘로 나뉘면
 * 죽음 화면의 점수와 목록의 점수가 어느 날 달라지고, 그러면 등수가 거짓말을 한다.
 */
function scoreOf(gold: number, deepest: number, amulet: boolean): number {
    return gold + (amulet ? 10000 : 0) + deepest * 50;
}

/**
 * 이번 판의 점수 — **파티 전체의 금화**를 센다. 둘이서 모은 절반을 동료가 들고 있다고
 * 안 세면, 협동에서는 누가 줍느냐에 따라 점수가 갈린다. 증표는 **누가 들었든** 판의 것이다.
 */
export function score(state: GameState): number {
    return scoreOf(partyGold(state) + partyAdornmentValue(state), state.deepest, partyAmulet(state));
}

/** 파티가 가진 금화 — 보낸 동료들(`benched`)이 들고 간 몫도 이 판에서 번 것이다. */
export function partyGold(state: GameState): number {
    return (
        state.heroes.reduce((n, h) => n + h.gold, 0) +
        (state.benched?.reduce((n, h) => n + h.gold, 0) ?? 0)
    );
}

/** 장식 반지는 팔 수 없으므로, 원작의 10 gold 가치를 최종 점수에 바로 더한다. */
function partyAdornmentValue(state: GameState): number {
    return [...state.heroes, ...(state.benched ?? [])]
        .flatMap((hero) => hero.pack)
        .filter((it) => it.kind === "ring" && it.type === "adornment").length * 10;
}

/** 증표를 **누군가** 들었는가. */
export function partyAmulet(state: GameState): boolean {
    return state.heroes.some((h) => h.hasAmulet) || !!state.benched?.some((h) => h.hasAmulet);
}

/** 지난 판 하나의 점수. 옛 기록에는 증표 칸이 없어 「살아 돌아왔나」로 메운다. */
export function tombScore(t: Tomb): number {
    return scoreOf(t.gold, t.depth, t.amulet ?? t.won);
}

/** 이번 판이 지난 판들 사이에서 선 자리. */
export interface Standing {
    /** 몇 등인가. **같은 점수는 같은 등수다** — 나란한 두 판의 순서를 시계가 정하면 안 된다. */
    place: number;
    /** 몇 판 중에서인가. **이번 판을 포함한다.** */
    total: number;
    /** 여태까지의 최고 점수(이번 판 포함). */
    best: number;
    /**
     * 나와 **똑같은 점수**의 판이 또 있는가 — 공동 등수라는 뜻이다.
     *
     * 이 칸이 없으면 화면이 1등마다 「최고 기록!」이라 적는데, 1층에서 금화 없이 죽으면
     * 점수가 늘 50 이라 **처음 켠 사람이 죽을 때마다 최고 기록을 세운다.** 그러면 그
     * 말이 아무 뜻도 없어진다.
     */
    shared: boolean;
}

/**
 * 이번 판이 몇 등인가 — **내 지난 판들 사이에서만** 센다. 남과 겨루지 않는다.
 *
 * `tombs` 는 `bury` 가 돌려준, **이번 판이 이미 들어 있는** 목록이다. 그래서 여기서는
 * 이번 판을 따로 끼워 넣지 않는다 — 넣으면 두 번 세인다.
 *
 * 등수는 **나보다 높은 점수의 수 + 1** 이다. 같은 점수끼리는 같은 등수를 나눠 갖고, 그
 * 다음 등수는 그만큼 건너뛴다(공동 2등이 둘이면 다음은 4등) — 스포츠의 셈이다.
 */
export function standing(mine: number, tombs: Tomb[]): Standing {
    const scores = tombs.map(tombScore);
    return {
        place: scores.filter((s) => s > mine).length + 1,
        total: Math.max(1, scores.length),
        best: scores.length > 0 ? Math.max(...scores) : mine,
        // 이번 판의 무덤도 세이므로 **하나는 늘 나 자신**이다. 둘부터가 공동이다.
        shared: scores.filter((s) => s === mine).length > 1,
    };
}

/**
 * 아직 찾지 못한 비밀문이 원래 있던 벽의 방향.
 *
 * 비밀문은 여분 통로의 문 자리를 `SECRET`으로 바꾼 값이라 방향을 따로 저장하지 않는다.
 * 가로 벽 사이면 `-`, 세로 벽 사이면 `|`로 되짚어야 밝은 방에서도 문 모양이 새지 않는다.
 */
function secretWallGlyph(level: Level, x: number, y: number): "-" | "|" {
    const horizontal = tileAt(level, x - 1, y) === T.WALL_H || tileAt(level, x + 1, y) === T.WALL_H;
    const vertical = tileAt(level, x, y - 1) === T.WALL_V || tileAt(level, x, y + 1) === T.WALL_V;
    return vertical && !horizontal ? "|" : "-";
}

/** 화면이 쓰는 글자표 — 한 곳에서만 정한다. */
export function glyphAt(
    state: GameState,
    x: number,
    y: number,
    /** 이 화면이 **조종하는** 영웅. 그 사람만 밝게 선다 — 나머지는 동료다. */
    who = 0,
): { ch: string; kind: string; ink?: string } | null {
    const { level } = state;
    const hero = state.heroes[who] ?? state.heroes[0];
    if (!inBounds(x, y)) return null;
    const flags = level.flags[idx(x, y)];
    const visible = (flags & 2) !== 0;
    const seen = (flags & 1) !== 0;
    if (!seen) return null;

    // **조종하는 쪽을 먼저 본다.** 둘이 한 칸에 겹칠 일은 없지만, 겹치더라도 화면은
    // 「내가 어디 있나」를 먼저 답해야 한다.
    // **쓰러진 사람은 `†`** — 같은 `@` 로 두면 살아 있는지 파티 줄을 봐야 안다.
    const face = (h: Hero) => (h.hp > 0 ? "@" : "†");
    if (hero.x === x && hero.y === y) return { ch: face(hero), kind: "hero" };
    const other = state.heroes.find((h) => h !== hero && h.x === x && h.y === y);
    if (other) return { ch: face(other), kind: "ally" };

    // 생명 탐지 물약을 마신 동안에는 벽 너머의 놈도 보인다.
    if (visible || hero.detect > 0 || hasRing(hero, "warning") || hasAmuletType(hero, "amulet of ESP")) {
        const m = monsterAt(level, x, y);
        if (m && (!m.def.invisible || hasRing(hero, "see invisible") || (hero.seeInvisible ?? 0) > 0 || hero.detect > 0) && (visible || hero.detect > 0 || hasRing(hero, "warning") || hasAmuletType(hero, "amulet of ESP"))) {
            // 화나지 않은 상점 주인은 **몬스터 색이 아니다** — 같은 `@` 인 영웅과도, 쳐야 할
            // 놈과도 갈려야 한다. 화나면 몬스터 색으로 바뀐다.
            if (visible && peacefulShk(level, m)) return { ch: m.def.ch, kind: "shopkeeper" };
            // 정령도 몬스터 색이 아니다 — 같은 글자의 에뮤와 갈려야 한다. 원소마다 색이 다르다.
            if (m.spirit) return { ch: m.def.ch, kind: visible ? `spirit-${m.spirit.element}` : "monster-sensed" };
            return { ch: m.def.ch, kind: visible ? "monster" : "monster-sensed" };
        }
    }
    const it = itemAt(level, x, y);
    if (it && (visible || seen)) return { ch: itemChar(it.kind), kind: `item-${it.kind}`, ink: itemInk(it, state.appearance) };

    // 찾은 함정만 뜬다. 못 찾은 것은 바닥과 구별되지 않는다 — 그것이 함정이다.
    const trap = level.traps.find((t) => t.x === x && t.y === y && t.found);
    if (trap) return { ch: "^", kind: visible ? "trap" : "trap-dim" };

    const t = tileAt(level, x, y);
    if (level.upStairs && level.upStairs.x === x && level.upStairs.y === y) {
        return { ch: "<", kind: "stairs" };
    }
    if (level.anvil && level.anvil.x === x && level.anvil.y === y) {
        return { ch: "&", kind: visible ? "anvil" : "anvil-dim" };
    }
    // 변환 제단은 넷핵의 글자 `_` 다. 불이 꺼지면 기억 속 색으로 선다.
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
            // **찾기 전에는 원래 방향의 벽이다.** 문과 다른 글자는 물론, 벽 방향이 달라도
            // 밝은 방의 외곽선이 끊겨 비밀문 자리가 새어 버린다.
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
