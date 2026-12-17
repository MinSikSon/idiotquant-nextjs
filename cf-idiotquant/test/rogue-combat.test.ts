
import { test } from "node:test";
import assert from "node:assert/strict";

import { SILVER_BANE, heroAttack, monsterAttack, monsterDamBonus } from "@/lib/rogue/combat";
import { bestiaryRows, newGame, perform } from "@/lib/rogue/game";
import { ALL_DIRS, T, idx, inBounds, type GameState } from "@/lib/rogue/types";
import { attackRoll, damageRoll, hitDifficulty, luckOf, pierce, proficiency } from "@/lib/rogue/dnd";
import { defenseOf } from "@/lib/rogue/items";
import { makeItem } from "@/lib/rogue/items";
import { EXP_LEVELS, gainExp, heroDamTerms, heroDefense, heroHitTerms, hpGainPerLevel, makeHero } from "@/lib/rogue/hero";

const heroDefenseOf = (s: { heroes: Parameters<typeof heroDefense>[0][] }) => heroDefense(s.heroes[0]);

test("엑스칼리버는 원작 유물의 명중·피해 보너스를 적용한다", () => {
    const state = newGame(199);
    const hero = state.heroes[0];
    const sword = makeItem("weapon", "excalibur", state.nextItemId++, -1, -1);
    hero.pack.push(sword);
    hero.weaponId = sword.id;
    assert.ok(heroHitTerms(hero, sword).some((term) => term.why === "엑스칼리버" && term.n === 3));
    assert.ok(heroDamTerms(hero, sword).some((term) => term.why === "엑스칼리버" && term.n === 5));
});
import { Rng } from "@/lib/rogue/rng";
import { MONSTERS, spawnMonster } from "@/lib/rogue/monsters";
import { deserialize, serialize } from "@/lib/rogue/storage";

test("검은 푸딩은 철 근접 타격에만 분열하고 체력·경험치를 나눈다", () => {
    const setup = () => {
        const s = newGame(91);
        const hero = s.heroes[0];
        s.level.monsters = [];
        const x = hero.x + 1;
        const y = hero.y;
        s.level.tiles[idx(x, y)] = T.FLOOR;
        for (const { dx, dy } of ALL_DIRS) {
            if (inBounds(x + dx, y + dy)) s.level.tiles[idx(x + dx, y + dy)] = T.FLOOR;
        }
        const m = spawnMonster("p", x, y, new Rng(1));
        m.hp = m.maxHp = 100;
        s.level.monsters.push(m);
        return { s, hero, m };
    };

    {
        const { s, hero, m } = setup();
        const rng = new Rng(4);
        let dealt = 0;
        for (let i = 0; i < 20 && s.level.monsters.length === 1; i++) dealt += heroAttack(s, hero, m, rng).damage;
        assert.equal(s.level.monsters.length, 2, "철 무기로 맞혔는데 분열하지 않았다");
        const child = s.level.monsters.find((other) => other !== m)!;
        assert.ok(child.id !== m.id && child.def.ch === "p", "새 몸이 검은 푸딩으로 생성되지 않았다");
        assert.equal(m.hp + child.hp, 100 - dealt, "분열 중 체력이 늘거나 사라졌다");
        assert.ok(m.maxHp < 100 && child.maxHp < 100, "최대 체력이 절반으로 나뉘지 않았다");
        assert.equal((m.rewardExp ?? 0) + (child.rewardExp ?? 0), MONSTERS.p.exp, "분열로 경험치가 불어났다");
        assert.equal(child.splitNewborn, true, "새 몸이 즉시 공격할 수 있다");
        const restored = deserialize(serialize(s));
        assert.equal(restored?.level.monsters.length, 2, "저장 뒤 새 몸이 사라졌다");
        assert.equal(restored?.level.monsters.find((other) => other.id === child.id)?.rewardExp, child.rewardExp, "분열 경험치가 저장되지 않았다");
    }

    {
        const { s, hero, m } = setup();
        const sword = makeItem("weapon", "silver sword", 9001, -1, -1);
        hero.pack.push(sword);
        hero.weaponId = sword.id;
        let dealt = 0;
        for (let i = 0; i < 5; i++) dealt += heroAttack(s, hero, m, new Rng(i + 1)).damage;
        assert.ok(dealt > 0, "은 무기로 피해를 주지 못해 분열 조건을 검증하지 못했다");
        assert.equal(s.level.monsters.length, 1, "은 무기로 때렸는데 분열했다");
    }
    {
        const { s, hero, m } = setup();
        for (const { dx, dy } of ALL_DIRS) {
            if (inBounds(m.x + dx, m.y + dy) && !(m.x + dx === hero.x && m.y + dy === hero.y)) {
                s.level.tiles[idx(m.x + dx, m.y + dy)] = T.ROCK;
            }
        }
        let dealt = 0;
        for (let i = 0; i < 5; i++) dealt += heroAttack(s, hero, m, new Rng(i + 1)).damage;
        assert.ok(dealt > 0, "철 무기로 피해를 주지 못해 빈 칸 조건을 검증하지 못했다");
        assert.equal(s.level.monsters.length, 1, "옆 칸이 없는데 겹쳐서 분열했다");
    }
    {
        const { s, hero, m } = setup();
        m.hp = 1;
        for (let i = 0; i < 20 && m.hp > 0; i++) heroAttack(s, hero, m, new Rng(i + 1));
        assert.ok(m.hp <= 0, "마지막 공격이 맞지 않아 처치 조건을 검증하지 못했다");
        assert.equal(s.level.monsters.length, 1, "죽는 타격에도 분열했다");
    }
    {
        const { s, hero, m } = setup();
        m.cancelled = true;
        let dealt = 0;
        for (let i = 0; i < 5; i++) dealt += heroAttack(s, hero, m, new Rng(i + 1)).damage;
        assert.ok(dealt > 0, "피해를 주지 못해 무력화 조건을 검증하지 못했다");
        assert.equal(s.level.monsters.length, 1, "무력화된 푸딩이 분열했다");
    }
    {
        const { s, hero, m } = setup();
        m.def = MONSTERS.X;
        m.hp = m.maxHp = 100;
        for (let i = 0; i < 5; i++) heroAttack(s, hero, m, new Rng(i + 1));
        assert.equal(s.level.monsters.length, 1, "기존 제록에 분열이 남았다");
    }
});

