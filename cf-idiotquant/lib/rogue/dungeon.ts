
import { tr } from "@/lib/rogue/i18n";
import { type Category } from "./items";
import { doorwayInside, startingTill } from "./shop";
import {
    Rng,
} from "./rng";
import {
    type Level,
    type Trap,
    type TrapKind,
    MAP_H,
    MAP_W,
    type Pos,
    type Room,
    type ShopState,
    type SpecialKind,
    T,
    type Tile,
    fountainsOf,
    idx,
    inBounds,
    walkable,
} from "./types";

const COLS = 3;
const ROWS = 3;

const ASPECT_FREE = 2.5;
const ASPECT_K = 0.15;
const AREA_GAMMA = 0.85;
const AREA_CAP = 32;
const QUOTA_BASE = 2.2;
const QUOTA_SLOPE = 0.45;
const QUOTA_MIN = 2;
const QUOTA_MAX = 7;
const ROOM_ITEM_CAP = 3;

const SPECIAL_MIN_DEPTH = 3;
const SPECIAL_SLOPE = 0.1;
const SPECIAL_MAX_CHANCE = 0.85;
const SPECIAL_MIN_AREA = 20;

function cellBounds(ci: number) {
    const col = ci % COLS;
    const row = Math.floor(ci / COLS);
    const cw = Math.floor(MAP_W / COLS);
    const ch = Math.floor(MAP_H / ROWS);
    return {
        x: col * cw,
        y: row * ch,
        w: col === COLS - 1 ? MAP_W - cw * (COLS - 1) : cw,
        h: row === ROWS - 1 ? MAP_H - ch * (ROWS - 1) : ch,
    };
}

function put(tiles: Uint8Array, x: number, y: number, t: Tile) {
    if (inBounds(x, y)) tiles[idx(x, y)] = t;
}

function get(tiles: Uint8Array, x: number, y: number): Tile {
    return inBounds(x, y) ? (tiles[idx(x, y)] as Tile) : T.ROCK;
}

function carveRoom(tiles: Uint8Array, roomAt: Int8Array, r: Room, ri: number) {
    if (r.gone) {
        put(tiles, r.x, r.y, T.PASSAGE);
        return;
    }
    for (let y = r.y; y < r.y + r.h; y++) {
        for (let x = r.x; x < r.x + r.w; x++) {
            const edgeTop = y === r.y;
            const edgeBottom = y === r.y + r.h - 1;
            const edgeLeft = x === r.x;
            const edgeRight = x === r.x + r.w - 1;
            if (edgeTop || edgeBottom) put(tiles, x, y, T.WALL_H);
            else if (edgeLeft || edgeRight) put(tiles, x, y, T.WALL_V);
            else {
                put(tiles, x, y, T.FLOOR);
                roomAt[idx(x, y)] = ri;
            }
        }
    }
}

/**
 * 방 안쪽을 미로로 바꾼다.
 *
 * 되추적(recursive backtracker) 하나면 **반드시 하나로 이어진 미로**가 나온다 — 그래서
 * 안쪽에 갇히는 칸이 안 생긴다. 문에서 미로로 들어가는 길은 `linkDoorToMaze` 가 판다.
 *
 * 칸은 **홀수 자리**에만 선다(벽을 한 칸씩 남겨야 미로가 미로다). 그래서 안쪽이
 * 최소 3×3 은 되어야 하고, 그보다 좁으면 그냥 방으로 둔다.
 */
function carveMaze(tiles: Uint8Array, roomAt: Int8Array, r: Room, rng: Rng) {
    const x0 = r.x + 1;
    const y0 = r.y + 1;
    const w = r.w - 2;
    const h = r.h - 2;
    if (w < 3 || h < 3) return false;

    // 안쪽을 통째로 되돌린 뒤 미로를 판다. 방이었던 표시(roomAt)도 지운다 —
    // 미로는 방이 아니므로 「밝은 방은 통째로 보인다」가 걸리면 안 된다.
    for (let y = y0; y < y0 + h; y++) {
        for (let x = x0; x < x0 + w; x++) {
            put(tiles, x, y, T.ROCK);
            roomAt[idx(x, y)] = -1;
        }
    }

    const cols = Math.floor((w + 1) / 2);
    const rows = Math.floor((h + 1) / 2);
    const cellX = (c: number) => x0 + c * 2;
    const cellY = (c: number) => y0 + c * 2;
    const seen = new Uint8Array(cols * rows);

    const stack: { c: number; r: number }[] = [{ c: rng.rnd(cols), r: rng.rnd(rows) }];
    seen[stack[0].r * cols + stack[0].c] = 1;
    put(tiles, cellX(stack[0].c), cellY(stack[0].r), T.CORRIDOR);

    while (stack.length) {
        const cur = stack[stack.length - 1];
        const nbrs = rng.shuffle([
            { c: cur.c + 1, r: cur.r },
            { c: cur.c - 1, r: cur.r },
            { c: cur.c, r: cur.r + 1 },
            { c: cur.c, r: cur.r - 1 },
        ]).filter((n) => n.c >= 0 && n.r >= 0 && n.c < cols && n.r < rows && !seen[n.r * cols + n.c]);

        if (nbrs.length === 0) {
            stack.pop();
            continue;
        }
        const n = nbrs[0];
        seen[n.r * cols + n.c] = 1;
        put(tiles, (cellX(cur.c) + cellX(n.c)) / 2, (cellY(cur.r) + cellY(n.r)) / 2, T.CORRIDOR);
        put(tiles, cellX(n.c), cellY(n.r), T.CORRIDOR);
        stack.push(n);
    }
    return true;
}

function linkDoorToMaze(tiles: Uint8Array, r: Room, door: Pos) {
    const dx = door.x === r.x ? 1 : door.x === r.x + r.w - 1 ? -1 : 0;
    const dy = door.y === r.y ? 1 : door.y === r.y + r.h - 1 ? -1 : 0;
    if (!dx && !dy) return;
    let x = door.x + dx;
    let y = door.y + dy;
    const inside = (px: number, py: number) =>
        px > r.x && px < r.x + r.w - 1 && py > r.y && py < r.y + r.h - 1;
    while (inBounds(x, y) && inside(x, y)) {
        if (get(tiles, x, y) === T.CORRIDOR) return;
        put(tiles, x, y, T.CORRIDOR);
        x += dx;
        y += dy;
    }
}

function digCorridor(tiles: Uint8Array, x: number, y: number) {
    if (!inBounds(x, y)) return;
    if (get(tiles, x, y) === T.ROCK) put(tiles, x, y, T.CORRIDOR);
}

function digLine(tiles: Uint8Array, from: Pos, to: Pos) {
    if (from.x === to.x) {
        const step = to.y >= from.y ? 1 : -1;
        for (let y = from.y; y !== to.y + step; y += step) digCorridor(tiles, from.x, y);
    } else {
        const step = to.x >= from.x ? 1 : -1;
        for (let x = from.x; x !== to.x + step; x += step) digCorridor(tiles, x, from.y);
    }
}

