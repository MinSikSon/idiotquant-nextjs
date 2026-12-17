
import { test } from "node:test";
import assert from "node:assert/strict";

import {
    inVault,
    buildLevel,
    effectiveArea,
    floorQuota,
    freeSpot,
    itemSpots,
    roomArea,
    roomWeight,
    shapeFactor,
} from "@/lib/rogue/dungeon";
import { Rng } from "@/lib/rogue/rng";
import { MAP_H, MAP_W, T, idx, inBounds, walkable, type Level, type Tile } from "@/lib/rogue/types";

const SEEDS = 80;
const DEPTHS = [1, 2, 5, 7, 11, 13, 17, 20, 23, 26];

const N4: [number, number][] = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
];
function* levels() {
    for (let seed = 1; seed <= SEEDS; seed++) {
        for (const depth of DEPTHS) {
            yield {
                level: buildLevel(depth, new Rng(seed * 7919 + depth)),
                tag: `시드 ${seed} 깊이 ${depth}`,
            };
        }
    }
}

function inMazeInterior(level: Level, x: number, y: number): boolean {
    return level.rooms.some(
        (r) => r.maze && !r.gone && x > r.x && x < r.x + r.w - 1 && y > r.y && y < r.y + r.h - 1,
    );
}

function openNbrs(level: Level, x: number, y: number, secretToo = false): number {
    return N4.filter(([dx, dy]) => {
        if (!inBounds(x + dx, y + dy)) return false;
        const t = level.tiles[idx(x + dx, y + dy)] as Tile;
        return walkable(t) || (secretToo && t === T.SECRET);
    }).length;
}

function flood(level: Level, from: { x: number; y: number }, secretToo: boolean): Uint8Array {
    const seen = new Uint8Array(MAP_W * MAP_H);
    const stack = [from];
    seen[idx(from.x, from.y)] = 1;
    while (stack.length) {
        const p = stack.pop()!;
        for (const [dx, dy] of N4) {
            const nx = p.x + dx;
            const ny = p.y + dy;
            if (!inBounds(nx, ny) || seen[idx(nx, ny)]) continue;
            const t = level.tiles[idx(nx, ny)] as Tile;
            if (!walkable(t) && !(secretToo && t === T.SECRET)) continue;
            seen[idx(nx, ny)] = 1;
            stack.push({ x: nx, y: ny });
        }
    }
    return seen;
}

test("계단도 비밀문도 막히지 않는다", () => {
    {
        for (const { level, tag } of levels()) {
            assert.ok(
                openNbrs(level, level.stairs.x, level.stairs.y) > 0,
                `${tag}: 내려가는 계단(${level.stairs.x},${level.stairs.y}) 사방이 막혔다`,
            );
            const up = level.upStairs!;
            assert.ok(
                openNbrs(level, up.x, up.y) > 0,
                `${tag}: 올라가는 계단(${up.x},${up.y}) 사방이 막혔다`,
            );
        }
    }

    {
        for (const { level, tag } of levels()) {
            const seen = flood(level, level.stairs, true);
            for (let y = 0; y < MAP_H; y++) {
                for (let x = 0; x < MAP_W; x++) {
                    if (!walkable(level.tiles[idx(x, y)] as Tile)) continue;
                    if (inVault(level, x, y)) continue;
                    assert.ok(seen[idx(x, y)], `${tag}: (${x},${y}) 에 아무 데서도 못 간다`);
                }
            }
        }
    }
});