test("피해 = 공격력 − 방어력, 0 밑은 0 — 방어력도 0 밑이 없다", () => {
    {
        assert.equal(pierce(14, 4), 10);
        assert.equal(pierce(3, 7), 0, "방어력이 크면 0 이어야 한다");
        assert.equal(pierce(7, 7), 0, "같으면 0");
        assert.equal(pierce(5, 0), 5, "맨몸은 깎을 것이 없다");
        let last = 99;
        for (let d = 0; d <= 12; d++) {
            const got = pierce(10, d);
            assert.ok(got <= last, `방어력 ${d} 에서 피해가 늘었다`);
            last = got;
        }
    }

    {
        assert.equal(defenseOf(10), 0, "맨몸은 0");
        assert.equal(defenseOf(3), 7, "판금");
        assert.equal(defenseOf(-1), 11, "용");
        assert.equal(defenseOf(12), 0, "등급이 10 을 넘어도 0 에서 멈춘다");
        assert.ok(defenseOf(8 - 1) > defenseOf(8), "+1 갑옷의 방어력이 안 올랐다");
    }
});

test("D&D식 명중 굴림은 고정 난이도를 넘는다", () => {
    {
        const rng = new Rng(7);
        const seen = new Set<number>();
        for (let i = 0; i < 5000; i++) seen.add(attackRoll(0, 11, rng).roll);
        assert.equal(Math.min(...seen), 1);
        assert.equal(Math.max(...seen), 20);
        assert.equal(seen.size, 20);
    }

    {
        const rng = new Rng(77);
        const difficulty = hitDifficulty(4);
        const a = attackRoll(3, difficulty, rng);
        assert.equal(a.total, a.roll + 3);
        assert.equal(a.rolls.length, 1, "때리는 쪽은 한 번만 굴린다");
        if (!a.crit && !a.fumble) assert.equal(a.hit, a.total >= difficulty);
        assert.equal(hitDifficulty(0), 11);
        assert.equal(hitDifficulty(4), 15);
    }
});

