
import { test } from "node:test";
import assert from "node:assert/strict";

import { buildLevel, reachable } from "@/lib/rogue/dungeon";
import { Rng } from "@/lib/rogue/rng";
import { MAP_H, MAP_W, T, fountainsOf, idx, walkable, type Tile } from "@/lib/rogue/types";

function anchorOf(r: { x: number; y: number; w: number; h: number; gone: boolean }) {
    return r.gone ? { x: r.x, y: r.y } : { x: r.x + 1, y: r.y + 1 };
}

test("층은 끊기지 않는다 — 방도 계단도 걸어서 닿는다", () => {
    {
        for (let seed = 1; seed <= 60; seed++) {
            for (const depth of [1, 2, 7, 13, 20, 26]) {
                const rng = new Rng(seed * 7919 + depth);
                const level = buildLevel(depth, rng);
                const rooms = level.rooms;
                const base = anchorOf(rooms[0]);
                for (let i = 1; i < rooms.length; i++) {
                    if (rooms[i].vault) continue;
                    const target = anchorOf(rooms[i]);
                    assert.ok(
                        reachable(level, base, target),
                        `시드 ${seed} 깊이 ${depth}: 방 0 에서 방 ${i} 로 못 간다`,
                    );
                }
            }
        }
    }

    {
        for (let seed = 1; seed <= 60; seed++) {
            const depth = 1 + (seed % 26);
            const rng = new Rng(seed * 104729);
            const level = buildLevel(depth, rng);
            const base = anchorOf(level.rooms[0]);
            assert.ok(reachable(level, base, level.stairs), `시드 ${seed}: 내려가는 계단에 못 간다`);
            assert.ok(level.upStairs, "올라가는 계단이 없다");
            assert.ok(reachable(level, base, level.upStairs!), `시드 ${seed}: 올라가는 계단에 못 간다`);
        }
    }

    {
        for (let seed = 1; seed <= 40; seed++) {
            const level = buildLevel(1 + (seed % 26), new Rng(seed * 31337));
            assert.equal(level.tiles[idx(level.stairs.x, level.stairs.y)], T.STAIRS);
            const up = level.upStairs!;
            assert.ok(
                walkable(level.tiles[idx(up.x, up.y)] as Tile),
                "올라가는 계단이 벽 속에 박혔다",
            );
        }
    }
});

test("특수 분수방에는 서로 다른 자리에 2~4개의 분수가 선다", () => {
    let found = false;
    for (let seed = 1; seed <= 2000 && !found; seed++) {
        const level = buildLevel(15, new Rng(seed));
        if (level.special?.kind !== "fountain") continue;
        found = true;
        const room = level.rooms[level.special.room];
        const inRoom = fountainsOf(level).filter((f) =>
            f.x > room.x && f.x < room.x + room.w - 1 && f.y > room.y && f.y < room.y + room.h - 1,
        );
        assert.ok(inRoom.length >= 2 && inRoom.length <= 4, `분수방에 ${inRoom.length}개가 있다`);
        assert.equal(new Set(inRoom.map(({ x, y }) => `${x},${y}`)).size, inRoom.length);
    }
    assert.ok(found, "검사한 시드에서 분수방이 한 번도 나오지 않았다");
});

test("같은 시드는 같은 층이고, 방은 안 겹친다", () => {
    {
        const a = buildLevel(9, new Rng(4242));
        const b = buildLevel(9, new Rng(4242));
        assert.deepEqual(Array.from(a.tiles), Array.from(b.tiles));
        assert.deepEqual(a.stairs, b.stairs);
        assert.deepEqual(a.rooms, b.rooms);
    }

    {
        for (let seed = 1; seed <= 40; seed++) {
            const level = buildLevel(1 + (seed % 26), new Rng(seed * 7717));
            const real = level.rooms.filter((r) => !r.gone);
            for (let i = 0; i < real.length; i++) {
                for (let j = i + 1; j < real.length; j++) {
                    const a = real[i];
                    const b = real[j];
                    const overlap =
                        a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
                    assert.ok(!overlap, `시드 ${seed}: 방 ${i} 와 ${j} 가 겹친다`);
                }
            }
        }
    }
});

test("1층은 밝고, 지도 밖으로 새는 칸이 없다", () => {
    {
        for (let seed = 1; seed <= 20; seed++) {
            const level = buildLevel(1, new Rng(seed * 911));
            assert.ok(level.rooms.every((r) => r.gone || !r.dark));
            assert.ok(level.rooms.every((r) => !r.gone), "1층에는 「없는 방」이 없다");
        }
    }

    {
        const level = buildLevel(13, new Rng(2024));
        assert.equal(level.tiles.length, MAP_W * MAP_H);
        for (let x = 0; x < MAP_W; x++) {
            assert.notEqual(level.tiles[idx(x, MAP_H - 1)], T.FLOOR);
        }
    }
});
