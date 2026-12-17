
import { test } from "node:test";
import assert from "node:assert/strict";

import { newGame, perform } from "@/lib/rogue/game";
import { addToPack, equippedArmor, equippedWeapon } from "@/lib/rogue/hero";
import { ENCHANT_MAX, WEAPONS, canHoldEnchant, enchantOdds, enchantOf, enchantSafeMax, makeItem, meltYield } from "@/lib/rogue/items";
import { deserialize, serialize } from "@/lib/rogue/storage";
import { isDetail } from "@/lib/rogue/combat";
import type { GameState, Item } from "@/lib/rogue/types";

function setup(seed: number, kind: "weapon" | "armor", type: string, plus: number, blessed = false) {
    const s = newGame(seed);
    const it = makeItem(kind, type, 900, -1, -1);
    if (kind === "armor") it.plusArmor = plus;
    else {
        it.plusHit = plus;
        it.plusDam = plus;
    }
    addToPack(s.heroes[0], it);
    const scrollType = blessed ? "blessed enchant" : kind === "armor" ? "enchant armor" : "enchant weapon";
    const scroll = makeItem("scroll", scrollType, 901, -1, -1);
    addToPack(s.heroes[0], scroll);
    s.known[`scroll:${scroll.type}`] = true;
    return { s, it, scroll };
}

const SAFE = [
    ["weapon", "long sword", 3],
    ["armor", "plate mail", 3],
] as const;

test("무기와 방어구는 +3까지 안전하고 이후 정규분포로 확률이 낮아진다", () => {
    {
        for (const [kind, , safe] of SAFE) {
            assert.equal(enchantSafeMax(kind), safe, `${kind} 의 천장이 표와 다르다`);
            for (let n = 0; n < safe; n++) {
                assert.equal(enchantOdds(n, kind), 1, `${kind} +${n} 이 안전하지 않다`);
            }
            assert.ok(enchantOdds(safe, kind) < 1, `${kind} 는 +${safe} 위도 안전하다 — 도박이 없다`);
            for (let n = 1; n <= ENCHANT_MAX; n++) {
                assert.ok(
                    enchantOdds(n, kind) <= enchantOdds(n - 1, kind),
                    `${kind} +${n} 의 성공률이 +${n - 1} 보다 높다 — 올라갈수록 어려워야 한다`,
                );
            }
            assert.equal(enchantOdds(ENCHANT_MAX, kind), 0, `${kind} 가 상한에서 더 오른다`);
            assert.equal(enchantOdds(ENCHANT_MAX + 1, kind), 0, `${kind} 가 +9를 넘어 성공 확률을 얻는다`);
            for (let n = safe; n < ENCHANT_MAX; n++) {
                assert.ok(
                    enchantOdds(n, kind) > 0 && enchantOdds(n, kind) < 1,
                    `${kind} +${n} 에 도박이 없다`,
                );
            }
        }
    }

    {
        for (let n = 0; n <= ENCHANT_MAX; n++) {
            assert.equal(
                enchantOdds(n, "armor"),
                enchantOdds(n, "weapon"),
                `+${n} 에서 무기와 방어구의 성공률이 갈렸다`,
            );
        }
        const close = (actual: number, expected: number) => assert.ok(Math.abs(actual - expected) < 0.002, `${actual} ≉ ${expected}`);
        close(enchantOdds(3, "weapon"), 0.946);
        close(enchantOdds(6, "weapon"), 0.411);
        close(enchantOdds(8, "weapon"), 0.135);
    }

    {
        for (const [kind, type, safe] of SAFE) {
            for (let plus = 0; plus < safe; plus++) {
                for (let seed = 1; seed <= 60; seed++) {
                    const { s, it, scroll } = setup(seed * 31 + plus, kind, type, plus);
                    const after = perform(s, { t: "read", letter: scroll.letter!, target: it.letter! });
                    assert.ok(
                        after.heroes[0].pack.some((p) => p.id === it.id),
                        `${kind} +${plus} 짜리가 부서졌다 — 여기까지는 안전해야 한다`,
                    );
                    assert.equal(enchantOf(it), plus + 1, `${kind} +${plus} 에서 안 올랐다`);
                }
            }
        }
    }
});

