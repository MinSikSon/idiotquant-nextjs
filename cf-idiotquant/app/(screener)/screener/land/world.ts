import { bakeContinent, hexesOf, type Continent } from './continent';
import { ISLE_CELL, COLUMNS, LAND_HEIGHT, LAND_IDS, LAND_WIDTH, ROWS, TILE_LIFT, landCenter, type LandId, type Point } from './grid';
import { gearedImage } from './heroImages';
import { facingAlong, turnsOnMap, type Facing, type HeroGear } from './heroes';
import { loadMapArt, loadShips, type MapArt } from './mapArt';
import { bakeIsle, type Isle } from './isle';
import { createLife, type Exhibit } from './mapLife';
import { CASTLE, DETAIL, HARBOR, HEX_HEIGHT, HEX_RADIUS, HEX_WIDTH, buildingOn, gloomAt, isAfloat, isIsland, isSea, isSpecial, landCells, landMiddle, landOn, mapCell, pathBetween, newVeins, seaLane, standing, toLand, toMap, type VeinKind } from './realm';
import { drawPortals } from './portal';
import type { Portal } from './worldRules';
import { heroStance } from './skills';

export type WorldScene = {
    owned: ReadonlySet<LandId>;
    reachable: ReadonlySet<LandId>;
    hidden: ReadonlySet<LandId>;
    locked: ReadonlySet<LandId>;
    path: ReadonlySet<LandId>;
    selected: LandId | null;
    pins: readonly LandId[];
    hero: LandId;
    gear?: HeroGear;
    relics?: readonly Exhibit[];
    isle?: Isle;
    portals?: readonly Portal[];
};
export type Eye = Point & { scale: number; width: number; height: number };
type Tint = readonly [red: number, green: number, blue: number];
type Palette = Record<'board' | 'seam' | 'shine' | 'nearEdge' | 'wave' | 'side' | 'cast' | 'special' | 'specialEdge' | 'island' | 'islandEdge' | 'locked' | 'hatch' | 'owned' | 'miniFar' | 'miniNear', string>
    & { far: string | null; near: Tint; nearGloom: Tint; specialNear: Tint; veil: readonly (readonly [at: number, color: string])[] };

const TILE_INSET = 3;
const LIFT_MS = 70;
const SPREAD_MS = 900;
const SPREAD_REACH = 620;
const WALK_MS = { least: 700, most: 2600, perStep: 4.5 };
const FRESH_AT_ONCE = 3;
const FRAME_MS = 30;
const NO_VEINS: ReadonlyMap<VeinKind, number> = new Map();
const VEIL = { from: 120, to: 980 };
const HERO = { width: 68, height: 80, middle: 24, foot: 76, x: -22, y: 4, hop: 5, lean: .07, ahead: 10 };
const BOAT_SIZE = .78;
const TRAIL_CLEAR = 16;
const TRAIL_STEP = 6;
const INK = '#0a090c';
const ROUTE = '#e58a24';
const PADLOCK = ['..kkkkk..', '.kwwwwwk.', '.kwkkkwk.', '.kwk.kwk.', 'kkkkkkkkk', 'kwwwwwwwk', 'kwwwkwwwk', 'kwwwkwwwk', 'kwwwwwwwk', 'kkkkkkkkk'];
const PALETTES: Record<'light' | 'dark', Palette> = {
    light: {
        board: '#d6dfe6', seam: '#b3c1ca', shine: '#eaf0f4', far: null, near: [255, 250, 240], nearGloom: [30, 32, 18], nearEdge: '#c3cbcf', wave: '#b9c3c8', side: '#c9b795', cast: 'rgb(52 70 84 / 30%)',
        special: '#d0c1ea', specialEdge: '#b9a8dc', specialNear: [232, 222, 252], island: '#aab1b8', islandEdge: '#8b939b', locked: '#c2cbd1', hatch: '#97a3ab', owned: '#9db87a', miniFar: '#c3ced6', miniNear: '#ffffff',
        veil: [[0, 'rgb(255 255 255 / 50%)'], [.25, 'rgb(214 223 230 / 0%)'], [.5, 'rgb(96 106 122 / 20%)'], [.75, 'rgb(76 84 100 / 42%)'], [1, 'rgb(62 68 84 / 60%)']],
    },
    dark: {
        board: '#282d36', seam: '#14171c', shine: '#4a5261', far: '#373e4a', near: [84, 91, 105], nearGloom: [16, 16, 14], nearEdge: '#747d8e', wave: '#6c7687', side: '#31363f', cast: 'rgb(0 0 0 / 40%)',
        special: '#4a426f', specialEdge: '#5f548c', specialNear: [112, 98, 172], island: '#4a505a', islandEdge: '#656d79', locked: '#1b1e24', hatch: '#30353e', owned: '#5d7048', miniFar: '#3a404a', miniNear: '#8b94a4',
        veil: [[0, 'rgb(120 132 152 / 22%)'], [.25, 'rgb(40 45 54 / 0%)'], [.5, 'rgb(10 11 15 / 16%)'], [.75, 'rgb(8 9 12 / 28%)'], [1, 'rgb(6 7 10 / 40%)']],
    },
};

