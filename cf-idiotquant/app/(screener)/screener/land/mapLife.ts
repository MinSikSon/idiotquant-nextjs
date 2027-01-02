import type { Continent } from './continent';
import type { Point } from './grid';
import type { Picture } from './drawing';
import { HEADINGS, canvasOf, drawShip, type MapArt, type ShipKind } from './mapArt';
import { hash } from './pixels';
import { CASTLE, HARBOR, landMiddle, type VeinKind } from './realm';
import { drawVeins } from './veins';

export type Exhibit = Point & { id: string; picture: Picture };
type Paint = CanvasRenderingContext2D;
type Boat = Point & { kind: ShipKind; along: number; isOut: boolean; heading: number; fade: number };

const LANE = { opens: 1700, shipAfter: 900, msPerStep: 115, glow: [[30, 'rgb(96 226 228 / 17%)'], [20, 'rgb(140 244 240 / 24%)']] as const };
const CONVOY: readonly { kind: ShipKind; starts: number }[] = [{ kind: 'merchant', starts: .16 }, { kind: 'explorer', starts: .66 }, { kind: 'sailboat', starts: 1.18 }, { kind: 'merchant', starts: 1.68 }];
const SIDE_LANE = 6;
const WAKE = 58;
const SHIP_SIZE = .74;
const MOORED = [{ kind: 'sailboat', x: -34, y: 48, heading: 9 }, { kind: 'merchant', x: 24, y: 58, heading: 7 }] as const;
const BEAM = { reach: 260, squash: .62, half: .17, turn: 2.2 };
const GATE_TOWERS = [[0, .345], [.655, 1]] as const;
const BATS = 5;
const CART = { size: .78, speed: 30, jolt: 130 };
const RELIC = { size: 32, lift: 58, sway: 700, sparkle: 2400 };
const STAND = { width: 64, height: 84, foot: 76 };
const PLINTH: readonly (readonly [color: string, left: number, top: number, width: number, height: number])[] = [
    ['#38302f', -16, -8, 32, 9], ['#8f8578', -14, -6, 28, 5], ['#c9bda8', -14, -7, 28, 2],
    ['#38302f', -13, -20, 26, 13], ['#a89c8b', -11, -18, 22, 10], ['#8a7f72', 5, -18, 6, 10], ['#7d5310', -7, -16, 14, 6], ['#ffcf57', -6, -15, 12, 4],
    ['#38302f', -16, -26, 32, 7], ['#efe5d2', -14, -24, 28, 2], ['#bdb09c', -14, -22, 28, 2],
];
const UNDER_BRIDGE = { reach: 90, front: 8 };
const SMOKE = { puffs: 5, ms: 3600 };

const puff = (paint: Paint, x: number, y: number, size: number) => {
    const wide = Math.round(size / 2) * 2;
    paint.fillRect(x - wide / 2, y - wide / 2 + 2, wide, wide - 4);
    paint.fillRect(x - wide / 2 + 2, y - wide / 2, wide - 4, wide);
};

function drawSmoke(paint: Paint, { smokes }: Continent, now: number) {
    smokes.forEach(({ x: left, y: top }, index) => {
        for (let step = 0; step < SMOKE.puffs; step++) {
            const age = (now / SMOKE.ms + step / SMOKE.puffs + index * .37) % 1, x = left + age * 22 + Math.sin(age * 7 + index) * 3, y = top - age * 46, size = 4 + age * 9;
            paint.globalAlpha = Math.min(1, (1 - age) * 1.6);
            paint.fillStyle = '#b9b0aa';
            puff(paint, x + 1, y + 1.5, size);
            paint.fillStyle = '#f4efe9';
            puff(paint, x, y, size - 1);
        }
    });
    paint.globalAlpha = 1;
}