test("실패하면 사라진다 — 쥐고 있던 자리도 빈다", () => {
    {
        let broke = 0;
        let grew = 0;
        for (let seed = 1; seed <= 200; seed++) {
            const { s, it, scroll } = setup(seed * 7919, "weapon", "silver sword", 8);
            const after = perform(s, { t: "read", letter: scroll.letter!, target: it.letter! });
            const still = after.heroes[0].pack.find((p) => p.id === it.id);
            if (still) {
                grew++;
                assert.equal(still.plusHit, 9, "살아남았는데 안 올랐다");
            } else {
                broke++;
            }
            assert.ok((still?.plusHit ?? 0) >= 0);
        }
        assert.ok(broke > 0, "한 번도 안 부서졌다 — 도박이 없다");
        assert.ok(grew > 0, "한 번도 안 올랐다 — 걸 이유가 없다");
    }

    {
        let seen = false;
        for (let seed = 1; seed <= 200 && !seen; seed++) {
            const { s, it, scroll } = setup(seed * 104729, "weapon", "silver sword", 8);
            s.heroes[0].weaponId = it.id;
            const after = perform(s, { t: "read", letter: scroll.letter!, target: it.letter! });
            if (after.heroes[0].pack.some((p) => p.id === it.id)) continue;
            seen = true;
            assert.equal(equippedWeapon(after.heroes[0]), undefined, "부서졌는데 아직 쥐고 있다");
            assert.equal(after.heroes[0].weaponId, null);
        }
        assert.ok(seen, "이백 번을 걸어도 한 번도 안 부서졌다");
    }
});

test("상한과 대상 없는 읽기는 주문서도 턴도 안 쓴다", () => {
    {
        const { s, it, scroll } = setup(77, "weapon", "knight sword", ENCHANT_MAX);
        const packBefore = s.heroes[0].pack.length;
        const turnBefore = s.turn;
        const after = perform(s, { t: "read", letter: scroll.letter!, target: it.letter! });
        assert.equal(after.heroes[0].pack.length, packBefore, "상한인데 주문서가 없어졌다");
        assert.equal(after.turn, turnBefore, "상한인데 턴이 갔다");
        assert.equal(it.plusHit, ENCHANT_MAX, "상한을 넘었다");
        assert.ok(after.messages.some((m) => m.includes("더 손댈 곳이 없다")));
    }

    {
        const { s, it, scroll } = setup(79, "armor", "plate mail", ENCHANT_MAX + 1);
        const turnBefore = s.turn;
        const after = perform(s, { t: "read", letter: scroll.letter!, target: it.letter! });
        assert.equal(enchantOf(it), ENCHANT_MAX + 1, "상한 초과 장비가 더 강화됐다");
        assert.equal(after.turn, turnBefore, "상한 초과 장비에서 턴이 갔다");
        assert.ok(after.messages.some((m) => m.includes("더 손댈 곳이 없다")));
    }

    {
        const { s, scroll } = setup(78, "weapon", "long sword", 0);
        const packBefore = s.heroes[0].pack.length;
        const turnBefore = s.turn;
        const msgBefore = s.messages.length;
        const after = perform(s, { t: "read", letter: scroll.letter! });
        assert.equal(after.heroes[0].pack.length, packBefore, "대상도 없이 주문서가 없어졌다");
        assert.equal(after.turn, turnBefore, "대상도 없이 턴이 갔다");
        assert.equal(after.messages.length, msgBefore, "아무 일도 안 났는데 말이 남았다");
    }
});

