
import {
    type Level,
    MAP_H,
    MAP_W,
    type HeroOrigin,
    type Pos,
    T,
    type Tile,
    idx,
    inBounds,
    walkable,
} from "./types";

export const SEEN = 1;
export const VISIBLE = 2;

export function roomOf(level: Level, x: number, y: number): number {
    return inBounds(x, y) ? level.roomAt[idx(x, y)] : -1;
}

/**
 * 그 칸을 **사각형 안에 품는** 방. 벽과 문까지 친다.
 *
 * `roomAt` 은 안쪽에만 박혀 있어서 **문 위에 서면 -1** 이다. 그것 때문에 문턱에 선 채로는
 * 방이 안 밝혀졌다 — 「방에 들어갔는데 깜깜하다」가 그 자리였다. 방은 아홉 개뿐이라
 * 훑어도 싸다.
 */
export function roomAround(level: Level, x: number, y: number): number {
    for (let i = 0; i < level.rooms.length; i++) {
        const r = level.rooms[i];
        if (r.gone) continue;
        if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) return i;
    }
    return -1;
}

export type Viewer = Pos & { blind?: number; origin?: HeroOrigin; pack?: { kind: string; type: string }[] };

export function computeFov(level: Level, viewers: Viewer[]): void {
    const { flags } = level;
    for (let i = 0; i < flags.length; i++) flags[i] &= ~VISIBLE;
    for (const v of viewers) {
        if ((v.blind ?? 0) > 0) {
            if (inBounds(v.x, v.y)) flags[idx(v.x, v.y)] |= VISIBLE | SEEN;
            continue;
        }
        lightFrom(level, v);
    }
}

function lightFrom(level: Level, from: Viewer): void {
    const { flags, tiles } = level;
    const hero = from;

    const light = (x: number, y: number) => {
        if (!inBounds(x, y)) return;
        flags[idx(x, y)] |= VISIBLE | SEEN;
    };

    const sightRadius = from.origin === "ranger" && level.mutator !== "fog" ? 2 : 1;
    for (let dy = -sightRadius; dy <= sightRadius; dy++) {
        for (let dx = -sightRadius; dx <= sightRadius; dx++) light(from.x + dx, from.y + dy);
    }

    if (tiles[idx(from.x, from.y)] !== T.DOOR && level.mutator !== "fog") {
        const clearApproach = roomOf(level, from.x, from.y) < 0 && walkable(tiles[idx(from.x, from.y)] as Tile);
        for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
                if (Math.abs(dx) + Math.abs(dy) !== 1) continue;
                for (let distance = 1; distance <= 5; distance++) {
                    const doorX = from.x + dx * distance;
                    const doorY = from.y + dy * distance;
                    if (!inBounds(doorX, doorY)) break;
                    if (distance > 1 && (!clearApproach || !walkable(tiles[idx(from.x + dx * (distance - 1), from.y + dy * (distance - 1))] as Tile))) break;
                    if (tiles[idx(doorX, doorY)] !== T.DOOR) continue;
                    const ri = roomAround(level, doorX, doorY);
                    const room = ri >= 0 ? level.rooms[ri] : undefined;
                    if (!room || room.dark || room.gone || room.maze) break;
                    for (let y = room.y; y < room.y + room.h; y++) {
                        for (let x = room.x; x < room.x + room.w; x++) {
                            const rx = x - from.x;
                            const ry = y - from.y;
                            const depth = rx * dx + ry * dy;
                            const side = Math.abs(rx * dy - ry * dx);
                            const tile = tiles[idx(x, y)];
                            if (tile !== T.CORRIDOR && tile !== T.PASSAGE && depth > 0 && side * (distance * 2 + 2) <= depth) light(x, y);
                        }
                    }
                    break;
                }
            }
        }
    }

    {
        const inside = roomOf(level, from.x, from.y) >= 0;
        const ri = inside
            ? roomOf(level, from.x, from.y)
            : tiles[idx(from.x, from.y)] === T.DOOR
              ? roomAround(level, from.x, from.y)
              : -1;
        if (ri >= 0) {
            const room = level.rooms[ri];
            if (room && !room.dark && !room.gone && !room.maze) {
                if (level.mutator !== "fog") {
                    if (!inside) {
                        const vx = from.x === room.x ? 1 : from.x === room.x + room.w - 1 ? -1 : 0;
                        const vy = from.y === room.y ? 1 : from.y === room.y + room.h - 1 ? -1 : 0;
                        for (let y = room.y; y < room.y + room.h; y++) {
                            for (let x = room.x; x < room.x + room.w; x++) {
                                const dx = x - from.x;
                                const dy = y - from.y;
                                const depth = dx * vx + dy * vy;
                                const side = Math.abs(dx * vy - dy * vx);
                                if (depth > 0 && side <= depth) light(x, y);
                            }
                        }
                    } else {
                        for (let y = room.y; y < room.y + room.h; y++) {
                            for (let x = room.x; x < room.x + room.w; x++) light(x, y);
                        }
                    }
                    for (let y = room.y; y < room.y + room.h; y++) {
                        for (let x = room.x; x < room.x + room.w; x++) {
                            if (tiles[idx(x, y)] === T.DOOR && (inside || isVisible(level, x, y))) light(x, y);
                        }
                    }
                }
            }
        }
    }

    if (hero?.pack?.some((it) => it.kind === "relic" && it.type === "daedalus_compass")) {
        for (let y = 0; y < MAP_H; y++) {
            for (let x = 0; x < MAP_W; x++) {
                if (tiles[idx(x, y)] === T.SECRET) {
                    flags[idx(x, y)] |= SEEN;
                }
            }
        }
    }
}

export function isVisible(level: Level, x: number, y: number): boolean {
    return inBounds(x, y) && (level.flags[idx(x, y)] & VISIBLE) !== 0;
}

export function isSeen(level: Level, x: number, y: number): boolean {
    return inBounds(x, y) && (level.flags[idx(x, y)] & SEEN) !== 0;
}

/**
 * 몬스터가 나를 알아보는가.
 *
 * 원작의 몬스터는 **같은 방에 있으면** 쫓아오고, 복도에서는 **맞닿아 있을 때**만
 * 안다. 이것이 복도가 안전한 이유이자 방이 무서운 이유다.
 */
export function monsterSees(level: Level, mx: number, my: number, hero: Pos): boolean {
    if (Math.abs(mx - hero.x) <= 1 && Math.abs(my - hero.y) <= 1) return true;
    const mr = roomOf(level, mx, my);
    const hr = roomOf(level, hero.x, hero.y);
    if (mr < 0 || hr < 0 || mr !== hr) return false;
    const room = level.rooms[mr];
    if (room.dark) return Math.abs(mx - hero.x) <= 2 && Math.abs(my - hero.y) <= 2;
    return true;
}

export function revealAll(level: Level): void {
    for (let y = 0; y < MAP_H; y++) {
        for (let x = 0; x < MAP_W; x++) {
            if ((level.tiles[idx(x, y)] as Tile) !== T.ROCK) level.flags[idx(x, y)] |= SEEN;
        }
    }
}