function drawMill(paint: Paint, art: MapArt, { mill }: Continent, now: number) {
    if (!mill) return;
    const size = .8, width = art.sprites.arm[2];
    for (let arm = 0; arm < 4; arm++) {
        paint.save();
        paint.translate(mill.x, mill.y);
        paint.rotate(now / 2600 + arm * Math.PI / 2);
        art.drawPlain(paint, { name: 'arm', x: width * size / 2, y: 0, size });
        paint.restore();
    }
    paint.fillStyle = '#5b2d12';
    paint.fillRect(mill.x - 4, mill.y - 4, 8, 8);
    paint.fillStyle = '#ffc24a';
    paint.fillRect(mill.x - 2, mill.y - 2, 4, 4);
}

function drawGlows(paint: Paint, { glows }: Continent, now: number) {
    glows.forEach(({ x, y, reach, color, power }, index) => {
        const flicker = power * (.82 + Math.sin(now / 140 + index * 2.1) * .1 + Math.sin(now / 57 + index) * .06), light = paint.createRadialGradient(x, y, 0, x, y, reach);
        light.addColorStop(0, `rgb(${color} / ${flicker})`);
        light.addColorStop(1, `rgb(${color} / 0)`);
        paint.fillStyle = light;
        paint.fillRect(x - reach, y - reach, reach * 2, reach * 2);
    });
}

const flyer = (paint: Paint, art: MapArt, name: 'bat' | 'bird', at: Point, size: number, flap: number, isLeft = false) => {
    const height = art.sprites[name][3] * size;
    paint.save();
    paint.translate(at.x, at.y);
    paint.scale(isLeft ? -1 : 1, flap);
    art.drawPlain(paint, { name, x: 0, y: height / 2, size });
    paint.restore();
};
function drawBats(paint: Paint, art: MapArt, { caverns }: Continent, now: number) {
    caverns.slice(-BATS).forEach(({ x, y }, index) => {
        const turn = now / 1500 + index * 2;
        flyer(paint, art, 'bat', { x: x + Math.cos(turn) * 46, y: y - 34 + Math.sin(turn * 1.7) * 18 }, .6, .5 + Math.abs(Math.sin(now / 80 + index)) * .6);
    });
}
function drawBirds(paint: Paint, art: MapArt, now: number) {
    for (let index = 0; index < 2; index++) {
        const turn = now / 9000 + index * 3, at = { x: CASTLE.x + 90 + Math.cos(turn) * 150, y: CASTLE.y - 60 + index * 90 + Math.sin(turn * 2) * 40 };
        flyer(paint, art, 'bird', at, .84, .55 + Math.abs(Math.sin(now / 260 + index)) * .45, Math.sin(turn) > 0);
    }
}

function drawWaves(paint: Paint, { waves }: Continent, now: number) {
    paint.fillStyle = '#dffcff';
    waves.forEach((middle, cell) => {
        for (let index = 0; index < 4; index++) {
            const age = (now / 4200 + hash(cell, index, 0)) % 1, x = middle.x - 44 + hash(cell, index, 1) * 80 + age * 14, y = middle.y - 34 + hash(cell, index, 2) * 72;
            paint.globalAlpha = Math.sin(age * Math.PI) * .8;
            paint.fillRect(x, y, 11, 2);
            paint.fillRect(x + 4, y - 2, 6, 2);
        }
    });
    paint.globalAlpha = 1;
}

function courseOf(lane: readonly Point[]) {
    const last = lane.length - 1, at = (step: number) => lane[Math.max(0, Math.min(last, Math.round(step)))];
    const facing = (step: number) => {
        const from = at(step - 3), to = at(step + 3), x = to.x - from.x, y = to.y - from.y, length = Math.hypot(x, y) || 1;
        return { x: x / length, y: y / length };
    };
    const beside = (step: number, right: number): Point => { const point = at(step), { x, y } = facing(step); return { x: point.x - y * right, y: point.y + x * right }; };
    return { last, at, facing, beside };
}

