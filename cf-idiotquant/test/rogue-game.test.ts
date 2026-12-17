
import { test } from "node:test";
import assert from "node:assert/strict";

import { newGame, perform, score, type Command } from "@/lib/rogue/game";
import { hungerOf } from "@/lib/rogue/hero";
import { ALL_DIRS, idx, walkable, type GameState, type Tile } from "@/lib/rogue/types";
import { makeItem } from "@/lib/rogue/items";
import { Rng } from "@/lib/rogue/rng";


test("새 판은 내려온 계단 위에서 — 다만 함정으로 떨어지면 아니다", () => {
    {
        for (let seed = 1; seed <= 40; seed++) {
            const s = newGame(seed);
            const { level } = s;
            const hero = s.heroes[0];
            assert.ok(walkable(level.tiles[idx(hero.x, hero.y)] as Tile), `시드 ${seed}: 벽에서 시작했다`);
            assert.equal(level.depth, 1);
            assert.equal(s.phase, "playing");
            assert.ok(hero.hp > 0 && hero.hp === hero.maxHp);
            assert.equal(hero.pack.length, hero.pack.some((it) => it.type === "anduril") ? 4 : 3);
            assert.ok(hero.weaponId !== null && hero.armorId !== null);
        }
    }

    {
        for (let seed = 1; seed <= 60; seed++) {
            const s = newGame(seed);
            assert.deepEqual(
                { x: s.heroes[0].x, y: s.heroes[0].y },
                s.level.upStairs,
                `시드 ${seed}: 내려온 계단이 아닌 데서 시작했다`,
            );
            const tried = perform(s, { t: "ascend" });
            assert.ok(tried.messages.some((m) => m.includes("증표 없이")), `시드 ${seed}: 발밑이 나가는 문이 아니다`);
        }
    }

    {
        let seen = false;
        for (let seed = 1; seed <= 60 && !seen; seed++) {
            let s = newGame(seed);
            s.heroes[0].x = s.level.stairs.x;
            s.heroes[0].y = s.level.stairs.y;
            s = perform(s, { t: "descend" });
            const dir = ALL_DIRS.find((d) =>
                walkable(s.level.tiles[idx(s.heroes[0].x + d.dx, s.heroes[0].y + d.dy)] as Tile),
            );
            if (!dir) continue;
            s.level.traps = [{ x: s.heroes[0].x + dir.dx, y: s.heroes[0].y + dir.dy, kind: "trapdoor", found: true }];
            s.level.monsters = [];
            const after = perform(s, { t: "move", dx: dir.dx, dy: dir.dy });
            if (after.level.depth !== 3) continue;
            seen = true;
            assert.notDeepEqual(
                { x: after.heroes[0].x, y: after.heroes[0].y },
                after.level.upStairs,
                "떨어졌는데 계단 위에 섰다",
            );
        }
        assert.ok(seen, "예순 판을 돌려도 함정 문에 한 번도 못 떨어졌다");
    }
});

