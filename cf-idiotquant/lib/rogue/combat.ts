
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
    return n > 0 ? `${line} 피해 ${n}` : line;
}

/** 굴림에 얹히는 것 하나 — 얼마가, 무엇 때문에. */
export interface Term {
    n: number;
    why: string;
    showZero?: boolean;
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
                ? ` ${t.rolled.length > 1 ? "두 번" : ""} 굴림: ${t.rolled.join(", ")}`
                : "";
            return `${t.n > 0 ? "+" : "−"}${Math.abs(t.n)}(${t.why}${roll})`;
        })
        .join("");
}

export function seenBefore(state: GameState, m: Monster): boolean {
    return (state.bestiary[m.def.ch] ?? 0) > 0;
}

function rollEyes(a: Attack): string {
    const eyes =
        a.luck === "normal"
            ? `${a.roll}(d20 굴림)`
            : `${a.rolls.join(", ")}(d20 ${a.luck === "advantage" ? "유리" : "불리"} → ${a.roll} 채택)`;
    return eyes;
}

export function outcomeOf(a: Attack): string {
    if (a.crit) return "치명타!";
    if (a.fumble) return "대실패";
    return a.hit ? "맞았다" : "빗나갔다";
}

export function attackLine(
    who: string,
    a: Attack,
    bonuses: Term[] | null,
): string {
    const add = bonuses === null ? "+???(공격 보정)" : terms(bonuses);
    const result = a.crit ? "대성공" : a.fumble ? "대실패" : a.hit ? "명중" : "실패";
    return `${DETAIL}명중 굴림: ${who} ${rollEyes(a)}\n  ${a.roll}${add}${bonuses === null ? "=???(합계)" : add ? `=${a.total}` : ""}(${result})`;
}

export function multiAttackLine(
    who: string,
    attacks: Attack[],
    bonuses: Term[] | null,
): string {
    const eyes = attacks.map((a) => (a.crit ? `${a.roll}!` : `${a.roll}`)).join(", ");
    const add = bonuses === null ? "+???(공격 보정)" : terms(bonuses);
    const totals = attacks.map((a) => `${a.roll}${add}${bonuses === null ? "=???(합계)" : add ? `=${a.total}` : ""}(${a.crit ? "대성공" : a.fumble ? "대실패" : a.hit ? "명중" : "실패"})`).join(" · ");
    return `${DETAIL}명중 굴림: ${who} ${eyes}(d20 굴림)\n  ${totals}`;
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
    if (!dice) return `${DETAIL}피해 굴림${hand ? ` (${hand})` : ""}: ???(주사위 굴림)\n  ???(공격력)−???(방어력)=${dealt}(피해${dealt === 0 ? " · 튕겨 나갔다" : ""})`;
    const sum = rolled.reduce((a, n) => a + n, 0);
    const add = terms(bonuses);
    const bonus = bonuses.reduce((a, t) => a + t.n, 0);
    const eyes = rolled.length > 1
        ? `${rolled.join(", ")}(${dice} 두 번 굴림)=${sum}(주사위 합)`
        : `${sum}(${dice} 굴림)`;
    const cut = defense > 0 ? `−${defense}(방어력)` : "";
    // **0 은 따로 말해 준다.** 「피해 0」만 적혀 있으면 고장인지 갑옷인지 알 수 없다.
    const tail = dealt === 0 ? `=${dealt}(피해 · 튕겨 나갔다)` : `=${dealt}(피해)`;
    return `${DETAIL}피해 굴림${hand ? ` (${hand})` : ""}: ${eyes}\n  ${sum}${add}${bonus !== 0 ? `=${power}(공격력)` : ""}${cut}${tail}`;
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
    if (parts.length === 0) return `${DETAIL}피해 굴림: ???(주사위 굴림)\n  ???+???(공격 보정)−${defense}(방어력)=${total}(총 피해)`;
    const add = bonus !== 0 ? `${bonus > 0 ? "+" : "−"}${Math.abs(bonus)}(공격 보정)` : "";
    const cut = defense > 0 ? `−${defense}(방어력)` : "";
    const each = parts
        .map(({ dice, rolled, dealt }) => {
            const sum = rolled.reduce((total, n) => total + n, 0);
            const eyes = rolled.length > 1
                ? `${rolled.join(", ")}(${dice} 두 번 굴림)=${sum}(주사위 합)`
                : `${sum}(${dice} 굴림)`;
            return `${eyes}${add}${cut}=${dealt}(피해)`;
        })
        .join(" · ");
    return `${DETAIL}공격력 ${each}  = ${total}(총 피해)`;
}

