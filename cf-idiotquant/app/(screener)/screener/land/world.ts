import { COLUMNS, LAND_HEIGHT, LAND_IDS, LAND_WIDTH, ROWS, TILE_DEPTH, TILE_LIFT, TILE_RISE, cellCenter, landCenter, tileCorners, type LandId, type Point } from './grid';
import { heroImage } from './heroImages';
import { heroStance } from './skills';
import { boxAround, isSpecial, landCells, paintSoil, sproutDistance } from './soil';
import { landArt, roadKey } from './terrain';

export type WorldScene = {
    owned: ReadonlySet<LandId>;
    reachable: ReadonlySet<LandId>;
    hidden: ReadonlySet<LandId>;
    locked: ReadonlySet<LandId>;
    path: ReadonlySet<LandId>;
    selected: LandId | null;
    pins: readonly LandId[];
    hero: LandId;
};
export type Eye = Point & { scale: number; width: number; height: number };
type TileLook = typeof LOOKS[number];
type Tile = { land: LandId; cell: number; look: TileLook };
type Coat = { top: string; left: string; right: string; shine: string };
type Palette = Record<TileLook, Coat> & { sea: string; shade: string; hatch: string };

const TILE_GAP = 1.1;
const LOOKS = ['far', 'near', 'special', 'specialNear'] as const;
const LIFT_MS = 70;
const SPROUT_MS = 900;
const WALK_MS = { least: 700, most: 1500, perStep: 13 };
const SPROUT_AFTER = .3;
const SPROUTS_AT_ONCE = 3;
const HERO = { width: 20, height: 25, stride: 7, hop: 2.6, lean: .07 };
const TRAIL_CLEAR = 15;
const INK = '#0a090c';
const PADLOCK = ['..kkkkk..', '.kwwwwwk.', '.kwkkkwk.', '.kwk.kwk.', 'kkkkkkkkk', 'kwwwwwwwk', 'kwwwkwwwk', 'kwwwkwwwk', 'kwwwwwwwk', 'kkkkkkkkk'];

const PALETTES: Record<'light' | 'dark', Palette> = {
    light: {
        sea: '#dfe9ea', shade: '#c3ced1', hatch: '#8a979c',
        far: { top: '#cfd7d9', right: '#a3afb3', left: '#85939a', shine: '#e3e9ea' }, near: { top: '#ffffff', right: '#bac6ca', left: '#98a6ac', shine: '#ffffff' },
        special: { top: '#bdb2e4', right: '#9488c2', left: '#776aa8', shine: '#d5cdf1' }, specialNear: { top: '#dacff9', right: '#a397d0', left: '#8577b6', shine: '#f0eaff' },
    },
    dark: {
        sea: '#14161b', shade: '#0c0d10', hatch: '#14161b',
        far: { top: '#2b2f37', right: '#1d2026', left: '#14161a', shine: '#3a3f49' }, near: { top: '#4b515d', right: '#343943', left: '#252931', shine: '#686f7d' },
        special: { top: '#5f548d', right: '#40386a', left: '#2e284d', shine: '#7a6eac' }, specialNear: { top: '#8271c8', right: '#574a92', left: '#40366e', shine: '#a596e4' },
    },
};

