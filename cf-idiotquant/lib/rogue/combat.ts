/**
 * 싸움 — **D&D식 명중 굴림과 깎는 갑옷.**
 *
 * ```
 *   때리는 쪽 = d20 + 숙련 + 능력 보정 + 손질
 *   명중 난이도 = 11 + 수비 보정
 *   맞았다    = 때리는 쪽 ≥ 명중 난이도          ← 때리는 쪽만 굴린다
 *   공격력    = 무기 주사위 + 능력 보정 + 손질
 *   피해      = 공격력 − 상대의 방어력           ← 0 밑은 0, 완전히 막힌다
 * ```
 *
 * 갑옷은 **안 맞게 해 주는 것이 아니라 덜 아프게 해 주는 것**이다. 명중 난이도에는
 * 숙련 기반 수비 보정만 쓰므로, 갑옷을 명중과 피해에서 두 번 세지 않는다.
 *
 * **여러 대를 때리는 놈은 대마다 따로 깎인다.** 트롤의 세 대는 방어력을 세 번 만난다 —
 * 갑옷이 다중 공격에 특히 세게 듣는 자리이고, 그것이 판금을 입을 까닭이 된다.
 *
 * 같이 오는 것 넷:
 *
 *   · **최종 명중값 20 이상은 치명타** — 명중 난이도와 무관하게 맞고 **공격력 주사위를 두 번** 굴린다
 *     (보정은 한 번). 갑옷은 그래도 깎는다.
 *   · **자연 1 은 대실패** — 보정이 아무리 커도 빗나간다.
 *   · **유리/불리** — 때리는 쪽이 d20 을 두 번 굴려 높은/낮은 쪽을 쓴다. 자는 놈을 치면
 *     유리, 눈이 멀거나 헷갈리면 불리.
 *   · **능력 보정 = (능력치 − 10) ÷ 2 내림**, **숙련 = 2 + (레벨−1) ÷ 4 내림.**
 *
 * 특수 공격(0d0)은 피해 대신 **다른 것을 가져간다** — 금화·물건·갑옷·정신. 그 목록이
 * Rogue 를 Rogue 로 만드는 자리라 피해 없는 몬스터도 무섭다.
 */

import { tr } from "@/lib/rogue/i18n";
import {
    Rng,
} from "./rng";
import {
    defenseOf,
    describe,
    makeItem,
    weaponMaterialOf,
} from "./items";
import {
    type Attack,
    type Luck,
    damageRoll,
    luckOf,
    attackRoll,
    hitDifficulty,
    pierce,
    proficiency,
} from "./dnd";

// 방어력으로 옮기는 자리는 `items.ts` 에 있다(갑옷의 값이라서). 싸움 쪽에서 찾는 것이
// 자연스러운 이름이라 여기서 그대로 다시 내보낸다.
export { defenseOf };
import {
    equippedArmor,
    equippedWeapon,
    offHandWeapon,
    heroArmor,
    heroDamTerms,
    heroDamageDice,
    heroDefense,
    heroDodgeBonus,
    heroHitTerms,
    heroStr,
    hasRing,
    strDamBonus,
    strHitBonus,
    takeFromPack,
    trainWeaponSkill,
    resistsCold,
} from "./hero";
export type { Attack, Luck };
export { heroHitTerms, heroDamTerms };
import {
    type GameState,
    type Hero,
    type Item,
    type Monster,
    type Tile,
    ALL_DIRS,
    idx,
    inBounds,
    walkable,
} from "./types";

/**
 * **계산을 보여 주는 줄**은 이 표시로 시작한다.
 *
 * 화면 위 두 줄 띠는 마지막 두 줄만 보여 준다. 계산 줄이 거기 섞이면 띠가 산수로
 * 가득 차고 **무슨 일이 났는지가 밀려난다.** 그래서 띠는 이 표시가 붙은 줄을 걸러
 * 내고, 기록 판만 전부 보여 준다. 엔진이 붙이고 화면이 읽는다 — 화면이 「이건
 * 계산 줄이군」 하고 다시 판단하지 않게.
 */
export const DETAIL = "· ";

export function isDetail(line: string): boolean {
    return line.startsWith(DETAIL);
}

/**
 * 요약 줄에 피해를 얹는다 — `트롤에게 맞았다. 피해 5`
 *
 * 띠는 계산 줄을 걸러 내므로, **펼치지 않으면 얼마가 오갔는지가 안 보였다.** 내가 맞은
 * 쪽은 상태 줄의 체력이 줄어 대강 알 수 있었지만 내가 때린 값은 어디에도 안 남아서,
 * 「이 놈을 한 대 더 쳐야 하나」를 기록 판을 열어야 알 수 있었다. 숫자 하나면 된다 —
 * **주사위는 여전히 기록 판에만** 있다.
 *
 * **한 자리에서 만든다.** 피해를 주는 자리가 여섯 군데인데 제각각 `(7)`·`-7`·`7 피해`
 * 로 적으면 같은 것이 여섯 모양으로 보인다.
 */
export function withDamage(line: string, n: number): string {
    return n > 0 ? tr("rogueCombat.withDamage.m1", { line, n }) : line;
}