function connect(tiles: Uint8Array, a: Pos, b: Pos, horizontal: boolean, rng: Rng) {
    const pick = (lo: number, hi: number) =>
        hi - lo >= 2 ? rng.between(lo + 1, hi - 1) : lo === hi ? lo : rng.between(lo, hi);
    if (horizontal) {
        const lo = Math.min(a.x, b.x);
        const hi = Math.max(a.x, b.x);
        const mid = pick(lo, hi);
        digLine(tiles, a, { x: mid, y: a.y });
        digLine(tiles, { x: mid, y: a.y }, { x: mid, y: b.y });
        digLine(tiles, { x: mid, y: b.y }, b);
    } else {
        const lo = Math.min(a.y, b.y);
        const hi = Math.max(a.y, b.y);
        const mid = pick(lo, hi);
        digLine(tiles, a, { x: a.x, y: mid });
        digLine(tiles, { x: a.x, y: mid }, { x: b.x, y: mid });
        digLine(tiles, { x: b.x, y: mid }, b);
    }
}

function connectRoomsShortest(
    tiles: Uint8Array,
    ra: Room,
    rb: Room,
    horizontal: boolean,
    rng: Rng,
): { doorA: Pos | null; doorB: Pos | null; startA: Pos; startB: Pos } {
    if (horizontal) {
        const yMinA = ra.gone ? ra.y : ra.y + 1;
        const yMaxA = ra.gone ? ra.y : ra.y + ra.h - 2;
        const yMinB = rb.gone ? rb.y : rb.y + 1;
        const yMaxB = rb.gone ? rb.y : rb.y + rb.h - 2;

        const overlapMin = Math.max(yMinA, yMinB);
        const overlapMax = Math.min(yMaxA, yMaxB);

        let yA: number;
        let yB: number;
        if (overlapMin <= overlapMax) {
            const y = rng.between(overlapMin, overlapMax);
            yA = y;
            yB = y;
        } else if (yMaxA < yMinB) {
            yA = yMaxA;
            yB = yMinB;
        } else {
            yA = yMinA;
            yB = yMaxB;
        }

        const doorA = ra.gone ? null : { x: ra.x + ra.w - 1, y: yA };
        const startA = ra.gone ? { x: ra.x, y: ra.y } : { x: ra.x + ra.w, y: yA };
        const doorB = rb.gone ? null : { x: rb.x, y: yB };
        const startB = rb.gone ? { x: rb.x, y: rb.y } : { x: rb.x - 1, y: yB };

        if (yA === yB) {
            digLine(tiles, startA, startB);
        } else {
            connect(tiles, startA, startB, true, rng);
        }

        return { doorA, doorB, startA, startB };
    } else {
        const xMinA = ra.gone ? ra.x : ra.x + 1;
        const xMaxA = ra.gone ? ra.x : ra.x + ra.w - 2;
        const xMinB = rb.gone ? rb.x : rb.x + 1;
        const xMaxB = rb.gone ? rb.x : rb.x + rb.w - 2;

        const overlapMin = Math.max(xMinA, xMinB);
        const overlapMax = Math.min(xMaxA, xMaxB);

        let xA: number;
        let xB: number;
        if (overlapMin <= overlapMax) {
            const x = rng.between(overlapMin, overlapMax);
            xA = x;
            xB = x;
        } else if (xMaxA < xMinB) {
            xA = xMaxA;
            xB = xMinB;
        } else {
            xA = xMinA;
            xB = xMaxB;
        }

        const doorA = ra.gone ? null : { x: xA, y: ra.y + ra.h - 1 };
        const startA = ra.gone ? { x: ra.x, y: ra.y } : { x: xA, y: ra.y + ra.h };
        const doorB = rb.gone ? null : { x: xB, y: rb.y };
        const startB = rb.gone ? { x: rb.x, y: rb.y } : { x: xB, y: rb.y - 1 };

        if (xA === xB) {
            digLine(tiles, startA, startB);
        } else {
            connect(tiles, startA, startB, false, rng);
        }

        return { doorA, doorB, startA, startB };
    }
}


const N4: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** 「없는 방」의 그 한 점인가 — 방은 방이라, 길 하나만 물고 있어도 지우면 안 된다. */
function isGoneAnchor(rooms: Room[], x: number, y: number): boolean {
    return rooms.some((r) => r.gone && r.x === x && r.y === y);
}

function inMazeRoom(rooms: Room[], x: number, y: number): boolean {
    return rooms.some(
        (r) => r.maze && !r.gone && x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h,
    );
}

function inMazeInterior(rooms: Room[], x: number, y: number): boolean {
    return rooms.some(
        (r) => r.maze && !r.gone && x > r.x && x < r.x + r.w - 1 && y > r.y && y < r.y + r.h - 1,
    );
}

function openNbrs(tiles: Uint8Array, x: number, y: number): number {
    return N4.filter(([dx, dy]) => inBounds(x + dx, y + dy) && walkable(get(tiles, x + dx, y + dy) as Tile)).length;
}

function joinDiagonals(tiles: Uint8Array, rooms: Room[]) {
    for (let y = 1; y < MAP_H - 1; y++) {
        for (let x = 1; x < MAP_W - 1; x++) {
            if (get(tiles, x, y) !== T.CORRIDOR) continue;
            if (inMazeRoom(rooms, x, y)) continue;
            for (const [dx, dy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as [number, number][]) {
                if (get(tiles, x + dx, y + dy) !== T.CORRIDOR) continue;
                if (walkable(get(tiles, x + dx, y) as Tile) || walkable(get(tiles, x, y + dy) as Tile)) continue;
                if (get(tiles, x + dx, y) === T.ROCK) put(tiles, x + dx, y, T.CORRIDOR);
                else if (get(tiles, x, y + dy) === T.ROCK) put(tiles, x, y + dy, T.CORRIDOR);
            }
        }
    }
}

function pruneDeadEnds(tiles: Uint8Array, rooms: Room[]): void {
    // 파는 선이 지도 폭을 넘을 수 없으므로 이 횟수 안에 반드시 멎는다.
    for (let pass = 0; pass < MAP_W; pass++) {
        let removed = 0;
        for (let y = 0; y < MAP_H; y++) {
            for (let x = 0; x < MAP_W; x++) {
                const t = get(tiles, x, y);
                if (t !== T.CORRIDOR && t !== T.PASSAGE) continue;
                if (inMazeInterior(rooms, x, y)) continue;
                // 「없는 방」은 방이다. 길을 하나만 물고 있어도 지우면 그 방이 지도에서
                // 사라지고, 「모든 방이 이어진다」가 깨진다.
                if (isGoneAnchor(rooms, x, y)) continue;
                if (openNbrs(tiles, x, y) > 1) continue;
                if (N4.some(([dx, dy]) => get(tiles, x + dx, y + dy) === T.SECRET)) continue;
                put(tiles, x, y, T.ROCK);
                removed++;
            }
        }
        if (removed === 0) break;
    }
}

function cellEdges(): { a: number; b: number; horizontal: boolean }[] {
    const out: { a: number; b: number; horizontal: boolean }[] = [];
    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            const i = r * COLS + c;
            if (c + 1 < COLS) out.push({ a: i, b: i + 1, horizontal: true });
            if (r + 1 < ROWS) out.push({ a: i, b: i + COLS, horizontal: false });
        }
    }
    return out;
}