const standing = (id: LandId): Point => {
    const { x, y } = landCenter(id);
    return id === 'root' ? { x: x - 17, y: y + 30 } : { x: x - 14, y: y + 13 };
};
function blocks(cells: readonly number[], lift = 0) {
    const top = new Path2D(), left = new Path2D(), right = new Path2D(), shine = new Path2D(), foot = new Path2D();
    const height = TILE_DEPTH + lift;
    const trace = (path: Path2D, points: readonly Point[], down = 0) => points.forEach(({ x, y }, index) => index ? path.lineTo(x, y + down) : path.moveTo(x, y + down));
    const wall = (path: Path2D, from: Point, to: Point) => {
        trace(path, [from, to, { x: to.x, y: to.y + height }, { x: from.x, y: from.y + height }]);
        path.closePath();
    };
    for (const cell of cells) {
        const corners = tileCorners(cell, TILE_GAP).map(({ x, y }) => ({ x, y: y - lift }));
        trace(top, corners);
        top.closePath();
        wall(right, corners[0], corners[1]);
        wall(left, corners[1], corners[2]);
        trace(shine, corners.slice(2), .4);
        trace(foot, corners, height + 1.5);
        foot.closePath();
    }
    return { top, left, right, shine, foot };
}
const paintBlocks = (context: CanvasRenderingContext2D, { top, left, right, shine }: ReturnType<typeof blocks>, coat: Coat) => {
    context.fillStyle = coat.left;
    context.fill(left);
    context.fillStyle = coat.right;
    context.fill(right);
    context.fillStyle = coat.top;
    context.fill(top);
    context.strokeStyle = coat.shine;
    context.lineWidth = 1;
    context.stroke(shine);
};
const prefersStill = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function trailTo(scene: Pick<WorldScene, 'owned' | 'path'>) {
    const { roads } = landArt(), joined: LandId[] = ['root', ...scene.owned];
    return [...scene.path].flatMap(land => {
        const from = joined.findLast(id => roads.has(roadKey(id, land)))!, ends = [landCenter(from), landCenter(land)];
        joined.push(land);
        return roads.get(roadKey(from, land))!.line.filter((point, step) => step % 8 === 5 && ends.every(end => Math.hypot(end.x - point.x, end.y - point.y) > TRAIL_CLEAR));
    });
}