test("한 걸음이 배고픔 하나 — 문턱에서만 단계가 바뀐다", () => {
    {
        let s0 = newGame(1);
        let blocked = ALL_DIRS.find(
            (d) => !walkable(s0.level.tiles[idx(s0.heroes[0].x + d.dx, s0.heroes[0].y + d.dy)] as Tile),
        );
        for (let seed = 2; !blocked && seed <= 100; seed++) {
            s0 = newGame(seed);
            blocked = ALL_DIRS.find(
                (d) => !walkable(s0.level.tiles[idx(s0.heroes[0].x + d.dx, s0.heroes[0].y + d.dy)] as Tile),
            );
        }
        assert.ok(blocked, "사방이 뚫린 자리에서 시작해 이 테스트를 못 한다");
        const before = { turn: s0.turn, food: s0.heroes[0].food };
        const s1 = perform(s0, { t: "move", dx: blocked!.dx, dy: blocked!.dy });
        assert.equal(s1.turn, before.turn, "벽에 부딪혔는데 턴이 갔다");
        assert.equal(s1.heroes[0].food, before.food, "벽에 부딪혔는데 배가 고파졌다");
    }

    {
        let s = newGame(11);
        const start = s.heroes[0].food;
        const startTurn = s.turn;
        for (let i = 0; i < 60; i++) s = perform(s, { t: "rest" });
        const turns = s.turn - startTurn;
        assert.ok(turns > 0, "한 턴도 안 갔다");
        assert.equal(s.heroes[0].food, start - turns, `턴 ${turns} 인데 식량은 ${start - s.heroes[0].food} 줄었다`);
    }

    {
        const s = newGame(1);
        s.heroes[0].food = 1000;
        assert.equal(hungerOf(s.heroes[0]), "");
        s.heroes[0].food = 300;
        assert.equal(hungerOf(s.heroes[0]), "Hungry");
        s.heroes[0].food = 150;
        assert.equal(hungerOf(s.heroes[0]), "Weak");
        s.heroes[0].food = 20;
        assert.equal(hungerOf(s.heroes[0]), "Faint");
    }
});

test("1층은 증표로만 나가고, 아래층에서는 물러설 수 있다", () => {
    {
        const s0 = newGame(5);
        const up = s0.level.upStairs!;
        s0.heroes[0].x = up.x;
        s0.heroes[0].y = up.y;
        const s1 = perform(s0, { t: "ascend" });
        assert.equal(s1.phase, "playing");
        assert.equal(s1.level.depth, 1, "증표 없이 1층에서 나갔다");
        assert.ok(s1.messages.some((m) => m.includes("증표 없이")), s1.messages.slice(-3).join(" / "));

        s1.heroes[0].hasAmulet = true;
        const s2 = perform(s1, { t: "ascend" });
        assert.equal(s2.phase, "won");
        assert.ok(score(s2) >= 10000, "증표는 점수에 크게 얹힌다");
    }

    {
        let s = godown(godown(newGame(55)));
        assert.equal(s.level.depth, 3);
        assert.equal(s.deepest, 3);

        assert.equal(s.heroes[0].hasAmulet, false);
        s = perform(s, { t: "ascend" });
        assert.equal(s.level.depth, 2, "증표가 없다고 아래층에서까지 막혔다");
        assert.equal(s.deepest, 3);
    }
});

function godown(s: GameState): GameState {
    s.heroes[0].x = s.level.stairs.x;
    s.heroes[0].y = s.level.stairs.y;
    return perform(s, { t: "descend" });
}

test("되돌아간 층은 떠난 그대로다 — 지도도 물건도 안 불어난다", () => {
    {
        let s = godown(newGame(56));
        s.level.traps = [];
        const tiles = Array.from(s.level.tiles);
        for (let i = 0; i < 30; i++) s = perform(s, { t: "move", dx: i % 2 ? 1 : 0, dy: i % 2 ? 0 : 1 });
        const lit = Array.from(s.level.flags).filter((f) => f > 0).length;
        assert.ok(lit > 0, "걸었는데 아무것도 안 밝혀졌다");

        s = godown(s);
        s = perform(s, { t: "ascend" });
        assert.equal(s.level.depth, 2);
        assert.deepEqual(Array.from(s.level.tiles), tiles, "같은 층이 안 돌아왔다");
        assert.ok(
            Array.from(s.level.flags).filter((f) => f > 0).length >= lit,
            "밝혀 둔 기억이 사라졌다",
        );
    }

    {
        let s = godown(newGame(57));
        const items = s.level.items.length;
        const monsters = s.level.monsters.length;

        for (let i = 0; i < 3; i++) {
            s = godown(s);
            s = perform(s, { t: "ascend" });
            assert.equal(s.level.depth, 2);
        }
        assert.ok(s.level.items.length <= items, `물건이 ${items} → ${s.level.items.length} 로 늘었다`);
        assert.ok(
            s.level.monsters.length <= monsters,
            `몬스터가 ${monsters} → ${s.level.monsters.length} 로 늘었다`,
        );
    }

    {
        let s = godown(newGame(58));
        const dagger = makeItem("weapon", "dagger", 970, -1, -1);
        dagger.letter = "z";
        s.heroes[0].pack.push(dagger);
        s = perform(s, { t: "drop", letter: "z" });
        const where = { x: s.heroes[0].x, y: s.heroes[0].y };
        assert.ok(s.level.items.some((i) => i.id === 970), "안 내려놓아졌다");

        s = godown(s);
        s = perform(s, { t: "ascend" });
        const back = s.level.items.find((i) => i.id === 970);
        assert.ok(back, "두고 온 단검이 사라졌다");
        assert.deepEqual({ x: back!.x, y: back!.y }, where, "단검이 딴 자리로 갔다");
    }
});