function boatsOn(lane: readonly Point[], sailing: number, isSettled: boolean): Boat[] {
    const { last, facing, beside } = courseOf(lane);
    return CONVOY.flatMap(({ kind, starts }, index): Boat[] => {
        const sailed = (isSettled ? starts : -index * .5) * last + sailing / LANE.msPerStep;
        if (sailed < 0) return [];
        const lap = sailed % (last * 2), isOut = lap < last, along = isOut ? lap : last * 2 - lap, ahead = facing(along), way = isOut ? 1 : -1;
        return [{ kind, along, isOut, ...beside(along, SIDE_LANE * way), heading: Math.round(Math.atan2(ahead.y * way / .545, ahead.x * way) / (Math.PI * 2 / HEADINGS)), fade: Math.min(1, (last - along) / 9) }];
    }).sort((a, b) => a.y - b.y);
}

function drawLane(paint: Paint, lane: readonly Point[], since: number, now: number) {
    const { last, beside } = courseOf(lane), reach = Math.min(1, Math.max(0, since / LANE.opens)) * last;
    paint.lineCap = paint.lineJoin = 'round';
    for (const [width, color] of LANE.glow) {
        paint.beginPath();
        for (let step = 0; step <= reach; step++) if (step) paint.lineTo(lane[step].x, lane[step].y); else paint.moveTo(lane[0].x, lane[0].y);
        paint.lineWidth = width;
        paint.strokeStyle = color;
        paint.stroke();
    }
    paint.fillStyle = '#e6ffff';
    for (let step = 0; step < reach; step += 5) {
        const along = (step + now / 150) % last;
        if (along > reach) continue;
        for (const side of [-1, 1]) {
            const { x, y } = beside(along, side * (12 + hash(step, 4, 0) * 3));
            paint.globalAlpha = .5 + hash(step, side + 2, 0) * .35;
            paint.fillRect(x - 4, y - 1, 8, 2);
        }
    }
    paint.globalAlpha = 1;
}

function drawWake(paint: Paint, lane: readonly Point[], { along, isOut, fade }: Boat) {
    const { last, facing, beside } = courseOf(lane), way = isOut ? 1 : -1;
    for (let behind = 3; behind < WAKE; behind++) {
        const step = along - behind * way;
        if (step < 0 || step > last) break;
        const wide = 2 + Math.min(behind, 26) * .36, slant = Math.abs(facing(step).x);
        paint.globalAlpha = (1 - behind / WAKE) * .95 * fade;
        paint.fillStyle = behind % 3 ? '#f4ffff' : '#a9eff0';
        for (const side of [-1, 1]) {
            const { x, y } = beside(step, SIDE_LANE * way + side * wide);
            paint.fillRect(x - 1.5 - slant * 1.5, y - 1.2, 3 + slant * 3, 2.6);
        }
    }
    paint.globalAlpha = 1;
}

function buildStand() {
    const [stand, paint] = canvasOf(STAND.width, STAND.height);
    paint.translate(STAND.width / 2, STAND.foot);
    paint.fillStyle = 'rgb(20 16 10 / 34%)';
    paint.beginPath();
    paint.ellipse(2, 0, 19, 5, 0, 0, Math.PI * 2);
    paint.fill();
    for (const [color, left, top, width, height] of PLINTH) { paint.fillStyle = color; paint.fillRect(left, top, width, height); }
    const glow = paint.createRadialGradient(0, -42, 2, 0, -42, 30);
    glow.addColorStop(0, 'rgb(255 240 170 / 62%)');
    glow.addColorStop(1, 'rgb(255 236 150 / 0%)');
    paint.fillStyle = glow;
    paint.fillRect(-30, -72, 60, 50);
    return stand;
}

function buildRelic({ width, height, pixels }: Picture) {
    const [relic, paint] = canvasOf(width, height);
    for (const { x, y, color } of pixels) { paint.fillStyle = `rgb(${color.join()})`; paint.fillRect(x, y, 1, 1); }
    return relic;
}

function drawBridgesOver(paint: Paint, { bridges }: Continent) {
    for (const { picture, left, top } of bridges) paint.drawImage(picture, left, top);
}