const prefersStill = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const beside = ({ x, y }: Point): Point => ({ x: x + HERO.x, y: y + HERO.y });

export function trailTo({ owned, path }: Pick<WorldScene, 'owned' | 'path'>): Point[] {
    const joined = new Set<LandId>(['root', ...owned]);
    return [...path].flatMap(land => {
        const from = [...joined].findLast(id => pathBetween(id, land, next => next === land).length === 2)!;
        joined.add(land);
        const ends = [landCenter(from), landCenter(land)], [start, end] = ends, far = Math.hypot(end.x - start.x, end.y - start.y);
        return Array.from({ length: Math.floor(far / TRAIL_STEP) }, (_, step) => (step + .5) * TRAIL_STEP / far)
            .map(share => ({ x: start.x + (end.x - start.x) * share, y: start.y + (end.y - start.y) * share }))
            .filter(point => ends.every(stop => Math.hypot(stop.x - point.x, stop.y - point.y) > TRAIL_CLEAR));
    });
}

function walkTo(land: Continent, from: LandId, to: LandId, start: Point) {
    const route = pathBetween(from, to, id => land.owned.has(id));
    const points = [start, ...route.slice(1).flatMap((id, index) => {
        const last = route[index], road = land.roads.get(id), back = land.roads.get(last);
        return road?.from === last ? road.line : back?.from === id ? back.line.toReversed() : [standing(last), standing(id)];
    }).map(beside), beside(standing(to))];
    const lengths = points.slice(1).map((point, index) => Math.hypot(point.x - points[index].x, point.y - points[index].y)), total = lengths.reduce((sum, length) => sum + length, 0);
    return {
        total,
        at(walked: number): Point {
            let left = walked, leg = 0;
            while (leg < lengths.length - 1 && left > lengths[leg]) left -= lengths[leg++];
            const share = lengths[leg] ? Math.min(1, left / lengths[leg]) : 1, a = points[leg], b = points[leg + 1];
            return { x: a.x + (b.x - a.x) * share, y: a.y + (b.y - a.y) * share };
        },
    };
}

const landAt = (point: Point) => {
    let nearest = HEX_RADIUS, found: LandId | undefined;
    for (let cell = 0; cell < COLUMNS * ROWS; cell++) {
        const middle = mapCell(cell), far = Math.hypot(middle.x - point.x, middle.y - point.y);
        if (far < nearest) { nearest = far; found = landOn(cell); }
    }
    return found;
};