/** 굴림에 얹히는 것 하나 — 얼마가, 무엇 때문에. */
export interface Term {
    n: number;
    why: string;
    showZero?: boolean;
    /** 별도로 굴린 보너스 주사위의 눈. 치명타 로그에서 굴림을 숨기지 않는다. */
    rolled?: number[];
}

/**
 * `+1(무기)+2(힘)` — 0인 것은 아예 안 적는다. 없는 보정을 적으면 줄만 길어진다.
 *
 * **값 뒤에 이유를 괄호로 붙인다.** `+2(숙련)+3(힘)`이면 한 항의 경계와 그 값의 까닭이
 * 함께 보인다. 긴 무기 이름도 `+2(진은검)`으로 한 항임을 바로 읽는다.
 */
function terms(list: Term[]): string {
    return list
        .filter((t) => t.n !== 0 || t.showZero)
        .map((t) => {
            const roll = t.rolled?.length
                ? tr("rogueCombat.terms.m2", { v: t.rolled.length > 1 ? tr("rogueCombat.terms.m1") : "", join: t.rolled.join(", ") })
                : "";
            return `${t.n > 0 ? "+" : "−"}${Math.abs(t.n)}(${t.why}${roll})`;
        })
        .join("");
}

/** 도감에 오른 종인가 — **잡아 본 적이 있어야 숫자를 준다.** */
export function seenBefore(state: GameState, m: Monster): boolean {
    return (state.bestiary[m.def.ch] ?? 0) > 0;
}

/** `13(d20 굴림)` — 유리·불리면 두 눈과 고른 쪽까지. */
function rollEyes(a: Attack): string {
    const eyes =
        a.luck === "normal"
            ? tr("rogueCombat.rollEyes.m1", { roll: a.roll })
            : tr("rogueCombat.rollEyes.m4", { join: a.rolls.join(", "), v: a.luck === "advantage" ? tr("rogueCombat.rollEyes.m2") : tr("rogueCombat.rollEyes.m3"), roll: a.roll });
    return eyes;
}

/** 공격 굴림이 무엇으로 끝났나 — 치명타·대실패는 따로 말한다. */
export function outcomeOf(a: Attack): string {
    if (a.crit) return tr("rogueCombat.outcomeOf.m1");
    if (a.fumble) return tr("rogueCombat.outcomeOf.m2");
    return a.hit ? tr("rogueCombat.outcomeOf.m3") : tr("rogueCombat.outcomeOf.m4");
}

/**
 * 명중 굴림 한 줄 — 결과와 산식을 두 줄로 적는다.
 *
 * ```
 * · 명중 나 d20 13 +2숙련 +3힘 +2장검 = 20  vs  트롤 d20 7 +3숙련 = 10  → 맞았다
 * · 명중 나 d20 20  vs  트롤 d20 18 +3숙련 = 21  → 치명타!
 * · 명중 나 d20 6, 14 (유리 → 14) +2숙련 = 16  vs  에뮤 d20 9 +?  → 맞았다
 * ```
 *
 * **줄 앞에 무슨 굴림인지를 적는다.** 안 적으면 `d20` 만 덩그러니 남아 「이 스무면체가
 * 무엇을 정하는 건가」를 읽는 사람이 알 수 없다 — 실제로 그 물음을 들었다. 이 게임에서
 * d20 이 도는 자리는 **명중 하나뿐**이고, 공격력은 무기 주사위(`2d4` 따위)가 돈다.
 *
 * **상대의 보정은 아는 종에게만 적는다.** 그것은 곧 레벨이고 표의 값이라, 잡아 본 적
 * 없는 종의 것을 보여 주면 「한 마리 잡아야 준다」는 도감 규칙이 뒷문으로 뚫린다. 굴린
 * 눈은 그대로 적는다 — 눈만으로는 아무것도 역산되지 않는다.
 */
export function attackLine(
    who: string,
    a: Attack,
    bonuses: Term[] | null,
): string {
    const add = bonuses === null ? tr("rogueCombat.attackLine.m1") : terms(bonuses);
    const result = a.crit ? tr("rogueCombat.attackLine.m2") : a.fumble ? tr("rogueCombat.outcomeOf.m2") : a.hit ? tr("rogueCombat.attackLine.m3") : tr("rogueCombat.attackLine.m4");
    return tr("rogueCombat.attackLine.m6", { DETAIL, who, rollEyes: rollEyes(a), roll: a.roll, add, v: bonuses === null ? tr("rogueCombat.attackLine.m5") : add ? `=${a.total}` : "", result });
}

/** 여러 번 때리는 놈의 굴림을 한 줄로 — 눈만 늘어놓는다(어느 눈의 합인지 모른다). */
export function multiAttackLine(
    who: string,
    attacks: Attack[],
    bonuses: Term[] | null,
): string {
    const eyes = attacks.map((a) => (a.crit ? `${a.roll}!` : `${a.roll}`)).join(", ");
    const add = bonuses === null ? tr("rogueCombat.attackLine.m1") : terms(bonuses);
    const totals = attacks.map((a) => `${a.roll}${add}${bonuses === null ? tr("rogueCombat.attackLine.m5") : add ? `=${a.total}` : ""}(${a.crit ? tr("rogueCombat.attackLine.m2") : a.fumble ? tr("rogueCombat.outcomeOf.m2") : a.hit ? tr("rogueCombat.attackLine.m3") : tr("rogueCombat.attackLine.m4")})`).join(" · ");
    return tr("rogueCombat.multiAttackLine.m1", { DETAIL, who, eyes, totals });
}