class Uf {
    private p: number[];
    constructor(n: number) {
        this.p = Array.from({ length: n }, (_, i) => i);
    }
    find(i: number): number {
        while (this.p[i] !== i) i = this.p[i] = this.p[this.p[i]];
        return i;
    }
    union(a: number, b: number): boolean {
        const ra = this.find(a);
        const rb = this.find(b);
        if (ra === rb) return false;
        this.p[ra] = rb;
        return true;
    }
}

export function randomSpotIn(r: Room, rng: Rng): Pos {
    if (r.gone) return { x: r.x, y: r.y };
    return {
        x: rng.between(r.x + 1, r.x + r.w - 2),
        y: rng.between(r.y + 1, r.y + r.h - 2),
    };
}

export function roomArea(r: Room): number {
    return r.gone ? 1 : Math.max(1, (r.w - 2) * (r.h - 2));
}

export function shapeFactor(a: number, b: number): number {
    const lo = Math.max(1, Math.min(a, b));
    const rho = Math.max(1, Math.max(a, b)) / lo;
    return 1 / (1 + ASPECT_K * Math.max(0, rho - ASPECT_FREE));
}

export function effectiveArea(level: Level, r: Room): number {
    if (r.gone) return 1;
    let n = 0;
    for (let y = r.y + 1; y <= r.y + r.h - 2; y++) {
        for (let x = r.x + 1; x <= r.x + r.w - 2; x++) {
            if (walkable(level.tiles[idx(x, y)] as Tile)) n++;
        }
    }
    if (n === 0) return 1;
    return n * shapeFactor(r.w - 2, r.h - 2);
}

export function roomWeight(level: Level, r: Room): number {
    return Math.min(Math.pow(effectiveArea(level, r), AREA_GAMMA), AREA_CAP);
}

function pickWeighted(rooms: Room[], weights: number[], rng: Rng): Room | undefined {
    if (rooms.length === 0) return undefined;
    const total = weights.reduce((a, b) => a + b, 0);
    if (total <= 0) return rooms[rng.rnd(rooms.length)];
    let n = rng.rnd(Math.max(1, Math.round(total * 1000)));
    for (let i = 0; i < rooms.length; i++) {
        n -= Math.round(weights[i] * 1000);
        if (n < 0) return rooms[i];
    }
    return rooms[rooms.length - 1];
}

export function inVault(level: Level, x: number, y: number): boolean {
    return level.rooms.some((r) => r.vault && x > r.x && x < r.x + r.w - 1 && y > r.y && y < r.y + r.h - 1);
}

export function freeSpot(level: Level, rng: Rng, avoid: Pos[] = []): Pos {
    const real = level.rooms.filter((r) => !r.gone && !r.vault);
    const weights = real.map((r) => roomWeight(level, r));
    for (let tries = 0; tries < 200; tries++) {
        const room = pickWeighted(real, weights, rng) ?? level.rooms[0];
        const p = randomSpotIn(room, rng);
        if (!walkable(level.tiles[idx(p.x, p.y)] as Tile)) continue;
        if (avoid.some((q) => q.x === p.x && q.y === p.y)) continue;
        if (fountainsOf(level).some((fountain) => fountain.x === p.x && fountain.y === p.y)) continue;
        if (level.monsters.some((m) => m.x === p.x && m.y === p.y)) continue;
        if (level.items.some((it) => it.x === p.x && it.y === p.y)) continue;
        return p;
    }
    for (let y = 0; y < MAP_H; y++) {
        for (let x = 0; x < MAP_W; x++) {
            if (!walkable(level.tiles[idx(x, y)] as Tile)) continue;
            if (avoid.some((q) => q.x === x && q.y === y)) continue;
            if (fountainsOf(level).some((fountain) => fountain.x === x && fountain.y === y)) continue;
            if (inVault(level, x, y)) continue;
            return { x, y };
        }
    }
    // 걸어갈 칸이 하나도 없는 층은 만들어질 수 없다 — 여기 오면 층 만들기가 깨진 것이다.
    return { x: level.rooms[0].x + 1, y: level.rooms[0].y + 1 };
}

/**
 * 이 층에 물건을 **몇 개** 놓나.
 *
 * 깊이를 제곱근으로 탄다 — 깊을수록 위험이 커지는데 보상이 그대로면 내려갈 까닭이 준다.
 * 다만 선형으로 늘리면 바닥층이 창고가 되므로 완만하게만 올린다(1층 3개 → 26층 4~5개).
 */
export function floorQuota(depth: number, rng: Rng): number {
    const base = Math.round(QUOTA_BASE + QUOTA_SLOPE * Math.sqrt(Math.max(1, depth)));
    const jitter = [-1, 0, 0, 1][rng.rnd(4)];
    return Math.max(QUOTA_MIN, Math.min(QUOTA_MAX, base + jitter));
}

function touching(a: Pos, b: Pos): boolean {
    return Math.abs(a.x - b.x) <= 1 && Math.abs(a.y - b.y) <= 1;
}

/** 그 방 안에서 실제로 놓을 수 있는 칸들 — 이미 찬 자리와 피할 자리를 뺀다. */
/**
 * 특수 방 — **새로 만들지 않고 이미 생긴 방 중에서 고른다.**
 *
 * 생성기를 안 건드리는 것이 이 설계의 값이다. 방의 모양은 그대로 두고 **무엇이 놓이는지**만
 * 바꾼다 — 그래서 「층은 반드시 다 이어져야 한다」도, 막다른 길 규칙도 하나도 안 흔들린다.
 *
 * `bias` 는 분류 가중치에 곱한다. `monsters` 는 그 방에 설 놈의 배수다.
 */
export const SPECIAL_ROOMS: Record<
    SpecialKind,
    { name: string; kappa: number; bias: Partial<Record<Category, number>>; monsters: number; awake: boolean }
> = {
    // 금화와 반지가 쌓여 있고 **지키는 놈들이 깨어 있다.** 식량은 없다 — 보물방이
    // 「먹을 것도 주는 방」이면 위험을 무릅쓸 까닭이 두 겹이 되어 저울이 흐려진다.
    treasure: { get name() { return tr("rogueDungeon.SPECIAL_ROOMS.treasure.name"); }, kappa: 2.0, bias: { gold: 12, ring: 2, amulet: 0, food: 0 }, monsters: 2, awake: true },
    armory: {
        get name() { return tr("rogueDungeon.SPECIAL_ROOMS.armory.name"); },
        kappa: 1.8,
        bias: { weapon: 4, armor: 4, gold: 0.3, potion: 0.3, scroll: 0.3, food: 0.3, enchant: 0.3, ring: 0.3, wand: 0.3 },
        monsters: 1,
        awake: false,
    },
    store: { get name() { return tr("rogueDungeon.SPECIAL_ROOMS.store.name"); }, kappa: 1.5, bias: { potion: 3, scroll: 3 }, monsters: 0.5, awake: false },
    altar: { get name() { return tr("rogueDungeon.SPECIAL_ROOMS.altar.name"); }, kappa: 0.5, bias: { enchant: 3 }, monsters: 1, awake: false },
    shop: { get name() { return tr("rogueDungeon.SPECIAL_ROOMS.shop.name"); }, kappa: 0, bias: {}, monsters: 0, awake: false },
    fountain: { get name() { return tr("rogueDungeon.SPECIAL_ROOMS.fountain.name"); }, kappa: 0.8, bias: { potion: 2, food: 0.5 }, monsters: 1, awake: false },
};