test("놓을 자리는 방의 넓이를 태워 고른다", () => {
    {
        const rng = new Rng(20260915);
        const bands = [
            { lo: 0, hi: 9, rooms: 0, filled: 0 },
            { lo: 10, hi: 19, rooms: 0, filled: 0 },
            { lo: 20, hi: 34, rooms: 0, filled: 0 },
            { lo: 35, hi: 9999, rooms: 0, filled: 0 },
        ];

        for (let i = 0; i < 600; i++) {
            const level = buildLevel(1 + (i % 26), rng);
            const spots = [0, 1, 2].map(() => freeSpot(level, rng, []));
            for (const r of level.rooms) {
                if (r.gone || r.maze) continue;
                const band = bands.find((b) => roomArea(r) >= b.lo && roomArea(r) <= b.hi);
                if (!band) continue;
                band.rooms++;
                const inside = (p: { x: number; y: number }) =>
                    p.x > r.x && p.x < r.x + r.w - 1 && p.y > r.y && p.y < r.y + r.h - 1;
                if (spots.some(inside)) band.filled++;
            }
        }

        const rate = bands.map((b) => (b.rooms > 0 ? b.filled / b.rooms : 0));
        for (const b of bands) assert.ok(b.rooms > 100, `${b.lo}~${b.hi} 칸짜리 방이 ${b.rooms}개뿐이라 못 잰다`);

        for (let i = 1; i < rate.length; i++) {
            assert.ok(
                rate[i] > rate[i - 1],
                `${bands[i].lo}칸 띠(${(rate[i] * 100).toFixed(0)}%)가 그 아래 띠` +
                    `(${(rate[i - 1] * 100).toFixed(0)}%)보다 안 높다`,
            );
        }
        assert.ok(
            rate[3] > rate[0] * 2,
            `넓은 방 ${(rate[3] * 100).toFixed(0)}% 가 좁은 방 ${(rate[0] * 100).toFixed(0)}% 의 두 배가 안 된다`,
        );
    }

    {
        assert.equal(roomArea({ x: 0, y: 0, w: 5, h: 4, dark: false, gone: false, maze: false }), 6);
        assert.equal(roomArea({ x: 0, y: 0, w: 3, h: 3, dark: false, gone: false, maze: false }), 1);
        assert.equal(roomArea({ x: 9, y: 9, w: 1, h: 1, dark: false, gone: true, maze: false }), 1);
    }
});

test("길 끝은 반드시 어딘가로 이어진다", () => {
    {
        for (const { level, tag } of levels()) {
            for (let y = 0; y < MAP_H; y++) {
                for (let x = 0; x < MAP_W; x++) {
                    const t = level.tiles[idx(x, y)] as Tile;
                    if (t !== T.CORRIDOR && t !== T.PASSAGE) continue;
                    if (inMazeInterior(level, x, y)) continue;
                    assert.ok(
                        openNbrs(level, x, y, true) > 1,
                        `${tag}: (${x},${y}) 의 길이 한쪽만 뚫려 있다 — 어디로도 안 간다`,
                    );
                }
            }
        }
    }

    {
        for (const { level, tag } of levels()) {
            const rooms = level.rooms.filter((r) => !r.gone);
            const start = { x: rooms[0].x + 1, y: rooms[0].y + 1 };
            const seen = flood(level, start, true);
            for (let y = 0; y < MAP_H; y++) {
                for (let x = 0; x < MAP_W; x++) {
                    const t = level.tiles[idx(x, y)] as Tile;
                    if (t !== T.CORRIDOR && t !== T.PASSAGE) continue;
                    assert.ok(seen[idx(x, y)], `${tag}: (${x},${y}) 의 복도가 어느 방과도 안 이어진다`);
                }
            }
        }
    }
});