/**
 * 공격력 줄 — **굴린 값에서 방어력을 빼는 과정을 그대로 적는다.**
 *
 * ```
 * · 공격력 3d4 → 9 +3힘 +2장검 = 14  −4방어력  → 피해 10
 * · 공격력 3d4 두 번 → 5, 7 = 12 +3힘 = 15  −11방어력  → 피해 4
 * · 공격력 1d6 → 3  −7방어력  → 피해 0 (튕겨 나갔다)
 * ```
 *
 * **치명타의 두 굴림은 쉼표로 가른다.** 한때 `+` 로 이었는데(`2d4 두 번 → 5+4`), 그러면
 * **주사위 눈 두 개를 더한 것처럼 읽힌다** — 그런데 `5` 는 네 면짜리에 없는 눈이라 화면이
 * 고장 난 것처럼 보인다. 실제로 그 물음을 들었다. 여기 적히는 숫자 하나하나는 **`2d4`
 * 한 벌을 통째로 굴린 값**(2~8)이지 낱개 눈이 아니다. 쉼표는 이 기록에서 이미 「따로
 * 굴린 것들」을 뜻한다(`d20 4, 20!, 11`).
 *
 * `dice` 가 없으면 모르는 산식 칸을 `???`로 남기고 최종 피해만 공개한다. 잡아 본 적 없는 종의 주사위 표기도 방어력도
 * 표의 값이라, 보여 주면 「한 마리 잡아야 준다」는 도감 규칙이 뒷문으로 뚫린다 —
 * 그래서 부르는 쪽이 안 넘기면 여기서도 실제 중간값을 펼치지 않는다.
 *
 * 치명타면 굴린 값이 둘이다 — `2d4 두 번 → 5, 7 = 12` 처럼 둘 다 적는다.
 */
export function damageLine(
    dice: string | null,
    rolled: number[],
    bonuses: Term[],
    power: number,
    defense: number,
    dealt: number,
    hand?: string,
): string {
    if (!dice) return tr("rogueCombat.damageLine.m2", { DETAIL, v: hand ? ` (${hand})` : "", dealt, v2: dealt === 0 ? tr("rogueCombat.damageLine.m1") : "" });
    const sum = rolled.reduce((a, n) => a + n, 0);
    const add = terms(bonuses);
    const bonus = bonuses.reduce((a, t) => a + t.n, 0);
    const eyes = rolled.length > 1
        ? tr("rogueCombat.damageLine.m3", { join: rolled.join(", "), dice, sum })
        : tr("rogueCombat.damageLine.m4", { sum, dice });
    const cut = defense > 0 ? tr("rogueCombat.damageLine.m5", { defense }) : "";
    // **0 은 따로 말해 준다.** 「피해 0」만 적혀 있으면 고장인지 갑옷인지 알 수 없다.
    const tail = dealt === 0 ? tr("rogueCombat.damageLine.m6", { dealt }) : tr("rogueCombat.damageLine.m7", { dealt });
    return tr("rogueCombat.damageLine.m9", { DETAIL, v: hand ? ` (${hand})` : "", eyes, sum, add, v2: bonus !== 0 ? tr("rogueCombat.damageLine.m8", { power }) : "", cut, tail });
}

/**
 * 여러 대를 때린 놈의 공격력 — **대마다 따로 굴리고 대마다 따로 깎인다.**
 *
 * ```
 * · 공격력 1d8 → 6 −3방어력 → 3 · 2d6 → 9 −3방어력 → 6  = 피해 9
 * ```
 *
 * 치명타의 두 굴림은 **쉼표로 가른다**(`damageLine` 머리말 참고) — `+` 로 이으면 주사위
 * 눈을 더한 것처럼 읽힌다.
 *
 * 갑옷이 **대마다** 듣는다는 것이 이 체계에서 제일 중요한 한 줄이라, 세 대를 뭉쳐
 * 한 번만 빼는 것처럼 적으면 안 된다.
 *
 * `parts` 가 비면 주사위·공격 보정은 `???`, 내 방어력과 총 피해는 숫자로 적는다.
 */
export function monsterDamageLine(
    parts: { dice: string; rolled: number[]; dealt: number }[],
    bonus: number,
    defense: number,
    total: number,
): string {
    if (parts.length === 0) return tr("rogueCombat.monsterDamageLine.m1", { DETAIL, defense, total });
    // **상대의 보정도 적는다.** 안 적으면 `1d8 → 1 −4방어력 → 3` 처럼 **줄 위에서 셈이
    // 안 맞는다** — 실제로 그랬다. 숫자가 안 맞는 줄은 기록을 통째로 못 믿게 만든다.
    const add = bonus !== 0 ? tr("rogueCombat.monsterDamageLine.m2", { v: bonus > 0 ? "+" : "−", abs: Math.abs(bonus) }) : "";
    const cut = defense > 0 ? tr("rogueCombat.damageLine.m5", { defense }) : "";
    const each = parts
        .map(({ dice, rolled, dealt }) => {
            const sum = rolled.reduce((total, n) => total + n, 0);
            const eyes = rolled.length > 1
                ? tr("rogueCombat.damageLine.m3", { join: rolled.join(", "), dice, sum })
                : tr("rogueCombat.damageLine.m4", { sum, dice });
            return tr("rogueCombat.monsterDamageLine.m3", { eyes, add, cut, dealt });
        })
        .join(" · ");
    return tr("rogueCombat.monsterDamageLine.m4", { DETAIL, each, total });
}

