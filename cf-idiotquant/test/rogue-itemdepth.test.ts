
import { test } from "node:test";
import assert from "node:assert/strict";

import {
    ARMORS, ENCHANT_SCROLLS, POTIONS, RINGS, SCROLLS, WANDS, WEAPONS,
    categoryWeights, itemDepthRange, makeItem, pickCategory, randomItem,
} from "@/lib/rogue/items";
import { addToPack } from "@/lib/rogue/hero";
import { newGame, perform } from "@/lib/rogue/game";
import { effectiveArea } from "@/lib/rogue/dungeon";
import { forSale } from "@/lib/rogue/shop";
import { Rng } from "@/lib/rogue/rng";
import { MONSTERS, shouldDropCorpse } from "@/lib/rogue/monsters";
import { T, idx, type Item, type Level } from "@/lib/rogue/types";

function drops(depth: number, n: number, seed = 1): Item[] {
    const rng = new Rng(seed * 7919 + depth);
    const out: Item[] = [];
    for (let i = 0; i < n; i++) out.push(randomItem(depth, i, 0, 0, rng));
    return out;
}

const DEPTHS = [1, 2, 4, 7, 11, 15, 19, 23, 26];

test("얕은 층에 깊은 물건이, 깊은 층에 단검이 안 떨어진다", () => {
    {
        for (const depth of DEPTHS) {
            for (let seed = 1; seed <= 20; seed++) {
                for (const it of drops(depth, 60, seed)) {
                    const band = itemDepthRange(it.kind, it.type);
                    if (!band) continue;
                    assert.ok(
                        band.min <= depth,
                        `지하 ${depth}층에 ${it.type} 가 떨어졌다 — ${band.min}층부터 나와야 한다`,
                    );
                }
            }
        }
    }

    {
        const seen = new Set<string>();
        for (let seed = 1; seed <= 60; seed++) {
            for (const it of drops(26, 60, seed)) {
                if (it.kind === "weapon" || it.kind === "armor") seen.add(it.type);
            }
        }
        for (const junk of ["dagger", "mace", "spear", "long sword", "leather", "ring mail"]) {
            assert.ok(!seen.has(junk), `26층에 ${junk} 가 떨어졌다`);
        }
        assert.ok(seen.size > 0, "26층에서 무기·갑옷이 하나도 안 나왔다 — 세는 자리가 틀렸다");
    }

    {
        for (let depth = 1; depth <= 26; depth++) {
            const rng = new Rng(depth * 31);
            let arrows = 0;
            for (let i = 0; i < 4000; i++) {
                const it = randomItem(depth, i, 0, 0, rng, "weapon");
                if (WEAPONS[it.type]?.launcher === "bow") arrows++;
            }
            assert.ok(arrows > 0, `지하 ${depth}층에서 활로 쏠 화살이 한 대도 안 나온다`);
        }
    }
});

test("뽑을 것 없는 칸이 없고, 손질은 깊을수록 커진다", () => {
    {
        for (let depth = 1; depth <= 26; depth++) {
            for (const [label, table, band] of [
                ["무기", WEAPONS, 8],
                ["갑옷", ARMORS, 8],
                ["물약", POTIONS, Infinity],
                ["주문서", SCROLLS, Infinity],
                ["반지", RINGS, Infinity],
                ["지팡이", WANDS, Infinity],
            ] as [string, Record<string, { depth: number }>, number][]) {
                const tier = Math.max(1, depth - 6);
                const pool = Object.keys(table).filter(
                    (k) => table[k].depth <= tier && table[k].depth > tier - band,
                );
                assert.ok(pool.length > 0, `지하 ${depth}층(등급 ${tier})에서 뽑을 ${label}가 없다`);
            }
        }
    }

    {
        const best = (depth: number) => {
            let hi = 0;
            for (let seed = 1; seed <= 40; seed++) {
                for (const it of drops(depth, 80, seed)) {
                    if (it.cursed) continue;
                    hi = Math.max(hi, it.plusHit ?? 0, it.plusArmor ?? 0);
                }
            }
            return hi;
        };
        const shallow = best(1);
        const deep = best(26);
        assert.ok(deep > shallow, `깊은 층의 손질(+${deep})이 얕은 층(+${shallow})보다 안 크다`);
        assert.ok(deep <= 3, `손질이 +${deep} 까지 나온다 — 주문서로 올릴 자리가 없어진다`);
    }
});

