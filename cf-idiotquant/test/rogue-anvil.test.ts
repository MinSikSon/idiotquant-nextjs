
import { test } from "node:test";
import assert from "node:assert/strict";

import { newGame, perform, scrollTargetKinds } from "@/lib/rogue/game";
import { addToPack, equippedWeapon, packItem } from "@/lib/rogue/hero";
import { MELT_RETURN, WAND_RECHARGE, enchantOf, makeItem, meltMax, meltYield, randomItem } from "@/lib/rogue/items";
import { buildLevel } from "@/lib/rogue/dungeon";
import { Rng } from "@/lib/rogue/rng";
import { walkable, idx, type GameState, type Item, type Tile } from "@/lib/rogue/types";

function atAnvil(seed: number, plus: number, type = "long sword", count = 1, kind: "weapon" | "armor" = "weapon") {
    const s = newGame(seed);
    const a = s.level.anvil!;
    s.heroes[0].x = a.x;
    s.heroes[0].y = a.y;
    const it = makeItem(kind, type, 900, -1, -1, count);
    if (kind === "armor") it.plusArmor = plus;
    else {
        it.plusHit = plus;
        it.plusDam = plus;
    }
    addToPack(s.heroes[0], it);
    return { s, it };
}

function scrolls(s: GameState, type = "enchant weapon"): number {
    return s.heroes[0].pack
        .filter((p: Item) => p.kind === "scroll" && p.type === type)
        .reduce((n: number, p: Item) => n + p.count, 0);
}

test("모루는 층마다 하나, 그 칸에서만 녹는다", () => {
    {
        const rng = new Rng(20260914);
        for (let depth = 1; depth <= 26; depth++) {
            const level = buildLevel(depth, rng);
            const a = level.anvil;
            assert.ok(a, `${depth}층에 모루가 없다`);
            assert.ok(walkable(level.tiles[idx(a.x, a.y)] as Tile), `${depth}층의 모루가 바위 속에 있다`);
            assert.notDeepEqual({ x: a.x, y: a.y }, level.stairs, `${depth}층: 모루가 내려가는 계단 위다`);
            assert.notDeepEqual({ x: a.x, y: a.y }, level.upStairs, `${depth}층: 모루가 올라가는 계단 위다`);
        }
    }

    {
        const { s, it } = atAnvil(11, 5);
        const away = [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
        ].find(([dx, dy]) => walkable(s.level.tiles[idx(s.heroes[0].x + dx, s.heroes[0].y + dy)] as Tile))!;
        s.heroes[0].x += away[0];
        s.heroes[0].y += away[1];

        const turnBefore = s.turn;
        const after = perform(s, { t: "melt", letter: it.letter! });
        assert.ok(after.heroes[0].pack.some((p) => p.id === it.id), "모루도 없는데 무기가 사라졌다");
        assert.equal(scrolls(after), 0, "모루도 없는데 주문서가 나왔다");
        assert.equal(after.turn, turnBefore, "아무 일도 안 났는데 턴이 갔다");
        assert.ok(after.messages.some((m) => m.includes("모루가 없다")));
    }
});


test("나오는 장수 — 쇠붙이 몫 한 장은 확정, 강화분은 확률", () => {
    {
        for (let plus = 0; plus <= 9; plus++) {
            for (let seed = 0; seed < 40; seed++) {
                const { s, it } = atAnvil(100 + plus * 97 + seed, plus);
                assert.equal(meltMax(it), 1 + plus, `+${plus}: 화면이 적을 최대가 다르다`);
                const after = perform(s, { t: "melt", letter: it.letter! });
                assert.ok(!after.heroes[0].pack.some((p) => p.id === it.id), `+${plus}: 녹였는데 물건이 남았다`);
                const got = scrolls(after);
                assert.ok(got >= 1, `+${plus}: 쇠붙이 몫 한 장이 안 나왔다(${got})`);
                assert.ok(got <= 1 + plus, `+${plus}: 있지도 않은 강화가 나왔다(${got})`);
            }
        }
    }

    {
        let full = 0;
        let short = 0;
        let sum = 0;
        const runs = 400;
        for (let seed = 0; seed < runs; seed++) {
            const { s, it } = atAnvil(5000 + seed * 31, 6);
            const got = scrolls(perform(s, { t: "melt", letter: it.letter! }));
            sum += got - 1;
            if (got === 7) full++;
            else short++;
        }
        assert.ok(full > 0, "여섯 칸이 다 돌아온 판이 한 번도 없다");
        assert.ok(short > 0, "언제나 다 돌아온다 — 확률이 아니다");
        const rate = sum / (runs * 6);
        assert.ok(
            Math.abs(rate - MELT_RETURN) < 0.06,
            `회수율이 ${(rate * 100).toFixed(1)}% — 표의 ${MELT_RETURN * 100}% 와 다르다`,
        );
    }

    {
        for (let seed = 0; seed < 60; seed++) {
            const { s, it } = atAnvil(12 + seed * 17, 0);
            assert.deepEqual(meltYield(it), { sure: 1, risky: 0 }, "화면이 적을 장수부터 0 이다");
            const after = perform(s, { t: "melt", letter: it.letter! });
            assert.ok(!after.heroes[0].pack.some((p) => p.id === it.id), "녹였는데 무기가 남았다");
            assert.equal(scrolls(after), 1);
        }
    }
});