import { monsterName, spawnMonster } from "./monsters";

/** 검은 푸딩은 철 타격을 견디면 갈라진다. 두 몸은 체력과 경험치를 나눠 갖는다. */
function splitOnIron(state: GameState, m: Monster, weapon: Item | undefined, dealt: number, rng: Rng): boolean {
    if (!m.def.traits?.includes("D") || m.cancelled || !weapon || weaponMaterialOf(weapon.type) !== "iron" ||
        dealt <= 0 || m.hp <= 1 || m.maxHp <= 1) return false;
    const spot = ALL_DIRS.find(({ dx, dy }) => {
        if (dx !== 0 && dy !== 0) return false;
        const x = m.x + dx;
        const y = m.y + dy;
        return inBounds(x, y) && walkable(state.level.tiles[idx(x, y)] as Tile) &&
            !state.heroes.some((h) => h.x === x && h.y === y) &&
            !state.level.monsters.some((other) => other.hp > 0 && other.x === x && other.y === y);
    });
    if (!spot) return false;
    const oldMax = m.maxHp;
    const childHp = Math.floor(m.hp / 2);
    const childReward = Math.floor((m.rewardExp ?? m.def.exp) / 2);
    const child = spawnMonster(m.def.ch, m.x + spot.dx, m.y + spot.dy, rng, m.champion);
    m.hp -= childHp;
    m.maxHp = Math.max(m.hp, Math.ceil(oldMax / 2));
    m.rewardExp = (m.rewardExp ?? m.def.exp) - childReward;
    child.hp = childHp;
    child.maxHp = Math.max(childHp, Math.floor(oldMax / 2));
    child.rewardExp = childReward;
    child.awake = m.awake;
    child.target = m.target;
    child.cancelled = m.cancelled;
    child.speed = m.speed;
    child.splitNewborn = true;
    state.level.monsters.push(child);
    return true;
}

export interface AttackResult {
    hit: boolean;
    roll: number;
    damage: number;
    killed: boolean;
    crit?: boolean;
    blocked?: boolean;
    messages: string[];
}

/**
 * 내가 때릴 때의 유리·불리.
 *
 * · **자는 놈을 친다** → 유리. 5판에서 의식을 잃은 상대를 치면 유리다.
 * · **눈이 멀었거나 헷갈린다** → 불리.
 *
 * 둘 다면 서로 지운다(`luckOf`) — 이것도 5판의 규칙이다.
 */
export function heroLuck(hero: GameState["heroes"][number], m: Monster): Luck {
    return luckOf([!m.awake], [hero.blind > 0, hero.confused > 0]);
}

/** 몬스터의 명중 난이도에 쓰는 수비 보정 — 숙련 하나뿐이다. */
export function monsterDodgeBonus(m: Monster): number {
    const base = proficiency(m.def.level);
    const shadowBonus = m.champion === "shadow" ? 2 : 0;
    return base + shadowBonus;
}

/** 몬스터의 **방어력** — 맞았을 때 내 공격력에서 빠지는 값. */
export function monsterDefense(m: Monster): number {
    return defenseOf(m.def.armor);
}

/**
 * 은에 약한 종(`S`)이 은 무기에 맞으면 더 입는 주사위 — NetHack 의 `rnd(20)`.
 *
 * 무기 주사위와 **따로** 굴려 한 항으로 적는다. 치명타가 이것까지 두 배로 하면 은화살
 * 대성공 한 발이 뱀파이어를 통째로 지운다. 은이 아니거나 약하지 않은 상대에게는
 * **굴리지 않는다** — 난수 흐름이 은을 안 쓴 판과 한 글자도 안 달라진다.
 */
export const SILVER_BANE = "1d20";

/** 휘두르거나 쏜 것이 은이고, 맞는 놈이 은에 약하면 그 한 항을 굴려 준다. 아니면 `null`. */
export function silverTerm(m: Monster, weapon: Item | undefined, rng: Rng): Term | null {
    if (!weapon || weaponMaterialOf(weapon.type) !== "silver" || !m.def.traits?.includes("S")) return null;
    return { n: rng.rollDice(SILVER_BANE), why: tr("rogueCombat.silverTerm.m1", { SILVER_BANE }), showZero: true };
}

/** 은이 살을 태우는 줄 — 칼로 친 것과 쏜 것이 같은 말을 쓴다. */
export function silverLine(name: string): string {
    return tr("rogueCombat.silverLine.m1", { name });
}

/** 내가 몬스터를 때린다. */
/** 이도류의 **보조손이 치르는 값** — 명중에 이만큼 불리하다. */
export const OFF_HAND_HIT = -2;