test("적어 놓은 띠와 실제로 떨어지는 층이 같다", () => {
    for (const [kind, table] of [
        ["weapon", WEAPONS],
        ["armor", ARMORS],
    ] as const) {
        for (const type of Object.keys(table)) {
            const band = itemDepthRange(kind, type)!;
            if ((table as Record<string, { noDrop?: boolean }>)[type].noDrop) {
                assert.equal(band, null, `${type} 는 안 떨어지는데 띠가 적혀 있다`);
                for (const depth of [1, 13, 26]) {
                    for (let seed = 1; seed <= 40; seed++) {
                        assert.ok(
                            !drops(depth, 60, seed).some((it) => it.kind === kind && it.type === type),
                            `${type} 가 ${depth}층(시드 ${seed})에서 떨어졌다`,
                        );
                    }
                }
                continue;
            }
            assert.ok(band, `${type} 의 띠가 없다`);
            const seenAt = (depth: number) => {
                for (let seed = 1; seed <= 80; seed++) {
                    if (drops(depth, 60, seed).some((it) => it.kind === kind && it.type === type)) {
                        return true;
                    }
                }
                return false;
            };
            assert.ok(seenAt(band.min), `${type} 가 ${band.min}층에서 안 나온다`);
            if (band.min > 1) {
                assert.ok(!seenAt(band.min - 1), `${type} 가 ${band.min - 1}층에서 나온다`);
            }
            if (band.max < 26) {
                assert.ok(!seenAt(band.max + 1), `${type} 가 ${band.max + 1}층에서 나온다`);
            }
        }
    }

    {
        class Last extends Rng {
            next(): number {
                return 0.9999999;
            }
        }
        for (const depth of [1, 2, 3]) {
            const it = randomItem(depth, 1, 0, 0, new Last(1), "weapon");
            assert.notEqual(it.type, "pick-axe", `${depth}층 뽑기 통의 끝 칸에서 곡괭이가 나왔다`);
        }
    }

    {
        for (const blessed of [false, true]) {
            for (let seed = 1; seed <= 200; seed++) {
                const s = newGame(seed);
                const dagger = makeItem("weapon", "dagger", 940, -1, -1);
                addToPack(s.heroes[0], dagger);
                const scroll = makeItem("scroll", "transmutation", 941, -1, -1);
                scroll.blessed = blessed;
                addToPack(s.heroes[0], scroll);
                s.known["scroll:transmutation"] = true;
                perform(s, { t: "read", letter: scroll.letter!, target: dagger.letter! });
                assert.notEqual(dagger.type, "pick-axe", `시드 ${seed}${blessed ? " 축복" : ""}: 재련으로 곡괭이가 나왔다`);
            }
        }
    }
});