function walkBetween(from: LandId, to: LandId, start: Point) {
    const road = landArt().roads.get(roadKey(from, to))?.line.slice(12, -12).map(({ x, y }) => ({ x, y: y + 4 })) ?? [];
    const points = [start, ...road, standing(to)], lengths = points.slice(1).map((point, index) => Math.hypot(point.x - points[index].x, point.y - points[index].y));
    const total = lengths.reduce((sum, length) => sum + length, 0);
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

export function createWorld(canvas: HTMLCanvasElement, mini?: HTMLCanvasElement) {
    const view = canvas.getContext('2d')!, small = mini?.getContext('2d');
    const soil = document.createElement('canvas');
    soil.width = LAND_WIDTH; soil.height = LAND_HEIGHT;
    const soilContext = soil.getContext('2d')!, image = soilContext.createImageData(LAND_WIDTH, LAND_HEIGHT);
    const lifts = new Map<LandId, number>(), faces = new Map<string, HTMLImageElement>();
    const hero = { ...standing('root'), hop: 0, walked: 0, isLeft: false };
    let palette = PALETTES.dark, scene: WorldScene | null = null, eye: Eye | null = null, tiles: Tile[] = [], trail: Point[] = [];
    let grouped: { key: string; ground: ReturnType<typeof groupTiles> } | null = null, sprout: ((now: number) => boolean) | null = null;
    let sprouting: ReadonlySet<LandId> = new Set(), frame = 0, last = 0;

    const wake = () => { frame ||= requestAnimationFrame(now => { frame = 0; render(now); }); };
    const faceOf = (form: string, url: string) => {
        const known = faces.get(form);
        if (known) return known;
        const face = new Image();
        face.onload = wake;
        face.src = url;
        faces.set(form, face);
        return face;
    };
    const raised = () => [...lifts.keys()];
    function groupTiles() {
        const isSoil = (id: LandId) => (id === 'root' || scene!.owned.has(id)) && !sprouting.has(id);
        const flat = tiles.filter(tile => !lifts.has(tile.land) && !isSoil(tile.land)), cells = tiles.map(tile => tile.cell);
        const isLocked = (tile: Tile) => scene!.locked.has(tile.land);
        return {
            foot: blocks(cells).foot,
            rows: Array.from({ length: ROWS }, (_, row) => row).flatMap(row => LOOKS.flatMap(look => {
                const same = flat.filter(tile => tile.look === look && Math.floor(tile.cell / COLUMNS) === row).map(tile => tile.cell);
                return same.length ? [{ look, shapes: blocks(same) }] : [];
            })),
            locked: flat.filter(isLocked).map(tile => cellCenter(tile.cell)), hatched: blocks(flat.filter(isLocked).map(tile => tile.cell)).top,
        };
    }
    const lockTiles = (context: CanvasRenderingContext2D, { locked, hatched }: ReturnType<typeof groupTiles>) => {
        if (!locked.length) return;
        const lines = new Path2D();
        for (let x = -LAND_HEIGHT; x < LAND_WIDTH; x += 6) { lines.moveTo(x, LAND_HEIGHT); lines.lineTo(x + LAND_HEIGHT, 0); }
        context.save();
        context.clip(hatched);
        context.strokeStyle = palette.hatch;
        context.lineWidth = 1.6;
        context.stroke(lines);
        context.restore();
        for (const { x, y } of locked) PADLOCK.forEach((row, j) => [...row].forEach((key, i) => {
            if (key === '.') return;
            context.fillStyle = key === 'k' ? INK : '#ffffff';
            context.fillRect(x - 4.5 + i, y - TILE_RISE - 5 + j, 1, 1);
        }));
    };
    const drawGround = (context: CanvasRenderingContext2D) => {
        const key = [...raised(), '|', ...sprouting].join();
        if (grouped?.key !== key) grouped = { key, ground: groupTiles() };
        const { ground } = grouped;
        context.lineJoin = 'round';
        context.fillStyle = context.strokeStyle = palette.shade;
        context.lineWidth = 3;
        context.fill(ground.foot);
        context.stroke(ground.foot);
        for (const { look, shapes } of ground.rows) paintBlocks(context, shapes, palette[look]);
        lockTiles(context, ground);
        context.imageSmoothingEnabled = context.getTransform().a < 1;
        context.drawImage(soil, 0, 0);
    };
    const drawRaised = () => {
        for (const { land, cell, look } of tiles) {
            const lift = lifts.get(land);
            if (lift !== undefined) paintBlocks(view, blocks([cell], lift), palette[look]);
        }
    };
    const drawPlan = () => {
        for (const { x, y } of trail) {
            view.fillStyle = INK;
            view.fillRect(x - 2, y - 2, 5, 5);
            view.fillStyle = '#ffffff';
            view.fillRect(x - 1, y - 1, 3, 3);
        }
        for (const id of new Set([...scene!.pins, scene!.selected])) if (id && scene!.path.has(id)) {
            const { x, y } = landCenter(id), top = y - 24 - (lifts.get(id) ?? 0), mark = new Path2D();
            mark.moveTo(x - 5, top); mark.lineTo(x - 1, top + 4); mark.lineTo(x + 6, top - 4);
            view.strokeStyle = INK; view.lineWidth = 5; view.stroke(mark);
            view.strokeStyle = '#ffffff'; view.lineWidth = 2; view.stroke(mark);
        }
    };
    const drawHero = () => {
        const { form } = heroStance(scene!.owned), face = faceOf(form, heroImage(form));
        view.globalAlpha = .26;
        view.fillStyle = '#000';
        view.beginPath();
        view.ellipse(hero.x, hero.y, 7 - hero.hop * .25, 2.6, 0, 0, Math.PI * 2);
        view.fill();
        view.globalAlpha = 1;
        if (!face.complete) return;
        view.save();
        view.translate(hero.x, hero.y - hero.hop);
        view.rotate(Math.sin(hero.walked * 26) * HERO.lean);
        if (hero.isLeft) view.scale(-1, 1);
        view.drawImage(face, -HERO.width / 2, 1 - HERO.height, HERO.width, HERO.height);
        view.restore();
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
        if (!eye || !scene) return;
        const elapsed = Math.min(50, Math.max(0, now - last));
        last = now;
        if (sprout && !sprout(now)) sprout = null;
        const isMoving = settleLifts(elapsed);
        const ratio = Math.min(2, window.devicePixelRatio), width = Math.round(eye.width * ratio), height = Math.round(eye.height * ratio), scale = eye.scale * ratio;
        if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
        view.setTransform(1, 0, 0, 1, 0, 0);
        view.fillStyle = palette.sea;
        view.fillRect(0, 0, width, height);
        view.setTransform(scale, 0, 0, scale, Math.round((eye.width / 2 - eye.x * eye.scale) * ratio), Math.round((eye.height / 2 - eye.y * eye.scale) * ratio));
        drawGround(view);
        drawRaised();
        drawPlan();
        drawHero();
        if (sprout || isMoving) wake();
    }
    const drawMini = () => {
        if (!small) return;
        small.fillStyle = palette.sea;
        small.fillRect(0, 0, LAND_WIDTH, LAND_HEIGHT);
        drawGround(small);
    };
    const settleSoil = () => {
        sprouting = new Set();
        paintSoil(image, scene!.owned);
        soilContext.putImageData(image, 0, 0);
        drawMini();
    };
    const startSprout = (lands: ReadonlySet<LandId>, from: LandId) => {
        const { distance, farthest } = sproutDistance(scene!.owned, lands), box = boxAround(lands);
        const walk = walkBetween(from, scene!.hero, { x: hero.x, y: hero.y }), began = performance.now();
        sprouting = lands;
        const walkMs = Math.min(WALK_MS.most, Math.max(WALK_MS.least, walk.total * WALK_MS.perStep));
        paintSoil(image, scene!.owned, { lands, distance, reach: -Infinity, progress: 0 });
        soilContext.putImageData(image, 0, 0);
        return (now: number) => {
            const walked = Math.min(1, Math.max(0, (now - began) / walkMs)), eased = walked < .5 ? 2 * walked ** 2 : 1 - (2 - 2 * walked) ** 2 / 2;
            const progress = Math.min(1, Math.max(0, (now - began - walkMs * SPROUT_AFTER) / SPROUT_MS)), at = walk.at(eased * walk.total);
            const isWalking = walked < 1;
            if (Math.abs(at.x - hero.x) > .05) hero.isLeft = at.x < hero.x;
            Object.assign(hero, at, { hop: isWalking ? Math.abs(Math.sin(eased * walk.total / HERO.stride)) * HERO.hop : 0, walked: isWalking ? walked : 0 });
            if (!isWalking && progress === 1) {
                hero.isLeft = false;
                settleSoil();
                return false;
            }
            paintSoil(image, scene!.owned, { lands, distance, reach: (1 - (1 - progress) ** 2) * (farthest + 2), progress }, box);
            soilContext.putImageData(image, 0, 0, box.left, box.top, box.right - box.left, box.bottom - box.top);
            return true;
        };
    };
    return {
        look(next: Eye) {
            if (eye && eye.x === next.x && eye.y === next.y && eye.scale === next.scale && eye.width === next.width && eye.height === next.height) return;
            eye = next;
            render(performance.now());
        },
        dress(theme: 'light' | 'dark') {
            palette = PALETTES[theme];
            if (scene) drawMini();
            wake();
        },
        show(next: WorldScene, fresh: readonly LandId[]) {
            const from = scene?.hero ?? 'root', isSameLand = !!scene && !fresh.length && scene.owned.size === next.owned.size && [...next.owned].every(id => scene!.owned.has(id));
            scene = next;
            grouped = null;
            trail = trailTo(next);
            tiles = LAND_IDS.filter(id => !next.hidden.has(id)).flatMap(land => {
                const isNear = land === 'root' || next.owned.has(land) || !next.locked.has(land) && (next.reachable.has(land) || next.path.has(land));
                const look: TileLook = isSpecial(land) ? isNear ? 'specialNear' : 'special' : isNear ? 'near' : 'far';
                return landCells(land).map(cell => ({ land, cell, look }));
            });
            for (const id of raised()) if (next.owned.has(id)) lifts.delete(id);
            if (next.selected && next.selected !== 'root' && !next.owned.has(next.selected) && !lifts.has(next.selected)) lifts.set(next.selected, 0);
            if (fresh.length && fresh.length <= SPROUTS_AT_ONCE && !prefersStill()) sprout = startSprout(new Set(fresh), from);
            else if (!isSameLand) {
                sprout = null;
                Object.assign(hero, standing(next.hero), { hop: 0, walked: 0, isLeft: false });
                settleSoil();
            } else if (!sprout) drawMini();
            wake();
        },
        dispose() { cancelAnimationFrame(frame); },
    };
}
