import { neighborCells, type LandId, type Point } from './grid';
import { buildBridge, cartsOn, crossingsFor, trailsFor } from './links';
import { canvasOf, darken, type MapArt } from './mapArt';
import type { MapSprite } from './mapSprites';
import { hash, noise } from './pixels';
import {
    CASTLE, HEX_RADIUS, HEX_WIDTH, buildingOn, castleSteps, conditionOf, curve, gloomAt, isAfloat, isSea, landCells, landMiddle, landOn, laneCourse, mapCell, seaLane, standing, openVeins, veinCourse, veinLands, growthStage, type GrowthStage, type Put,
} from './realm';
import { paintVeinGround } from './veins';

const Ground = { Grass: 0, Rock: 1, Sand: 2, Path: 3, Sea: 4 } as const;
type Ground = (typeof Ground)[keyof typeof Ground];
type Glow = Point & { reach: number; color: string; power: number };
type Edge = { from: Point; to: Point; side: number; isWet: boolean };
export type Continent = ReturnType<typeof bakeContinent>;

const OUTSIDE = 255;
const WALL = 30;
const MARGIN = 40;
const BRICK = { width: 27, height: 11, joint: [58, 38, 33], light: [156, 116, 92], face: [116, 80, 64] };
const CLIFF = { foot: [10, 46, 60], foam: [120, 214, 220], shallow: [34, 138, 154], deep: [18, 96, 118] };
const SHORE_REACH = [3, 6, 10, 14];
const SHORE_FOAM = [105, 34, 62, 14];
const BEACH = 6;
const ROAD_WIDTH = 17;
const TRAIL_WIDTH = 12;
const ROOF = { side: 4, top: 10, foot: 30 };
const HOUSES: readonly MapSprite[] = ['cottageA', 'cottageC', 'cottageB'];
const VILLAGE_STEPS = 2;
const TREES: Record<typeof Ground.Grass | typeof Ground.Rock | typeof Ground.Sand, { share: number; names: readonly MapSprite[] }> = {
    [Ground.Grass]: { share: .96, names: ['pine', 'pineB', 'oak', 'oakB', 'pineC', 'bush', 'lilac', 'roses', 'lilacB', 'daisies', 'whites', 'pinks', 'oranges', 'daisies', 'rocks', 'bush'] },
    [Ground.Rock]: { share: .5, names: ['pine', 'crystal', 'gold', 'rocks', 'pineB', 'rocks'] },
    [Ground.Sand]: { share: .3, names: ['rocks', 'barrel', 'bush', 'oranges', 'gold'] },
};
const RUINS = { share: .52, names: ['dead', 'deadB', 'grave', 'skull', 'spikes', 'shroom', 'crystalP', 'rocks', 'pillar', 'torch', 'pineB', 'dead', 'rocks'] as readonly MapSprite[] };
const TALL: ReadonlySet<Put['name']> = new Set(['pine', 'pineB', 'pineC', 'oak', 'oakB', 'apple', 'lilac', 'lilacB', 'roses', 'bush', 'dead', 'deadB', 'pillar']);
const ALREADY_DARK: ReadonlySet<Put['name']> = new Set(['dead', 'deadB', 'grave', 'skull', 'torch', 'pillar', 'shroom', 'spikes', 'crystalP']);
const SHADELESS: ReadonlySet<Put['name']> = new Set(['seaGate', 'seaLight', 'harbor', 'harbor1', 'harbor2', 'fisher', 'tide', 'tide1', 'tide2', 'mineA1', 'mineA2', 'weather', 'castle', 'mineA', 'mineB', 'birch', 'arch', 'watermill', 'daisies', 'pinks', 'whites', 'oranges', 'crystal', 'crystalP', 'gold', 'volcano']);
const LAMPS: Partial<Record<Put['name'], readonly [x: number, y: number, reach: number, color: string]>> = {
    seaLight: [.5, .18, 60, '255 190 80'], harbor: [.4, .5, 40, '255 180 70'], fisher: [.4, .5, 40, '255 180 70'], weather: [.5, .6, 40, '255 180 70'], tide: [.7, .5, 36, '255 180 70'],
    torch: [.5, .2, 46, '255 150 50'], caveA: [.48, .6, 62, '170 80 255'], caveB: [.48, .5, 60, '170 80 255'], crystalP: [.5, .5, 30, '210 90 255'], shroom: [.4, .4, 34, '190 90 255'],
    forge: [.5, .78, 58, '255 140 40'], warehouse: [.5, .6, 40, '255 180 70'], vault: [.5, .7, 40, '255 180 70'], lighthouse: [.5, .1, 74, '255 190 70'], witch: [.5, .4, 40, '255 180 70'],
    observatory: [.45, .7, 44, '255 180 70'], watermill: [.3, .5, 40, '255 180 70'], library: [.5, .5, 44, '255 180 70'], lamp: [.7, .35, 34, '255 200 90'], gateB: [.5, .4, 34, '255 180 70'],
    tide1: [.4, .4, 46, '255 180 70'], tide2: [.4, .45, 46, '255 180 70'], vault1: [.5, .7, 40, '255 180 70'], vault2: [.5, .7, 40, '255 180 70'], mineA1: [.68, .66, 40, '255 160 60'], mineA2: [.56, .7, 40, '255 160 60'],
    observatory1: [.35, .7, 44, '255 180 70'], observatory2: [.5, .7, 44, '255 180 70'], hutA: [.4, .8, 40, '255 170 60'], mineA: [.5, .6, 40, '255 160 60'], mineB: [.5, .6, 40, '255 160 60'], volcano: [.5, .05, 90, '255 110 30'],
};
const FLAMES: ReadonlySet<Put['name']> = new Set(['caveA', 'caveB', 'crystalP', 'shroom', 'torch', 'volcano']);
const CHIMNEYS: Partial<Record<Put['name'], number>> = { warehouse: .77, forge: .49, watermill: .68, hutA: .67, cottageB: .78, volcano: .5, harbor1: .845, warehouse1: .557, mineA2: .7 };
const MILL_CAP = { ink: '#17203f', dark: '#22356f', blue: '#3557b5', shine: '#5b82dd' };
const LAMP_GLASS = { x: .415, y: .14, width: .19, height: .115 };