test("강화 주문서는 분류로 서고, 층 규칙이 그 위에 얹힌다", () => {
    {
        const rng = new Rng(4242);
        let leaked = 0;
        for (let i = 0; i < 4000; i++) {
            const it = randomItem(13, i, 0, 0, rng, "scroll");
            assert.equal(it.kind, "scroll");
            if (ENCHANT_SCROLLS.includes(it.type)) leaked++;
        }
        assert.equal(leaked, 0, "보통 주문서 통에서 강화가 나왔다");
    }

    {
        const rng = new Rng(99);
        const got: Record<string, number> = {};
        for (let i = 0; i < 4000; i++) {
            const it = randomItem(13, i, 0, 0, rng, "enchant");
            assert.ok(ENCHANT_SCROLLS.includes(it.type), `강화 분류에서 ${it.type} 이 나왔다`);
            got[it.type] = (got[it.type] ?? 0) + 1;
        }
        assert.ok(
            got["enchant weapon"] > got["enchant armor"],
            `무기 쪽이 더 잦아야 한다 (무기 ${got["enchant weapon"]} · 갑옷 ${got["enchant armor"]})`,
        );
    }

    {
        let last = 0;
        for (const d of [1, 5, 6, 12, 13, 19, 20, 26]) {
            const w = categoryWeights(d);
            const sum = Object.values(w).reduce((a, b) => a + b, 0);
            assert.equal(sum, 100, `${d}층 가중치 합이 ${sum} 이다`);
            assert.ok(w.enchant >= last, `${d}층에서 강화 가중치가 내려갔다`);
            last = w.enchant;
            assert.ok(w.food === 15 && w.potion >= 13, `${d}층에서 식량 조정 또는 물약 안전선이 깨졌다`);
            assert.ok(w.weapon + w.armor >= 30, `${d}층에서 일반 장비 비중이 ${w.weapon + w.armor}% 뿐이다`);
        }
        assert.ok(categoryWeights(26).enchant > categoryWeights(1).enchant);
    }

    {
        const rng = new Rng(20261010);
        const seen = { food: 0, weapon: 0, armor: 0 };
        for (let i = 0; i < 30000; i++) {
            const category = pickCategory(1, rng, 1);
            if (category === "food") seen.food++;
            if (category === "weapon") seen.weapon++;
            if (category === "armor") seen.armor++;
        }
        assert.ok(seen.food / 30000 > 0.14, `식량이 목표 15%보다 낮다 (${seen.food / 300}%)`);
        assert.ok((seen.weapon + seen.armor) / 30000 > 0.29, `일반 장비가 상향 비중에 못 미친다 (${(seen.weapon + seen.armor) / 300}%)`);

        const rate = (ch: string) => {
            const corpseRng = new Rng(1234);
            let drops = 0;
            for (let i = 0; i < 12000; i++) if (shouldDropCorpse(MONSTERS[ch], corpseRng)) drops++;
            return drops / 12000;
        };
        assert.ok(rate("D") === 1, "큰 몬스터는 사체를 확정으로 남겨야 한다");
        for (const ch of ["E", "Z", "V"]) assert.ok(rate(ch) > 0.47 && rate(ch) < 0.53, `${ch} 일반 빈도 종은 약 1/2이어야 한다`);
        for (const ch of ["B", "M", "W"]) assert.ok(rate(ch) > 0.30 && rate(ch) < 0.37, `${ch} 초소형·희귀 종은 약 1/3이어야 한다`);
    }

    {
        const rate = (scale: number) => {
            const rng = new Rng(777);
            let n = 0;
            for (let i = 0; i < 20000; i++) if (pickCategory(10, rng, scale) === "enchant") n++;
            return n / 20000;
        };
        const dry = rate(1 + 0.8 * 3);
        assert.ok(rate(0) === 0, "0 배인데도 강화가 나왔다 — 1층 규칙이 안 듣는다");
        assert.ok(dry > rate(1) * 2, `굶은 뒤가 더 잦아야 한다 (보통 ${rate(1)} · 가뭄 ${dry})`);
    }
});

test("층이 실제로 강화를 두 장까지만, 1층에는 하나도 안 놓는다", () => {
    const ench = (l: Level) =>
        l.items.filter((i) => !forSale(l, i) && i.kind === "scroll" && ENCHANT_SCROLLS.includes(i.type)).length;

    let first = 0;
    let worstFloor = 0;
    let worstDrought = 0;
    for (let seed = 1; seed <= 40; seed++) {
        let s = newGame(seed);
        first += ench(s.level);
        let drought = ench(s.level) > 0 ? 0 : 1;
        for (let d = 2; d <= 20; d++) {
            s.heroes[0].x = s.level.stairs.x;
            s.heroes[0].y = s.level.stairs.y;
            s = perform(s, { t: "descend" });
            if (s.level.depth !== d) break;
            const n = ench(s.level);
            worstFloor = Math.max(worstFloor, n);
            drought = n > 0 ? 0 : drought + 1;
            worstDrought = Math.max(worstDrought, drought);
        }
    }
    assert.equal(first, 0, "1층에 강화 주문서가 놓였다 — 쥔 것도 입은 것도 없이 읽으면 버리는 셈이다");
    assert.ok(worstFloor <= 2, `한 층에 ${worstFloor} 장이 놓였다 — 두 장까지다`);
    assert.ok(worstDrought <= 10, `${worstDrought} 층 연속 강화가 없었다 — 가뭄 보정이 안 듣는다`);
});