test("회랑은 깎고 초대형은 꺾는다 — 감쇠와 상한", () => {
    {
        assert.equal(shapeFactor(6, 6), 1, "정사각을 깎는다");
        assert.equal(shapeFactor(10, 4), 1, "ρ=2.5 까지는 안 깎아야 한다");
        assert.ok(shapeFactor(12, 4) < 1, "ρ=3 을 안 깎는다");

        let last = 1;
        for (const a of [3, 4, 5, 6, 8, 10, 12, 14]) {
            const s = shapeFactor(a, 1);
            assert.ok(s <= last, `${a}×1 이 그 앞보다 안 줄었다`);
            assert.ok(s > 0, "감쇠가 0 이나 음수가 됐다 — 방이 영영 안 뽑힌다");
            last = s;
        }
        assert.ok(shapeFactor(14, 1) < 0.5, `14×1 통로가 ${shapeFactor(14, 1).toFixed(2)} 로 덜 깎였다`);
    }

    {
        const rng = new Rng(31415);
        const level = buildLevel(3, rng);
        const rows = level.rooms
            .filter((r) => !r.gone)
            .map((r) => ({ a: effectiveArea(level, r), w: roomWeight(level, r) }))
            .sort((p, q) => p.a - q.a);
        for (let i = 1; i < rows.length; i++) {
            assert.ok(rows[i].w >= rows[i - 1].w, "넓은 방이 좁은 방보다 안 무겁다");
        }
        for (const row of rows) assert.ok(row.w <= 32, `가중치 ${row.w} 가 상한을 넘었다`);

        const hall = { x: 0, y: 0, w: 22, h: 22, dark: false, gone: false, maze: false };
        const wide = buildLevel(3, new Rng(1));
        wide.rooms = [hall];
        assert.equal(roomWeight(wide, hall), 32, "초대형 방에서 상한이 안 물었다");
    }
});

test("총량은 층이 정하고 방이 나눠 갖는다 — 쿼터와 배분", () => {
    {
        const rng = new Rng(777);
        const seen: Record<number, number[]> = {};
        for (const d of [1, 5, 10, 20, 26]) {
            seen[d] = [];
            for (let i = 0; i < 400; i++) {
                const n = floorQuota(d, rng);
                assert.ok(n >= 2 && n <= 7, `${d}층 쿼터가 ${n} 이다`);
                seen[d].push(n);
            }
        }
        const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
        assert.ok(mean(seen[26]) > mean(seen[1]), "26층이 1층보다 안 후하다");
        assert.ok(mean(seen[26]) < mean(seen[1]) * 1.7, "깊은 층이 너무 후하다");
    }

    {
        const rng = new Rng(20260916);
        for (let i = 0; i < 300; i++) {
            const level = buildLevel(1 + (i % 26), rng);
            const n = floorQuota(level.depth, rng);
            const spots = itemSpots(level, n, rng, []);
            assert.equal(spots.length, n, `${level.depth}층에서 ${n} 을 시켰는데 ${spots.length} 이 나왔다`);
            for (const p of spots) {
                assert.ok(walkable(level.tiles[idx(p.x, p.y)] as Tile), "바위 속에 물건을 놓았다");
            }
            const keys = new Set(spots.map((p) => `${p.x},${p.y}`));
            assert.equal(keys.size, spots.length, "한 칸에 둘을 놓았다");
        }
        assert.deepEqual(itemSpots(buildLevel(1, rng), 0, rng, []), []);
    }

    {
        const rng = new Rng(20260917);
        let big = 0;
        let bigEmpty = 0;
        let over = 0;
        let clumped = 0;
        let floors = 0;

        for (let i = 0; i < 500; i++) {
            const level = buildLevel(1 + (i % 26), rng);
            const spots = itemSpots(level, floorQuota(level.depth, rng), rng, []);
            floors++;
            for (const r of level.rooms) {
                if (r.gone || r.vault) continue;
                const got = spots.filter(
                    (p) => p.x > r.x && p.x < r.x + r.w - 1 && p.y > r.y && p.y < r.y + r.h - 1,
                ).length;
                if (got > 3) over++;
                if (got >= 2) clumped++;
                if (effectiveArea(level, r) >= 24) {
                    big++;
                    if (got === 0) bigEmpty++;
                }
            }
        }

        assert.ok(big > 300, `넓은 방 표본이 ${big} 개뿐이라 못 잰다`);
        assert.equal(over, 0, `한 방에 넷 이상 놓인 층이 ${over} 번 있다`);
        assert.ok(
            bigEmpty / big < 0.16,
            `넓은 방이 ${((bigEmpty / big) * 100).toFixed(1)}% 나 비어 있다 — 배분이 안 듣는다`,
        );
        assert.ok(clumped / floors < 0.5, `한 방에 둘 이상이 층마다 ${(clumped / floors).toFixed(2)} 번이다`);
    }

    {
        const rng = new Rng(20260918);
        let pairs = 0;
        let touching = 0;
        for (let i = 0; i < 400; i++) {
            const level = buildLevel(1 + (i % 26), rng);
            const spots = itemSpots(level, 5, rng, []);
            for (let a = 0; a < spots.length; a++) {
                for (let b = a + 1; b < spots.length; b++) {
                    pairs++;
                    if (Math.abs(spots[a].x - spots[b].x) <= 1 && Math.abs(spots[a].y - spots[b].y) <= 1) {
                        touching++;
                    }
                }
            }
        }
        assert.ok(pairs > 1000, "짝이 모자라 못 잰다");
        assert.ok(
            touching / pairs < 0.002,
            `${((touching / pairs) * 100).toFixed(2)}% 가 붙어 놓였다 — 흩어 놓기가 안 듣는다`,
        );
    }

    {
        const rng = new Rng(20260919);
        const seen: number[] = [];
        for (let i = 0; i < 400 && seen.length < 60; i++) {
            const level = buildLevel(8 + (i % 19), rng);
            for (const r of level.rooms) {
                if (!r.maze || r.gone) continue;
                seen.push(effectiveArea(level, r) / roomArea(r));
            }
        }
        assert.ok(seen.length >= 20, `미로 방이 ${seen.length}개뿐이라 못 잰다`);
        const ratio = seen.reduce((a, b) => a + b, 0) / seen.length;
        assert.ok(ratio < 0.8, `미로 방을 직사각형으로 세고 있다 — 실효/직사각형 = ${ratio.toFixed(3)}`);
    }
});