test("갑옷도 녹는다 — 입고 있는 저주받은 것만 빼고", () => {
    {
        const { s, it } = atAnvil(60, 4, "plate mail", 1, "armor");
        assert.equal(enchantOf(it), 4);
        assert.equal(meltMax(it), 5);
        const after = perform(s, { t: "melt", letter: it.letter! });
        assert.ok(!after.heroes[0].pack.some((p) => p.id === it.id), "녹였는데 갑옷이 남았다");
        assert.equal(scrolls(after, "enchant weapon"), 0, "갑옷에서 무기 주문서가 나왔다");
        const got = scrolls(after, "enchant armor");
        assert.ok(got >= 1 && got <= 5, `나온 장수가 ${got}`);
        assert.ok(after.known["scroll:enchant armor"], "손에 쥐었는데 무엇인지 모른다");
    }

    {
        const { s, it } = atAnvil(61, 3, "plate mail", 1, "armor");
        it.cursed = true;
        s.heroes[0].armorId = it.id;
        const after = perform(s, { t: "melt", letter: it.letter! });
        assert.ok(after.heroes[0].pack.some((p) => p.id === it.id), "몸에 붙은 것이 녹았다");
        assert.ok(after.messages.some((m) => m.includes("몸에서 떨어지지 않는다")));
    }
});

test("쥐고 있던 것을 녹이면 그 자리도 빈다 — 저주받은 것은 못 녹인다", () => {
    {
        const { s, it } = atAnvil(14, 3);
        s.heroes[0].weaponId = it.id;
        const after = perform(s, { t: "melt", letter: it.letter! });
        assert.equal(equippedWeapon(after.heroes[0]), undefined, "녹았는데 아직 쥐고 있다");
        assert.equal(after.heroes[0].weaponId, null);
    }

    {
        const { s, it } = atAnvil(15, 4);
        it.cursed = true;
        s.heroes[0].weaponId = it.id;
        const turnBefore = s.turn;
        const after = perform(s, { t: "melt", letter: it.letter! });
        assert.ok(after.heroes[0].pack.some((p) => p.id === it.id), "손에 붙은 것이 녹았다");
        assert.equal(after.turn, turnBefore);
        assert.ok(after.messages.some((m) => m.includes("몸에서 떨어지지 않는다")));

        s.heroes[0].weaponId = null;
        const ok = perform(s, { t: "melt", letter: it.letter! });
        assert.ok(!ok.heroes[0].pack.some((p) => p.id === it.id), "배낭에 든 것이 안 녹았다");
        const got = scrolls(ok);
        assert.ok(got >= 1 && got <= 5, `나온 장수가 ${got}`);
    }
});

test("무기도 갑옷도 아니면 안 올라간다 · 되뽑은 것으로 다시 걸 수 있다", () => {
    {
        const { s } = atAnvil(16, 0);
        const ring = makeItem("ring", "protection", 950, -1, -1);
        ring.plusRing = 5;
        addToPack(s.heroes[0], ring);
        const after = perform(s, { t: "melt", letter: ring.letter! });
        assert.ok(after.heroes[0].pack.some((p) => p.id === ring.id), "반지가 녹았다");
        assert.equal(scrolls(after), 0);
        assert.ok(after.messages.some((m) => m.includes("모루에 올릴 것이 아니다")));
    }

    {
        const { s, it } = atAnvil(17, 4, "long sword");
        const better = makeItem("weapon", "baphomet sword", 951, -1, -1);
        addToPack(s.heroes[0], better);

        let after = perform(s, { t: "melt", letter: it.letter! });
        const got = scrolls(after);
        assert.ok(got >= 1);
        const scroll = after.heroes[0].pack.find((p) => p.kind === "scroll" && p.type === "enchant weapon")!;

        for (let i = 0; i < got; i++) {
            after = perform(after, { t: "read", letter: scroll.letter!, target: better.letter! });
        }
        assert.equal(better.plusHit, got, "옮겨 심은 강화가 안 올랐다");
        assert.equal(packItem(after.heroes[0], scroll.letter!), undefined, "다 안 썼다");
    }
});

test("지팡이를 녹이면 충전 주문서가 되고, 다른 지팡이에 정확히 여덟 회를 더한다", () => {
    const s = newGame(8181);
    const anvil = s.level.anvil!;
    s.heroes[0].x = anvil.x;
    s.heroes[0].y = anvil.y;
    const spent = makeItem("wand", "fire", 981, -1, -1);
    spent.charges = 0;
    const target = makeItem("wand", "cold", 982, -1, -1);
    target.charges = 3;
    addToPack(s.heroes[0], spent);
    addToPack(s.heroes[0], target);

    const melted = perform(s, { t: "melt", letter: spent.letter! });
    assert.ok(!melted.heroes[0].pack.some((p) => p.id === spent.id), "녹인 지팡이가 남았다");
    const scroll = melted.heroes[0].pack.find((p) => p.kind === "scroll" && p.type === "recharge wand");
    assert.ok(scroll, "지팡이를 녹였는데 충전 주문서가 안 나왔다");
    assert.ok(melted.known["scroll:recharge wand"], "모루에서 만든 충전 주문서의 정체를 모른다");
    assert.deepEqual(scrollTargetKinds(melted, scroll!.letter!), ["wand"], "충전 주문서가 지팡이를 고르게 하지 않는다");

    const after = perform(melted, { t: "read", letter: scroll!.letter!, target: target.letter! });
    assert.equal(target.charges, 3 + WAND_RECHARGE, "충전 주문서가 지팡이에 정확히 여덟 회를 더하지 않는다");
    assert.equal(packItem(after.heroes[0], scroll!.letter!), undefined, "충전 주문서가 소비되지 않았다");

    for (let seed = 1; seed <= 200; seed++) {
        const dropped = randomItem(10, seed, 0, 0, new Rng(seed), "scroll");
        assert.notEqual(dropped.type, "recharge wand", "충전 주문서가 일반 드롭에 섞였다");
    }
});