test("갑옷도 강화되고, 엉뚱한 것에는 안 걸린다", () => {
    {
        const { s, it, scroll } = setup(84, "armor", "plate mail", 2);
        perform(s, { t: "read", letter: scroll.letter!, target: it.letter! });
        assert.equal(it.plusArmor, 3, "갑옷이 안 올랐다");

        let seen = false;
        for (let seed = 1; seed <= 200 && !seen; seed++) {
            const g = setup(seed * 911, "armor", "plate mail", 8);
            g.s.heroes[0].armorId = g.it.id;
            const after = perform(g.s, { t: "read", letter: g.scroll.letter!, target: g.it.letter! });
            if (after.heroes[0].pack.some((p) => p.id === g.it.id)) continue;
            seen = true;
            assert.equal(equippedArmor(after.heroes[0]), undefined, "부서졌는데 아직 입고 있다");
        }
        assert.ok(seen, "이백 번을 걸어도 한 번도 안 부서졌다");
    }

    {
        const { s, scroll } = setup(83, "weapon", "long sword", 0);
        const armor = makeItem("armor", "plate mail", 951, -1, -1);
        addToPack(s.heroes[0], armor);
        const packBefore = s.heroes[0].pack.length;
        const turnBefore = s.turn;
        const after = perform(s, { t: "read", letter: scroll.letter!, target: armor.letter! });
        assert.equal(armor.plusArmor, 0);
        assert.equal(after.heroes[0].pack.length, packBefore, "거절했는데 주문서가 없어졌다");
        assert.equal(after.turn, turnBefore, "거절했는데 턴이 갔다");
    }
});

test("굴림 줄이 남고, 저주받은 것도 걸리고, 정체를 알게 된다", () => {
    {
        const { s, it, scroll } = setup(81, "weapon", "silver sword", 3);
        const after = perform(s, { t: "read", letter: scroll.letter!, target: it.letter! });
        const line = after.messages.filter(isDetail).find((l) => l.startsWith("· 강화 "))!;
        assert.ok(line, `강화 줄이 없다: ${JSON.stringify(after.messages.filter(isDetail))}`);
        assert.match(line, /^· 강화 /, `강화 줄이 없다: ${line}`);
        assert.match(line, /→ \+4/, "어디로 가는지가 없다");
        assert.match(line, /d100 \d+/, "굴린 눈이 없다");
        assert.ok(
            line.includes(`${Math.round(enchantOdds(3, "weapon") * 100)}%`),
            `적힌 확률이 표와 다르다: ${line}`,
        );
        assert.match(line, /→ (성공|실패)$/, "결과가 없다");
    }

    {
        let seen = false;
        for (let seed = 1; seed <= 200 && !seen; seed++) {
            const { s, it, scroll } = setup(seed * 313, "weapon", "silver sword", 8);
            it.cursed = true;
            it.curseKnown = true;
            s.heroes[0].weaponId = it.id;
            const after = perform(s, { t: "read", letter: scroll.letter!, target: it.letter! });
            if (after.heroes[0].pack.some((p) => p.id === it.id)) continue;
            seen = true;
            assert.equal(equippedWeapon(after.heroes[0]), undefined);
        }
        assert.ok(seen, "저주받은 것을 이백 번 걸어도 한 번도 안 부서졌다");
    }

    {
        const { s, it, scroll } = setup(82, "weapon", "thirsty sword", 0);
        assert.ok(!s.known["weapon:thirsty sword"], "걸기 전부터 알고 있다");
        const after = perform(s, { t: "read", letter: scroll.letter!, target: it.letter! });
        assert.ok(after.known["weapon:thirsty sword"], "걸어 봤는데 아직 모른다");
    }
});