const SHOP_MIN_DEPTH = 3;
const SHOP_MIN_AREA = 9;
const SHOP_ODDS = 3;

function doorCount(level: Level, r: Room): number {
    if (r.gone) return 0;
    let n = 0;
    for (let x = r.x; x < r.x + r.w; x++) {
        for (const y of [r.y, r.y + r.h - 1]) {
            const t = level.tiles[idx(x, y)];
            if (t === T.DOOR || t === T.SECRET) n++;
        }
    }
    for (let y = r.y + 1; y < r.y + r.h - 1; y++) {
        for (const x of [r.x, r.x + r.w - 1]) {
            const t = level.tiles[idx(x, y)];
            if (t === T.DOOR || t === T.SECRET) n++;
        }
    }
    return n;
}

/**
 * 이 층에 특수 방이 서는가, 선다면 어디에 무엇이.
 *
 * **문이 정확히 하나**인 것이 핵심 조건이다 — 들어가면 나오는 길이 하나라, 위험과
 * 보상이 같은 자리에 선다. 계단이 있는 방은 뺀다(지나는 길에 공짜로 얻게 된다).
 */
export function pickSpecialRoom(
    level: Level,
    depth: number,
    rng: Rng,
): { room: number; kind: SpecialKind } | null {
    if (depth < Math.min(SPECIAL_MIN_DEPTH, SHOP_MIN_DEPTH)) return null;

    const has = (r: Room, p: Pos | null) =>
        !!p && p.x >= r.x && p.x < r.x + r.w && p.y >= r.y && p.y < r.y + r.h;
    const oneDoor = (minArea: number) =>
        level.rooms
            .map((r, i) => ({ r, i }))
            .filter(
                ({ r }) =>
                    !r.gone &&
                    !r.maze &&
                    !r.vault &&
                    effectiveArea(level, r) >= minArea &&
                    doorCount(level, r) === 1 &&
                    !has(r, level.stairs) &&
                    !has(r, level.upStairs),
            );

    if (depth >= SHOP_MIN_DEPTH) {
        const shops = oneDoor(SHOP_MIN_AREA);
        if (shops.length && rng.rnd(depth) < SHOP_ODDS) return { room: rng.pick(shops)!.i, kind: "shop" };
    }
    if (depth < SPECIAL_MIN_DEPTH) return null;
    const fits = oneDoor(SPECIAL_MIN_AREA);
    if (!fits.length) return null;
    const chance = Math.min(SPECIAL_MAX_CHANCE, SPECIAL_SLOPE * (depth - 2));
    if (rng.rnd(1000) >= Math.round(chance * 1000)) return null;

    const pick = rng.pick(fits)!;
    const kinds = (Object.keys(SPECIAL_ROOMS) as SpecialKind[]).filter((k) => k !== "shop");
    return { room: pick.i, kind: rng.pick(kinds)! };
}

function openTiles(level: Level, r: Room, avoid: Pos[]): Pos[] {
    const out: Pos[] = [];
    const x0 = r.gone ? r.x : r.x + 1;
    const y0 = r.gone ? r.y : r.y + 1;
    const x1 = r.gone ? r.x : r.x + r.w - 2;
    const y1 = r.gone ? r.y : r.y + r.h - 2;
    for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
            if (!walkable(level.tiles[idx(x, y)] as Tile)) continue;
            if (avoid.some((q) => q.x === x && q.y === y)) continue;
            if (fountainsOf(level).some((fountain) => fountain.x === x && fountain.y === y)) continue;
            if (level.monsters.some((m) => m.x === x && m.y === y)) continue;
            if (level.items.some((it) => it.x === x && it.y === y)) continue;
            out.push({ x, y });
        }
    }
    return out;
}

export function roomSpots(level: Level, r: Room, n: number, rng: Rng, avoid: Pos[] = []): Pos[] {
    if (n <= 0) return [];
    const open = rng.shuffle(openTiles(level, r, avoid));
    const taken: Pos[] = [];
    for (const pass of [true, false]) {
        for (const p of open) {
            if (taken.length >= n) break;
            if (taken.some((q) => q.x === p.x && q.y === p.y)) continue;
            if (pass && taken.some((q) => touching(q, p))) continue;
            taken.push(p);
        }
    }
    return taken;
}

export function itemSpots(
    level: Level,
    n: number,
    rng: Rng,
    avoid: Pos[] = [],
    except: number | null = null,
): Pos[] {
    const real = level.rooms.filter((r, i) => !r.gone && !r.vault && i !== except);
    if (n <= 0 || real.length === 0) return [];

    const areas = real.map((r) => effectiveArea(level, r));
    const weights = areas.map((a) => Math.min(Math.pow(a, AREA_GAMMA), AREA_CAP));
    const sum = weights.reduce((a, b) => a + b, 0);

    const exact = weights.map((w) => (sum > 0 ? (w / sum) * n : n / real.length));
    const quota = exact.map((e) => Math.floor(e));
    const byFrac = exact
        .map((e, i) => ({ frac: e - Math.floor(e), i }))
        .sort((a, b) => b.frac - a.frac || a.i - b.i);
    let left = n - quota.reduce((a, b) => a + b, 0);
    for (let k = 0; left > 0; k++, left--) quota[byFrac[k % byFrac.length].i]++;

    for (let i = 0; i < quota.length; i++) {
        while (quota[i] > ROOM_ITEM_CAP) {
            const to = quota.indexOf(Math.min(...quota));
            if (to === i || quota[to] >= ROOM_ITEM_CAP) break;
            quota[i]--;
            quota[to]++;
        }
    }


    const out: Pos[] = [];
    let spilled = 0;
    real.forEach((r, i) => {
        let want = quota[i];
        const open = rng.shuffle(openTiles(level, r, avoid));
        const taken: Pos[] = [];
        for (const pass of [true, false]) {
            for (const p of open) {
                if (want === 0) break;
                if (taken.some((q) => q.x === p.x && q.y === p.y)) continue;
                if (pass && taken.some((q) => touching(q, p))) continue;
                taken.push(p);
                want--;
            }
            if (want === 0) break;
        }
        out.push(...taken);
        spilled += want;
    });


    for (let k = 0; k < spilled; k++) out.push(freeSpot(level, rng, [...avoid, ...out]));
    return out;
}

const VAULT_MIN_DEPTH = 5;
const VAULT_CHANCE = 0.18;