test("방 안으로 길이 지나가지 않는다 — 미로 방의 문 파기가 방을 뚫고 나가면 안 된다", () => {
    for (let seed = 1; seed <= 120; seed++) {
        const rng = new Rng(seed);
        for (const depth of [1, 5, 12, 20, 26]) {
            const level = buildLevel(depth, rng);
            level.rooms.forEach((r, ri) => {
                if (r.gone || r.maze) return;
                for (let y = r.y + 1; y < r.y + r.h - 1; y++) {
                    for (let x = r.x + 1; x < r.x + r.w - 1; x++) {
                        assert.notEqual(
                            level.tiles[idx(x, y)],
                            T.CORRIDOR,
                            `시드 ${seed}·${depth}층: 방 ${ri} 안(${x},${y})으로 길이 지나간다`,
                        );
                    }
                }
            });
        }
    }
});

test("눈에 보이는 막다른 길은 비밀문 앞뿐이다", () => {
    const N4: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (let seed = 1; seed <= 60; seed++) {
        const rng = new Rng(seed);
        for (const depth of [1, 8, 16, 26]) {
            const level = buildLevel(depth, rng);
            for (let y = 1; y < MAP_H - 1; y++) {
                for (let x = 1; x < MAP_W - 1; x++) {
                    if (level.tiles[idx(x, y)] !== T.CORRIDOR) continue;
                    const open = N4.filter(([dx, dy]) => walkable(level.tiles[idx(x + dx, y + dy)] as Tile));
                    if (open.length > 1) continue;
                    const inMaze = level.rooms.some(
                        (r) => r.maze && x > r.x && x < r.x + r.w - 1 && y > r.y && y < r.y + r.h - 1,
                    );
                    const byGone = level.rooms.some((r) => r.gone && Math.abs(r.x - x) <= 1 && Math.abs(r.y - y) <= 1);
                    const bySecret = N4.some(([dx, dy]) => level.tiles[idx(x + dx, y + dy)] === T.SECRET);
                    assert.ok(
                        inMaze || byGone || bySecret,
                        `시드 ${seed}·${depth}층: (${x},${y})에서 길이 아무 데도 안 닿고 끊긴다`,
                    );
                }
            }
        }
    }
});