test("최종값 20 대성공·자연 1, 치명타 두 번, 유리·불리", () => {
    {
        const rng = new Rng(9);
        let crits = 0;
        let fumbles = 0;
        for (let i = 0; i < 20000; i++) {
            const hi = attackRoll(0, 99, rng);
            if (hi.roll === 20) { crits++; assert.ok(hi.hit && hi.crit, "자연 20 이 안 맞았다"); }
            const lo = attackRoll(99, 1, rng);
            if (lo.roll === 1) { fumbles++; assert.ok(!lo.hit && lo.fumble, "자연 1 이 맞았다"); }
        }
        assert.ok(crits > 500 && fumbles > 500, `20 이 ${crits} 번, 1 이 ${fumbles} 번`);
        const boosted = attackRoll(10, 99, { rnd: () => 9 } as never);
        assert.ok(boosted.hit && boosted.crit && boosted.total === 20, "보정을 합친 20이 대성공이 아니다");
        const naturalOne = attackRoll(99, 1, { rnd: () => 0 } as never);
        assert.ok(!naturalOne.hit && naturalOne.fumble, "자연 1이 보정으로 대성공이 됐다");
    }

    {
        const rng = new Rng(11);
        for (let i = 0; i < 200; i++) {
            const d = damageRoll("2d4", 3, true, rng);
            assert.equal(d.rolled.length, 2, "주사위를 두 번 안 굴렸다");
            assert.equal(d.total, d.rolled[0] + d.rolled[1] + 3, "보정까지 두 배가 됐다");
        }
        const plain = damageRoll("2d4", 3, false, new Rng(11));
        assert.equal(plain.rolled.length, 1);
    }

    {
        const rng = new Rng(31);
        for (let i = 0; i < 500; i++) {
            const up = attackRoll(0, 11, rng, "advantage");
            assert.equal(up.rolls.length, 2);
            assert.equal(up.roll, Math.max(...up.rolls));
            const down = attackRoll(0, 11, rng, "disadvantage");
            assert.equal(down.roll, Math.min(...down.rolls));
        }
        assert.equal(luckOf([true], [true]), "normal", "유리와 불리가 안 지워졌다");
        assert.equal(luckOf([true], [false]), "advantage");
        assert.equal(luckOf([false], [true]), "disadvantage");
        assert.equal(luckOf([], []), "normal");
    }
});

test("몬스터의 공격력에도 보정이 붙는다 — 안 붙으면 갑옷이 한쪽만 살린다", () => {
    const of = (ch: string) => monsterDamBonus({ def: MONSTERS[ch] } as never);
    assert.ok(of("E") > 0, "레벨 1 짜리에게 보정이 하나도 없다");
    assert.ok(of("E") < of("T") && of("T") < of("D"), "레벨을 따라 안 오른다");
});

test("체력은 굴리지 않는다 — 종마다도, 레벨업도 고정", () => {
    {
        for (const ch of Object.keys(MONSTERS)) {
            const seen = new Set<number>();
            for (let i = 0; i < 50; i++) {
                const m = spawnMonster(ch, 1, 1, new Rng(i * 7 + 1));
                seen.add(m.hp);
                assert.equal(m.hp, m.maxHp);
            }
            assert.equal(seen.size, 1, `${ch} 의 체력이 ${[...seen].join(", ")} 로 갈린다`);
            assert.equal([...seen][0], MONSTERS[ch].hp);
        }
    }

    {
        assert.ok(MONSTERS.E.hp < MONSTERS.T.hp, "에뮤가 트롤보다 질기다");
        assert.ok(MONSTERS.T.hp < MONSTERS.D.hp, "트롤이 용보다 질기다");
        for (const ch of Object.keys(MONSTERS)) {
            assert.ok(Number.isInteger(MONSTERS[ch].hp), `${ch} 의 체력이 정수가 아니다`);
            assert.ok(MONSTERS[ch].hp > 0, `${ch} 의 체력이 0 이하다`);
        }
    }

    {
        const rng = new Rng(5);
        const hero = makeHero(rng, (() => { let n = 100; return () => n++; })());
        const before = hero.maxHp;
        gainExp(hero, EXP_LEVELS[0], rng);
        assert.equal(hero.maxHp, before + hpGainPerLevel(hero));
        const other = makeHero(new Rng(999), (() => { let n = 200; return () => n++; })());
        gainExp(other, EXP_LEVELS[0], new Rng(1));
        assert.equal(other.maxHp, hero.maxHp);
    }
});