test("축복은 안전 구간 안에서만 다르다 — 한 번에 1~3 칸, 천장에서 잘린다", () => {
    {
        for (const [kind, type] of SAFE) {
            const steps = new Set<number>();
            for (let seed = 1; seed <= 200; seed++) {
                const { s, it, scroll } = setup(seed * 7717, kind, type, 0, true);
                const after = perform(s, { t: "read", letter: scroll.letter!, target: it.letter! });
                assert.ok(
                    after.heroes[0].pack.some((p) => p.id === it.id),
                    `${kind} 축복이 안전 구간 안에서 부서졌다`,
                );
                const got = enchantOf(it);
                assert.ok(got >= 1 && got <= 3, `${kind} 축복이 ${got} 칸 올랐다 — 1~3 이어야 한다`);
                steps.add(got);
            }
            assert.deepEqual([...steps].sort(), [1, 2, 3], `${kind} 축복의 눈이 1~3 을 다 안 돈다`);
        }
    }

    {
        for (const [kind, type, safe] of SAFE) {
            for (let seed = 1; seed <= 120; seed++) {
                const { s, it, scroll } = setup(seed * 5281, kind, type, safe - 1, true);
                perform(s, { t: "read", letter: scroll.letter!, target: it.letter! });
                assert.equal(
                    enchantOf(it),
                    safe,
                    `${kind} 축복이 천장 +${safe} 에서 안 멈췄다 — 넘으면 +9 가 걸어 들어온다`,
                );
            }
        }
    }

    {
        for (let seed = 1; seed <= 40; seed++) {
            const { s, it, scroll } = setup(seed * 4242, "weapon", "long sword", 0, true);
            perform(s, { t: "read", letter: scroll.letter!, target: it.letter! });
            assert.equal(it.plusDam, it.plusHit, "명중만 오르고 피해가 안 따라왔다");
        }
    }

    {
        let broke = 0;
        let grew = 0;
        for (let seed = 1; seed <= 200; seed++) {
            const { s, it, scroll } = setup(seed * 8663, "weapon", "silver sword", 8, true);
            const after = perform(s, { t: "read", letter: scroll.letter!, target: it.letter! });
            const still = after.heroes[0].pack.find((p) => p.id === it.id);
            if (still) {
                grew++;
                assert.equal(enchantOf(still), 9, "천장 위인데 한 칸보다 많이 올랐다");
            } else {
                broke++;
            }
        }
        assert.ok(broke > 0, "축복이 천장 위에서도 안 부서진다 — 그러면 도박이 통째로 사라진다");
        assert.ok(grew > 0, "천장 위에서 한 번도 안 올랐다");
    }

    {
        const { s, it, scroll } = setup(4244, "weapon", "knight sword", ENCHANT_MAX, true);
        const packBefore = s.heroes[0].pack.length;
        const turnBefore = s.turn;
        const after = perform(s, { t: "read", letter: scroll.letter!, target: it.letter! });
        assert.equal(after.heroes[0].pack.length, packBefore, "상한인데 축복 주문서가 없어졌다");
        assert.equal(after.turn, turnBefore, "상한인데 턴이 갔다");
        assert.equal(enchantOf(it), ENCHANT_MAX, "축복이 상한을 넘었다");
    }

    {
        const { s, it, scroll } = setup(4243, "weapon", "long sword", 0, true);
        const after = perform(s, { t: "read", letter: scroll.letter!, target: it.letter! });
        const line = after.messages.filter(isDetail).find((l) => l.startsWith("· 축복 강화 "));
        assert.ok(line, `축복 줄이 없다: ${JSON.stringify(after.messages.filter(isDetail))}`);
        assert.match(line!, /→ \+[1-3]/, "어디로 갔는지가 없다");
        assert.match(line!, /d3 [1-3]/, "굴린 눈이 없다");
    }
});