export function createWorld(canvas: HTMLCanvasElement, mini?: HTMLCanvasElement) {
    const view = canvas.getContext('2d')!, small = mini?.getContext('2d');
    const lifts = new Map<LandId, number>(), faces = new Map<string, HTMLImageElement>();
    const hero = { ...beside(standing('root')), land: 'root' as LandId, facing: 'S' as Facing, isWalking: false };
    let palette = PALETTES.dark, scene: WorldScene | null = null, eye: Eye | null = null, trail: Point[] = [];
    let art: MapArt | null = null, life: ReturnType<typeof createLife> | null = null, ships: HTMLImageElement | null = null;
    let land: Continent | null = null, spread: { before: Continent; from: Point; began: number } | null = null, walk: ((now: number) => boolean) | null = null;
    let board: { key: string; lines: Path2D } | null = null, openedAt: number | null = null, veinsOpenedAt: ReadonlyMap<VeinKind, number> = new Map(), frame = 0, last = 0, isSeen = true, isGone = false;

    const wake = () => { frame ||= requestAnimationFrame(now => { frame = 0; if (now - last < FRAME_MS && !walk && !spread) wake(); else render(now); }); };
    const faceOf = (url: string) => {
        const known = faces.get(url);
        if (known) return known;
        const face = new Image();
        face.onload = wake;
        face.src = url;
        faces.set(url, face);
        return face;
    };
    const isShown = (id: LandId) => !scene!.hidden.has(id);
    const isOwned = (id: LandId) => id === 'root' || scene!.owned.has(id);
    const isNear = (id: LandId) => !scene!.locked.has(id) && (scene!.reachable.has(id) || scene!.path.has(id));
    const middles = (lands: readonly LandId[]) => lands.flatMap(landCells).map(mapCell);

    const drawBoard = (left: number, top: number, right: number, bottom: number) => {
        const origin = mapCell(0), rows = [Math.floor((top - origin.y) / HEX_HEIGHT) - 1, Math.ceil((bottom - origin.y) / HEX_HEIGHT) + 1], columns = [Math.floor((left - origin.x) / HEX_WIDTH) - 1, Math.ceil((right - origin.x) / HEX_WIDTH) + 1];
        const key = [...rows, ...columns].join();
        if (board?.key !== key) {
            const centers: Point[] = [];
            for (let row = rows[0]; row <= rows[1]; row++) for (let column = columns[0]; column <= columns[1]; column++) centers.push({ x: origin.x + (column + (row & 1) / 2) * HEX_WIDTH, y: origin.y + row * HEX_HEIGHT });
            board = { key, lines: hexesOf(centers, HEX_RADIUS) };
        }
        for (const [width, color] of [[3.4, palette.shine], [1.7, palette.seam]] as const) {
            view.lineWidth = width;
            view.strokeStyle = color;
            view.stroke(board.lines);
        }
        const veil = view.createRadialGradient(CASTLE.x, CASTLE.y + 20, VEIL.from, CASTLE.x, CASTLE.y + 20, VEIL.to);
        for (const [at, color] of palette.veil) veil.addColorStop(at, color);
        view.fillStyle = veil;
        view.fillRect(left, top, right - left, bottom - top);
    };
    const drawTile = (centers: readonly Point[], fill: string, edge: string, lineWidth = 2) => {
        const shape = hexesOf(centers, HEX_RADIUS - TILE_INSET);
        view.fillStyle = fill;
        view.fill(shape);
        view.strokeStyle = edge;
        view.lineWidth = lineWidth;
        view.stroke(shape);
    };
    const drawLocks = (lands: readonly LandId[]) => {
        if (!lands.length) return;
        const centers = middles(lands), size = DETAIL;
        drawTile(centers, palette.locked, palette.seam);
        const lines = new Path2D(), tall = LAND_HEIGHT * DETAIL + 200;
        for (let x = -tall; x < LAND_WIDTH * DETAIL; x += 17) { lines.moveTo(x, tall); lines.lineTo(x + tall, 0); }
        view.save();
        view.clip(hexesOf(centers, HEX_RADIUS - TILE_INSET));
        view.strokeStyle = palette.hatch;
        view.lineWidth = 4.6;
        view.stroke(lines);
        view.restore();
        for (const { x, y } of centers) PADLOCK.forEach((row, down) => [...row].forEach((key, across) => {
            if (key === '.') return;
            view.fillStyle = key === 'k' ? INK : '#ffffff';
            view.fillRect(x + (across - 4.5) * size, y + (down - 5) * size, size, size);
        }));
    };
    const drawWaveMarks = (id: LandId, lift: number) => {
        const { x, y } = landMiddle(id);
        view.strokeStyle = palette.wave;
        view.lineWidth = 3;
        view.beginPath();
        for (const [right, down] of [[-20, -46], [2, -46], [-20, 48], [2, 48]]) {
            const left = x + right, top = y + down - lift;
            view.moveTo(left, top);
            view.quadraticCurveTo(left + 5, top - 7, left + 10, top);
            view.quadraticCurveTo(left + 15, top + 6, left + 20, top);
        }
        view.stroke();
    };
    const drawTiles = () => {
        const shown = LAND_IDS.filter(id => isShown(id) && !isOwned(id)), locked = shown.filter(id => scene!.locked.has(id));
        const near = shown.filter(id => isNear(id) || lifts.has(id) && !scene!.locked.has(id)), far = shown.filter(id => !near.includes(id) && !locked.includes(id));
        if (palette.far) drawTile(middles(far.filter(id => !isSpecial(id))), palette.far, palette.seam);
        drawTile(middles(far.filter(isSpecial)), palette.special, palette.specialEdge);
        if (art && [...scene!.owned].some(isSea)) {
            const islands = far.filter(isIsland);
            drawTile(middles(islands), palette.island, palette.islandEdge);
            view.globalAlpha = .8;
            for (const put of islands.flatMap(id => buildingOn(id))) art.drawGrey(view, put);
            view.globalAlpha = 1;
        }
        drawLocks(locked);
        for (const id of near) {
            const lift = (lifts.get(id) ?? 0) * DETAIL, centers = middles([id]), gloom = gloomAt(landMiddle(id)), isOnRoute = scene!.path.has(id);
            const [red, green, blue] = (isSpecial(id) ? palette.specialNear : palette.near).map((value, index) => Math.round(value - palette.nearGloom[index] * gloom));
            if (lift) {
                view.fillStyle = palette.cast;
                view.fill(hexesOf(centers, HEX_RADIUS - TILE_INSET, { x: 5, y: 7 }));
                view.fillStyle = palette.side;
                view.fill(hexesOf(centers, HEX_RADIUS - TILE_INSET));
            }
            drawTile(centers.map(({ x, y }) => ({ x, y: y - lift })), `rgb(${red} ${green} ${blue})`, isOnRoute ? ROUTE : palette.nearEdge, isOnRoute ? 4.5 : 2);
            if (isSea(id)) drawWaveMarks(id, lift);
        }
    };
    const drawContinent = (context: CanvasRenderingContext2D, now: number) => {
        if (!land) { drawUnpainted(context); return; }
        const paint = ({ canvas: picture, box }: Continent) => context.drawImage(picture, box.left, box.top);
        if (!spread) { paint(land); return; }
        const age = Math.min(1, Math.max(0, (now - spread.began) / SPREAD_MS));
        paint(spread.before);
        context.save();
        context.beginPath();
        context.arc(spread.from.x, spread.from.y, (1 - (1 - age) ** 2) * SPREAD_REACH, 0, Math.PI * 2);
        context.clip();
        paint(land);
        context.restore();
        if (age === 1) spread = null;
    };
    const drawUnpainted = (context: CanvasRenderingContext2D) => {
        context.fillStyle = palette.owned;
        context.fill(hexesOf(middles(['root', ...scene!.owned]), HEX_RADIUS));
    };
    const drawPlan = () => {
        for (const { x, y } of trail.map(toMap)) {
            view.fillStyle = INK;
            view.fillRect(x - 7, y - 7, 14, 14);
            view.fillStyle = '#ffffff';
            view.fillRect(x - 4, y - 4, 8, 8);
        }
        for (const id of new Set([...scene!.pins, scene!.selected])) if (id && scene!.path.has(id)) {
            const { x, y } = landMiddle(id), top = y - 62 - (lifts.get(id) ?? 0) * DETAIL, mark = new Path2D();
            mark.moveTo(x - 14, top); mark.lineTo(x - 3, top + 11); mark.lineTo(x + 16, top - 11);
            view.strokeStyle = INK; view.lineWidth = 14; view.stroke(mark);
            view.strokeStyle = '#ffffff'; view.lineWidth = 6; view.stroke(mark);
        }
    };
    const drawHero = (now: number) => {
        const { form } = heroStance(scene!.owned), face = faceOf(gearedImage(form, turnsOnMap(scene!.gear ?? {}), hero.facing)), here = landAt({ x: hero.x, y: hero.y - 6 }), isRowing = !!art && !!here && isSea(here) && isOwned(here);
        const row = (name: 'row' | 'rowfront') => {
            const height = art!.sprites[name][3] * BOAT_SIZE;
            view.save();
            view.translate(hero.x, hero.y + 5 + Math.sin(now / 400) * 1.2);
            if (hero.facing.includes('W')) view.scale(-1, 1);
            art!.drawPlain(view, { name, x: 0, y: height * .24, size: BOAT_SIZE });
            view.restore();
        };
        if (isRowing) row('row');
        else {
            view.fillStyle = 'rgb(0 0 0 / 30%)';
            view.beginPath();
            view.ellipse(hero.x, hero.y - 1, 12, 4, 0, 0, Math.PI * 2);
            view.fill();
        }
        if (face.complete) {
            view.save();
            view.imageSmoothingEnabled = false;
            view.translate(hero.x, hero.y - (hero.isWalking ? Math.abs(Math.sin(now / 90)) * HERO.hop : 0));
            if (hero.isWalking) view.rotate(Math.sin(now / 90) * HERO.lean);
            view.drawImage(face, -HERO.middle, -HERO.foot, HERO.width, HERO.height);
            view.restore();
        }
        if (isRowing) row('rowfront');
    };
    const settleLifts = (elapsed: number) => {
        let isMoving = false;
        for (const [id, lift] of lifts) {
            const goal = id === scene!.selected ? TILE_LIFT : 0, next = prefersStill() ? goal : lift + (goal - lift) * (1 - Math.exp(-elapsed / LIFT_MS));
            const isSettled = Math.abs(goal - next) < .05;
            if (isSettled && !goal) lifts.delete(id);
            else lifts.set(id, isSettled ? goal : next);
            isMoving ||= !isSettled;
        }
        return isMoving;
    };
    function render(now: number) {
        if (!eye || !scene || isGone) return;
        const elapsed = Math.min(50, Math.max(0, now - last)), isStill = prefersStill(), beat = isStill ? 0 : now;
        last = now;
        if (walk && !walk(now)) walk = null;
        const isMoving = settleLifts(elapsed);
        const ratio = Math.min(2, window.devicePixelRatio), width = Math.round(eye.width * ratio), height = Math.round(eye.height * ratio), scale = eye.scale * ratio / DETAIL;
        if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
        view.setTransform(1, 0, 0, 1, 0, 0);
        view.fillStyle = palette.board;
        view.fillRect(0, 0, width, height);
        const middle = toMap(eye), across = width / 2 / scale, down = height / 2 / scale;
        view.setTransform(scale, 0, 0, scale, Math.round(width / 2 - middle.x * scale), Math.round(height / 2 - middle.y * scale));
        view.imageSmoothingEnabled = true;
        view.imageSmoothingQuality = 'high';
        view.lineJoin = 'round';
        drawBoard(middle.x - across, middle.y - down, middle.x + across, middle.y + down);
        drawTiles();
        drawContinent(view, now);
        const isLively = !!land && !!life && !spread;
        if (isLively) life!.drawLand(view, land!, beat, isStill ? NO_VEINS : veinsOpenedAt);
        if (land && life && scene?.relics) life.drawRelics(view, scene.relics, beat);
        if (isLively) {
            life!.drawSea(view, land!, ships, beat, isStill ? Infinity : elapsed, openedAt);
            life!.drawCarts(view, land!, beat);
        }
        if (art && scene?.isle) drawIsle(view, scene.isle, beat);
        if (land && scene?.portals) drawPortals(view, scene.portals, beat);
        drawPlan();
        drawHero(beat);
        if (isLively) life!.drawSky(view, land!, beat);
        if (walk || spread || isMoving || isSeen && !isStill && land) wake();
    }
    let paintIsle: ReturnType<typeof bakeIsle> | undefined;
    const drawIsle = (paint: CanvasRenderingContext2D, isle: Isle, now: number) => (paintIsle ??= bakeIsle(art!))(paint, mapCell(ISLE_CELL), isle, now);
    const drawMini = () => {
        if (!small || !scene) return;
        small.setTransform(1, 0, 0, 1, 0, 0);
        small.fillStyle = palette.board;
        small.fillRect(0, 0, LAND_WIDTH, LAND_HEIGHT);
        const zero = toLand({ x: 0, y: 0 });
        small.setTransform(1 / DETAIL, 0, 0, 1 / DETAIL, zero.x, zero.y);
        const empty = LAND_IDS.filter(id => isShown(id) && !isOwned(id));
        for (const [lands, color] of [[empty.filter(id => !isNear(id) && !isSpecial(id)), palette.miniFar], [empty.filter(id => !isNear(id) && isSpecial(id)), palette.special], [empty.filter(isNear), palette.miniNear]] as const) {
            small.fillStyle = color;
            small.fill(hexesOf(middles(lands), HEX_RADIUS - TILE_INSET));
        }
        small.imageSmoothingQuality = 'high';
        if (land) small.drawImage(land.canvas, land.box.left, land.box.top); else drawUnpainted(small);
        if (art && scene.isle) drawIsle(small, scene.isle, 0);
    };
    const bake = () => {
        if (!art || !scene) return;
        land = bakeContinent(art, ['root', ...scene.owned]);
        if (!ships && (land.owned.has(HARBOR) || land.floats.some(isAfloat))) loadShips().then(image => { ships = image; wake(); }, console.error);
    };
    const settle = () => {
        spread = null;
        walk = null;
        openedAt = null;
        Object.assign(hero, beside(standing(scene!.hero)), { land: scene!.hero, facing: 'S', isWalking: false });
    };
    const startWalk = () => {
        const route = walkTo(land!, hero.land, scene!.hero, { x: hero.x, y: hero.y }), began = performance.now(), lasts = Math.min(WALK_MS.most, Math.max(WALK_MS.least, route.total * WALK_MS.perStep));
        hero.land = scene!.hero;
        return (now: number) => {
            const share = Math.min(1, Math.max(0, (now - began) / lasts)), at = route.at(share * route.total);
            const ahead = route.at(share * route.total + HERO.ahead);
            Object.assign(hero, at, { isWalking: share < 1, facing: share < 1 ? facingAlong(ahead.x - at.x, ahead.y - at.y) : 'S' });
            return share < 1;
        };
    };

    loadMapArt().then(loaded => {
        if (isGone) return;
        art = loaded;
        life = createLife(loaded);
        bake();
        drawMini();
        wake();
    }, console.error);
    const watcher = new IntersectionObserver(([entry]) => { isSeen = entry.isIntersecting; if (isSeen) wake(); });
    watcher.observe(canvas);

    return {
        look(next: Eye) {
            if (eye && eye.x === next.x && eye.y === next.y && eye.scale === next.scale && eye.width === next.width && eye.height === next.height) return;
            eye = next;
            render(performance.now());
        },
        dress(theme: 'light' | 'dark') {
            palette = PALETTES[theme];
            drawMini();
            wake();
        },
        show(next: WorldScene, fresh: readonly LandId[]) {
            const isSameLand = !!scene && !fresh.length && scene.owned.size === next.owned.size && [...next.owned].every(id => scene!.owned.has(id));
            const found = scene ? newVeins(scene.owned, next.owned) : [], before = land, hadLane = !!scene && seaLane(scene.owned).length > 0;
            scene = next;
            trail = trailTo(next);
            for (const id of lifts.keys()) if (next.owned.has(id)) lifts.delete(id);
            if (next.selected && next.selected !== 'root' && !next.owned.has(next.selected) && !lifts.has(next.selected)) lifts.set(next.selected, 0);
            if (!isSameLand) {
                bake();
                arrive(before, fresh, hadLane);
                if (spread) veinsOpenedAt = new Map(found.map(kind => [kind, performance.now() + SPREAD_MS]));
            }
            drawMini();
            wake();
        },
        dispose() { isGone = true; watcher.disconnect(); cancelAnimationFrame(frame); },
    };

    function arrive(before: Continent | null, fresh: readonly LandId[], hadLane: boolean) {
        if (!land || !before || !fresh.length || fresh.length > FRESH_AT_ONCE || prefersStill()) { settle(); return; }
        spread = { before, from: landMiddle(fresh[0]), began: performance.now() };
        if (!hadLane && land.lane.length) { openedAt = performance.now() + SPREAD_MS; walk = null; hero.isWalking = false; }
        else walk = startWalk();
    }
}