const spread = (x: number, y: number, size: number, seed: number) => noise(x / size, y / size, seed) - .5;
const corner = ({ x, y }: Point, index: number): Point => {
    const angle = Math.PI / 6 + index * Math.PI / 3;
    return { x: x + Math.cos(angle) * HEX_RADIUS, y: y + Math.sin(angle) * HEX_RADIUS };
};
export const addHex = (path: Path2D, { x, y }: Point, radius: number) => {
    for (let index = 0; index < 6; index++) {
        const angle = Math.PI / 6 + index * Math.PI / 3, px = x + Math.cos(angle) * radius, py = y + Math.sin(angle) * radius;
        if (index) path.lineTo(px, py); else path.moveTo(px, py);
    }
    path.closePath();
};
export const hexesOf = (centers: readonly Point[], radius: number, shift: Point = { x: 0, y: 0 }) => {
    const path = new Path2D();
    for (const { x, y } of centers) addHex(path, { x: x + shift.x, y: y + shift.y }, radius);
    return path;
};

function roadsFrom(lands: readonly LandId[]) {
    const mine = new Set(lands), roads = new Map<LandId, { from: LandId; line: Point[] }>();
    if (!mine.has('root')) return roads;
    const seen = new Set<LandId>(['root']), queue: LandId[] = ['root'];
    for (const from of queue) for (const cell of landCells(from).flatMap(neighborCells)) {
        const to = landOn(cell);
        if (!to || !mine.has(to) || seen.has(to)) continue;
        seen.add(to);
        queue.push(to);
        const start = standing(from), end = standing(to), pull = (hash(cell, 5, 0) < .5 ? -1 : 1) * (.16 + hash(cell, 6, 0) * .14);
        const bow = (a: Point, b: Point, share: number) => curve(a, { x: (a.x + b.x) / 2 - (b.y - a.y) * share, y: (a.y + b.y) / 2 + (b.x - a.x) * share }, b, 26);
        const isBehindCastle = from === 'root' && end.y < CASTLE.y + 30, side = { x: CASTLE.x + (end.x < CASTLE.x - 10 ? -94 : 94), y: CASTLE.y + 30 }, turn = side.x > start.x ? -1 : 1;
        roads.set(to, { from, line: isBehindCastle ? [...bow(start, side, turn * .28), ...bow(side, end, turn * .2)] : bow(start, end, pull) });
    }
    return roads;
}

