
import { test } from "node:test";
import assert from "node:assert/strict";

import { DETAIL, attackLine, damageLine, heroAttack, isDetail, monsterAttack, monsterDamageLine, multiAttackLine, outcomeOf, withDamage } from "@/lib/rogue/combat";
import { damageRoll } from "@/lib/rogue/dnd";
import { newGame } from "@/lib/rogue/game";
import { heroAttackText, heroHitBonus } from "@/lib/rogue/hero";
import { makeItem } from "@/lib/rogue/items";
import { MONSTERS, spawnMonster } from "@/lib/rogue/monsters";
import { Rng } from "@/lib/rogue/rng";
import { idx, type GameState } from "@/lib/rogue/types";

function theirHalf(line: string, iAttacked: boolean): string {
    const [mine, theirs] = line.split("  vs  ");
    return iAttacked ? (theirs ?? "") : (mine ?? "");
}

const BREAKDOWN = { mine: /[+−]\d+\(숙련\)/, theirs: /[+−]\d+\(공격\)/ };

function placeNextTo(s: GameState, ch: string, hp = 1) {
    const x = s.heroes[0].x + 1;
    const y = s.heroes[0].y;
    s.level.tiles[idx(x, y)] = 1;
    s.level.monsters = s.level.monsters.filter((m) => !(m.x === x && m.y === y));
    const m = spawnMonster(ch, x, y, new Rng(7));
    m.hp = hp;
    m.maxHp = Math.max(hp, m.maxHp);
    s.level.monsters.push(m);
    return m;
}

function fake(
    roll: number,
    bonus: number,
    luck: "normal" | "advantage" | "disadvantage" = "normal",
    second?: number,
) {
    const rolls = second === undefined ? [roll] : [roll, second];
    const total = roll + bonus;
    return {
        hit: roll === 20 || (roll !== 1 && total >= 15),
        rolls, roll, total,
        crit: roll === 20, fumble: roll === 1, luck,
    };
}

test("명중 줄은 내 d20과 보정 결과를 적는다 — 치명타·여러 대까지", () => {
    {
        assert.equal(
            attackLine("나", fake(13, 7), [{ n: 2, why: "숙련" }, { n: 3, why: "힘" }, { n: 2, why: "무기" }]),
            "· 명중 굴림: 나 13(d20 굴림)\n  13+2(숙련)+3(힘)+2(무기)=20(명중)",
        );
        assert.equal(
            attackLine("나", fake(13, 7), [{ n: 7, why: "숙련" }]),
            "· 명중 굴림: 나 13(d20 굴림)\n  13+7(숙련)=20(명중)",
        );
        assert.equal(
            attackLine("나", fake(4, 0), [{ n: 0, why: "무기" }]),
            "· 명중 굴림: 나 4(d20 굴림)\n  4(실패)",
        );
        assert.equal(
            attackLine("나", fake(14, 2, "advantage", 6), [{ n: 2, why: "숙련" }]),
            "· 명중 굴림: 나 14, 6(d20 유리 → 14 채택)\n  14+2(숙련)=16(명중)",
        );
    }

    {
        assert.equal(attackLine("미발견", fake(13, 7), null), "· 명중 굴림: 미발견 13(d20 굴림)\n  13+???(공격 보정)=???(합계)(명중)");
        const multi = multiAttackLine("미발견", [fake(13, 7), fake(4, 7)], null);
        assert.match(multi, /13\+\?\?\?/, "미발견 종의 명중 보정 자리도 없어졌다");
        assert.doesNotMatch(multi, /\+7|=20/, "미발견 종의 보정 또는 합계가 샜다");
    }

    {
        const s = newGame(603);
        const m = placeNextTo(s, "O", 999999);
        s.heroes[0].hp = s.heroes[0].maxHp = 999999;
        const rng = new Rng(8);
        let outgoing = false;
        let incoming = false;
        for (let i = 0; i < 100 && (!outgoing || !incoming); i++) {
            const mine = heroAttack(s, s.heroes[0], m, rng);
            if (mine.hit) {
                const line = mine.messages.find((line) => line.startsWith("· 피해 굴림"));
                assert.ok(line?.includes("???(방어력)"), "미발견 적을 때린 피해 기록이 생략됐다");
                assert.doesNotMatch(line!, /\d+\(공격력\)|−\d+\(방어력\)/, "미발견 적의 방어력을 역산할 수 있다");
                outgoing = true;
            }
            const theirs = monsterAttack(s, m, s.heroes[0], rng);
            const hitLine = theirs.messages.find((line) => line.startsWith("· 명중 굴림"));
            assert.ok(hitLine?.includes("???(공격 보정)"), "미발견 적의 명중 보정 자리가 없어졌다");
            const line = theirs.messages.find((line) => line.startsWith("· 피해 굴림"));
            if (line) {
                assert.match(line, /\?\?\?\(주사위 굴림\)/, "미발견 적의 주사위가 샜다");
                incoming = true;
            }
        }
        assert.ok(outgoing && incoming, "양쪽의 실제 피해 기록을 검증하지 못했다");
    }

    {
        assert.equal(outcomeOf(fake(20, 0)), "치명타!");
        assert.equal(outcomeOf(fake(1, 50)), "대실패");
        assert.equal(outcomeOf(fake(15, 3)), "맞았다");
        assert.equal(outcomeOf(fake(5, 0)), "빗나갔다");
    }

    {
        assert.equal(
            multiAttackLine("트롤", [fake(4, 5), fake(20, 5), fake(11, 5)], [{ n: 5, why: "공격" }]),
            "· 명중 굴림: 트롤 4, 20!, 11(d20 굴림)\n  4+5(공격)=9(실패) · 20+5(공격)=25(대성공) · 11+5(공격)=16(명중)",
        );
    }
});