test("짙은 안개는 밝은 방만 좁힌다 — 복도의 시야는 그대로다", async () => {
    const { computeFov, isVisible } = await import("@/lib/rogue/fov");
    for (let seed = 1; seed <= 40; seed++) {
        const rng = new Rng(seed);
        const level = buildLevel(3, rng);
        const room = level.rooms.find((r) => !r.dark && !r.gone && !r.maze && r.w >= 8);
        if (!room) continue;
        const at = { x: room.x + 1, y: room.y + 1, blind: 0 };
        const far = { x: room.x + room.w - 2, y: room.y + 1 };
        if (Math.abs(far.x - at.x) < 3) continue;

        level.mutator = undefined;
        computeFov(level, [at]);
        assert.ok(isVisible(level, far.x, far.y), `시드 ${seed}: 밝은 방인데 안쪽이 안 보인다`);

        level.mutator = "fog";
        computeFov(level, [at]);
        assert.ok(!isVisible(level, far.x, far.y), `시드 ${seed}: 안개 속인데 방 저쪽이 보인다`);

        const corridor = (() => {
            for (let y = 1; y < MAP_H - 1; y++)
                for (let x = 1; x < MAP_W - 1; x++)
                    if (
                        level.tiles[idx(x, y)] === T.CORRIDOR &&
                        !N4.some(([dx, dy]) => level.tiles[idx(x + dx, y + dy)] === T.DOOR || level.tiles[idx(x + 2 * dx, y + 2 * dy)] === T.DOOR)
                    ) return { x, y, blind: 0 };
            return null;
        })();
        if (!corridor) continue;
        const ring2 = (): boolean[] => {
            const out: boolean[] = [];
            for (let dy = -2; dy <= 2; dy++)
                for (let dx = -2; dx <= 2; dx++)
                    if (Math.max(Math.abs(dx), Math.abs(dy)) === 2)
                        out.push(isVisible(level, corridor.x + dx, corridor.y + dy));
            return out;
        };
        for (const m of ["fog", undefined] as const) {
            level.mutator = m;
            computeFov(level, [corridor]);
            assert.ok(!ring2().some(Boolean), `시드 ${seed}: 복도에서 두 칸이 보인다 (${m ?? "평소"})`);
        }
        return;
    }
});

test("밝은 방은 곧은 복도 다섯 칸 전부터 좁게 보이고, 다가가면 더 열린다", async () => {
    const { computeFov, isVisible } = await import("@/lib/rogue/fov");
    const room = { x: 10, y: 8, w: 9, h: 7, dark: false, gone: false, maze: false };
    const tiles = new Uint8Array(MAP_W * MAP_H).fill(T.ROCK);
    const roomAt = new Int8Array(MAP_W * MAP_H).fill(-1);
    for (let y = room.y; y < room.y + room.h; y++) {
        for (let x = room.x; x < room.x + room.w; x++) {
            tiles[idx(x, y)] = T.WALL_H;
            if (x > room.x && x < room.x + room.w - 1 && y > room.y && y < room.y + room.h - 1) {
                tiles[idx(x, y)] = T.FLOOR;
                roomAt[idx(x, y)] = 0;
            }
        }
    }
    tiles[idx(10, 11)] = T.DOOR;
    for (let x = 4; x <= 9; x++) tiles[idx(x, 11)] = T.CORRIDOR;
    tiles[idx(5, 10)] = T.CORRIDOR;
    const level = { tiles, roomAt, rooms: [room], flags: new Uint8Array(MAP_W * MAP_H) } as Level;

    computeFov(level, [{ x: 4, y: 11 }]);
    assert.ok(!isVisible(level, 17, 11), "입구 여섯 칸 전부터 방이 보인다");
    computeFov(level, [{ x: 5, y: 11 }]);
    assert.ok(isVisible(level, 17, 11), "입구 다섯 칸 전에서 밝은 방의 안쪽이 안 보인다");
    assert.ok(!isVisible(level, 17, 9), "먼 복도에서 방 전체가 한꺼번에 드러난다");
    computeFov(level, [{ x: 8, y: 11 }]);
    assert.ok(isVisible(level, 17, 11), "입구 두 칸 전에서 밝은 방의 안쪽이 안 보인다");
    assert.ok(!isVisible(level, 17, 9), "입구 두 칸 전에서 방 전체가 한꺼번에 드러난다");
    computeFov(level, [{ x: 9, y: 11 }]);
    assert.ok(isVisible(level, 17, 9), "입구에 다가가도 보이는 범위가 넓어지지 않는다");

    room.dark = true;
    computeFov(level, [{ x: 5, y: 11 }]);
    assert.ok(!isVisible(level, 17, 11), "어두운 방이 입구 밖에서 밝혀진다");
    room.dark = false;
    level.mutator = "fog";
    computeFov(level, [{ x: 5, y: 11 }]);
    assert.ok(!isVisible(level, 17, 11), "짙은 안개가 조기 시야를 막지 않는다");
    level.mutator = undefined;
    tiles[idx(7, 11)] = T.WALL_H;
    computeFov(level, [{ x: 5, y: 11 }]);
    assert.ok(!isVisible(level, 17, 11), "막힌 입구 너머를 벽을 통해 본다");
    tiles[idx(7, 11)] = T.CORRIDOR;
    computeFov(level, [{ x: 5, y: 10 }]);
    assert.ok(!isVisible(level, 17, 11), "꺾인 복도에서 방을 직선으로 본다");
});