function paintWall(context: CanvasRenderingContext2D, { from, to, side, isWet }: Edge) {
    const [start, end] = from.x < to.x ? [from, to] : [to, from], slope = (end.y - start.y) / (end.x - start.x), facing = side ? 1 : .86;
    const left = Math.floor(start.x), top = Math.floor(Math.min(start.y, end.y)), width = Math.ceil(end.x) - left + 1, height = Math.ceil(Math.abs(end.y - start.y)) + WALL + 2;
    const [canvas, paint] = canvasOf(width, height), image = paint.createImageData(width, height);
    for (let i = 0; i < width; i++) {
        const x = left + i, edge = start.y + (x - start.x) * slope, dim = 1 - .4 * gloomAt({ x, y: edge });
        for (let down = 0; down < WALL; down++) {
            const at = (Math.max(0, Math.round(edge - top) + down) * width + i) * 4;
            const row = Math.floor(down / BRICK.height), along = x + (row & 1) * 13, joint = along % BRICK.width, rise = down % BRICK.height;
            const grain = .9 + hash(Math.floor(along / BRICK.width), row, 3) * .22 + (hash(x >> 1, down >> 1, 4) - .5) * .1;
            const isFoam = (x + Math.floor(down / 5) * 7) % 17 < 3 && hash(x >> 2, down >> 2, 6) > .35;
            const color = isWet ? down > WALL - 2 ? CLIFF.foot : isFoam ? CLIFF.foam : down < 8 ? CLIFF.shallow : CLIFF.deep
                : joint < 2 || rise < 2 || down > WALL - 2 ? BRICK.joint : rise < 4 ? BRICK.light : BRICK.face;
            const light = grain * facing * (1 - down / WALL * .28) * dim;
            for (let channel = 0; channel < 3; channel++) image.data[at + channel] = color[channel] * light;
            image.data[at + 3] = 255;
        }
    }
    paint.putImageData(image, 0, 0);
    context.drawImage(canvas, left, top);
}

function paintMillCap(context: CanvasRenderingContext2D, { x: center, y: foot }: Point) {
    const x = center - 3, top = foot - 78;
    for (let down = 0; down < 30; down += 2) {
        const half = 5 + Math.sqrt(down / 30) * 17;
        for (const [color, left, width, height] of [[MILL_CAP.ink, half + 2, half * 2 + 4, 2.4], [down % 8 < 2 ? MILL_CAP.dark : MILL_CAP.blue, half, half * 2, 2.4], [MILL_CAP.shine, half * .6, half * .5, 1.4]] as const) {
            context.fillStyle = color;
            context.fillRect(x - left, top + down, width, height);
        }
    }
}