function carveVault(tiles: Uint8Array, roomAt: Int8Array, rooms: Room[], depth: number, rng: Rng): boolean {
    if (depth < VAULT_MIN_DEPTH || !rng.chance(VAULT_CHANCE)) return false;
    const w = rng.between(5, 7);
    const h = rng.between(4, 5);
    const clear = (x: number, y: number) => {
        for (let yy = y - 1; yy < y + h + 1; yy++) {
            for (let xx = x - 1; xx < x + w + 1; xx++) {
                if (!inBounds(xx, yy)) return false;
                if (get(tiles, xx, yy) !== T.ROCK) return false;
            }
        }
        return true;
    };
    for (let tries = 0; tries < 300; tries++) {
        const x = rng.between(2, MAP_W - w - 3);
        const y = rng.between(2, MAP_H - h - 3);
        if (!clear(x, y)) continue;
        const r: Room = { x, y, w, h, dark: false, gone: false, maze: false, vault: true };
        const ri = rooms.length;
        rooms.push(r);
        for (let yy = y + 1; yy < y + h - 1; yy++) {
            for (let xx = x + 1; xx < x + w - 1; xx++) {
                put(tiles, xx, yy, T.FLOOR);
                roomAt[idx(xx, yy)] = ri;
            }
        }
        return true;
    }
    return false;
}

export type Layout = "rogue" | "nethack";

const NETHACK_MIN_DEPTH = 4;
const NETHACK_SLOPE = 0.06;
const NETHACK_MAX_CHANCE = 0.6;

export function nethackChance(depth: number): number {
    if (depth < NETHACK_MIN_DEPTH) return 0;
    return Math.min(NETHACK_MAX_CHANCE, (depth - NETHACK_MIN_DEPTH + 1) * NETHACK_SLOPE);
}

export function pickLayout(depth: number, rng: Rng): Layout {
    const p = nethackChance(depth);
    if (p <= 0) return "rogue";
    return rng.chance(p) ? "nethack" : "rogue";
}

interface Laid {
    rooms: Room[];
    doorsOf: Pos[][];
    extraDoors: Pos[];
}

/*
 * ── 넷핵식 — NetHack 3.x `mklev.c`·`rect.c`·`sp_lev.c(dig_corridor)` 를 옮겼다.
 *
 * 빈 사각형 목록에서 하나를 골라 방을 놓고, 방과 그 둘레(XLIM·YLIM)를 뺀 나머지를 다시
 * 사각형으로 쪼갠다. 더 놓을 데가 없을 때까지. 방을 x 순으로 줄 세워 **옆 방끼리 잇고**,
 * 끊긴 데를 이어 붙인 뒤, 아무 두 방이나 몇 쌍 더 잇는다.
 *
 * **안 옮긴 것** — 규칙이 바뀌는 것이라 따로 정한다:
 *   - 숨은 복도 칸(SCORR): 필수 길에도 나서 「못 찾으면 막힌 판」이 된다.
 *   - 중간에 끊기는 여분 복도(`nxcor && !rn2(35)`): 「눈에 보이는 막다른 길은 비밀문 앞뿐」과 부딪힌다.
 *   - 복도의 바위(boulder), 문 상태(잠김·부서짐): 여는 수단이 아직 없다.
 * 비밀문은 로그식과 같은 규칙이다 — **여분 통로의 문만** 숨는다.
 */

const XLIM = 4;
const YLIM = 3;
const NH_COLS = MAP_W - 1;
const NH_ROWS = MAP_H - 1;
const NH_MAX_RECTS = 50;
const NH_MIN_ROOMS = 4;
const NH_TRIES = 8;

interface Box {
    lx: number;
    ly: number;
    hx: number;
    hy: number;
}

function intersect(a: Box, b: Box): Box | null {
    const r = { lx: Math.max(a.lx, b.lx), ly: Math.max(a.ly, b.ly), hx: Math.min(a.hx, b.hx), hy: Math.min(a.hy, b.hy) };
    return r.lx > r.hx || r.ly > r.hy ? null : r;
}

function addRect(rects: Box[], r: Box) {
    if (rects.length >= NH_MAX_RECTS) return;
    if (rects.some((q) => q.lx <= r.lx && q.ly <= r.ly && q.hx >= r.hx && q.hy >= r.hy)) return;
    rects.push(r);
}

function splitRects(rects: Box[], r1: Box, r2: Box) {
    const old = { ...r1 };
    rects.splice(rects.indexOf(r1), 1);
    for (const q of rects.slice().reverse()) {
        if (!rects.includes(q)) continue;
        const cut = intersect(q, r2);
        if (cut) splitRects(rects, q, cut);
    }
    if (r2.ly - old.ly - 1 > (old.hy < NH_ROWS - 1 ? 2 * YLIM : YLIM + 1) + 4) addRect(rects, { ...old, hy: r2.ly - 2 });
    if (r2.lx - old.lx - 1 > (old.hx < NH_COLS - 1 ? 2 * XLIM : XLIM + 1) + 4) addRect(rects, { ...old, hx: r2.lx - 2 });
    if (old.hy - r2.hy - 1 > (old.ly > 0 ? 2 * YLIM : YLIM + 1) + 4) addRect(rects, { ...old, ly: r2.hy + 2 });
    if (old.hx - r2.hx - 1 > (old.lx > 0 ? 2 * XLIM : XLIM + 1) + 4) addRect(rects, { ...old, lx: r2.hx + 2 });
}

function nhCreateRoom(rects: Box[], placed: Box[], rng: Rng): Box | null {
    for (let tries = 0; tries <= 100; tries++) {
        if (!rects.length) return null;
        const r1 = rects[rng.rnd(rects.length)];
        const { lx, ly, hx, hy } = r1;
        const dx = 2 + rng.rnd(hx - lx > 28 ? 12 : 8);
        let dy = 2 + rng.rnd(4);
        if (dx * dy > 50) dy = Math.floor(50 / dx);
        const xborder = lx > 0 && hx < NH_COLS - 1 ? 2 * XLIM : XLIM + 1;
        const yborder = ly > 0 && hy < NH_ROWS - 1 ? 2 * YLIM : YLIM + 1;
        if (hx - lx < dx + 3 + xborder || hy - ly < dy + 3 + yborder) continue;
        const xabs = lx + (lx > 0 ? XLIM : 3) + rng.rnd(hx - (lx > 0 ? lx : 3) - dx - xborder + 1);
        let yabs = ly + (ly > 0 ? YLIM : 2) + rng.rnd(hy - (ly > 0 ? ly : 2) - dy - yborder + 1);
        if (ly === 0 && hy >= NH_ROWS - 1 && (!placed.length || !rng.rnd(placed.length)) && yabs + dy > NH_ROWS / 2) {
            yabs = 2 + rng.rnd(3);
            if (placed.length < 4 && dy > 1) dy--;
        }
        const room = { lx: xabs, ly: yabs, hx: xabs + dx, hy: yabs + dy };
        const walls = { lx: room.lx - 1, ly: room.ly - 1, hx: room.hx + 1, hy: room.hy + 1 };
        if (placed.some((p) => intersect({ lx: p.lx - 2, ly: p.ly - 2, hx: p.hx + 2, hy: p.hy + 2 }, walls))) continue;
        splitRects(rects, r1, walls);
        return room;
    }
    return null;
}

/** 문을 낼 수 있는 벽인가 — 곁에 문이 붙어 있으면 안 된다(`okdoor`·`bydoor`). */
function okDoor(tiles: Uint8Array, x: number, y: number): boolean {
    const t = get(tiles, x, y);
    if (t !== T.WALL_H && t !== T.WALL_V) return false;
    return !N4.some(([dx, dy]) => get(tiles, x + dx, y + dy) === T.DOOR);
}