test("비밀문을 못 찾아도 계단·모루·물건에 닿는다 — 막힌 판은 없다", async () => {
    const { newGame, perform } = await import("@/lib/rogue/game");

    const SEEDS = 120;
    const FLOORS = 8;
    let floors = 0;
    let vaults = 0;

    for (let seed = 1; seed <= SEEDS; seed++) {
        let s = newGame(seed);
        for (let d = 1; d <= FLOORS; d++) {
            const { level } = s;
            const tag = `시드 ${seed} ${level.depth}층`;
            const seen = flood(level, { x: s.heroes[0].x, y: s.heroes[0].y }, false);
            const at = (p: { x: number; y: number }) => seen[idx(p.x, p.y)] === 1;

            assert.ok(at(level.stairs), `${tag}: **내려가는 계단에 못 간다** — 그 판은 거기서 끝난다`);
            if (level.upStairs) assert.ok(at(level.upStairs), `${tag}: 올라가는 계단에 못 간다`);
            if (level.anvil) assert.ok(at(level.anvil), `${tag}: 모루에 못 간다 — 있는데 못 쓰는 것이 된다`);
            for (const it of level.items) {
                if (inVault(level, it.x, it.y)) continue;
                assert.ok(at(it), `${tag}: (${it.x},${it.y}) 의 ${it.kind} 을(를) 못 줍는다`);
            }

            const vault = level.rooms.find((r) => r.vault);
            if (vault) {
                vaults++;
                assert.ok(!inVault(level, level.stairs.x, level.stairs.y), `${tag}: **계단이 금고 안에 있다** — 못 파는 사람의 판이 막힌다`);
                if (level.upStairs) assert.ok(!inVault(level, level.upStairs.x, level.upStairs.y), `${tag}: 올라가는 계단이 금고 안에 있다`);
                if (level.anvil) assert.ok(!inVault(level, level.anvil.x, level.anvil.y), `${tag}: 모루가 금고 안에 있다`);
                assert.ok(!inVault(level, s.heroes[0].x, s.heroes[0].y), `${tag}: 영웅이 금고 안에서 시작한다`);
                const inside = { x: vault.x + 1, y: vault.y + 1 };
                assert.ok(!at(inside), `${tag}: 금고에 걸어서 들어가진다 — 그건 그냥 방이다`);
                const wand = level.items.find(
                    (it) => it.kind === "wand" && it.type === "digging" && !inVault(level, it.x, it.y),
                );
                assert.ok(wand, `${tag}: 금고는 있는데 굴착 지팡이가 밖에 없다 — 열쇠를 금고에 넣은 셈이다`);
                assert.ok(at(wand!), `${tag}: 굴착 지팡이에 못 간다`);
            }
            floors++;

            s.heroes[0].x = level.stairs.x;
            s.heroes[0].y = level.stairs.y;
            s = perform(s, { t: "descend" });
            if (s.level.depth !== d + 1) break;
        }
    }
    assert.ok(floors >= SEEDS * FLOORS * 0.9, `층을 ${floors}개밖에 안 훑었다 — 표본이 안 돌았다`);
    assert.ok(vaults > 0, `층 ${floors}개를 훑었는데 금고가 하나도 안 났다 — 금고 규칙이 안 걸렸다`);
});

