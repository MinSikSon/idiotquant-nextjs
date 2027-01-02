import { pixelsOf, type Drawing, type Picture } from './drawing';
import type { Plus } from './forge';
import { GEAR_ICONS, WORN_GEAR } from './gearDrawings';
import { HEADGEAR } from './headgearDrawings';
import { CAPE_FUR, FORM_DRAWINGS, type DrawnFacing } from './heroDrawings';
import { hex, type SpritePixel } from './pixels';
import type { HeroForm, HeroSkillId } from './skills';

export type HeroGear = Readonly<Partial<Record<HeroSkillId, Plus>>>;
export type Facing = DrawnFacing | 'NW' | 'W' | 'SW';

const PORTRAIT = { width: 24, height: 30, top: 9 };
const FIGURE = { width: 34, height: 40 };
const MIRRORED: Partial<Record<Facing, DrawnFacing>> = { NW: 'NE', W: 'E', SW: 'SE' };
const FACINGS: readonly Facing[] = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'];
const GEAR_ICON = 24;
const JEWEL_DETAIL = 2;
const HELMET_FROM = 5;
const HAT_RIM = 17;
const NECK = 22;
const FACE: Record<DrawnFacing, readonly [from: number, to: number]> = { S: [8, 15], SE: [11, 16], E: [13, 17], NE: [0, -1], N: [0, -1] };
const TAIL: Record<HeroForm, number> = { rookie: -1, warrior: 6, mage: -1, guardian: -1 };
const TAIL_TOP = 11;
const LONG_HAIR: Partial<Record<HeroForm, ReadonlySet<string>>> = { mage: new Set(['#fffbff', '#e6e1fb', '#b5afd3', '#86779d'].map(color => String(hex(color)))) };
const HAIR_BOTTOM = 31;
const FURRED_FROM = 5;

const stacked = (layers: readonly (Drawing | false | undefined)[]) => layers.flatMap(layer => layer ? pixelsOf(layer) : []);
const mirrored = (pixels: readonly SpritePixel[]) => pixels.map(pixel => ({ ...pixel, x: PORTRAIT.width - 1 - pixel.x }));

export const turnsOnMap = ({ pbr }: HeroGear): HeroGear => pbr === undefined ? {} : { pbr };
export const facingAlong = (x: number, y: number) => FACINGS[(Math.round(Math.atan2(y, x) / (Math.PI / 4)) + FACINGS.length) % FACINGS.length];

export function heroPicture(form: HeroForm): Picture {
    return { width: PORTRAIT.width, height: PORTRAIT.height, pixels: pixelsOf(FORM_DRAWINGS[form].S, -PORTRAIT.top) };
}

function headUnder(head: readonly SpritePixel[], form: HeroForm, facing: DrawnFacing, helmeted: boolean) {
    const [from, to] = FACE[facing];
    return head.filter(({ x, y }) => y >= HAT_RIM && (!helmeted || x >= from && x <= to) || facing !== 'N' && x <= TAIL[form] && y >= TAIL_TOP);
}

function hairOverClothes(figure: readonly SpritePixel[], form: HeroForm) {
    const colors = LONG_HAIR[form];
    if (!colors) return [];
    const below = figure.filter(({ y }) => y >= NECK && y <= HAIR_BOTTOM), hair = below.filter(({ color }) => colors.has(String(color)));
    const spots = new Set(hair.map(({ x, y }) => `${x},${y}`));
    const edge = below.filter(({ x, y, color }) => !colors.has(String(color)) && Math.max(...color) < 40 && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([right, down]) => spots.has(`${x + right},${y + down}`)));
    return [...hair, ...edge];
}

function headgearPixels(plus: Plus, facing: Facing, drawn: DrawnFacing) {
    const looks = HEADGEAR[plus];
    return (facing === 'NW' || facing === 'SW') && looks[facing] ? mirrored(pixelsOf(looks[facing])) : pixelsOf(looks[drawn]);
}

export function gearedPicture(form: HeroForm, gear: HeroGear, facing: Facing = 'S'): Picture {
    const drawn = MIRRORED[facing] ?? facing as DrawnFacing, figure = pixelsOf(FORM_DRAWINGS[form][drawn]);
    const worn = (id: keyof typeof WORN_GEAR) => {
        const plus = gear[id];
        return plus !== undefined && WORN_GEAR[id][plus];
    };
    const head = figure.filter(({ y }) => y < NECK);
    const pixels = [
        ...stacked([worn('liquid')]), ...figure.filter(({ y }) => y >= NECK),
        ...stacked([worn('per'), (gear.liquid ?? 0) >= FURRED_FROM && !worn('mktcap') && CAPE_FUR]),
        ...hairOverClothes(figure, form),
        ...stacked([worn('mktcap'), worn('roe'), worn('w52'), worn('ncav')]),
        ...gear.pbr === undefined ? head : [...headUnder(head, form, drawn, gear.pbr >= HELMET_FROM), ...headgearPixels(gear.pbr, facing, drawn)],
        ...stacked([worn('clean')]),
    ];
    return { ...FIGURE, pixels: drawn === facing ? pixels : mirrored(pixels) };
}

export const gearDetail = (id: HeroSkillId) => id === 'pbr' ? 1 : JEWEL_DETAIL;

export function gearPicture(id: HeroSkillId, plus: Plus): Picture {
    const detail = gearDetail(id), size = GEAR_ICON * detail;
    return { width: size, height: size, detail, pixels: pixelsOf(GEAR_ICONS[id][plus]) };
}