function findDoorPos(tiles: Uint8Array, xl: number, yl: number, xh: number, yh: number, rng: Rng): Pos {
    const x = xl + rng.rnd(xh - xl + 1);
    const y = yl + rng.rnd(yh - yl + 1);
    if (okDoor(tiles, x, y)) return { x, y };
    for (let xx = xl; xx <= xh; xx++) for (let yy = yl; yy <= yh; yy++) if (okDoor(tiles, xx, yy)) return { x: xx, y: yy };
    for (let xx = xl; xx <= xh; xx++) for (let yy = yl; yy <= yh; yy++) if (get(tiles, xx, yy) === T.DOOR) return { x: xx, y: yy };
    return { x: xl, y: yh };
}

function nhDigCorridor(tiles: Uint8Array, org: Pos, dest: Pos, rng: Rng): boolean {
    let xx = org.x;
    let yy = org.y;
    const tx = dest.x;
    const ty = dest.y;
    if (!inBounds(xx, yy) || !inBounds(tx, ty)) return false;
    let dx = 0;
    let dy = 0;
    if (tx > xx) dx = 1;
    else if (ty > yy) dy = 1;
    else if (tx < xx) dx = -1;
    else dy = -1;
    xx -= dx;
    yy -= dy;
    const passable = (x: number, y: number) => {
        const t = get(tiles, x, y);
        return t === T.ROCK || t === T.CORRIDOR;
    };
    let cct = 0;
    while (xx !== tx || yy !== ty) {
        if (cct++ > 500) return false;
        xx += dx;
        yy += dy;
        if (xx >= MAP_W - 1 || xx <= 0 || yy <= 0 || yy >= MAP_H - 1) return false;
        const t = get(tiles, xx, yy);
        if (t === T.ROCK) put(tiles, xx, yy, T.CORRIDOR);
        else if (t !== T.CORRIDOR) return false;

        let dix = Math.abs(xx - tx);
        let diy = Math.abs(yy - ty);
        if (dix > diy && diy && !rng.rnd(dix - diy + 1)) dix = 0;
        else if (diy > dix && dix && !rng.rnd(diy - dix + 1)) diy = 0;

        if (dy && dix > diy) {
            const ddx = xx > tx ? -1 : 1;
            if (passable(xx + ddx, yy)) {
                dx = ddx;
                dy = 0;
                continue;
            }
        } else if (dx && diy > dix) {
            const ddy = yy > ty ? -1 : 1;
            if (passable(xx, yy + ddy)) {
                dy = ddy;
                dx = 0;
                continue;
            }
        }
        if (passable(xx + dx, yy + dy)) continue;
        if (dx) {
            dx = 0;
            dy = ty < yy ? -1 : 1;
        } else {
            dy = 0;
            dx = tx < xx ? -1 : 1;
        }
        if (passable(xx + dx, yy + dy)) continue;
        dy = -dy;
        dx = -dx;
    }
    return true;
}

function nhJoin(tiles: Uint8Array, rooms: Box[], a: number, b: number, extra: boolean, rng: Rng): [Pos, Pos] | null {
    const c = rooms[a];
    const t = rooms[b];
    let dx = 0;
    let dy = 0;
    let dd: Pos;
    let tt: Pos;
    if (t.lx > c.hx) {
        dx = 1;
        dd = findDoorPos(tiles, c.hx + 1, c.ly, c.hx + 1, c.hy, rng);
        tt = findDoorPos(tiles, t.lx - 1, t.ly, t.lx - 1, t.hy, rng);
    } else if (t.hy < c.ly) {
        dy = -1;
        dd = findDoorPos(tiles, c.lx, c.ly - 1, c.hx, c.ly - 1, rng);
        tt = findDoorPos(tiles, t.lx, t.hy + 1, t.hx, t.hy + 1, rng);
    } else if (t.hx < c.lx) {
        dx = -1;
        dd = findDoorPos(tiles, c.lx - 1, c.ly, c.lx - 1, c.hy, rng);
        tt = findDoorPos(tiles, t.hx + 1, t.ly, t.hx + 1, t.hy, rng);
    } else {
        dy = 1;
        dd = findDoorPos(tiles, c.lx, c.hy + 1, c.hx, c.hy + 1, rng);
        tt = findDoorPos(tiles, t.lx, t.ly - 1, t.hx, t.ly - 1, rng);
    }
    const org = { x: dd.x + dx, y: dd.y + dy };
    const dest = { x: tt.x - dx, y: tt.y - dy };
    if (extra && get(tiles, org.x, org.y) !== T.ROCK) return null;
    if (!nhDigCorridor(tiles, org, dest, rng)) return null;
    put(tiles, dd.x, dd.y, T.DOOR);
    put(tiles, tt.x, tt.y, T.DOOR);
    return [dd, tt];
}

function layNethack(tiles: Uint8Array, roomAt: Int8Array, depth: number, rng: Rng): Laid | null {
    for (let attempt = 0; attempt < NH_TRIES; attempt++) {
        tiles.fill(T.ROCK);
        roomAt.fill(-1);
        const laid = tryNethack(tiles, roomAt, depth, rng);
        if (laid) return laid;
    }
    tiles.fill(T.ROCK);
    roomAt.fill(-1);
    return null;
}

function tryNethack(tiles: Uint8Array, roomAt: Int8Array, depth: number, rng: Rng): Laid | null {
    const rects: Box[] = [{ lx: 0, ly: 0, hx: NH_COLS - 1, hy: NH_ROWS - 1 }];
    const boxes: Box[] = [];
    for (;;) {
        const b = nhCreateRoom(rects, boxes, rng);
        if (!b) break;
        boxes.push(b);
    }
    if (boxes.length < NH_MIN_ROOMS) return null;

    // x 순으로 줄 세운다(`sort_rooms`) — 「옆 방끼리 잇기」가 이 순서를 탄다.
    boxes.sort((p, q) => p.lx - q.lx || p.ly - q.ly);
    const rooms: Room[] = boxes.map((b) => ({
        x: b.lx - 1,
        y: b.ly - 1,
        w: b.hx - b.lx + 3,
        h: b.hy - b.ly + 3,
        dark: depth > 1 && rng.chance(Math.min(0.6, (depth - 1) * 0.07)),
        gone: false,
        maze: false,
    }));
    rooms.forEach((r, i) => carveRoom(tiles, roomAt, r, i));

    const n = rooms.length;
    const uf = new Uf(n);
    const doorsOf: Pos[][] = rooms.map(() => []);
    const needed: Pos[] = [];
    const extras: Pos[] = [];
    const link = (a: number, b: number, extra: boolean) => {
        const res = nhJoin(tiles, boxes, a, b, extra, rng);
        if (!res) return;
        doorsOf[a].push(res[0]);
        doorsOf[b].push(res[1]);
        (extra ? extras : needed).push(...res);
        if (!extra) uf.union(a, b);
    };

    for (let a = 0; a < n - 1; a++) {
        link(a, a + 1, false);
        if (!rng.rnd(50)) break;
    }
    for (let a = 0; a < n - 2; a++) if (uf.find(a) !== uf.find(a + 2)) link(a, a + 2, false);
    for (let a = 0, any = true; any && a < n; a++) {
        any = false;
        for (let b = 0; b < n; b++) {
            if (uf.find(a) !== uf.find(b)) {
                link(a, b, false);
                any = true;
            }
        }
    }
    // **여기까지가 필수 길이다.** 하나라도 떨어졌으면 이 층은 버리고 다시 짓는다.
    for (let i = 1; i < n; i++) if (uf.find(i) !== uf.find(0)) return null;

    if (n > 2) {
        for (let i = rng.rnd(n) + 4; i; i--) {
            const a = rng.rnd(n);
            let b = rng.rnd(n - 2);
            if (b >= a) b += 2;
            link(a, b, true);
        }
    }
    // 여분 통로가 **필수 길의 문을 같이 쓴** 자리는 뺀다 — 그 문을 숨기면 필수 길이 끊긴다.
    const extraDoors = extras.filter((d) => !needed.some((q) => q.x === d.x && q.y === d.y));
    return { rooms, doorsOf, extraDoors };
}