/**
 * 한 번 휘두른다. `weapon` 이 무엇인지는 부르는 쪽이 정한다.
 *
 * **보조손은 두 가지를 잃는다**: 명중이 `OFF_HAND_HIT` 만큼 불리하고, 피해에 **힘 보정이
 * 안 얹힌다**(D&D 가 그렇다). 그게 없으면 이도류가 그냥 피해 두 배라 한 자루를 쥘
 * 까닭이 사라진다.
 */
function swing(
    state: GameState,
    hero: Hero,
    m: Monster,
    rng: Rng,
    weapon: Item | undefined,
    off: boolean,
): AttackResult {
    const hitTerms = [
        ...heroHitTerms(hero, weapon),
        // 같은 종류 두 자루는 맞춰 쥔 이점을 얻는다. 양손 모두의 표시와 굴림은
        // `heroHitTerms` 하나가 함께 계산한다.
        ...(off ? [{ n: OFF_HAND_HIT, why: tr("rogueCombat.swing.m1") }] : []),
    ];
    const mName = monsterName(m);
    // 이도류 기록은 두 줄이 한 짝이라는 것을 즉시 보여야 한다. 공격력 줄은 이미
    // 주손/보조손으로 갈리므로, 명중 줄도 같은 이름을 써야 `나`와 `보조손`을 머릿속에서
    // 다시 맞춰 보지 않는다.
    const hand = off ? tr("rogueCombat.swing.m1") : offHandWeapon(hero) ? tr("rogueCombat.swing.m2") : tr("rogueCombat.swing.m3");
    const a = attackRoll(
        hitTerms.reduce((t, b) => t + b.n, 0),
        hitDifficulty(monsterDodgeBonus(m)),
        rng,
        heroLuck(hero, m),
    );
    const messages: string[] = [];

    if (!a.hit) {
        messages.push(attackLine(hand, a, hitTerms));
        messages.push(tr("rogueCombat.swing.m4", { mName }));
        return { hit: false, roll: a.roll, damage: 0, killed: false, messages };
    }

    const isBackstab = hero.origin === "rogue" && (!m.awake || m.speed < 0);
    const isCrit = a.crit || isBackstab;
    const dice = heroDamageDice(hero, weapon);
    const damTerms = [...heroDamTerms(hero, weapon, !off)];
    if (isBackstab) {
        damTerms.push({ n: 3, why: tr("rogueCombat.swing.m5") });
    }
    const silver = silverTerm(m, weapon, rng);
    if (silver) damTerms.push(silver);
    const d = damageRoll(dice, damTerms.reduce((t, b) => t + b.n, 0), isCrit, rng);
    const guard = monsterDefense(m);
    const dealt = pierce(d.total, guard);
    m.hp -= dealt;
    const advanced = trainWeaponSkill(hero, weapon, d.rolled.reduce((sum, roll) => sum + roll, 0) > 1);
    if (advanced) messages.push(tr("rogueCombat.swing.m6", { advanced }));
    // 맞은 순간 깨어난다 — 자던 놈도 이제 쫓아온다. **0 이어도 깨운다**: 갑옷에 튕긴
    // 것도 맞은 것이고, 안 깨우면 못 뚫는 놈 옆에서 영영 안전해진다.
    m.awake = true;
    const killed = m.hp <= 0;
    // 모르는 종의 산식은 ???로 남긴다. 내 공격력 중간값도 숨겨 상대 방어력 역산을 막는다.
    const dualHand = offHandWeapon(hero) ? (off ? tr("rogueCombat.swing.m1") : tr("rogueCombat.swing.m2")) : undefined;
    messages.push(
        seenBefore(state, m)
            ? damageLine(dice, d.rolled, damTerms, d.total, guard, dealt, dualHand)
            : damageLine(null, [], [], 0, 0, dealt, dualHand),
    );
    if (silver) messages.push(silverLine(mName));
    if (!killed && splitOnIron(state, m, weapon, dealt, rng)) {
        messages.push(tr("rogueCombat.swing.m7", { mName }));
    }
    messages.push(
        withDamage(
            killed
                ? tr("rogueCombat.swing.m8", { mName })
                : dealt === 0
                  ? tr("rogueCombat.swing.m9", { mName })
                  : isBackstab
                    ? tr("rogueCombat.swing.m10", { mName })
                    : a.crit
                      ? tr("rogueCombat.swing.m11", { mName })
                      : tr("rogueCombat.swing.m12", { mName }),
            dealt,
        ),
    );

    // 기록은 최신순으로 보이므로 결과 아래에 명중, 피해 순서가 되도록 거꾸로 넣는다.
    const damageAt = messages.findIndex(isDetail);
    messages.splice(damageAt < 0 ? 0 : damageAt + 1, 0, attackLine(hand, a, hitTerms));

    // ── 챔피언 피격 특수 반응 ──
    if (m.champion === "blazing") {
        hero.burnTurns = 3;
        messages.push(tr("rogueCombat.swing.m13"));
    } else if (m.champion === "gilded" && dealt > 0) {
        const goldDropped = rng.between(10, 30);
        messages.push(tr("rogueCombat.swing.m14", { goldDropped }));
        state.level.items.push(makeItem("gold", "gold", state.nextItemId++, m.x, m.y, goldDropped));
    }

    // ── 무기 보석 소켓 효과 — **휘두른 그 칼의 보석**이다 ──
    if (weapon?.socketGem === "ruby") {
        m.burnTurns = 3;
        // **불을 붙인 사람을 적어 둔다** — 화상으로 죽을 때 경험치가 갈 자리다.
        m.burnBy = state.heroes.indexOf(hero);
        messages.push(tr("rogueCombat.swing.m15", { mName }));
    } else if (weapon?.socketGem === "sapphire") {
        if (rng.rnd(100) < 25) {
            m.frozenTurns = 1;
            messages.push(tr("rogueCombat.swing.m16", { mName }));
        }
    } else if (weapon?.socketGem === "emerald" && killed) {
        hero.hp = Math.min(hero.maxHp, hero.hp + 2);
        messages.push(tr("rogueCombat.swing.m17"));
    }

    return {
        hit: true,
        roll: a.roll,
        damage: dealt,
        killed,
        crit: isCrit,
        blocked: dealt === 0,
        messages,
    };
}