function duel(seed: number, ch: string, hp = 99999) {
    const s = newGame(seed);
    s.heroes[0].hp = s.heroes[0].maxHp = 99999;
    const x = s.heroes[0].x + 1;
    const y = s.heroes[0].y;
    s.level.tiles[idx(x, y)] = 1;
    s.level.monsters = [];
    const m = spawnMonster(ch, x, y, new Rng(7));
    m.hp = m.maxHp = hp;
    m.awake = true;
    s.level.monsters.push(m);
    return { s, m };
}

test("갑옷이 두꺼우면 0, 맨몸이면 그대로 들어온다", () => {
    {
        const { s, m } = duel(800, "I");
        const plate = makeItem("armor", "plate mail", 900, -1, -1);
        plate.plusArmor = 2;
        s.heroes[0].pack.push(plate);
        s.heroes[0].armorId = plate.id;

        const rng = new Rng(5);
        let blocked = 0;
        let hurt = 0;
        for (let i = 0; i < 300; i++) {
            const before = s.heroes[0].hp;
            const r = monsterAttack(s, m, s.heroes[0], rng);
            if (!r.hit) continue;
            if (s.heroes[0].hp === before) blocked++;
            else hurt++;
        }
        assert.ok(blocked > 0, "판금을 입고 얼음괴물에게 삼백 번 맞았는데 한 번도 안 튕겼다");
        assert.equal(hurt, 0, `1d2 짜리가 방어력 9 를 뚫었다(${hurt}번)`);
    }

    {
        const { s, m } = duel(801, "H");
        s.heroes[0].armorId = null;
        assert.equal(heroDefenseOf(s), 0, "맨몸인데 방어력이 있다");
        const rng = new Rng(6);
        let hurt = 0;
        for (let i = 0; i < 200; i++) {
            const before = s.heroes[0].hp;
            monsterAttack(s, m, s.heroes[0], rng);
            if (s.heroes[0].hp < before) hurt++;
        }
        assert.ok(hurt > 20, `맨몸으로 이백 번 맞았는데 ${hurt} 번만 아팠다`);
    }
});

test("대마다 깎인다 · 못 뚫으면 영영 못 죽인다", () => {
    {
        const { s, m } = duel(802, "T");
        s.bestiary.T = 1;
        const chain = makeItem("armor", "chain mail", 901, -1, -1);
        s.heroes[0].pack.push(chain);
        s.heroes[0].armorId = chain.id;
        const guard = heroDefenseOf(s);
        assert.ok(guard > 0);

        const rng = new Rng(7);
        let checked = 0;
        for (let i = 0; i < 300; i++) {
            const before = s.heroes[0].hp;
            const r = monsterAttack(s, m, s.heroes[0], rng);
            const line = r.messages.find((l) => l.startsWith("· 공격력 "));
            if (!line) continue;

            const blows = [...line.matchAll(/([\d, ]+)\([^)]*굴림\)(?:=\d+\(주사위 합\))?(?:\+(\d+)\(공격 보정\))?−(\d+)\(방어력\)=(\d+)\(피해\)/g)];
            assert.ok(blows.length > 0, `깎는 자리가 없다: ${line}`);
            for (const [, rolled, add, cut, got] of blows) {
                const raw = rolled.split(",").reduce((n, x) => n + Number(x.trim()), 0);
                assert.equal(Number(cut), guard, `방어력이 다르게 적혔다: ${line}`);
                assert.equal(Number(add ?? 0), monsterDamBonus(m), `공격력 보정이 다르게 적혔다: ${line}`);
                assert.equal(
                    Number(got),
                    Math.max(0, raw + Number(add ?? 0) - Number(cut)),
                    `줄에 적힌 숫자끼리 안 맞는다: ${line}`,
                );
                assert.equal(
                    Number(got),
                    Math.max(0, raw + monsterDamBonus(m) - guard),
                    `한 대의 셈이 안 맞는다: ${line}`,
                );
            }
            const lost = before - s.heroes[0].hp;
            assert.equal(blows.reduce((n, b) => n + Number(b[4]), 0), lost, `줄의 합과 깎인 체력이 다르다: ${line}`);
            checked++;
        }
        assert.ok(checked > 20, `잰 판이 ${checked} 번뿐이라 못 잰다`);
    }

    {
        const { s, m } = duel(803, "D", 9999);
        const knife = makeItem("weapon", "dagger", 902, -1, -1);
        s.heroes[0].pack.push(knife);
        s.heroes[0].weaponId = knife.id;
        s.heroes[0].str = 3;
        const rng = new Rng(8);
        const before = m.hp;
        for (let i = 0; i < 300; i++) heroAttack(s, s.heroes[0], m, rng);
        assert.equal(m.hp, before, "1d6−4 짜리가 방어력 11 을 뚫었다");
    }
});