test("공격력 줄은 방어력을 빼는 것까지 적고, 치명타는 쉼표로 가른다", () => {
    {
        assert.equal(damageLine("1d8", [5], [], 5, 0, 5), "· 피해 굴림: 5(1d8 굴림)\n  5=5(피해)");
        assert.equal(
            damageLine("2d4", [5], [{ n: 3, why: "힘" }, { n: 2, why: "무기" }], 10, 4, 6),
            "· 피해 굴림: 5(2d4 굴림)\n  5+3(힘)+2(무기)=10(공격력)−4(방어력)=6(피해)",
        );
        assert.equal(
            damageLine("2d4", [5, 7], [{ n: 3, why: "힘" }], 15, 2, 13),
            "· 피해 굴림: 5, 7(2d4 두 번 굴림)=12(주사위 합)\n  12+3(힘)=15(공격력)−2(방어력)=13(피해)",
        );
        assert.equal(
            damageLine("1d10", [3, 6], [{ n: 11, why: "사이하의 활 1d6", rolled: [5, 6] }, { n: 6, why: "활 enchant" }], 26, 0, 26),
            "· 피해 굴림: 3, 6(1d10 두 번 굴림)=9(주사위 합)\n  9+11(사이하의 활 1d6 두 번 굴림: 5, 6)+6(활 enchant)=26(공격력)=26(피해)",
        );
        assert.equal(
            damageLine("1d6", [3], [], 3, 7, 0),
            "· 피해 굴림: 3(1d6 굴림)\n  3−7(방어력)=0(피해 · 튕겨 나갔다)",
        );
        assert.equal(damageLine(null, [], [], 0, 0, 7), "· 피해 굴림: ???(주사위 굴림)\n  ???(공격력)−???(방어력)=7(피해)");
    }

    {
        assert.equal(
            monsterDamageLine(
                [
                    { dice: "1d8", rolled: [6], dealt: 3 },
                    { dice: "2d6", rolled: [9], dealt: 6 },
                ],
                0,
                3,
                9,
            ),
            "· 공격력 6(1d8 굴림)−3(방어력)=3(피해) · 9(2d6 굴림)−3(방어력)=6(피해)  = 9(총 피해)",
        );
        assert.equal(monsterDamageLine([], 6, 3, 7), "· 피해 굴림: ???(주사위 굴림)\n  ???+???(공격 보정)−3(방어력)=7(총 피해)");
    }

    {
        for (const [dice, lo, hi] of [["2d4", 2, 8], ["3d4", 3, 12], ["1d8", 1, 8]] as const) {
            const rng = new Rng(2024);
            for (let i = 0; i < 200; i++) {
                const d = damageRoll(dice, 0, true, rng);
                const line = damageLine(dice, d.rolled, [], d.total, 0, d.total);

                const shown = line.match(/피해 굴림: ([\d, ]+)\([^)]*굴림\)=/);
                assert.ok(shown, `치명타 줄 모양이 아니다: ${line}`);
                assert.doesNotMatch(shown[1], /\+/, `굴림을 + 로 이었다: ${line}`);

                const parts = shown[1].split(",").map((x) => Number(x.trim()));
                assert.equal(parts.length, 2, `치명타인데 굴림이 둘이 아니다: ${line}`);
                for (const n of parts) {
                    assert.ok(n >= lo && n <= hi, `${dice} 에 ${n} 이 나올 수 없다: ${line}`);
                }
                assert.equal(parts[0] + parts[1], d.total, `적힌 합이 실제와 다르다: ${line}`);
            }
        }
    }
});