test("겹쳐 쌓이는 무기는 강화를 안 가진다 — 주문서 복사 고리를 끊는다", () => {

    const STACKED = ["dart", "arrow", "silver arrow", "mithril arrow", "oriharukon arrow"] as const;
    const SINGLE = ["dagger", "spear"] as const;

    {
        for (const t of STACKED) {
            assert.ok(WEAPONS[t]?.stack, `${t} 가 겹치는 것이 아니게 됐다 — 이 묶음의 전제가 깨졌다`);
            assert.ok(!canHoldEnchant(makeItem("weapon", t, 1, -1, -1)), `${t} 가 강화를 가질 수 있다`);
        }
        for (const t of SINGLE) {
            assert.ok(WEAPONS[t]?.throwable, `${t} 가 던질 수 없게 됐다`);
            assert.ok(!WEAPONS[t]?.stack, `${t} 가 겹치는 것이 됐다`);
            assert.ok(canHoldEnchant(makeItem("weapon", t, 1, -1, -1)), `${t} 에 강화가 막혔다 — 도적의 이도류가 막힌다`);
        }
    }

    {
        const { s, it, scroll } = setup(4300, "weapon", "dart", 0);
        it.count = 10;
        const packBefore = s.heroes[0].pack.length;
        const turnBefore = s.turn;
        const after = perform(s, { t: "read", letter: scroll.letter!, target: it.letter! });
        assert.equal(enchantOf(it), 0, "겹치는 것에 강화가 걸렸다 — 한 장이 열 자루를 올린다");
        assert.equal(after.heroes[0].pack.length, packBefore, "안 걸렸는데 주문서가 없어졌다");
        assert.equal(after.turn, turnBefore, "아무 일도 안 일어났는데 턴이 갔다");
    }

    {
        const { s, it, scroll } = setup(4301, "weapon", "dagger", 0);
        perform(s, { t: "read", letter: scroll.letter!, target: it.letter! });
        assert.equal(enchantOf(it), 1, "단검에 강화가 안 걸렸다 — 도적의 성장 길이 막힌다");
        void s;
    }

    {
        let stacked = 0;
        for (let seed = 1; seed <= 60; seed++) {
            let s = newGame(seed);
            for (let d = 1; d <= 12; d++) {
                for (const it of s.level.items) {
                    if (it.kind !== "weapon" || !WEAPONS[it.type]?.stack) continue;
                    stacked++;
                    assert.equal(
                        enchantOf(it),
                        0,
                        `시드 ${seed} ${s.level.depth}층: 바닥의 ${it.type} 가 +${enchantOf(it)} 로 떨어졌다`,
                    );
                }
                s.heroes[0].x = s.level.stairs.x;
                s.heroes[0].y = s.level.stairs.y;
                s = perform(s, { t: "descend" });
                if (s.level.depth !== d + 1) break;
            }
        }
        assert.ok(stacked > 50, `겹치는 무기를 ${stacked}개밖에 못 봤다 — 자가 너무 성기다`);
    }

    {
        const darts = makeItem("weapon", "dart", 910, -1, -1, 10);
        darts.plusHit = 3;
        darts.plusDam = 3;
        assert.deepEqual(meltYield(darts), { sure: 0, risky: 0 }, "겹치는 것을 녹여 주문서가 나온다");

        const s = newGame(4302);
        const anvil = s.level.anvil!;
        s.heroes[0].x = anvil.x;
        s.heroes[0].y = anvil.y;
        addToPack(s.heroes[0], darts);
        const turnBefore = s.turn;
        const after = perform(s, { t: "melt", letter: darts.letter! });
        assert.equal(after.turn, turnBefore, "뽑을 것이 없는데 턴이 갔다");
        assert.equal(
            after.heroes[0].pack.filter((p) => p.kind === "scroll").length,
            0,
            "겹치는 것을 녹였는데 주문서가 나왔다",
        );
    }

    {
        const s = newGame(4303);
        const darts = makeItem("weapon", "dart", 920, -1, -1, 10);
        darts.plusHit = 2;
        darts.plusDam = 2;
        addToPack(s.heroes[0], darts);
        const onFloor = makeItem("weapon", "arrow", 921, s.heroes[0].x, s.heroes[0].y, 8);
        onFloor.plusHit = 3;
        onFloor.plusDam = 3;
        s.level.items.push(onFloor);

        const back = deserialize(serialize(s));
        assert.ok(back, "되읽기가 실패했다");
        const packDarts = back!.heroes[0].pack.find((p) => p.type === "dart")!;
        assert.equal(enchantOf(packDarts), 0, "배낭의 옛 +2 표창이 안 내려갔다 — 그대로 녹여 불릴 수 있다");
        const floorArrows = back!.level.items.find((p) => p.type === "arrow")!;
        assert.equal(enchantOf(floorArrows), 0, "바닥의 옛 +3 화살이 안 내려갔다");
    }

    {
        let sawStacked = 0;
        for (let seed = 4400; seed < 4500; seed++) {
            const s = newGame(seed);
            const sword = makeItem("weapon", "long sword", 930, -1, -1);
            sword.plusHit = 3;
            sword.plusDam = 3;
            addToPack(s.heroes[0], sword);
            const scroll = makeItem("scroll", "transmutation", 931, -1, -1);
            addToPack(s.heroes[0], scroll);
            s.known["scroll:transmutation"] = true;

            perform(s, { t: "read", letter: scroll.letter!, target: sword.letter! });
            if (!WEAPONS[sword.type]?.stack) continue;
            sawStacked++;
            assert.equal(
                enchantOf(sword),
                0,
                `재련으로 ${sword.type} 가 +${enchantOf(sword)} 를 들고 나왔다 — 녹이면 주문서가 불어난다`,
            );
        }
        assert.ok(sawStacked > 0, "100판을 재련했는데 겹치는 무기가 한 번도 안 나왔다 — 자가 안 듣는다");
    }
});