test("막 굴려도 안 터진다 — 스무 판 × 이천 턴", () => {
    for (let seed = 1; seed <= 20; seed++) {
        const rng = new Rng(seed * 7717);
        let s = newGame(seed);
        for (let i = 0; i < 2000 && s.phase === "playing"; i++) {
            const r = rng.rnd(100);
            let cmd: Command;
            if (r < 78) {
                const d = rng.pick(ALL_DIRS)!;
                cmd = { t: "move", dx: d.dx, dy: d.dy };
            } else if (r < 80) cmd = { t: "pickup" };
            else if (r < 83) cmd = { t: "descend" };
            else if (r < 84) cmd = { t: "ascend" };
            else if (r < 87) cmd = { t: "search" };
            else {
                const it = rng.pick(s.heroes[0].pack);
                const letter = it?.letter ?? "a";
                const d = rng.pick(ALL_DIRS)!;
                cmd =
                    r < 89
                        ? { t: "quaff", letter }
                        : r < 91
                          ? { t: "read", letter }
                          : r < 92
                            ? { t: "eat", letter }
                            : r < 93
                              ? { t: "wield", letter }
                              : r < 94
                                ? { t: "wear", letter }
                                : r < 95
                                  ? { t: "putOn", letter }
                                  : r < 96
                                    ? { t: "removeRing", letter }
                                    : r < 97
                                      ? { t: "drop", letter }
                                      : r < 98
                                        ? { t: "zap", letter, dx: d.dx, dy: d.dy }
                                        : { t: "throw", letter, dx: d.dx, dy: d.dy };
            }
            s = perform(s, cmd);

            assert.ok(
                walkable(s.level.tiles[idx(s.heroes[0].x, s.heroes[0].y)] as Tile),
                `시드 ${seed} 턴 ${i}: 벽 속에 서 있다`,
            );
            assert.ok(s.heroes[0].hp <= s.heroes[0].maxHp, "체력이 최대를 넘었다");
            assert.ok(s.level.depth >= 1, "0층으로 내려갔다");
            assert.ok(
                s.level.monsters.every((m) => m.hp > 0),
                "죽은 몬스터가 판에 남았다",
            );
            assert.ok(
                new Set(s.heroes[0].pack.map((p) => p.letter)).size === s.heroes[0].pack.length,
                "배낭에 같은 자리가 둘이다",
            );
            for (const id of [s.heroes[0].weaponId, s.heroes[0].armorId, s.heroes[0].leftRingId, s.heroes[0].rightRingId]) {
                if (id === null) continue;
                assert.ok(s.heroes[0].pack.some((p) => p.id === id), `걸친 물건 ${id} 가 배낭에 없다`);
            }
            assert.ok(
                s.heroes[0].leftRingId === null || s.heroes[0].leftRingId !== s.heroes[0].rightRingId,
                "같은 반지를 양손에 꼈다",
            );
            assert.ok(
                s.level.items.every((it) => it.x >= 0 && it.y >= 0),
                "바닥의 물건이 좌표를 잃었다",
            );
        }
    }
});