test("명중 줄은 상대의 숨은 수비 수치를 드러내지 않는다", () => {
    for (const ch of Object.keys(MONSTERS)) {
        const s = newGame(500);
        s.heroes[0].hp = s.heroes[0].maxHp = 99999;
        const m = placeNextTo(s, ch, 99999);
        const rng = new Rng(3);
        for (let i = 0; i < 20; i++) {
            m.hp = 99999;
            for (const line of heroAttack(s, s.heroes[0], m, rng).messages.filter(isDetail)) {
                if (!line.startsWith(`${DETAIL}명중 굴림:`)) continue;
                assert.doesNotMatch(line, /vs|회피|명중 난이도/, `${ch}의 수비 내역이 샜다: ${line}`);
            }
        }
    }
});

test("굴림 줄이 결과 줄보다 먼저 온다 — 띠의 마지막 줄이 결과여야 한다", () => {
    const s = newGame(403);
    s.heroes[0].hp = s.heroes[0].maxHp = 99999;
    const m = placeNextTo(s, "S", 99999);
    const rng = new Rng(11);
    for (let i = 0; i < 30; i++) {
        m.hp = 99999;
        const mine = heroAttack(s, s.heroes[0], m, rng).messages;
        assert.ok(mine.length >= 2, `결과 줄이 없다: ${JSON.stringify(mine)}`);
        assert.ok(mine.some((line) => /^· 명중 굴림: 나 \d+\(d20 /.test(line)));
        assert.doesNotMatch(mine[mine.length - 1], /^· /);

        const theirs = monsterAttack(s, m, s.heroes[0], rng).messages;
        assert.ok(theirs.length >= 2, `결과 줄이 없다: ${JSON.stringify(theirs)}`);
        assert.ok(theirs.some((line) => /^· 명중 굴림: .*\d+\(d20 /.test(line)));
        assert.doesNotMatch(theirs[theirs.length - 1], /^· /);
    }
});


test("띠에 남는 줄에도 피해 숫자가 있다 — 0 이면 안 적는다", () => {
    {
        const s = newGame(404);
        s.heroes[0].hp = s.heroes[0].maxHp = 99999;
        const m = placeNextTo(s, "T", 99999);
        const rng = new Rng(12);
        let mineSeen = 0;
        let theirsSeen = 0;

        for (let i = 0; i < 60; i++) {
            m.hp = 99999;
            for (const [msgs, got] of [
                [heroAttack(s, s.heroes[0], m, rng), "mine"] as const,
                [monsterAttack(s, m, s.heroes[0], rng), "theirs"] as const,
            ]) {
                if (msgs.damage <= 0) continue;
                const strip = msgs.messages.filter((l) => !isDetail(l));
                assert.ok(strip.length > 0, "띠에 남는 줄이 없다");
                const last = strip[strip.length - 1];
                assert.ok(
                    last.includes(`피해 ${msgs.damage}`),
                    `띠 줄에 피해가 없다(${got}): ${last}`,
                );
                if (got === "mine") mineSeen++;
                else theirsSeen++;
            }
        }
        assert.ok(mineSeen > 0, "내가 때려서 피해를 준 판이 한 번도 없다");
        assert.ok(theirsSeen > 0, "상대가 때려서 피해를 준 판이 한 번도 없다");
    }

    {
        assert.equal(withDamage("트롤에게 맞았다.", 0), "트롤에게 맞았다.");
        assert.equal(withDamage("트롤에게 맞았다.", 3), "트롤에게 맞았다. 피해 3");

        const s = newGame(405);
        s.heroes[0].hp = s.heroes[0].maxHp = 99999;
        s.heroes[0].str = 3;
        const dart = makeItem("weapon", "dart", 980, -1, -1, 1);
        dart.letter = "z";
        s.heroes[0].pack.push(dart);
        s.heroes[0].weaponId = dart.id;
        const m = placeNextTo(s, "B", 99999);
        const rng = new Rng(13);
        let zero = 0;
        for (let i = 0; i < 200; i++) {
            m.hp = 99999;
            const r = heroAttack(s, s.heroes[0], m, rng);
            if (!r.hit || r.damage !== 0) continue;
            zero++;
            for (const line of r.messages.filter((l) => !isDetail(l))) {
                assert.doesNotMatch(line, /피해 0\b/, line);
            }
        }
        assert.ok(zero > 0, "이백 번을 쳐도 0 짜리 한 방이 안 나왔다 — 이 규칙이 안 걸린다");
    }
});

test("화면에 적는 「공격」과 실제로 들어가는 피해가 같은 식이다", () => {
    {
        const s = newGame(600);
        const w = makeItem("weapon", "two-handed sword", 980, -1, -1);
        w.letter = "z";
        w.plusDam = 2;
        s.heroes[0].pack.push(w);
        s.heroes[0].weaponId = w.id;
        s.heroes[0].str = 16;

        assert.equal(heroAttackText(s.heroes[0], {}), "4d4+1");
        assert.equal(heroAttackText(s.heroes[0], { "weapon:two-handed sword": true }), "4d4+3");

        const bare = newGame(601);
        bare.heroes[0].weaponId = null;
        bare.heroes[0].str = 10;
        assert.equal(heroAttackText(bare.heroes[0], {}), "1d2");
    }

    {
        const s = newGame(602);
        const w = makeItem("weapon", "long sword", 981, -1, -1);
        w.letter = "z";
        w.plusDam = 2;
        s.heroes[0].pack.push(w);
        s.heroes[0].weaponId = w.id;
        s.heroes[0].str = 18;
        s.known["weapon:long sword"] = true;
        s.bestiary.S = 1;

        const m = placeNextTo(s, "S", 999999);
        const rng = new Rng(4);
        const shown = heroAttackText(s.heroes[0], s.known);
        const [dice, plus] = shown.split(/(?=[+-])/);
        let seen = 0;
        let crits = 0;
        for (let i = 0; i < 200; i++) {
            const line = heroAttack(s, s.heroes[0], m, rng).messages.find((l) => l.startsWith("· 피해 굴림:"));
            if (!line) continue;
            seen++;
            assert.ok(line.includes(`(${dice} 굴림)`) || line.includes(`(${dice} 두 번 굴림)`), `${line} 가 ${dice} 로 안 굴렀다`);

            const crit = line.includes("(주사위 합)");
            if (crit) crits++;
            const rolledSum = crit
                ? Number(line.match(/=(\d+)\(주사위 합\)/)![1])
                : Number(line.match(/피해 굴림: (-?\d+)\(/)![1]);
            const power = Number(line.match(/=(-?\d+)\(공격력\)/)?.[1] ?? rolledSum);
            assert.equal(power - rolledSum, Number(plus), `${line} 의 보정이 화면의 ${plus} 와 다르다`);
        }
        assert.ok(seen > 20, `맞은 횟수가 ${seen} 뿐이라 못 잰다`);
        assert.ok(crits > 0, "이백 번을 때렸는데 치명타가 한 번도 안 났다");
    }
});

test("무기 강화는 enchant로 표시하고, 상태 줄에서는 값으로 가린다", () => {
    {
        const s = newGame(701);
        const w = makeItem("weapon", "silver sword", 990, -1, -1);
        w.letter = "z";
        w.plusHit = 2;
        w.plusDam = 2;
        s.heroes[0].pack.push(w);
        s.heroes[0].weaponId = w.id;
        s.known["weapon:silver sword"] = true;
        s.heroes[0].hp = s.heroes[0].maxHp = 99999;
        s.bestiary.S = 1;

        const m = placeNextTo(s, "S", 99999);
        const rng = new Rng(3);
        let sawHit = false;
        let sawDam = false;
        for (let i = 0; i < 40 && !(sawHit && sawDam); i++) {
            m.hp = 99999;
            for (const line of heroAttack(s, s.heroes[0], m, rng).messages) {
                if (line.startsWith(`${DETAIL}명중`) && line.includes("+2(enchant)")) sawHit = true;
                if (line.startsWith(`${DETAIL}피해 굴림`) && line.includes("+2(enchant)")) sawDam = true;
                assert.ok(!line.includes("+2(무기)"), `아직 「무기」라고 적는다: ${line}`);
            }
        }
        assert.ok(sawHit, "명중 줄에 무기 이름이 안 적혔다");
        assert.ok(sawDam, "피해 줄에 무기 이름이 안 적혔다");
    }

    {
        const s = newGame(702);
        const w = makeItem("weapon", "knight sword", 991, -1, -1);
        w.letter = "z";
        w.plusHit = 3;
        w.plusDam = 3;
        s.heroes[0].pack.push(w);
        s.heroes[0].weaponId = w.id;
        s.heroes[0].str = 16;

        assert.equal(heroHitBonus(s.heroes[0], {}), 3, "모르는 무기의 손질이 상태 줄에 샜다");
        assert.equal(heroHitBonus(s.heroes[0], { "weapon:knight sword": true }), 6);
    }

    {
        assert.equal(
            monsterDamageLine([{ dice: "1d8", rolled: [5, 6], dealt: 8 }], 0, 3, 8),
            "· 공격력 5, 6(1d8 두 번 굴림)=11(주사위 합)−3(방어력)=8(피해)  = 8(총 피해)",
        );
        assert.equal(
            monsterDamageLine(
                [
                    { dice: "1d8", rolled: [7], dealt: 4 },
                    { dice: "1d8", rolled: [5, 6], dealt: 8 },
                    { dice: "2d6", rolled: [8], dealt: 5 },
                ],
                0,
                3,
                17,
            ),
            "· 공격력 7(1d8 굴림)−3(방어력)=4(피해) · 5, 6(1d8 두 번 굴림)=11(주사위 합)−3(방어력)=8(피해) · 8(2d6 굴림)−3(방어력)=5(피해)  = 17(총 피해)",
        );
        assert.equal(
            monsterDamageLine([{ dice: "1d8", rolled: [5], dealt: 5 }], 0, 0, 5),
            "· 공격력 5(1d8 굴림)=5(피해)  = 5(총 피해)",
        );
        assert.equal(monsterDamageLine([], 6, 3, 7), "· 피해 굴림: ???(주사위 굴림)\n  ???+???(공격 보정)−3(방어력)=7(총 피해)");
    }
});

test("굴림 줄은 값(설명)으로 적고 표지는 두 칸으로 가른다", () => {
    const line = attackLine(
        "나",
        { roll: 13, rolls: [13], total: 20, hit: true, luck: "normal" } as never,
        [
            { n: 2, why: "숙련" },
            { n: 3, why: "힘" },
            { n: 2, why: "진은검" },
        ],
    );

    assert.ok(line.includes("+2(숙련)"), `값의 설명이 없다: ${line}`);
    assert.ok(line.includes("13(d20 굴림)"), `주사위 굴림이 불분명하다: ${line}`);

    assert.ok(line.includes("\n  13"), `산식이 다음 줄에 들여써지지 않았다: ${line}`);
    assert.ok(/[^ ]=\d/.test(line), `항 안의 등호에 공백이 남았다: ${line}`);

    assert.match(line, /^· 명중 굴림:/, `명중 굴림 제목이 없다: ${line}`);

    const dam = damageLine("2d4", [5], [{ n: 3, why: "힘" }, { n: 2, why: "무기" }], 10, 4, 6);
    assert.equal(dam, "· 피해 굴림: 5(2d4 굴림)\n  5+3(힘)+2(무기)=10(공격력)−4(방어력)=6(피해)");
});