function drawCarts(paint: Paint, art: MapArt, { carts }: Continent, now: number) {
    for (const { line, name, starts } of carts) {
        const lengths = line.slice(1).map((point, index) => Math.hypot(point.x - line[index].x, point.y - line[index].y)), total = lengths.reduce((sum, length) => sum + length, 0);
        const lap = (starts * total * 2 + now / 1000 * CART.speed) % (total * 2), isBack = lap > total, jolt = Math.sin(now / CART.jolt + starts * 9);
        let left = isBack ? total * 2 - lap : lap, leg = 0;
        while (leg < lengths.length - 1 && left > lengths[leg]) left -= lengths[leg++];
        const from = line[leg], to = line[leg + 1], share = lengths[leg] ? left / lengths[leg] : 0, x = from.x + (to.x - from.x) * share, y = from.y + (to.y - from.y) * share + 4;
        paint.fillStyle = 'rgb(20 16 10 / 32%)';
        paint.beginPath();
        paint.ellipse(x + 1, y - 1, 15, 4.5, 0, 0, Math.PI * 2);
        paint.fill();
        paint.save();
        paint.translate(x, y - Math.abs(jolt) * 1.4);
        if ((to.x - from.x) * (isBack ? -1 : 1) < 0) paint.scale(-1, 1);
        paint.rotate(jolt * .035);
        art.drawPlain(paint, { name, x: 0, y: 0, size: CART.size });
        paint.restore();
    }
}

function drawFloats(paint: Paint, art: MapArt, { floats }: Continent, ships: HTMLImageElement | null, now: number) {
    for (const put of floats) {
        if (put.name === 'explorer') {
            if (ships) drawShip(paint, ships, 'explorer', { x: put.x + Math.sin(now / 3800 + put.y) * 8, y: put.y + Math.sin(now / 620 + put.x) * 1.6 }, 1, put.size);
            continue;
        }
        const wide = art.sprites[put.name][2] * put.size;
        paint.save();
        paint.translate(put.x, put.y + Math.sin(now / 620 + put.x) * 2.2);
        paint.rotate(Math.sin(now / 800 + put.y) * .05);
        art.drawPlain(paint, { ...put, x: 0, y: 0 });
        paint.restore();
        paint.fillStyle = 'rgb(223 252 255 / 75%)';
        paint.fillRect(put.x - wide * .4, put.y - 1, wide * .8, 2);
    }
}

function drawGateTowers(paint: Paint, art: MapArt, { gate }: Continent) {
    if (!gate) return;
    const { left, top, right, bottom } = art.boxOf(gate.put), wide = right - left;
    paint.save();
    const towers = new Path2D();
    for (const [from, to] of GATE_TOWERS) towers.rect(left + wide * from, top + (bottom - top) * .3, wide * (to - from), (bottom - top) * .7);
    paint.clip(towers);
    art.draw(paint, gate.put, gate.sheet);
    paint.restore();
}