/**
 * 한 턴의 공격 — **이도류면 두 번 휘두른다.**
 *
 * 주손으로 한 번, 보조손이 있으면 한 번 더. 두 번째는 **상대가 아직 서 있을 때만** 간다
 * — 쓰러진 것을 한 번 더 치는 줄이 기록에 남으면 「죽였는데 또 때렸다」로 읽힌다.
 *
 * 돌려주는 것은 **두 번을 합친 것**이다. `damage` 는 합이고, `killed` 는 둘 중 한 번이라도
 * 죽였으면 참이다 — 부르는 쪽(`heroMove`)이 「죽었나」 하나만 보고 판단하기 때문이다.
 */
export function heroAttack(state: GameState, hero: Hero, m: Monster, rng: Rng): AttackResult {
    const main = swing(state, hero, m, rng, equippedWeapon(hero), false);
    const off = offHandWeapon(hero);
    if (!off || main.killed) return main;

    const second = swing(state, hero, m, rng, off, true);
    return {
        hit: main.hit || second.hit,
        roll: main.roll,
        damage: main.damage + second.damage,
        killed: second.killed,
        crit: main.crit || second.crit,
        blocked: main.blocked && second.blocked,
        messages: [...main.messages, ...second.messages],
    };
}

/**
 * 몬스터가 나를 때린다. 여러 번 때리는 놈은 damage 가 여러 개다 —
 * **하나하나 따로 굴린다**(D&D 의 다중 공격이 그렇다). 트롤이 무서운 이유가 그것이다.
 */
/** `hero` 는 **맞는 사람**이다 — 몬스터가 쫓기로 한 쪽(`monsterTarget`). */
export function monsterAttack(state: GameState, m: Monster, hero: Hero, rng: Rng): AttackResult {
    const messages: string[] = [];
    const attacks: Attack[] = [];
    const mName = monsterName(m);
    const heroIndex = state.heroes.indexOf(hero);
    const target = state.heroes.length > 1
        ? `${heroIndex + 1}P${hero.nick ? `(${hero.nick})` : ""}`
        : tr("rogueCombat.swing.m3");
    // **내 방어력** — 대마다 이만큼씩 깎인다. 여러 대를 때리는 놈에게 갑옷이 특히 세게
    // 듣는 자리가 여기다.
    const guard = heroDefense(hero);
    const myDodge = heroDodgeBonus(hero);
    const bonus = monsterHitBonus(m);
    const bonusTerms: Term[] = [{ n: bonus, why: m.champion === "swift" ? tr("rogueCombat.monsterAttack.m1") : tr("rogueCombat.monsterAttack.m2") }];
    // **내가 자거나 덫에 걸려 있으면 상대가 유리하다** — 못 움직이는 상대를 치는 것이다.
    const luck = luckOf([hero.asleep > 0 || hero.stuck > 0], []);
    let total = 0;
    let hits = 0;
    let crits = 0;
    let blocked = 0;
    let lastRoll = 0;
    /** 맞은 대마다 무슨 주사위로 얼마가 나왔고 갑옷을 지나 얼마가 들어왔나. */
    const dealt: { dice: string; rolled: number[]; dealt: number }[] = [];

    for (const dice of m.def.damage) {
        const a = attackRoll(bonus, hitDifficulty(myDodge), rng, luck);
        attacks.push(a);
        lastRoll = a.roll;
        if (!a.hit) continue;
        hits++;
        if (a.crit) crits++;
        if (dice === "0d0") {
            // 특수 공격은 피해가 아니라 **다른 것을 가져간다** — 갑옷이 못 막는다.
            messages.push(...special(state, m, hero, rng));
            continue;
        }
        const d = damageRoll(dice, monsterDamBonus(m), a.crit, rng);
        const got = pierce(d.total, guard);
        dealt.push({ dice, rolled: d.rolled, dealt: got });
        if (got === 0) blocked++;
        total += got;
        hero.hp -= got;
    }

    // ── 챔피언 공격 특수 효과 ──
    if (m.champion === "vampiric" && total > 0) {
        const leech = Math.ceil(total * 0.5);
        m.hp = Math.min(m.maxHp, m.hp + leech);
        messages.push(tr("rogueCombat.monsterAttack.m3", { mName, leech }));
    }
    if (m.champion === "blazing" && hits > 0) {
        hero.burnTurns = 3;
        messages.push(tr("rogueCombat.monsterAttack.m4"));
    }

    // 계산 줄을 맨 앞에 끼운다 — 특수 공격이 이미 남긴 말보다 먼저 와야 한다.
    if (attacks.length > 0) {
        const seen = seenBefore(state, m);
        const outcome =
            attacks.length === 1
                ? outcomeOf(attacks[0])
                : tr("rogueCombat.monsterAttack.m6", { length: attacks.length, hits, v: crits > 0 ? tr("rogueCombat.monsterAttack.m5", { crits }) : "" });
        const hitLine =
            attacks.length === 1
                ? attackLine(mName, attacks[0], seen ? bonusTerms : null)
                : multiAttackLine(mName, attacks, seen ? bonusTerms : null);
        // **잡아 본 종이면 상대의 주사위까지 적는다.** 싸움의 절반이 상대의 차례인데
        // 그쪽만 속을 안 보여 주면 내가 왜 죽었는지를 기록에서 되짚을 수가 없다. 모르는
        // 종은 숫자만 — 주사위 표기는 표의 값이라 도감 규칙이 뒷문으로 뚫린다.
        //
        // **한 대라도 갑옷에 튕겼으면 0 이어도 적는다.** 갑옷이 일하고 있다는 것이
        // 이 체계에서 제일 보고 싶은 줄이다.
        const hasDamageLine = total > 0 || blocked > 0;
        if (hasDamageLine) {
            messages.unshift(monsterDamageLine(seen ? dealt : [], monsterDamBonus(m), guard, total));
        }
        messages.splice(hasDamageLine ? 1 : 0, 0, hitLine);
    }

    if (hits === 0) messages.push(tr("rogueCombat.monsterAttack.m7", { mName, target }));
    else if (total > 0) {
        messages.push(
            withDamage(
                crits > 0 ? tr("rogueCombat.monsterAttack.m8", { mName, target }) : tr("rogueCombat.monsterAttack.m9", { mName, target }),
                total,
            ),
        );
    } else if (blocked > 0) {
        messages.push(tr("rogueCombat.monsterAttack.m10", { mName, target }));
    }

    return {
        hit: hits > 0,
        roll: lastRoll,
        damage: total,
        killed: hero.hp <= 0,
        crit: crits > 0,
        blocked: blocked > 0 && hits > 0 && total === 0,
        messages,
    };
}

