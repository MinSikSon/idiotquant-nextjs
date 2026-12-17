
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

export function withDamage(line: string, n: number): string {
    return n > 0 ? `${line} 피해 ${n}` : line;
}

export interface Term {
    n: number;
    why: string;
    showZero?: boolean;
    rolled?: number[];
}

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
    const tail = dealt === 0 ? `=${dealt}(피해 · 튕겨 나갔다)` : `=${dealt}(피해)`;
    return `${DETAIL}피해 굴림${hand ? ` (${hand})` : ""}: ${eyes}\n  ${sum}${add}${bonus !== 0 ? `=${power}(공격력)` : ""}${cut}${tail}`;
}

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

function freeze(hero: Hero, turns: number): number | null {
    return hero.asleep > 0 ? null : turns;
}

function special(state: GameState, m: Monster, hero: Hero, rng: Rng): string[] {
    if (m.cancelled) return [`${m.def.name}이(가) 헛되이 달려든다.`];
    const first = (state.specials[m.def.ch] = (state.specials[m.def.ch] ?? 0) + 1) === 1;
    const said = specialEffect(state, m, hero, rng);
    return first ? [...said, `${m.def.name}의 수법을 알았다.`] : said;
}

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