test("장비는 띠 안에서 **위쪽이 더 잦다**", () => {
    const meanTier = (depth: number) => {
        const rng = new Rng(31 + depth);
        let sum = 0;
        let n = 0;
        for (let i = 0; i < 6000; i++) {
            const it = randomItem(depth, i, 0, 0, rng, i % 2 ? "weapon" : "armor");
            const table = it.kind === "weapon" ? WEAPONS : ARMORS;
            const def = table[it.type as keyof typeof table] as { depth: number } | undefined;
            if (def) {
                sum += def.depth;
                n++;
            }
        }
        return sum / n;
    };
    const deep = meanTier(20);
    assert.ok(deep > 14.6, `20층 장비 평균 등급이 ${deep.toFixed(2)} — 위쪽에 안 실렸다`);
    assert.ok(meanTier(20) > meanTier(10), "깊을수록 등급이 올라야 한다");
});


function specialFloors(n = 60, maxDepth = 20) {
    const out: { level: ReturnType<typeof newGame>["level"]; kind: string; room: number }[] = [];
    for (let seed = 1; seed <= n; seed++) {
        let s = newGame(seed);
        for (let d = 2; d <= maxDepth; d++) {
            s.heroes[0].x = s.level.stairs.x;
            s.heroes[0].y = s.level.stairs.y;
            s = perform(s, { t: "descend" });
            if (s.level.depth !== d) break;
            if (s.level.special) out.push({ level: s.level, ...s.level.special });
        }
    }
    return out;
}

test("특수 방은 문이 하나뿐인 넓은 방이고, 3층 밑에는 안 선다", () => {
    const found = specialFloors();
    assert.ok(found.length > 30, `특수 방이 ${found.length} 개뿐 — 너무 드물면 없는 기능이다`);

    for (const { level, room } of found) {
        const r = level.rooms[room];
        assert.ok(level.depth >= 3, `${level.depth}층에 특수 방이 섰다`);
        assert.ok(!r.gone && !r.maze, "없는 방·미로 방이 특수 방이 됐다");
        const minArea = level.special?.kind === "shop" ? 9 : 20;
        assert.ok(effectiveArea(level, r) >= minArea, `좁은 방이 ${level.special?.kind} 이 됐다`);

        let doors = 0;
        for (let x = r.x; x < r.x + r.w; x++) {
            for (const y of [r.y, r.y + r.h - 1]) {
                const t = level.tiles[idx(x, y)];
                if (t === T.DOOR || t === T.SECRET) doors++;
            }
        }
        for (let y = r.y + 1; y < r.y + r.h - 1; y++) {
            for (const x of [r.x, r.x + r.w - 1]) {
                const t = level.tiles[idx(x, y)];
                if (t === T.DOOR || t === T.SECRET) doors++;
            }
        }
        assert.equal(doors, 1, `특수 방의 문이 ${doors} 개다`);

        const inside = (p: { x: number; y: number } | null) =>
            !!p && p.x >= r.x && p.x < r.x + r.w && p.y >= r.y && p.y < r.y + r.h;
        assert.ok(!inside(level.stairs), "계단이 있는 방이 특수 방이 됐다");
        assert.ok(!inside(level.upStairs), "올라가는 계단이 있는 방이 특수 방이 됐다");
    }
});

