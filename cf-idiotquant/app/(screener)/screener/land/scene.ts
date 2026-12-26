import { LAND_HEIGHT, LAND_IDS, LAND_LINKS, LAND_WIDTH, landCenter, type LandId } from './grid';
import type { Color } from './pixels';
import { seaColor } from './sea';
import { heroStance, type HeroForm } from './skills';
import { roadKey, type LandArt } from './terrain';

export type LandScene = {
    owned: ReadonlySet<LandId>;
    reachable: ReadonlySet<LandId>;
    hidden: ReadonlySet<LandId>;
    locked: ReadonlySet<LandId>;
    path: ReadonlySet<LandId>;
    selected: LandId | null;
    pins?: readonly LandId[];
    hero: LandId | null;
    spreading?: { lands: ReadonlySet<LandId>; progress: number };
};

const Ground = { Sea: 0, Far: 1, Near: 2, Owned: 3, Locked: 4 } as const;
type Ground = (typeof Ground)[keyof typeof Ground];

const SPREAD_REACH = 46;
const FLAG_REACH = 24;
const HATCH = 6;
const BORDER_OWNED: Color = [255, 196, 40];
const BORDER_SELECTED: Color = [255, 255, 255];
const BORDER_NEAR: Color = [178, 178, 184];
const INK: Color = [10, 9, 12];
const WHITE: Color = [255, 255, 255];

const HERO = ['.......kkk..........', '......kpppk...k.....', '......kpffk..kwk....', '.....kkpppk..kwwkk..', '....kbbkkbbkkhwwwwk.', '....kbbbbbbkhhwwkwwk', '...kbbbbbgbkhwwwwkkk', '...kbbbbgggkhwwwk...', '..kkbbbgggwhwwwk....', '.kwkbbbgwwwwwwwk....', 'kwwkkbbwwwwwwwwk....', 'kwkwwwwwwwwwwwsk....', 'k.kwwwwwwwwwwsk.....', '..kwwsssswwwsk......', '..kwwk..kkwwk.......', '..kwsk...kwsk.......', '..kwk....kwk........', '..kkk....kkk........'];
const HERO_COLORS: Record<string, Color> = { k: [14, 12, 16], f: [240, 200, 160], h: [150, 150, 165], w: [244, 244, 248], s: [176, 178, 192], g: [255, 201, 40] };
const HERO_FORM_COLORS: Record<HeroForm, Record<'p' | 'b', Color>> = {
    rookie: { p: [184, 76, 16], b: [214, 188, 142] },
    warrior: { p: [44, 72, 168], b: [200, 48, 40] },
    mage: { p: [196, 204, 228], b: [132, 80, 184] },
    guardian: { p: [120, 64, 32], b: [76, 152, 64] },
};
const GUARD = ['..kkk...k', '.kwwwk..k', '.kwgwk..k', '..kwk...k', '.kwwwkkkk', 'kwkwwwwgk', 'kwkwwwk.k', 'kkkwswk.k', '..kwkwk.k', '..kwkwk..', '..kk.kk..'];
const PADLOCK = ['..kkkkk..', '.kwwwwwk.', '.kwkkkwk.', '.kwk.kwk.', 'kkkkkkkkk', 'kwwwwwwwk', 'kwwwkwwwk', 'kwwwkwwwk', 'kwwwwwwwk', 'kkkkkkkkk'];
const GREY_COLORS: Record<string, Color> = { k: [12, 12, 14], w: [214, 214, 218], s: [130, 130, 136], g: [90, 90, 96] };

export function drawRing(image: { data: Uint8ClampedArray }, { owner }: LandArt, lands: ReadonlySet<LandId>) {
    const inside = new Set([...lands].map(id => LAND_IDS.indexOf(id)));
    for (let y = 2; y < LAND_HEIGHT - 2; y++) for (let x = 2; x < LAND_WIDTH - 2; x++) {
        const index = y * LAND_WIDTH + x;
        if (inside.has(owner[index]) && [1, 2, LAND_WIDTH, LAND_WIDTH * 2].some(step => !inside.has(owner[index - step]) || !inside.has(owner[index + step]))) image.data.set([...WHITE, 255], index * 4);
    }
}

