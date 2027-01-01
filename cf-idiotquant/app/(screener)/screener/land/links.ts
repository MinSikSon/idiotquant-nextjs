import { neighborCells, type LandId, type Point } from './grid';
import { canvasOf } from './mapArt';
import { hash } from './pixels';
import { buildingOn, curve, isAfloat, isSea, landCells, landMiddle, landOn, mapCell, pathBetween, standing } from './realm';

export type Link = { from: LandId; to: LandId; line: Point[] };
export type Crossing = Link & { over: LandId; ends: readonly [Point, Point] };
export type Bridge = { picture: HTMLCanvasElement; left: number; top: number; middle: Point };
export type Cart = { line: Point[]; name: 'cart' | 'cartA'; starts: number };
type Roads = ReadonlyMap<LandId, { from: LandId; line: Point[] }>;

const SHORTCUT = 4;
const LANDING = 11;
const DECK = { half: 12, rise: 18, curb: 8, thick: 9 };
const STONE = { top: [206, 178, 138], light: [240, 230, 212], joint: [128, 102, 78], side: [158, 140, 124], dark: [56, 42, 40] };
const CARTS = 5;
const CART_LEGS = 9;

const touchingCell = (id: LandId, other: LandId) => landCells(id).find(cell => neighborCells(cell).some(next => landOn(next) === other));
const canHoldBridge = (id: LandId) => isSea(id) && buildingOn(id).every(put => isAfloat(put) || put.name === 'fisher');

export function trailsFor(lands: readonly LandId[], roads: Roads): Link[] {
    const dry = lands.filter(id => id !== 'root' && !isSea(id));
    return dry.flatMap((from, index) => dry.slice(index + 1)
        .filter(to => touchingCell(from, to) !== undefined && roads.get(to)?.from !== from && roads.get(from)?.from !== to)
        .map(to => {
            const a = standing(from), b = standing(to), bow = hash(a.x | 0, b.y | 0, 2) < .5 ? -.16 : .16;
            return { from, to, line: curve(a, { x: (a.x + b.x) / 2 - (b.y - a.y) * bow, y: (a.y + b.y) / 2 + (b.x - a.x) * bow }, b, 26) };
        }));
}

export function crossingsFor(lands: readonly LandId[]): Crossing[] {
    const dry = lands.filter(id => id !== 'root' && !isSea(id)), walkable = new Set<LandId>(['root', ...dry]), used = new Set<LandId>(), spans = lands.filter(canHoldBridge);
    return dry.flatMap((from, index) => dry.slice(index + 1).flatMap((to): Crossing[] => {
        const over = spans.find(id => !used.has(id) && touchingCell(from, id) !== undefined && touchingCell(to, id) !== undefined);
        if (!over) return [];
        const walk = pathBetween(from, to, id => walkable.has(id)).length;
        if (walk && walk <= SHORTCUT) return [];
        used.add(over);
        const sea = landMiddle(over);
        const landing = (id: LandId): Point => {
            const land = mapCell(touchingCell(id, over)!), far = Math.hypot(land.x - sea.x, land.y - sea.y), share = .5 + LANDING / far;
            return { x: sea.x + (land.x - sea.x) * share, y: sea.y + (land.y - sea.y) * share };
        };
        const a = landing(from), b = landing(to);
        const deck = Array.from({ length: 21 }, (_, step): Point => ({ x: a.x + (b.x - a.x) * step / 20, y: a.y + (b.y - a.y) * step / 20 - Math.sin(step / 20 * Math.PI) * DECK.rise }));
        return [{ from, to, over, ends: [a, b], line: [standing(from), ...deck, standing(to)] }];
    }));
}