test("굴착은 길을 열기만 한다 — 파서 막히는 일은 없다", async () => {
    const { newGame, perform } = await import("@/lib/rogue/game");
    const { makeItem } = await import("@/lib/rogue/items");
    const { addToPack } = await import("@/lib/rogue/hero");

    const DIRS: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    let dugSomething = 0;

    for (let seed = 1; seed <= 60; seed++) {
        const s = newGame(seed);
        const hero = s.heroes[0];
        const wand = makeItem("wand", "digging", 9500, -1, -1);
        wand.charges = 99;
        addToPack(hero, wand);

        const before = flood(s.level, { x: hero.x, y: hero.y }, true);
        const [dx, dy] = DIRS[seed % DIRS.length];
        const rock = s.level.tiles.filter((t) => !walkable(t as Tile)).length;
        perform(s, { t: "zap", letter: wand.letter!, dx, dy });
        if (s.level.tiles.filter((t) => !walkable(t as Tile)).length < rock) dugSomething++;

        const after = flood(s.level, { x: hero.x, y: hero.y }, true);
        for (let i = 0; i < before.length; i++) {
            assert.ok(!(before[i] && !after[i]), `시드 ${seed}: 파고 나니 (${i % MAP_W},${Math.floor(i / MAP_W)}) 에 못 간다`);
        }
    }
    assert.ok(dugSomething > 0, "예순 번을 쐈는데 한 칸도 안 파였다 — 이 테스트가 아무것도 안 걸었다");
});

test("굴착 지팡이로 금고를 연다 — 쏘기 전에는 못 들어간다", async () => {
    const { newGame, perform } = await import("@/lib/rogue/game");
    const { makeItem } = await import("@/lib/rogue/items");
    const { addToPack } = await import("@/lib/rogue/hero");

    let opened = 0;
    let tried = 0;
    for (let seed = 1; seed <= 200 && opened < 5; seed++) {
        let s = newGame(seed);
        for (let d = 1; d <= 8; d++) {
            const { level } = s;
            const v = level.rooms.find((r) => r.vault);
            if (v) {
                tried++;
                const hero = s.heroes[0];
                const inside = { x: v.x + 1, y: v.y + 1 };

                assert.ok(
                    !flood(level, { x: hero.x, y: hero.y }, true)[idx(inside.x, inside.y)],
                    `시드 ${seed} ${level.depth}층: 쏘기 전인데 금고에 걸어 들어가진다`,
                );

                hero.x = v.x - 1;
                hero.y = v.y + 1;
                const wand = addToPack(hero, makeItem("wand", "digging", 9600, -1, -1))!;
                wand.charges = 9;
                s = perform(s, { t: "zap", letter: wand.letter!, dx: 1, dy: 0 });

                const now = s.heroes[0];
                assert.ok(
                    flood(s.level, { x: now.x, y: now.y }, true)[idx(inside.x, inside.y)],
                    `시드 ${seed} ${s.level.depth}층: 지팡이를 쐈는데도 금고에 못 들어간다 — 벽이 사거리보다 두껍다`,
                );
                assert.ok(
                    s.level.items.some((it) => inVault(s.level, it.x, it.y)),
                    `시드 ${seed} ${s.level.depth}층: 금고가 비었다 — 뚫은 값이 없다`,
                );
                opened++;
                break;
            }
            s.heroes[0].x = level.stairs.x;
            s.heroes[0].y = level.stairs.y;
            s = perform(s, { t: "descend" });
            if (s.level.depth !== d + 1) break;
        }
    }
    assert.ok(opened >= 3, `금고를 ${opened}개밖에 못 열어 봤다(만난 것 ${tried}개) — 이 테스트가 아무것도 안 걸었다`);
});