export function drawLand(image: { data: Uint8ClampedArray }, art: LandArt, scene: LandScene) {
    const { data } = image, { owner, color, distance, roads, standingOn } = art;
    const ground = LAND_IDS.map((id): Ground => scene.hidden.has(id) ? Ground.Sea : id === 'root' || scene.owned.has(id) ? Ground.Owned
        : scene.locked.has(id) ? Ground.Locked : scene.reachable.has(id) || scene.path.has(id) ? Ground.Near : Ground.Far);
    const spreading = LAND_IDS.map(id => !!scene.spreading?.lands.has(id));
    const reach = (scene.spreading?.progress ?? 1) * SPREAD_REACH;
    const selected = scene.selected ? LAND_IDS.indexOf(scene.selected) : -2;
    const surface = new Uint8Array(LAND_WIDTH * LAND_HEIGHT);
    const dot = (px: number, py: number, value: Color) => {
        const x = px | 0, y = py | 0;
        if (x >= 0 && y >= 0 && x < LAND_WIDTH && y < LAND_HEIGHT) data.set(value, (y * LAND_WIDTH + x) * 4);
    };
    const stamp = (rows: readonly string[], x: number, y: number, colors: Record<string, Color>) =>
        rows.forEach((row, j) => [...row].forEach((key, i) => { if (key !== '.') dot(x + i, y + j, colors[key]); }));

    for (let index = 0; index < surface.length; index++) {
        const land = owner[index], red = color[index * 3], green = color[index * 3 + 1], blue = color[index * 3 + 2], at = index * 4;
        let state: Ground = land < 0 ? Ground.Sea : ground[land];
        if (state === Ground.Owned && spreading[land] && distance[index] > reach) state = Ground.Near;
        surface[index] = state;
        data[at + 3] = 255;
        if (state === Ground.Owned) { data[at] = red; data[at + 1] = green; data[at + 2] = blue; continue; }
        if (state === Ground.Sea) { data.set(seaColor(index % LAND_WIDTH, Math.floor(index / LAND_WIDTH)), at); continue; }
        const light = red * .32 + green * .56 + blue * .12;
        const striped = state === Ground.Locked && (index % LAND_WIDTH + Math.floor(index / LAND_WIDTH)) % HATCH < 2;
        data[at] = data[at + 1] = data[at + 2] = state === Ground.Near ? light * .86 + 34 : striped ? 8 : light * .4 + 16;
    }
    const isMine = (id: LandId) => id === 'root' || scene.owned.has(id);
    for (const [from, to] of LAND_LINKS) {
        if (!isMine(from) || !isMine(to)) continue;
        for (const [index, value] of roads.get(roadKey(from, to))!.paving) {
            if (surface[index] === Ground.Owned && !standingOn[index]) data.set(value, index * 4);
        }
    }
    for (let y = 1; y < LAND_HEIGHT - 1; y++) for (let x = 1; x < LAND_WIDTH - 1; x++) {
        const index = y * LAND_WIDTH + x, state = surface[index];
        if (state === Ground.Sea) continue;
        const beside = [index - 1, index + 1, index - LAND_WIDTH, index + LAND_WIDTH];
        if (state === Ground.Owned && beside.some(next => surface[next] !== Ground.Owned)) dot(x, y, BORDER_OWNED);
        else if (state !== Ground.Owned && beside.some(next => surface[next] === Ground.Owned)) dot(x, y, INK);
        else if (owner[index] === selected && beside.some(next => owner[next] !== selected)) dot(x, y, BORDER_SELECTED);
        else if (state === Ground.Near && beside.some(next => surface[next] === Ground.Far)) dot(x, y, BORDER_NEAR);
    }

    LAND_IDS.forEach((id, index) => {
        const { x, y } = landCenter(id);
        if (ground[index] === Ground.Locked) stamp(PADLOCK, x - 5, y - 10, GREY_COLORS);
        else if (ground[index] === Ground.Near) stamp(GUARD, x - 20, y - 6, GREY_COLORS);
        else if (ground[index] === Ground.Owned && id !== 'root' && !(spreading[index] && reach < FLAG_REACH)) {
            const left = x + 13, top = y - 20;
            for (let j = 0; j < 20; j++) { dot(left, top + j, [60, 40, 24]); dot(left + 1, top + j, [20, 14, 12]); }
            for (let j = 0; j < 7; j++) for (let i = 0; i < 10; i++) {
                const wave = i > 4 ? index % 2 : 0;
                dot(left + 2 + i, top + j + wave, j === 0 || j === 6 || i === 9 ? [70, 30, 0] : i > 4 && i < 7 ? [214, 120, 0] : [255, 160, 16]);
            }
        }
    });

    const joined: LandId[] = ['root', ...scene.owned];
    for (const land of scene.path) {
        const road = roads.get(roadKey(joined.findLast(from => roads.has(roadKey(from, land)))!, land))!.line;
        joined.push(land);
        for (let step = 5; step < road.length - 5; step += 8) for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
            dot(road[step].x + i, road[step].y + j, Math.abs(i) === 2 || Math.abs(j) === 2 ? INK : WHITE);
        }
    }
    for (const mark of new Set([...scene.pins ?? [], scene.selected])) if (mark && scene.path.has(mark)) {
        const { x, y } = landCenter(mark);
        for (const width of [2, 1]) for (let i = -5; i <= 5; i++) for (const slant of [1, -1]) for (let p = -width; p <= width; p++) for (let q = -width; q <= width; q++) {
            dot(x + 15 + i + p, y + 2 + i * slant + q, width === 2 ? INK : WHITE);
        }
    }
    if (!scene.hero) return;
    const hero = landCenter(scene.hero);
    stamp(HERO, hero.x - (scene.hero === 'root' ? 30 : 24), hero.y + (scene.hero === 'root' ? 8 : -13), { ...HERO_COLORS, ...HERO_FORM_COLORS[heroStance(scene.owned).form] });
}