test("특수 방은 갈래대로 받고, 제단에는 모루가 선다", () => {
    const found = specialFloors();
    const inRoom = (level: (typeof found)[number]["level"], room: number) => {
        const r = level.rooms[room];
        return (p: { x: number; y: number }) =>
            p.x > r.x && p.x < r.x + r.w - 1 && p.y > r.y && p.y < r.y + r.h - 1;
    };

    const got: Record<string, { n: number; cat: Record<string, number> }> = {};
    for (const { level, kind, room } of found) {
        const mine = level.items.filter(inRoom(level, room)).filter((i) => i.kind !== "amulet");
        (got[kind] ??= { n: 0, cat: {} });
        got[kind].n = Math.max(got[kind].n, mine.length);
        for (const i of mine) {
            const c = i.kind === "scroll" && ENCHANT_SCROLLS.includes(i.type) ? "enchant" : i.kind;
            got[kind].cat[c] = (got[kind].cat[c] ?? 0) + 1;
        }
        if (kind === "altar") {
            assert.ok(level.anvil && inRoom(level, room)(level.anvil), "제단에 모루가 없다");
        }
    }

    for (const [kind, want] of [["treasure", 4], ["armory", 4], ["store", 3], ["altar", 1]] as const) {
        if (got[kind]) assert.equal(got[kind].n, want, `${kind} 이 ${got[kind].n} 개를 받았다 (κ 대로면 ${want})`);
    }
    if (got.armory) {
        const gear = (got.armory.cat.weapon ?? 0) + (got.armory.cat.armor ?? 0);
        const all = Object.values(got.armory.cat).reduce((a, b) => a + b, 0);
        assert.ok(gear / all > 0.5, `무기고인데 장비가 ${((gear / all) * 100).toFixed(0)}% 뿐이다`);
    }
    if (got.treasure) {
        const all = Object.values(got.treasure.cat).reduce((a, b) => a + b, 0);
        assert.ok((got.treasure.cat.gold ?? 0) / all > 0.3, "보물방인데 금화가 드물다");
        assert.equal(got.treasure.cat.food ?? 0, 0, "보물방에서 식량이 나왔다 — 저울이 흐려진다");
    }
});

test("특수 방은 층에서 꾸어 가고, 층 상한은 안 넘는다", () => {
    let spGeneral = 0, spFloors = 0, noGeneral = 0, noFloors = 0;
    let worstTotal = 0, worstGear = 0, worstRing = 0, worstFoodGap = 0;

    for (let seed = 1; seed <= 60; seed++) {
        let s = newGame(seed);
        let gap = 0;
        for (let d = 1; d <= 20; d++) {
            if (d > 1) {
                s.heroes[0].x = s.level.stairs.x;
                s.heroes[0].y = s.level.stairs.y;
                s = perform(s, { t: "descend" });
                if (s.level.depth !== d) break;
            }
            const items = s.level.items.filter((i) => i.kind !== "amulet" && !forSale(s.level, i));
            worstTotal = Math.max(worstTotal, items.length);
            worstGear = Math.max(worstGear, items.filter((i) => i.kind === "weapon" || i.kind === "armor").length);
            worstRing = Math.max(worstRing, items.filter((i) => i.kind === "ring").length);
            gap = items.some((i) => i.kind === "food") ? 0 : gap + 1;
            worstFoodGap = Math.max(worstFoodGap, gap);

            const sp = s.level.special;
            if (sp && sp.kind !== "shop") {
                const r = s.level.rooms[sp.room];
                const mine = items.filter(
                    (p) => p.x > r.x && p.x < r.x + r.w - 1 && p.y > r.y && p.y < r.y + r.h - 1,
                ).length;
                spGeneral += items.length - mine;
                spFloors++;
            } else {
                noGeneral += items.length;
                noFloors++;
            }
        }
    }

    const withSp = spGeneral / spFloors;
    const without = noGeneral / noFloors;
    assert.ok(
        withSp < without,
        `특수 방이 뜬 층의 일반 방 몫이 더 많다 (${withSp.toFixed(2)} vs ${without.toFixed(2)}) — 꾸는 게 아니라 얹어 주고 있다`,
    );

    assert.ok(worstTotal <= 8, `한 층에 물건이 ${worstTotal} 개 — 상한은 8 이다`);
    assert.ok(worstGear <= 5, `한 층에 장비가 ${worstGear} 개 — 상한은 5 이다`);
    assert.ok(worstRing <= 1, `한 층에 반지가 ${worstRing} 개 — 상한은 1 이다`);
    assert.ok(worstFoodGap <= 5, `식량 없이 ${worstFoodGap} 층을 지났다 — 가뭄 보장이 안 듣는다`);
});
