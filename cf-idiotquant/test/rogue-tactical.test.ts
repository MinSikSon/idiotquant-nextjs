
import { test } from "node:test";
import assert from "node:assert/strict";

import { newGame, perform, scrollTargetKinds } from "@/lib/rogue/game";
import { ARMORS, RINGS, SCROLLS, WANDS, WEAPONS, makeItem } from "@/lib/rogue/items";
import { spawnMonster } from "@/lib/rogue/monsters";
import { Rng } from "@/lib/rogue/rng";
import { idx, MAP_H, MAP_W, T } from "@/lib/rogue/types";

test("굴착의 지팡이 (digging): 최대 4칸 벽을 부수고 파편 피해를 준다", () => {
    const s = newGame(301);
    const { level } = s;
    const hero = s.heroes[0];

    const x1 = hero.x + 1;
    const x2 = hero.x + 2;
    const x3 = hero.x + 3;
    const y = hero.y;

    level.tiles[idx(x1, y)] = T.WALL_H;
    level.tiles[idx(x2, y)] = T.WALL_V;
    level.tiles[idx(x3, y)] = T.ROCK;

    const m = spawnMonster("B", x2, y, new Rng(1));
    m.hp = 20;
    level.monsters = [m];

    const wand = makeItem("wand", "digging", 991, -1, -1);
    wand.charges = 3;
    wand.letter = "z";
    hero.pack.push(wand);

    const after = perform(s, { t: "zap", letter: "z", dx: 1, dy: 0 });

    assert.equal(after.level.tiles[idx(x1, y)], T.CORRIDOR);
    assert.equal(after.level.tiles[idx(x2, y)], T.CORRIDOR);
    assert.equal(after.level.tiles[idx(x3, y)], T.CORRIDOR);

    assert.ok(m.hp < 20, "몬스터가 파편 피해를 입지 않음");
    assert.ok(after.known["wand:digging"]);
    assert.equal(after.itemUsage["wand:digging"], 1);
});

test("굴착의 지팡이 (digging): 던전 외곽 둘레 벽(경계벽)은 파괴하지 않는다", () => {
    const s = newGame(302);
    const { level } = s;
    const hero = s.heroes[0];

    hero.x = 1;
    hero.y = 10;
    level.tiles[idx(0, 10)] = T.WALL_V;

    const wand = makeItem("wand", "digging", 992, -1, -1);
    wand.charges = 3;
    wand.letter = "z";
    hero.pack.push(wand);

    const after = perform(s, { t: "zap", letter: "z", dx: -1, dy: 0 });
    assert.equal(after.level.tiles[idx(0, 10)], T.WALL_V);
});

test("위치 교환의 지팡이 (swapping): 영웅과 몬스터의 위치를 맞바꾼다", () => {
    const s = newGame(303);
    const { level } = s;
    const hero = s.heroes[0];

    const origHx = hero.x;
    const origHy = hero.y;

    const mx = hero.x + 3;
    const my = hero.y;
    level.tiles[idx(hero.x + 1, hero.y)] = T.FLOOR;
    level.tiles[idx(hero.x + 2, hero.y)] = T.FLOOR;
    level.tiles[idx(mx, my)] = T.FLOOR;

    const m = spawnMonster("O", mx, my, new Rng(1));
    m.frozenTurns = 1;
    level.monsters = [m];

    const wand = makeItem("wand", "swapping", 993, -1, -1);
    wand.charges = 4;
    wand.letter = "z";
    hero.pack.push(wand);

    const after = perform(s, { t: "zap", letter: "z", dx: 1, dy: 0 });

    assert.equal(after.heroes[0].x, mx);
    assert.equal(after.heroes[0].y, my);
    assert.equal(m.x, origHx);
    assert.equal(m.y, origHy);
    assert.equal(m.awake, true);
    assert.ok(after.known["wand:swapping"]);
    assert.equal(after.itemUsage["wand:swapping"], 1);
});

test("돌풍의 지팡이 (gust): 3칸 넉백 및 벽 충돌 시 3d4 피해와 기절을 준다", () => {
    {
        const s = newGame(304);
        const { level } = s;
        const hero = s.heroes[0];

        const mx = hero.x + 1;
        const my = hero.y;
        for (let x = hero.x + 1; x <= hero.x + 5; x++) {
            level.tiles[idx(x, my)] = T.FLOOR;
        }

        const m = spawnMonster("E", mx, my, new Rng(1));
        m.hp = 30;
        m.frozenTurns = 1;
        level.monsters = [m];

        const wand = makeItem("wand", "gust", 994, -1, -1);
        wand.charges = 5;
        wand.letter = "z";
        hero.pack.push(wand);

        const after = perform(s, { t: "zap", letter: "z", dx: 1, dy: 0 });
        assert.equal(m.x, mx + 3);
        assert.equal(m.hp, 30);
    }

    {
        const s = newGame(305);
        const { level } = s;
        const hero = s.heroes[0];

        const mx = hero.x + 1;
        const my = hero.y;
        level.tiles[idx(mx, my)] = T.FLOOR;
        level.tiles[idx(mx + 1, my)] = T.WALL_V;

        const m = spawnMonster("K", mx, my, new Rng(1));
        m.hp = 30;
        level.monsters = [m];

        const wand = makeItem("wand", "gust", 995, -1, -1);
        wand.charges = 5;
        wand.letter = "z";
        hero.pack.push(wand);

        const after = perform(s, { t: "zap", letter: "z", dx: 1, dy: 0 });
        assert.equal(m.x, mx);
        assert.ok(m.hp < 30);
        assert.equal(m.speed, -1);
        assert.ok(after.known["wand:gust"]);
    }
});