import { monsterName, spawnMonster } from "./monsters";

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

export function heroLuck(hero: GameState["heroes"][number], m: Monster): Luck {
    return luckOf([!m.awake], [hero.blind > 0, hero.confused > 0]);
}

export function monsterDodgeBonus(m: Monster): number {
    const base = proficiency(m.def.level);
    const shadowBonus = m.champion === "shadow" ? 2 : 0;
    return base + shadowBonus;
}

export function monsterDefense(m: Monster): number {
    return defenseOf(m.def.armor);
}

export const SILVER_BANE = "1d20";

export function silverTerm(m: Monster, weapon: Item | undefined, rng: Rng): Term | null {
    if (!weapon || weaponMaterialOf(weapon.type) !== "silver" || !m.def.traits?.includes("S")) return null;
    return { n: rng.rollDice(SILVER_BANE), why: `은 ${SILVER_BANE}`, showZero: true };
}

export function silverLine(name: string): string {
    return `은이 ${name}의 살을 태운다!`;
}

export const OFF_HAND_HIT = -2;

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
        ...(off ? [{ n: OFF_HAND_HIT, why: "보조손" }] : []),
    ];
    const mName = monsterName(m);
    const hand = off ? "보조손" : offHandWeapon(hero) ? "주손" : "나";
    const a = attackRoll(
        hitTerms.reduce((t, b) => t + b.n, 0),
        hitDifficulty(monsterDodgeBonus(m)),
        rng,
        heroLuck(hero, m),
    );
    const messages: string[] = [];

    if (!a.hit) {
        messages.push(attackLine(hand, a, hitTerms));
        messages.push(`${mName}을(를) 헛쳤다.`);
        return { hit: false, roll: a.roll, damage: 0, killed: false, messages };
    }

    const isBackstab = hero.origin === "rogue" && (!m.awake || m.speed < 0);
    const isCrit = a.crit || isBackstab;
    const dice = heroDamageDice(hero, weapon);
    const damTerms = [...heroDamTerms(hero, weapon, !off)];
    if (isBackstab) {
        damTerms.push({ n: 3, why: "기습" });
    }
    const silver = silverTerm(m, weapon, rng);
    if (silver) damTerms.push(silver);
    const d = damageRoll(dice, damTerms.reduce((t, b) => t + b.n, 0), isCrit, rng);
    const guard = monsterDefense(m);
    const dealt = pierce(d.total, guard);
    m.hp -= dealt;
    const advanced = trainWeaponSkill(hero, weapon, d.rolled.reduce((sum, roll) => sum + roll, 0) > 1);
    if (advanced) messages.push(`⚔ ${advanced}에 도달했다.`);
    m.awake = true;
    const killed = m.hp <= 0;
    // 모르는 종의 산식은 ???로 남긴다. 내 공격력 중간값도 숨겨 상대 방어력 역산을 막는다.
    const dualHand = offHandWeapon(hero) ? (off ? "보조손" : "주손") : undefined;
    messages.push(
        seenBefore(state, m)
            ? damageLine(dice, d.rolled, damTerms, d.total, guard, dealt, dualHand)
            : damageLine(null, [], [], 0, 0, dealt, dualHand),
    );
    if (silver) messages.push(silverLine(mName));
    if (!killed && splitOnIron(state, m, weapon, dealt, rng)) {
        messages.push(`${mName}의 몸이 갈라져 둘이 되었다!`);
    }
    messages.push(
        withDamage(
            killed
                ? `${mName}을(를) 쓰러뜨렸다.`
                : dealt === 0
                  ? `${mName}의 갑옷에 튕겼다.`
                  : isBackstab
                    ? `${mName}의 빈틈을 기습하여 급소를 찔렀다!`
                    : a.crit
                      ? `${mName}의 급소를 찔렀다!`
                      : `${mName}을(를) 맞혔다.`,
            dealt,
        ),
    );

    // 기록은 최신순으로 보이므로 결과 아래에 명중, 피해 순서가 되도록 거꾸로 넣는다.
    const damageAt = messages.findIndex(isDetail);
    messages.splice(damageAt < 0 ? 0 : damageAt + 1, 0, attackLine(hand, a, hitTerms));

    if (m.champion === "blazing") {
        hero.burnTurns = 3;
        messages.push("타오르는 화염이 반사되어 몸에 불이 붙었다! (화상 3턴)");
    } else if (m.champion === "gilded" && dealt > 0) {
        const goldDropped = rng.between(10, 30);
        messages.push(`황금 몬스터가 피격되며 금화 ${goldDropped}G를 흘렸다!`);
        state.level.items.push(makeItem("gold", "gold", state.nextItemId++, m.x, m.y, goldDropped));
    }

    if (weapon?.socketGem === "ruby") {
        m.burnTurns = 3;
        m.burnBy = state.heroes.indexOf(hero);
        messages.push(`루비의 화염이 ${mName}에게 옮겨붙었다! (화상 3턴)`);
    } else if (weapon?.socketGem === "sapphire") {
        if (rng.rnd(100) < 25) {
            m.frozenTurns = 1;
            messages.push(`사파이어의 냉기가 ${mName}을(를) 1턴간 얼어붙게 만들었다!`);
        }
    } else if (weapon?.socketGem === "emerald" && killed) {
        hero.hp = Math.min(hero.maxHp, hero.hp + 2);
        messages.push("에메랄드가 생명력을 흡수했다! (+2 HP)");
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
        : "나";
    const guard = heroDefense(hero);
    const myDodge = heroDodgeBonus(hero);
    const bonus = monsterHitBonus(m);
    const bonusTerms: Term[] = [{ n: bonus, why: m.champion === "swift" ? "공격+신속" : "공격" }];
    const luck = luckOf([hero.asleep > 0 || hero.stuck > 0], []);
    let total = 0;
    let hits = 0;
    let crits = 0;
    let blocked = 0;
    let lastRoll = 0;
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

    if (m.champion === "vampiric" && total > 0) {
        const leech = Math.ceil(total * 0.5);
        m.hp = Math.min(m.maxHp, m.hp + leech);
        messages.push(`${mName}이(가) 입힌 피해에서 생명력 ${leech}을(를) 흡혈했다!`);
    }
    if (m.champion === "blazing" && hits > 0) {
        hero.burnTurns = 3;
        messages.push("타오르는 일격에 몸에 불이 붙었다! (화상 3턴)");
    }

    if (attacks.length > 0) {
        const seen = seenBefore(state, m);
        const outcome =
            attacks.length === 1
                ? outcomeOf(attacks[0])
                : `${attacks.length}대 중 ${hits}대${crits > 0 ? ` (치명타 ${crits})` : ""}`;
        const hitLine =
            attacks.length === 1
                ? attackLine(mName, attacks[0], seen ? bonusTerms : null)
                : multiAttackLine(mName, attacks, seen ? bonusTerms : null);
        const hasDamageLine = total > 0 || blocked > 0;
        if (hasDamageLine) {
            messages.unshift(monsterDamageLine(seen ? dealt : [], monsterDamBonus(m), guard, total));
        }
        messages.splice(hasDamageLine ? 1 : 0, 0, hitLine);
    }

    if (hits === 0) messages.push(`${mName} → ${target}: 공격이 빗나갔다.`);
    else if (total > 0) {
        messages.push(
            withDamage(
                crits > 0 ? `${mName} → ${target}: 급소를 찔렀다!` : `${mName} → ${target}: 맞았다.`,
                total,
            ),
        );
    } else if (blocked > 0) {
        messages.push(`${mName} → ${target}: 공격이 갑옷에 튕겼다.`);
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

export function monsterHitBonus(m: Monster): number {
    return proficiency(m.def.level) + Math.floor(m.def.level / 2);
}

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
    if (m.cancelled) return [`${m.def.name}이(가) 헛되이 달려든다.`];
    const first = (state.specials[m.def.ch] = (state.specials[m.def.ch] ?? 0) + 1) === 1;
    const said = specialEffect(state, m, hero, rng);
    return first ? [...said, `${m.def.name}의 수법을 알았다.`] : said;
}

/** `hero` 는 **맞은 사람**이다 — 협동에서 방장의 갑옷·금화·배낭이 대신 털리면 안 된다. */
function specialEffect(state: GameState, m: Monster, hero: Hero, rng: Rng): string[] {
    switch (m.def.ch) {
        case "A": {
            const armor = equippedArmor(hero);
            if (!armor) return ["아쿠에이터가 헛되이 녹이려 든다."];
            if (hasRing(hero, "maintain armor")) return ["갑옷 유지 반지가 부식을 막았다."];
            if ((armor.plusArmor ?? 0) <= 0) return ["갑옷을 녹이려 들지만 더 녹을 것이 없다."];
            armor.plusArmor = (armor.plusArmor ?? 0) - 1;
            return ["갑옷이 녹아내렸다!"];
        }
        case "W": {
            const drained = Math.min(hero.exp, rng.between(5, 20));
            hero.exp -= drained;
            return drained > 0 ? ["기운이 빠져나간다."] : ["망령이 스쳐 갔다."];
        }
        case "L": {
            const stolen = Math.min(hero.gold, rng.between(10, 60 + state.level.depth * 10));
            hero.gold -= stolen;
            m.hp = 0;
            return stolen > 0
                ? [`레프러콘이 금화 ${stolen}을(를) 채 갔다!`]
                : ["레프러콘이 빈손으로 달아났다."];
        }
        case "N": {
            const loot = hero.pack.filter((i) => i.id !== hero.weaponId && i.id !== hero.armorId);
            const taken = rng.pick(loot);
            m.hp = 0;
            if (!taken) return ["님프가 빈손으로 달아났다."];
            const n = taken.count > 1 ? Math.floor(taken.count / 2) : taken.count;
            const name = describe({ ...taken, count: n }, state.known, state.appearance);
            takeFromPack(hero, taken, n);
            const left = hero.pack.find((i) => i.id === taken.id)?.count ?? 0;
            return [`님프가 ${name}을(를) 채 갔다!${left > 0 ? ` (${left}개 남음)` : ""}`];
        }
        case "I": {
            if (resistsCold(hero)) return ["냉기가 닿았지만 저항했다."];
            const t = freeze(hero, rng.between(2, 4));
            if (t === null) return ["얼음괴물이 이미 얼어붙은 몸을 할퀸다."];
            hero.asleep = t;
            return ["몸이 얼어붙어 움직일 수 없다!"];
        }
        case "F": {
            const t = freeze(hero, 1);
            if (t === null) return ["덩굴이 이미 감긴 발목을 조인다."];
            hero.asleep = t;
            return ["덩굴이 발목을 감았다!"];
        }
        default:
            return [`${m.def.name}이(가) 달라붙는다.`];
    }
}