export function bakeContinent(art: MapArt, lands: readonly LandId[], stageOf?: (id: LandId) => GrowthStage) {
    const owned = new Set(lands), cells = lands.flatMap(id => landCells(id).map(cell => ({ id, cell, ...mapCell(cell) })));
    const centers = cells.map(({ id, x, y }): Point & { ground: Ground } => ({
        x, y, ground: isSea(id) ? Ground.Sea : id === 'pbr.9' || conditionOf(id) === 'pbr' && castleSteps(id) >= 2 ? Ground.Rock : conditionOf(id) === 'roe' || conditionOf(id) === 'tax' ? Ground.Sand : Ground.Grass,
    }));
    const xs = centers.map(center => center.x), ys = centers.map(center => center.y);
    const left = Math.floor(Math.min(...xs) - HEX_WIDTH / 2) - 2, right = Math.ceil(Math.max(...xs) + HEX_WIDTH / 2) + 2;
    const top = Math.floor(Math.min(...ys) - HEX_RADIUS) - 2, bottom = Math.ceil(Math.max(...ys) + HEX_RADIUS) + 2, width = right - left, height = bottom - top;
    const roads = roadsFrom(lands), trails = owned.has('root') ? trailsFor(lands, roads) : [], crossings = owned.has('root') ? crossingsFor(lands) : [], bridged = new Set(crossings.map(({ over }) => over));
    const lane = seaLane(owned), isLaneOpen = lane.length > 0, puts = lands.filter(id => !bridged.has(id)).flatMap(id => buildingOn(id, stageOf ? stageOf(id) : growthStage(owned, id)).filter(put => put.name !== 'explorer' || !lane.includes(id)));

    const veins = openVeins(owned).map(kind => { const route = veinLands(kind, owned); return { kind, route, course: veinCourse(route), middles: route.map(landMiddle) }; });
    const veined = new Set(veins.flatMap(vein => vein.route));
    const [, road] = canvasOf(width, height, true);
    road.translate(-left, -top);
    road.lineCap = road.lineJoin = 'round';
    const pave = (line: readonly Point[], wide: number) => {
        road.lineWidth = wide;
        road.beginPath();
        line.forEach(({ x, y }, index) => index ? road.lineTo(x, y) : road.moveTo(x, y));
        road.stroke();
    };
    for (const { line } of roads.values()) pave(line, ROAD_WIDTH);
    for (const { line } of trails) pave(line, TRAIL_WIDTH);
    for (const { line } of crossings) { pave(line.slice(0, 2), TRAIL_WIDTH); pave(line.slice(-2), TRAIL_WIDTH); }
    const paved = road.getImageData(0, 0, width, height).data;
    const isPaved = (x: number, y: number) => x >= 0 && y >= 0 && x < width && y < height && paved[((y | 0) * width + (x | 0)) * 4 + 3] > 120;

    const [, mask] = canvasOf(width, height, true);
    mask.translate(-left, -top);
    mask.fill(hexesOf(centers, HEX_RADIUS + 2));
    const covered = mask.getImageData(0, 0, width, height).data;

    const halfWidth = (width >> 1) + 1, base = new Uint8Array(halfWidth * ((height >> 1) + 1)), ground = new Uint8Array(width * height).fill(OUTSIDE);
    for (let j = 0; j < height; j += 2) for (let i = 0; i < width; i += 2) {
        if (!covered[(j * width + i) * 4 + 3]) continue;
        const x = left + i, y = top + j;
        const px = x + spread(x, y, 26, 1) * 46 + spread(x, y, 7, 2) * 9, py = y + spread(x, y, 26, 3) * 46 + spread(x, y, 7, 4) * 9;
        let nearest = Infinity, found: Ground = Ground.Grass;
        for (const center of centers) {
            const far = (center.x - px) ** 2 + (center.y - py) ** 2;
            if (far < nearest) { nearest = far; found = center.ground; }
        }
        base[(j >> 1) * halfWidth + (i >> 1)] = found;
    }
    for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) {
        if (!covered[(j * width + i) * 4 + 3]) continue;
        const x = left + i, y = top + j, under = base[(j >> 1) * halfWidth + (i >> 1)];
        ground[j * width + i] = under !== Ground.Sea && isPaved(i + spread(x, y, 9, 7) * 9, j + spread(x, y, 9, 8) * 9) ? Ground.Path : under;
    }
    const groundAt = (x: number, y: number) => x >= left && x < right && y >= top && y < bottom ? ground[((y | 0) - top) * width + (x | 0) - left] : -1;

    const [floor, floorPaint] = canvasOf(width, height), image = floorPaint.createImageData(width, height), { data } = image;
    const isSeaAt = (i: number, j: number) => i >= 0 && j >= 0 && i < width && j < height && ground[j * width + i] === Ground.Sea;
    const isDryAt = (i: number, j: number) => i >= 0 && j >= 0 && i < width && j < height && ![Ground.Sea, OUTSIDE].includes(ground[j * width + i]);
    const near = (i: number, j: number, reach: number, isWanted: (i: number, j: number) => boolean) => isWanted(i, j + reach) || isWanted(i, j - reach) || isWanted(i + reach, j) || isWanted(i - reach, j);
    const isEdge = (other: number, here: Ground) => other !== here && other !== OUTSIDE;
    const hasSea = centers.some(center => center.ground === Ground.Sea);
    for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) {
        const index = j * width + i, at = index * 4, x = left + i, y = top + j, here = ground[index] as Ground;
        if (!covered[at + 3]) continue;
        const gloom = gloomAt({ x, y }), isSand = hasSea && here !== Ground.Sea && near(i, j, BEACH, isSeaAt);
        const isWorn = !isSand && (here === Ground.Grass || here === Ground.Sand) && gloom > .1 && gloom + spread(x, y, 30, 11) * .55 + spread(x, y, 8, 12) * .2 > (here === Ground.Sand ? .8 : .52);
        const { data: pixels, size } = art.textures[isSand ? Ground.Sand : isWorn ? Ground.Rock : here], from = ((y % size + size) % size * size + (x % size + size) % size) * 4;
        data[at + 3] = 255;
        if (isSand) {
            const light = (1 - .25 * gloom) * (isSeaAt(i, j + 3) || isSeaAt(i + 3, j) ? .74 : 1);
            for (let channel = 0; channel < 3; channel++) data[at + channel] = pixels[from + channel] * light;
            continue;
        }
        const shore = here === Ground.Sea ? SHORE_REACH.findIndex(reach => near(i, j, reach, isDryAt)) : -1, foam = shore < 0 ? 0 : SHORE_FOAM[shore];
        const light = here === Ground.Sea ? 1.06 : (j > 2 && isEdge(ground[index - 3 * width], here) ? .68 : i > 2 && isEdge(ground[index - 3], here) ? .8 : 1) * (1.13 - .13 * Math.min(1, gloom * 4));
        const [red, green, blue] = darken(pixels[from] * light + foam, pixels[from + 1] * light + foam, pixels[from + 2] * light + foam, here === Ground.Sea ? gloom * .5 : here === Ground.Rock ? gloom * .75 : gloom);
        data[at] = red; data[at + 1] = green; data[at + 2] = blue;
    }
    floorPaint.putImageData(image, 0, 0);

    const edges: Edge[] = cells.flatMap(center => Array.from({ length: 6 }, (_, side): Edge => ({ from: corner(center, side), to: corner(center, (side + 1) % 6), side, isWet: isSea(center.id) }))
        .filter(({ from, to }) => !cells.some(other => Math.hypot(other.x - from.x - to.x + center.x, other.y - from.y - to.y + center.y) < 20)));
    const rise = Math.max(0, top - Math.min(...puts.map(put => art.boxOf(put).top))), box = { left: left - MARGIN, top: top - rise - MARGIN, width: width + MARGIN * 2, height: height + rise + MARGIN * 2 + WALL };
    const [canvas, paint] = canvasOf(box.width, box.height);
    paint.translate(-box.left, -box.top);
    paint.imageSmoothingQuality = 'high';
    paint.save();
    paint.filter = 'blur(7px)';
    paint.fillStyle = 'rgb(52 70 84 / 42%)';
    paint.fill(hexesOf(centers, HEX_RADIUS, { x: 7, y: WALL + 9 }));
    paint.restore();
    for (const edge of edges) if (edge.side < 2) paintWall(paint, edge);
    const shape = hexesOf(centers, HEX_RADIUS + .7);
    paint.save();
    paint.clip(shape);
    paint.drawImage(floor, left, top);
    for (const vein of veins) paintVeinGround(paint, vein);
    paint.restore();
    const rim = new Path2D();
    for (const { from, to } of edges) { rim.moveTo(from.x, from.y); rim.lineTo(to.x, to.y); }
    paint.lineCap = 'round';
    for (const [lineWidth, color] of [[9, '#a8690a'], [6.5, '#ffbe1c'], [2.6, '#fff5bd']] as const) {
        paint.lineWidth = lineWidth;
        paint.strokeStyle = color;
        paint.stroke(rim);
    }

    const isInside = (x: number, y: number) => centers.some(center => { const across = Math.abs(x - center.x); return across < HEX_WIDTH / 2 && Math.abs(y - center.y) + across * .577 < HEX_RADIUS; });
    const isBlocked = (x: number, y: number) => { const kind = groundAt(x, y); return kind < 0 || kind > Ground.Sand; };
    for (const { id, cell, x: cx, y: cy } of cells) {
        if (castleSteps(id) > VILLAGE_STEPS || isSea(id)) continue;
        const room = castleSteps(id) < VILLAGE_STEPS ? 4 : 1;
        for (let attempt = 0, homes = 0; attempt < 90 && homes < room; attempt++) {
            const random = (seed: number) => hash(cell, attempt, seed), x = cx + (random(1) - .5) * 104, y = cy + (random(2) - .5) * 84 + 12, isLamp = homes % 2 === 1;
            const put: Put = { name: isLamp ? 'lamp' : HOUSES[Math.floor(random(4) * HOUSES.length)], x, y, size: isLamp ? .66 : .46 }, area = art.boxOf(put), slack = isLamp ? 3 : 9;
            if (!isInside(x - 18, y + 4) || !isInside(x + 18, y + 4) || !isInside(x, area.top + 8)) continue;
            if ((isLamp ? [-4, 4] : [-16, -6, 6, 16]).some(shift => isBlocked(x + shift, y) || isBlocked(x + shift, y - 8))) continue;
            if (puts.some(other => { const taken = art.boxOf(other); return area.left < taken.right - slack && area.right > taken.left + slack && area.top < taken.bottom - slack && area.bottom > taken.top + slack; })) continue;
            puts.push(put);
            homes++;
        }
    }
    const roofs = puts.filter(put => !isAfloat(put) && put.size > .3).map(put => art.boxOf(put));
    const isClear = ({ line }: { line: readonly Point[] }) => !line.some(({ x, y }) => roofs.some(roof => x > roof.left + ROOF.side && x < roof.right - ROOF.side && y > roof.top + ROOF.top && y < roof.bottom - ROOF.foot));
    const walks = [...[...roads].flatMap(([to, { from, line }]) => isSea(to) || isSea(from) ? [] : [{ from, to, line }]), ...trails].filter(isClear);
    const solid = puts.map(put => art.boxOf(put, 1)), growth: Put[] = [];
    for (let j = Math.floor(top / 23); j * 23 < bottom; j++) for (let i = Math.floor(left / 27); i * 27 < right; i++) {
        const random = (seed: number) => hash(i, j, seed), x = i * 27 + random(1) * 20, y = j * 23 + random(2) * 16;
        if (!isInside(x, y) || !isInside(x - 11, y + 5) || !isInside(x + 11, y + 5) || [[0, 0], [-9, 0], [9, 0], [0, -8]].some(([dx, dy]) => isBlocked(x + dx, y + dy))) continue;
        const under = base[((y - top) >> 1) * halfWidth + ((x - left) >> 1)] as keyof typeof TREES, { share, names } = gloomAt({ x, y }) > .3 + random(6) * .5 ? RUINS : TREES[under];
        if (random(3) > share) continue;
        const name = names[Math.floor(random(4) * names.length)], isTall = TALL.has(name), put: Put = { name, x, y, size: (isTall ? .62 : .58) + random(5) * .16 }, area = art.boxOf(put);
        if (!isInside(x, area.top + 13) || growth.some(other => Math.abs(other.x - x) < (isTall ? 25 : 21) && Math.abs(other.y - y) < 17)) continue;
        if (solid.some(taken => area.left < taken.right - 7 && area.right > taken.left + 7 && area.top < taken.bottom - 4 && y > taken.top + 10)) continue;
        growth.push(put);
    }
    const shadeFor = ({ name, x, y }: Put) => art.shadeOf(ALREADY_DARK.has(name) ? 0 : gloomAt({ x, y: y - 20 }) * (name === 'caveA' || name === 'caveB' ? 2 : 3.4));
    for (const put of [...puts.filter(put => !isAfloat(put)), ...growth].sort((a, b) => a.y - b.y)) {
        const area = art.boxOf(put), wide = area.right - area.left, tall = area.bottom - area.top;
        if (!SHADELESS.has(put.name)) {
            paint.fillStyle = 'rgb(10 26 12 / 30%)';
            paint.beginPath();
            paint.ellipse(put.x + 3, put.y - 2, wide * .46, Math.max(3, wide * .09), 0, 0, Math.PI * 2);
            paint.fill();
        }
        if (put.name === 'mill') paintMillCap(paint, put);
        art.draw(paint, put, shadeFor(put));
        if (put.name === 'seaLight' && !isLaneOpen) {
            const glass = [area.left + wide * LAMP_GLASS.x, area.top + tall * LAMP_GLASS.y, wide * LAMP_GLASS.width, tall * LAMP_GLASS.height] as const;
            for (const [blend, color] of [['saturation', '#808080'], ['multiply', '#62718a']] as const) {
                paint.globalCompositeOperation = blend;
                paint.fillStyle = color;
                paint.fillRect(...glass);
            }
            paint.globalCompositeOperation = 'source-over';
        }
    }

    const bridges = crossings.map(({ ends }) => buildBridge(ends));
    for (const bridge of bridges) paint.drawImage(bridge.picture, bridge.left, bridge.top);

    const glows = [...puts, ...growth].flatMap((put): Glow[] => {
        const lamp = LAMPS[put.name], power = FLAMES.has(put.name) ? .55 : gloomAt(put) * .6;
        if (!lamp || power <= .08 || put.name === 'seaLight' && !isLaneOpen) return [];
        const area = art.boxOf(put), [x, y, reach, color] = lamp;
        return [{ x: area.left + (area.right - area.left) * x, y: area.top + (area.bottom - area.top) * y, reach, color, power }];
    });
    const mill = puts.find(put => put.name === 'mill'), gate = puts.find(put => isLaneOpen && put.name === 'seaGate' && Math.abs(put.x - landMiddle(lane.at(-1)!).x) < 2);
    return {
        canvas, box, owned, roads, bridges, carts: cartsOn([...walks.filter(({ from, to }) => !veined.has(from) && !veined.has(to)), ...crossings]), shape: hexesOf(centers, HEX_RADIUS), glows, lane: laneCourse(lane), veins,
        gate: gate && { put: gate, sheet: shadeFor(gate) },
        floats: puts.filter(isAfloat),
        beams: puts.filter(put => isLaneOpen && put.name === 'seaLight').map((put): Point => { const area = art.boxOf(put); return { x: put.x, y: area.top + (area.bottom - area.top) * .18 }; }),
        waves: cells.filter(({ id }) => isSea(id)).map(({ x, y }): Point => ({ x, y })),
        caverns: lands.filter(id => !isSea(id)).map(landMiddle).filter(middle => gloomAt(middle) > .6),
        smokes: puts.filter(put => CHIMNEYS[put.name] !== undefined && put.size > .55).map((put): Point => { const area = art.boxOf(put); return { x: area.left + (area.right - area.left) * CHIMNEYS[put.name]! + 4, y: area.top + 2 }; }),
        mill: mill && { x: mill.x - 3, y: mill.y - 64 },
    };
}