export function createLife(art: MapArt) {
    const beamTurns: number[] = [], relicPictures = new Map<string, HTMLCanvasElement>();
    let stand: HTMLCanvasElement | undefined;
    const drawBeams = (paint: Paint, { beams }: Continent, boats: readonly Boat[], elapsed: number) => beams.forEach((lamp, index) => {
        const target = boats.reduce<Boat | null>((near, boat) => near && Math.hypot(near.x - lamp.x, near.y - lamp.y) <= Math.hypot(boat.x - lamp.x, boat.y - lamp.y) ? near : boat, null);
        if (!target || Math.hypot(target.x - lamp.x, target.y - lamp.y) < 30) return;
        const wanted = Math.atan2((target.y - 14 - lamp.y) / BEAM.squash, target.x - lamp.x), was = beamTurns[index] ?? wanted;
        const turn = beamTurns[index] = was + Math.atan2(Math.sin(wanted - was), Math.cos(wanted - was)) * (1 - Math.exp(-elapsed / 1000 * BEAM.turn));
        const light = paint.createRadialGradient(lamp.x, lamp.y, 6, lamp.x, lamp.y, BEAM.reach), end = (angle: number) => paint.lineTo(lamp.x + Math.cos(angle) * BEAM.reach, lamp.y + Math.sin(angle) * BEAM.reach * BEAM.squash);
        light.addColorStop(0, 'rgb(255 226 140 / 40%)');
        light.addColorStop(1, 'rgb(255 226 140 / 0%)');
        paint.fillStyle = light;
        paint.beginPath();
        paint.moveTo(lamp.x, lamp.y);
        end(turn - BEAM.half);
        end(turn + BEAM.half);
        paint.fill();
    });
    const withinLand = (paint: Paint, land: Continent, draw: () => void) => {
        paint.save();
        paint.clip(land.shape);
        paint.globalCompositeOperation = 'lighter';
        draw();
        paint.restore();
    };
    return {
        drawLand(paint: Paint, land: Continent, now: number, veinsOpenedAt: ReadonlyMap<VeinKind, number>) {
            drawSmoke(paint, land, now);
            drawMill(paint, art, land, now);
            withinLand(paint, land, () => drawGlows(paint, land, now));
            drawVeins(paint, art, land, now, veinsOpenedAt);
            drawBats(paint, art, land, now);
        },
        drawRelics(paint: Paint, relics: readonly Exhibit[], now: number) {
            for (const { id, x, y, picture } of relics) {
                const relic = relicPictures.get(id) ?? buildRelic(picture), seed = hash(x, y, 1) * 9;
                relicPictures.set(id, relic);
                paint.drawImage(stand ??= buildStand(), x - STAND.width / 2, y - STAND.foot);
                paint.imageSmoothingEnabled = false;
                paint.drawImage(relic, x - RELIC.size / 2, y - RELIC.lift + Math.round(Math.sin(now / RELIC.sway + seed) * 1.5), RELIC.size, RELIC.size);
                paint.imageSmoothingEnabled = true;
                const turn = now / RELIC.sparkle + seed, reach = Math.sin(turn % 1 * Math.PI) * 5, right = x + (Math.floor(turn) % 2 ? 12 : -12), down = y - 52;
                paint.fillStyle = '#fffbe0';
                paint.fillRect(right - reach, down - 1, reach * 2, 2);
                paint.fillRect(right - 1, down - reach, 2, reach * 2);
            }
        },
        drawSea(paint: Paint, land: Continent, ships: HTMLImageElement | null, now: number, elapsed: number, openedAt: number | null) {
            const since = openedAt === null ? Infinity : now - openedAt;
            drawWaves(paint, land, now);
            if (!ships) { drawFloats(paint, art, land, ships, now); return; }
            const boats = land.lane.length ? boatsOn(land.lane, openedAt === null ? now : Math.max(0, since - LANE.shipAfter), openedAt === null) : [];
            if (land.lane.length) {
                drawLane(paint, land.lane, since, now);
                for (const boat of boats) drawWake(paint, land.lane, boat);
                const isUnder = ({ x, y }: Boat) => land.bridges.some(({ middle }) => Math.abs(x - middle.x) < UNDER_BRIDGE.reach && Math.abs(y - middle.y) < UNDER_BRIDGE.reach && y < middle.y + UNDER_BRIDGE.front);
                const sail = (boat: Boat) => {
                    paint.globalAlpha = boat.fade;
                    drawShip(paint, ships, boat.kind, { x: boat.x, y: boat.y + 5 + Math.sin(now / 420 + boat.along * .1) * 1.4 }, boat.heading, SHIP_SIZE);
                    paint.globalAlpha = 1;
                };
                boats.filter(isUnder).forEach(sail);
                drawBridgesOver(paint, land);
                boats.filter(boat => !isUnder(boat)).forEach(sail);
                drawGateTowers(paint, art, land);
            } else if (land.owned.has(HARBOR)) {
                const middle = landMiddle(HARBOR);
                for (const { kind, x, y, heading } of MOORED) drawShip(paint, ships, kind, { x: middle.x + x, y: middle.y + y + Math.sin(now / 700 + x) * 1.2 }, heading, .6);
            }
            drawFloats(paint, art, land, ships, now);
            withinLand(paint, land, () => drawBeams(paint, land, boats, elapsed));
        },
        drawCarts(paint: Paint, land: Continent, now: number) { drawCarts(paint, art, land, now); },
        drawSky(paint: Paint, land: Continent, now: number) { if (land.owned.size > 1) drawBirds(paint, art, now); },
    };
}