export function buildBridge([a, b]: readonly [Point, Point]): Bridge {
    const left = Math.floor(Math.min(a.x, b.x)) - 22, top = Math.floor(Math.min(a.y, b.y)) - 46, width = Math.ceil(Math.abs(a.x - b.x)) + 44, height = Math.ceil(Math.abs(a.y - b.y)) + 84;
    const [picture, paint] = canvasOf(width, height, true), long = Math.hypot(b.x - a.x, b.y - a.y), ahead = { x: (b.x - a.x) / long, y: (b.y - a.y) / long };
    const front = ahead.x < 0 || ahead.x === 0 && ahead.y > 0 ? { x: ahead.y, y: -ahead.x } : { x: -ahead.y, y: ahead.x };
    const even = (value: number) => Math.round(value / 2) * 2;
    const dot = (x: number, y: number, color: readonly number[], light: number) => {
        paint.fillStyle = `rgb(${color.map(value => Math.min(255, Math.round(value * light))).join()})`;
        paint.fillRect(even(x - left), even(y - top), 2, 2);
    };
    const at = (along: number, across: number) => {
        const up = Math.sin(Math.min(1, Math.max(0, along / long)) * Math.PI) * DECK.rise;
        return { x: a.x + ahead.x * along + front.x * across, y: a.y + ahead.y * along + front.y * across * .82 - up, up };
    };

    for (let along = -3; along <= long + 3; along++) {
        const { x, y, up } = at(along, DECK.half), isPier = Math.abs(along / long - .5) > .36, drop = isPier ? up + 11 : DECK.thick + 2;
        for (let down = 0; down < drop; down += 2) {
            const isJoint = down % 8 < 2 || (along + (down >> 3) * 6) % 12 < 2;
            dot(x, y + down, down >= drop - 2 ? STONE.dark : isJoint ? STONE.joint : STONE.side, .92 + hash(along >> 2, down >> 2, 5) * .16);
        }
    }
    for (let across = -DECK.half; across <= DECK.half; across++) for (let along = -3; along <= long + 3; along++) {
        const { x, y } = at(along, across), row = Math.floor((across + 20) / 6), isJoint = (along + (row & 1) * 5 + 30) % 10 < 1.5 || (across + 20) % 6 < 1;
        dot(x, y, isJoint ? STONE.joint : STONE.top, (isJoint ? 1.15 : .94) + hash(Math.floor(along / 10), row, 3) * .14);
    }
    for (const side of [-1, 1]) for (let along = -3; along <= long + 3; along++) {
        const { x, y } = at(along, side * DECK.half), isPost = along < 5 || along > long - 5, tall = DECK.curb + (isPost ? 5 : 0);
        for (let up = 0; up < tall; up += 2) {
            const isCap = up >= tall - 2;
            dot(x, y - up, isCap ? STONE.light : (along + 40) % 9 < 1.5 ? STONE.joint : up < 2 ? STONE.dark : STONE.side, isCap ? 1 : 1.12);
        }
    }

    const { data } = paint.getImageData(0, 0, width, height), isStone = (x: number, y: number) => x >= 0 && y >= 0 && x < width && y < height && data[(y * width + x) * 4 + 3] > 0;
    paint.fillStyle = 'rgb(48 34 34)';
    for (let y = 0; y < height; y += 2) for (let x = 0; x < width; x += 2) {
        if (!isStone(x, y) && (isStone(x - 2, y) || isStone(x + 2, y) || isStone(x, y - 2) || isStone(x, y + 2))) paint.fillRect(x, y, 2, 2);
    }
    paint.globalCompositeOperation = 'destination-over';
    paint.fillStyle = 'rgb(4 30 44 / 34%)';
    for (let along = 8; along < long - 8; along += 2) {
        const { x, y, up } = at(along, DECK.half);
        paint.fillRect(even(x - left + 5), even(y + up + 12 - top), 2, 8);
    }
    return { picture, left, top, middle: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
}

export function cartsOn(links: readonly Link[]): Cart[] {
    const wanted = Math.min(CARTS, links.length);
    return Array.from({ length: wanted }, (_, cart): Cart => {
        const first = links[links.length - 1 - Math.floor(cart * links.length / wanted)], line = [...first.line];
        let here = first.to, came = first;
        for (let leg = 0; leg < CART_LEGS; leg++) {
            const next = links.filter(link => link !== came && (link.from === here || link.to === here));
            if (!next.length) break;
            came = next[Math.floor(hash(cart, leg, 77) * next.length)];
            const isForward = came.from === here;
            line.push(...(isForward ? came.line : [...came.line].reverse()));
            here = isForward ? came.to : came.from;
        }
        return { line, name: cart % 2 ? 'cartA' : 'cart', starts: cart ? hash(cart, 3, 9) * .2 : .02 };
    });
}