/**
 * **로그식 뼈대** — 3×3 칸에 방 하나씩, 이웃한 칸끼리 잇는다. 원래의 생성기 그대로다.
 *
 * 난수를 뽑는 순서를 바꾸지 말 것 — 같은 시드가 같은 층이어야 한다.
 */
function layRogue(tiles: Uint8Array, roomAt: Int8Array, depth: number, rng: Rng): Laid {
    const rooms: Room[] = [];

    const goneChance = depth <= 1 ? 0 : Math.min(0.34, depth * 0.03);
    let goneCount = 0;
    const maxGone = COLS * ROWS - 4;

    for (let i = 0; i < COLS * ROWS; i++) {
        const c = cellBounds(i);
        const availW = c.w - 1;
        const availH = c.h - 1;
        const gone = goneCount < maxGone && rng.chance(goneChance);

        if (gone) {
            goneCount++;
            rooms.push({
                x: c.x + rng.between(1, Math.max(1, availW - 2)),
                y: c.y + rng.between(1, Math.max(1, availH - 2)),
                w: 1,
                h: 1,
                dark: true,
                gone: true,
                maze: false,
            });
            continue;
        }

        const w = rng.between(4, Math.max(4, Math.min(availW, 16)));
        const h = rng.between(3, Math.max(3, availH));
        rooms.push({
            x: c.x + rng.rnd(Math.max(1, availW - w + 1)),
            y: c.y + rng.rnd(Math.max(1, availH - h + 1)),
            w,
            h,
            dark: depth > 1 && rng.chance(Math.min(0.6, (depth - 1) * 0.07)),
            gone: false,
            maze: depth >= 8 && w >= 7 && h >= 5 && rng.chance(Math.min(0.3, (depth - 7) * 0.03)),
        });
    }

    rooms.forEach((r, i) => carveRoom(tiles, roomAt, r, i));

    const edges = rng.shuffle(cellEdges());
    const uf = new Uf(COLS * ROWS);
    const spanning: typeof edges = [];
    for (const e of edges) if (uf.union(e.a, e.b)) spanning.push(e);
    const extra = edges.filter((e) => !spanning.includes(e) && rng.chance(0.28));
    const chosen = [...spanning, ...extra];

    for (let i = 0; i < rooms.length; i++) {
        if (!rooms[i].gone) continue;
        if (chosen.filter((e) => e.a === i || e.b === i).length >= 2) continue;
        const more = edges.find((e) => (e.a === i || e.b === i) && !chosen.includes(e));
        if (more) chosen.push(more);
    }

    const doorsOf: Pos[][] = rooms.map(() => []);
    const extraDoors: Pos[] = [];

    for (const e of chosen) {
        const ra = rooms[e.a];
        const rb = rooms[e.b];
        const res = connectRoomsShortest(tiles, ra, rb, e.horizontal, rng);
        if (res.doorA) {
            put(tiles, res.doorA.x, res.doorA.y, T.DOOR);
            doorsOf[e.a].push(res.doorA);
        }
        if (res.doorB) {
            put(tiles, res.doorB.x, res.doorB.y, T.DOOR);
            doorsOf[e.b].push(res.doorB);
        }
        if (extra.includes(e)) {
            extraDoors.push(...[res.doorA, res.doorB].filter((d): d is Pos => !!d));
        }
    }

    return { rooms, doorsOf, extraDoors };
}

export function isBigRoomDepth(seed: number, depth: number): boolean {
    const roll = new Rng((seed ^ 0x42494752) >>> 0);
    if (!roll.chance(0.4)) return false;
    return depth === 10 + roll.rnd(3);
}

function layBigRoom(tiles: Uint8Array, roomAt: Int8Array): Laid {
    const room: Room = { x: 1, y: 1, w: MAP_W - 2, h: MAP_H - 2, dark: false, gone: false, maze: false };
    carveRoom(tiles, roomAt, room, 0);
    return { rooms: [room], doorsOf: [[]], extraDoors: [] };
}