/**
 * 몬스터의 공격 보정 — D&D 의 **숙련 + 힘** 모양을 레벨 하나로 낸다.
 *
 * 표에는 공격 보정 칸이 따로 없고 레벨만 있다. 5판의 괴물은 대체로 숙련에 능력 보정이
 * 얹힌 값을 쓰므로, 레벨을 그 둘로 나눠 본다 — 레벨 1 짜리가 +3, 용(10)이 +9 다.
 *
 * **내 방어도는 맨몸 10, 판금 17 언저리**라 이 값이 그 폭과 맞물린다. 숫자를 바꾸면
 * `scripts/measure-rogue.mjs` 로 다시 재 볼 것.
 */
export function monsterHitBonus(m: Monster): number {
    return proficiency(m.def.level) + Math.floor(m.def.level / 2);
}

/**
 * 몬스터의 **공격력 보정** — 내 쪽의 「힘」에 해당한다.
 *
 * 예전에는 0 이었다. 문턱식일 때는 그래도 됐다 — 갑옷은 맞는가 마는가만 정했고 피해
 * 주사위는 통째로 들어갔으니까. **깎는 갑옷으로 바뀌자 그 0 이 한쪽만 손해 보는 식이
 * 됐다**: 나는 힘과 손질을 얹은 값에서 상대 갑옷을 빼는데, 상대는 맨 주사위에서 내 갑옷을
 * 뺀다. 같은 식이 아니면 「공격력 − 방어력」이 한쪽에만 공평하다.
 *
 * 표에는 공격력 칸이 따로 없고 레벨만 있다. 레벨을 그대로 쓴다 — 레벨 1 짜리가 +1,
 * 트롤(6)이 +6, 용(10)이 +10. 숫자를 바꾸면 `scripts/measure-rogue.mjs` 로 다시 잴 것.
 */
export function monsterDamBonus(m: Monster): number {
    return m.def.level;
}

/**
 * 피해 없는 공격들.
 *
 * **적혀 있는 것만 한다.** 하나가 두 가지를 하면 무엇 때문에 무서운지를 알 수 없다.
 */
/**
 * 묶는 수법 — **이미 묶인 사람은 다시 묶이지 않는다.**
 *
 * 그냥 더하면 안 된다. 잠은 **턴당 1씩만** 풀리는데 상대는 매 턴 때리므로, 한 번에
 * 2~4 를 얹으면 쌓이는 속도가 풀리는 속도를 앞질러 **영영 못 움직인다** — 얼음괴물
 * 옆에서 299턴을 내리 묶이는 것을 실제로 쟀다. 얼음괴물은 1층부터 나오는 놈이라
 * 그건 수법이 아니라 사형 선고다.
 *
 * 값에 상한만 씌우는 것으로는 안 된다. 남은 턴이 4 를 안 넘어도 **매 턴 다시 4 로
 * 채워지면** 갇힌 것은 똑같다 — 그것도 재 보고 알았다. 묶는 것은 **한 번에 한 번**이고,
 * 풀리는 그 턴은 반드시 내 차례다.
 */