test("은에 약한 종은 은 무기에 더 다친다 — 은이 아니거나 약하지 않으면 그대로", () => {
    const SILVER_LINE = "살을 태운다";
    const swings = (seed: number, ch: string, type: string, strip = false) => {
        const { s, m } = duel(seed, ch);
        if (strip) m.def = { ...m.def, traits: m.def.traits?.filter((t) => t !== "S") };
        s.bestiary[ch] = 1;
        const blade = makeItem("weapon", type, 950, -1, -1);
        blade.plusHit = 20;
        s.heroes[0].pack.push(blade);
        s.heroes[0].weaponId = blade.id;
        const rng = new Rng(seed);
        let hits = 0;
        let seared = 0;
        let dealt = 0;
        const lines: string[] = [];
        for (let i = 0; i < 300; i++) {
            const r = heroAttack(s, s.heroes[0], m, rng);
            if (!r.hit) continue;
            hits++;
            dealt += r.damage;
            if (r.messages.some((l) => l.includes(SILVER_LINE))) seared++;
            lines.push(...r.messages);
        }
        return { hits, seared, dealt, lines };
    };

    {
        const weak = Object.values(MONSTERS).filter((d) => d.traits?.includes("S")).map((d) => d.ch).sort();
        assert.deepEqual(weak, ["P", "V", "W", "Z"], `은에 약한 종이 다르다: ${weak.join("")}`);
        assert.ok(bestiaryRows({ V: 1 })[0].traits.includes("S"), "잡아 본 뱀파이어의 도감에 S 가 안 뜬다");
    }

    const silver = swings(1200, "V", "silver sword");
    assert.ok(silver.hits > 100, `잰 판이 ${silver.hits} 번뿐이다`);
    assert.equal(silver.seared, silver.hits, `맞힌 ${silver.hits} 번 중 ${silver.seared} 번만 은이 태웠다`);
    assert.ok(
        silver.lines.some((l) => l.includes(`은 ${SILVER_BANE}`)),
        "피해 줄에 은 항이 안 적혔다 — 더 들어간 까닭이 판 어디에도 안 남는다",
    );

    const iron = swings(1200, "V", "long sword");
    assert.equal(iron.seared, 0, "쇠 장검이 뱀파이어를 태웠다");
    assert.equal(swings(1201, "T", "silver sword").seared, 0, "은에 약하지 않은 트롤이 탔다");

    {
        const plain = swings(1200, "V", "silver sword", true);
        assert.equal(plain.seared, 0, "은에 약하지 않게 한 뱀파이어가 탔다");
        const per = (r: { dealt: number; hits: number }) => r.dealt / r.hits;
        const gap = per(silver) - per(plain);
        assert.ok(gap > 8 && gap < 14, `은 한 항의 한 대 차이가 ${gap.toFixed(1)} 이다 — 1d20 한 항이 아니다`);
    }

    {
        const { s } = duel(1202, "W");
        const arrows = makeItem("weapon", "silver arrow", 951, -1, -1, 40);
        arrows.plusHit = 20;
        arrows.letter = "z";
        s.heroes[0].pack.push(arrows);
        let cur: GameState = s;
        let seared = false;
        for (let i = 0; i < 20 && !seared; i++) {
            cur = perform(cur, { t: "throw", letter: "z", dx: 1, dy: 0 });
            seared = cur.messages.some((l) => l.includes(`망령의 ${SILVER_LINE}`));
        }
        assert.ok(seared, "은화살을 스무 번 던졌는데 망령이 한 번도 안 탔다");
    }
});