test("재련의 주문서 (transmutation): 무기, 갑옷, 반지를 같은 분류의 다른 장비로 재련한다", () => {
    {
        const s = newGame(306);
        const scr = makeItem("scroll", "transmutation", 996, -1, -1);
        scr.letter = "s";
        s.heroes[0].pack.push(scr);
        s.known["scroll:transmutation"] = true;

        const kinds = scrollTargetKinds(s, "s");
        assert.deepEqual(kinds, ["weapon", "armor", "ring"]);
    }

    {
        const s = newGame(307);
        const scr = makeItem("scroll", "transmutation", 997, -1, -1);
        scr.letter = "s";
        const wep = makeItem("weapon", "dagger", 998, -1, -1);
        wep.letter = "w";
        wep.plusHit = 2;
        wep.plusDam = 2;
        s.heroes[0].pack.push(scr, wep);
        s.known["scroll:transmutation"] = true;

        const after = perform(s, { t: "read", letter: "s", target: "w" });
        const transmuted = after.heroes[0].pack.find((p) => p.id === wep.id)!;
        assert.ok(transmuted);
        assert.equal(transmuted.kind, "weapon");
        assert.notEqual(transmuted.type, "dagger");
        assert.ok(WEAPONS[transmuted.type], "유효한 무기 타입이어야 함");
        assert.ok(after.known[`weapon:${transmuted.type}`]);
        assert.ok(after.known["scroll:transmutation"]);
        assert.equal(after.itemUsage["scroll:transmutation"], 1);
    }

    {
        const s = newGame(308);
        const scr = makeItem("scroll", "transmutation", 999, -1, -1);
        scr.letter = "s";
        const arm = makeItem("armor", "leather", 1000, -1, -1);
        arm.letter = "u";
        s.heroes[0].pack.push(scr, arm);
        s.known["scroll:transmutation"] = true;

        const after = perform(s, { t: "read", letter: "s", target: "u" });
        const transmuted = after.heroes[0].pack.find((p) => p.id === arm.id)!;
        assert.ok(transmuted);
        assert.equal(transmuted.kind, "armor");
        assert.notEqual(transmuted.type, "leather");
        assert.ok(ARMORS[transmuted.type], "유효한 갑옷 타입이어야 함");
        assert.ok(after.known[`armor:${transmuted.type}`]);
    }

    {
        const s = newGame(309);
        const scr = makeItem("scroll", "transmutation", 1001, -1, -1);
        scr.letter = "s";
        const ring = makeItem("ring", "protection", 1002, -1, -1);
        ring.letter = "r";
        s.heroes[0].pack.push(scr, ring);
        s.known["scroll:transmutation"] = true;

        const after = perform(s, { t: "read", letter: "s", target: "r" });
        const transmuted = after.heroes[0].pack.find((p) => p.id === ring.id)!;
        assert.ok(transmuted);
        assert.equal(transmuted.kind, "ring");
        assert.notEqual(transmuted.type, "protection");
        assert.ok(RINGS[transmuted.type], "유효한 반지 타입이어야 함");
        assert.ok(after.known[`ring:${transmuted.type}`]);
    }
});

test("정체를 모르는 주문서는 대상을 안 묻고 몸에 걸친 것에 걸린다", () => {
    const armed = (seed: number) => {
        const s = newGame(seed);
        const hero = s.heroes[0];
        const scr = makeItem("scroll", "transmutation", 9100, -1, -1);
        scr.letter = "s";
        hero.pack.push(scr);
        return { s, hero };
    };

    {
        const { s } = armed(9001);
        assert.equal(scrollTargetKinds(s, "s"), null, "모르는 주문서인데 대상 목록을 내줬다 — 창 제목으로 정체가 샌다");
    }

    {
        const { s, hero } = armed(9002);
        const spare = makeItem("weapon", "dagger", 9101, -1, -1);
        spare.letter = "x";
        hero.pack.push(spare);
        const wielded = hero.pack.find((p) => p.id === hero.weaponId)!;
        const wasType = wielded.type;

        const after = perform(s, { t: "read", letter: "s", target: "x" });
        const now = after.heroes[0];
        assert.notEqual(now.pack.find((p) => p.id === wielded.id)!.type, wasType, "쥔 무기가 안 바뀌었다");
        assert.equal(now.pack.find((p) => p.id === spare.id)!.type, "dagger", "고른 척한 배낭 속 무기가 바뀌었다 — 모르는 주문서는 고를 수 없어야 한다");
        assert.ok(!now.pack.some((p) => p.id === 9100), "주문서가 안 탔다");
        assert.ok(after.known["scroll:transmutation"], "읽었는데도 정체를 모른다");
    }

    {
        const { s, hero } = armed(9003);
        hero.weaponId = null;
        hero.armorId = null;
        hero.leftRingId = null;
        hero.rightRingId = null;
        const turn = s.turn;

        const after = perform(s, { t: "read", letter: "s" });
        assert.ok(!after.heroes[0].pack.some((p) => p.id === 9100), "걸 것이 없다고 주문서가 남았다 — 되풀이하면 공짜 감정이 된다");
        assert.ok(after.turn > turn, "턴이 안 갔다");
        assert.ok(after.known["scroll:transmutation"], "읽었는데도 정체를 모른다");
    }

    {
        const { s } = armed(9004);
        s.known["scroll:transmutation"] = true;
        assert.deepEqual(scrollTargetKinds(s, "s"), ["weapon", "armor", "ring"], "아는 재련인데 대상을 안 묻는다");
        const before = s.turn;
        const after = perform(s, { t: "read", letter: "s" });
        assert.equal(after.turn, before, "대상 없이 읽었는데 턴이 갔다");
        assert.ok(after.heroes[0].pack.some((p) => p.id === 9100), "대상 없이 읽었는데 주문서가 탔다");
    }
});