function freeze(hero: Hero, turns: number): number | null {
    return hero.asleep > 0 ? null : turns;
}

function special(state: GameState, m: Monster, hero: Hero, rng: Rng): string[] {
    // 무력화 지팡이를 맞은 놈은 때리기만 한다. **아무 일도 안 났으니 배울 것도 없다.**
    if (m.cancelled) return [tr("rogueCombat.special.m1", { name: m.def.name })];
    // **당해 봐야 안다** — 잡는 것과 다른 열쇠다(`GameState.specials`). 빈손으로
    // 달아난 님프에게서도 배운다. 수법을 본 것이지 잃은 것을 센 것이 아니다.
    const first = (state.specials[m.def.ch] = (state.specials[m.def.ch] ?? 0) + 1) === 1;
    const said = specialEffect(state, m, hero, rng);
    return first ? [...said, tr("rogueCombat.special.m2", { name: m.def.name })] : said;
}

/** `hero` 는 **맞은 사람**이다 — 협동에서 방장의 갑옷·금화·배낭이 대신 털리면 안 된다. */
function specialEffect(state: GameState, m: Monster, hero: Hero, rng: Rng): string[] {
    switch (m.def.ch) {
        case "A": {
            // 아쿠에이터 — 갑옷을 녹인다.
            //
            // **손질을 0 아래로는 못 녹인다.** 예전에는 바닥이 없어서, 한 마리에게 오래
            // 붙들리면 `+0` 판금이 `−7` 짜리가 되어 **안 입느니만 못한 갑옷**이 되었다.
            // 그러면 「벗을까」가 아니라 「이 판은 끝났다」가 되고, 되돌릴 길도 강화
            // 주문서뿐이다. 깎을 것이 남았을 때만 녹는다 — 맨 갑옷은 더 나빠지지 않는다.
            const armor = equippedArmor(hero);
            if (!armor) return [tr("rogueCombat.specialEffect.m1")];
            if (hasRing(hero, "maintain armor")) return [tr("rogueCombat.specialEffect.m2")];
            if ((armor.plusArmor ?? 0) <= 0) return [tr("rogueCombat.specialEffect.m3")];
            armor.plusArmor = (armor.plusArmor ?? 0) - 1;
            return [tr("rogueCombat.specialEffect.m4")];
        }
        case "W": {
            // 망령 — 경험을 빨아먹는다. 레벨은 안 내린다(내리면 최대 체력 계산이 꼬인다).
            const drained = Math.min(hero.exp, rng.between(5, 20));
            hero.exp -= drained;
            return drained > 0 ? [tr("rogueCombat.specialEffect.m5")] : [tr("rogueCombat.specialEffect.m6")];
        }
        case "L": {
            // 레프러콘 — 금화를 채고 사라진다.
            const stolen = Math.min(hero.gold, rng.between(10, 60 + state.level.depth * 10));
            hero.gold -= stolen;
            m.hp = 0;
            return stolen > 0
                ? [tr("rogueCombat.specialEffect.m7", { stolen })]
                : [tr("rogueCombat.specialEffect.m8")];
        }
        case "N": {
            // 님프 — 물건 하나를 채고 사라진다. 쥐고 입은 것은 안 가져간다.
            // **개수가 있는 것(화살 40대·물약 3병)은 절반만** 채 간다(내림, 한 개짜리는 통째로) —
            // 뭉치째 가져가면 한 번 스친 것으로 레인저의 화살이 통째로 사라진다.
            const loot = hero.pack.filter((i) => i.id !== hero.weaponId && i.id !== hero.armorId);
            const taken = rng.pick(loot);
            m.hp = 0;
            if (!taken) return [tr("rogueCombat.specialEffect.m9")];
            const n = taken.count > 1 ? Math.floor(taken.count / 2) : taken.count;
            const name = describe({ ...taken, count: n }, state.known, state.appearance);
            takeFromPack(hero, taken, n);
            const left = hero.pack.find((i) => i.id === taken.id)?.count ?? 0;
            return [tr("rogueCombat.specialEffect.m11", { name, v: left > 0 ? tr("rogueCombat.specialEffect.m10", { left }) : "" })];
        }
        case "I": {
            // 얼음괴물 — 얼린다.
            if (resistsCold(hero)) return [tr("rogueCombat.specialEffect.m12")];
            const t = freeze(hero, rng.between(2, 4));
            if (t === null) return [tr("rogueCombat.specialEffect.m13")];
            hero.asleep = t;
            return [tr("rogueCombat.specialEffect.m14")];
        }
        case "F": {
            // 파리지옥 — 붙잡는다.
            const t = freeze(hero, 1);
            if (t === null) return [tr("rogueCombat.specialEffect.m15")];
            hero.asleep = t;
            return [tr("rogueCombat.specialEffect.m16")];
        }
        default:
            return [tr("rogueCombat.specialEffect.m17", { name: m.def.name })];
    }
}