export function buildLevel(depth: number, rng: Rng, layout: Layout = pickLayout(depth, rng), bigRoom = false): Level {
    const tiles = new Uint8Array(MAP_W * MAP_H).fill(T.ROCK);
    const roomAt = new Int8Array(MAP_W * MAP_H).fill(-1);
    const { rooms, doorsOf, extraDoors } = bigRoom
        ? layBigRoom(tiles, roomAt)
        : (layout === "nethack" && layNethack(tiles, roomAt, depth, rng)) || layRogue(tiles, roomAt, depth, rng);

    let anyMaze = false;
    rooms.forEach((r, i) => {
        if (bigRoom || !r.maze || r.gone) return;
        if (!carveMaze(tiles, roomAt, r, rng)) {
            r.maze = false;
            return;
        }
        anyMaze = true;
        for (const d of doorsOf[i]) linkDoorToMaze(tiles, r, d);
    });

    // **비밀문은 「여분 통로」에만 난다.**
    //
    // 방의 문 개수로 고르면 안 된다 — 문이 둘인 방 A 와 문이 하나인 방 B 가 한 통로로
    // 이어져 있을 때, A 쪽 문을 숨기면 B 로 가는 길이 통째로 사라진다. A 는 멀쩡한데
    // B 가 갇히므로 방만 보고는 못 잡는다.
    //
    // 신장 트리 밖의 통로는 **없어도 층이 이어진다**는 것이 정의라, 거기 난 문은
    // 숨겨도 안전하다. 그래서 비밀문은 언제나 **지름길**이고, 못 찾아도 판은 돈다.
    const secretChance = depth <= 2 ? 0 : Math.min(0.55, (depth - 2) * 0.06);
    for (const d of extraDoors) {
        if (rng.chance(secretChance)) put(tiles, d.x, d.y, T.SECRET);
    }

    // 판 자국을 다듬는다. **비밀문을 정한 뒤**에 해야 한다 — 비밀문에 닿은 막다른 끝은
    // 못 찾은 지름길이라 남겨야 하기 때문이다.
    joinDiagonals(tiles, rooms);
    pruneDeadEnds(tiles, rooms);

    if (!bigRoom) carveVault(tiles, roomAt, rooms, depth, rng);

    const level: Level = {
        depth,
        tiles,
        flags: new Uint8Array(MAP_W * MAP_H),
        rooms,
        roomAt,
        monsters: [],
        items: [],
        traps: [],
        stairs: { x: 0, y: 0 },
        upStairs: null,
        anvil: null,
        maze: anyMaze,
        bigRoom,
        special: null,
        altarUsed: false,
        shop: null,
        transmuteAltar: null,
        fountain: null,
        fountains: [],
    };

    const down = freeSpot(level, rng);
    put(tiles, down.x, down.y, T.STAIRS);
    level.stairs = down;

    level.upStairs = freeSpot(level, rng, [down]);

    // 모루는 **층마다 하나.** 계단 둘을 피해 아무 데나 선다 — 어디 있는지는 걸어 보고
    // 알아야 하고, 가는 길이 위험한 것이 이 자리의 값이다.
    level.anvil = freeSpot(level, rng, [down, level.upStairs]);

    // 특수 방은 **모루 다음, 함정 앞**이다. 제단이면 모루를 그 방으로 옮기는데, 함정이
    // 피해야 할 자리가 그 옮긴 뒤의 자리이기 때문이다.
    level.special = bigRoom ? null : pickSpecialRoom(level, depth, rng);
    if (level.special?.kind === "altar") {
        // **제단에는 모루가 선다.** 그 방을 찾는 것이 곧 모루를 찾는 것이 되어, 「문이
        // 하나뿐인 방에 들어간다」는 위험에 값이 붙는다.
        const spot = rng.pick(openTiles(level, level.rooms[level.special.room], [down, level.upStairs]));
        if (spot) level.anvil = spot;
    }
    if (level.special?.kind === "shop") level.shop = openShop(level, level.special.room);

    if (depth > 1) {
        const kinds: TrapKind[] = ["trapdoor", "arrow", "sleep", "beartrap", "teleport", "dart"];
        const count = rng.rnd(Math.min(5, 1 + Math.floor(depth / 2))) + 1;
        for (let i = 0; i < count; i++) {
            const p = freeSpot(level, rng, [down, level.upStairs, level.anvil]);
            if (level.traps.some((t) => t.x === p.x && t.y === p.y)) continue;
            const trap: Trap = { x: p.x, y: p.y, kind: rng.pick(kinds)!, found: false };
            level.traps.push(trap);
        }
    }

    if (!bigRoom && depth > 1 && rng.rnd(100) < TRANSMUTE_ALTAR_CHANCE) {
        const avoid = [down, level.upStairs, level.anvil, ...level.traps].filter((p): p is Pos => !!p);
        const spots = level.rooms.flatMap((r, i) =>
            r.gone || r.maze || r.vault || i === level.special?.room ? [] : openTiles(level, r, avoid),
        );
        const p = rng.pick(spots);
        if (p) {
            const alignments = ["lawful", "neutral", "chaotic"] as const;
            level.transmuteAltar = {
                x: p.x,
                y: p.y,
                uses: TRANSMUTE_ALTAR_USES,
                alignment: alignments[(p.x + p.y + depth) % alignments.length],
            };
        }
    }

    const avoid = [down, level.upStairs, level.anvil, ...level.traps,
        ...(level.transmuteAltar ? [level.transmuteAltar] : [])].filter((p): p is Pos => !!p);
    for (const [roomIndex, room] of level.rooms.entries()) {
        if (room.gone || room.maze || room.vault || roomIndex === level.special?.room) continue;
        if (!rng.chance(0.1)) continue;
        const spot = rng.pick(openTiles(level, room, avoid));
        if (!spot) continue;
        level.fountains!.push({ ...spot, magic: rng.rnd(7) === 0, magicUsed: false, drinks: 0 });
    }

    if (level.special?.kind === "fountain") {
        const room = level.rooms[level.special.room];
        const avoid = [down, level.upStairs, level.anvil, ...level.traps,
            ...(level.transmuteAltar ? [level.transmuteAltar] : [])].filter((p): p is Pos => !!p);
        const count = rng.between(2, 4);
        for (let i = 0; i < count; i++) {
            const spot = rng.pick(openTiles(level, room, avoid));
            if (!spot) break;
            level.fountains!.push({ ...spot, magic: rng.rnd(7) === 0, magicUsed: false, drinks: 0 });
            avoid.push(spot);
        }
    }

    return level;
}

export const TRANSMUTE_ALTAR_CHANCE = 25;
/** 제단 하나로 바꿀 수 있는 횟수 — 잡동사니를 몽땅 올려 층 드롭을 다시 뽑는 것을 막는다. */
export const TRANSMUTE_ALTAR_USES = 3;

function openShop(level: Level, ri: number): ShopState | null {
    const r = level.rooms[ri];
    let door: Pos | null = null;
    for (let y = r.y; y < r.y + r.h; y++) {
        for (let x = r.x; x < r.x + r.w; x++) {
            const edge = x === r.x || x === r.x + r.w - 1 || y === r.y || y === r.y + r.h - 1;
            const t = level.tiles[idx(x, y)];
            if (edge && (t === T.DOOR || t === T.SECRET)) door = { x, y };
        }
    }
    const home = door && doorwayInside(r, door);
    if (!door || !home) return null;
    level.tiles[idx(door.x, door.y)] = T.DOOR;
    const inside = (p: Pos) => p.x > r.x && p.x < r.x + r.w - 1 && p.y > r.y && p.y < r.y + r.h - 1;
    const along = door.x === r.x || door.x === r.x + r.w - 1 ? [[0, 1], [0, -1]] : [[1, 0], [-1, 0]];
    const cands = [...along, [1, 1], [-1, 1], [1, -1], [-1, -1], [home.x - door.x, home.y - door.y]]
        .map(([dx, dy]) => ({ x: home.x + dx, y: home.y + dy }))
        .filter((p) => inside(p) && walkable(level.tiles[idx(p.x, p.y)] as Tile));
    const rest = cands[0];
    if (!rest) return null;
    return { room: ri, door, home, rest, angry: false, debt: 0, till: startingTill(level.depth) };
}

/**
 * 두 칸 사이를 걸어서 갈 수 있는가 — 층이 끊기지 않았는지 재는 자다.
 *
 * **상하좌우 넷으로만 센다.** 실제 이동은 여덟 방향이지만 문을 대각으로 드나들 수는
 * 없으므로(원작 규칙), 넷으로 이어지는 것이 더 엄한 조건이다. 넷으로 이어지면
 * 여덟으로도 반드시 이어진다.
 */
export function reachable(level: Level, from: Pos, to: Pos): boolean {
    const seen = new Uint8Array(MAP_W * MAP_H);
    const queue: Pos[] = [from];
    seen[idx(from.x, from.y)] = 1;
    const step = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
    ];
    while (queue.length) {
        const p = queue.shift()!;
        if (p.x === to.x && p.y === to.y) return true;
        for (const [dx, dy] of step) {
            const nx = p.x + dx;
            const ny = p.y + dy;
            if (!inBounds(nx, ny)) continue;
            if (seen[idx(nx, ny)]) continue;
            if (!walkable(level.tiles[idx(nx, ny)] as Tile)) continue;
            seen[idx(nx, ny)] = 1;
            queue.push({ x: nx, y: ny });
        }
    }
    return false;
}
