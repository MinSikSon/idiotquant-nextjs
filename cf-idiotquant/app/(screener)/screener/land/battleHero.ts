import { pixelsOf, type Picture } from './drawing';
import { WORN_GEAR } from './gearDrawings';
import { FORM_DRAWINGS } from './heroDrawings';
import { HELMET_FROM, type HeroGear } from './heroes';
import { hex, scale, type SpritePixel } from './pixels';
import type { HeroForm, HeroSkillId } from './skills';
import { swordPicture } from './swords';

type Key = 'k' | 'h' | 'H' | 'd' | 'o' | 's' | 'S' | 'w' | 'e' | 'T' | 'U' | 'V' | 'b' | 'B' | 'g' | 'r' | 'q' | 'p' | 'P';
type Part = { x: number; y: number; key: Key };

const BODY = '.........kk.......... ......kkkkhk......... ....kkhHHhhkk........ ...kdhHHHHhhdk....... ...khHHhHHhhhhk...... ..kdhHhhHHhHhhdk..... ..kdhHhhHhhHHhhk..... ..kdhhhHhhdHhhhk..... ..kddhhdhdkhskhk..... ..kdhhddkkssskkk..... ..kdhhddwessewdk..... ..kddhdSwessesdk..... ...kddhsssssssk...... ....kkdkSssssk....... ......kkoSsso........ .....ooTToSSToo...... ....oTUUTUSUUTTo..... ...oTTUUUTUUUTTTooo.. ...osTVTUUUUUToTosso. ..osSoVTUUUUUTosssrss ..osso.VTUUUTooooroo. ..osso.oTUUUTo....... ..orro.obbggbo....... ..osso.oTUUUUTo...... ..oSo.oTTUUUUTTo..... ...o..oVTTTTTTVo..... ......oqpPppqPpo..... .....oqpPPooqpPPo.... .....oqpPo..oqpPo.... .....oqpPo...oqpPo... ....oqpPo....oqpPo... ....oqpPo.....oqppo.. ....obBbo.....obBbo.. ....obbbo.....obbbo.. ...oobbbo.....oobbo.. ...obBBbbo....obBBbbo ...ooooooo....ooooooo';
const SHARED = { o: '#2a0e0c', s: '#f4bc98', S: '#d98c78', w: '#ffffff', b: '#8c4c20', B: '#b8702c', g: '#e8a830', r: '#8c4c20', q: '#1c2450', p: '#3c5a9c', P: '#5878bc' };
const LOOKS: Record<HeroForm, { colors: Record<Exclude<Key, keyof typeof SHARED>, string>; tails: readonly (readonly [number, number])[]; band?: readonly [string, string] }> = {
    rookie: { colors: { k: '#30100a', h: '#b84c10', H: '#e07828', d: '#7c2a08', e: '#2468b8', T: '#e6d4ac', U: '#fffaf0', V: '#b89c78' }, tails: [] },
    warrior: { colors: { k: '#0c1034', h: '#2c48a8', H: '#5078e0', d: '#1a2a70', e: '#2468b8', T: '#c83028', U: '#e0483c', V: '#8c1a28' }, tails: [[-5, -9]], band: ['#fccc30', '#fff0a0'] },
    mage: { colors: { k: '#343660', h: '#c4cce4', H: '#ffffff', d: '#8890b8', e: '#7434b0', T: '#8450b8', U: '#9c68d0', V: '#5c3490' }, tails: [[-2, -3], [0, 2]], band: ['#fccc30', '#40b8f0'] },
    guardian: { colors: { k: '#200c08', h: '#784020', H: '#a86434', d: '#4c2414', e: '#148038', T: '#4c9840', U: '#68b050', V: '#2c6834' }, tails: [[-3, -2]] },
};
const CANVAS = { width: 62, height: 58, left: 12, top: 14 };
const TAIL_KEYS = { a: 'k', b: 'h', c: 'H', d: 'd' } as const;
const BAND = { y: 5, from: 3, to: 14, gemEvery: 5 };
const RIM = 8;
const DRAWN_RIM = 17;
const RIM_SHADOW = [.66, .8, .92];
const SHADED = 'khHds';
const CHIN = 13;
const BODY_MIDDLE = 12;
const HELMET_TAIL_SHIFT = 3;
const BRIM = { rows: 2, back: 2, front: 1 };

const parts: readonly Part[] = BODY.split(' ').flatMap((row, y) => [...row].flatMap((key, x) => key === '.' ? [] : [{ x, y, key: key as Key }]));
const moved = (pixels: readonly SpritePixel[], x: number, y: number) => pixels.map(pixel => ({ ...pixel, x: pixel.x + x, y: pixel.y + y }));
const isFace = ({ x, y, key }: Part) => y >= 10 && y <= CHIN && x > 7 && 'swe'.includes(key);
const isFist = ({ x, y }: Part) => x >= 17 && y >= 18 && y <= 20;

function withLongBrim(hat: readonly SpritePixel[]) {
    const bottom = Math.max(...hat.map(({ y }) => y)), crown = hat.filter(({ y }) => y <= bottom - BRIM.rows);
    const brim = Array.from({ length: hat.length ? BRIM.rows : 0 }, (_, index) => bottom - index).flatMap(y => {
        const row = hat.filter(pixel => pixel.y === y).sort((one, other) => one.x - other.x), middle = row[0].x + Math.floor(row.length / 2);
        const back = row.filter(({ x }) => x < middle), front = row.filter(({ x }) => x >= middle);
        const fill = (edge: readonly SpritePixel[], inner: SpritePixel, count: number, from: number) => [...edge, ...Array.from({ length: count }, (_, step) => ({ ...inner, x: from + step }))];
        return [
            ...fill(moved(back, -BRIM.back, 0), back[back.length - 1], BRIM.back, middle - BRIM.back),
            ...fill(moved(front, BRIM.front, 0), front[0], BRIM.front, middle),
        ];
    });
    return [...crown, ...brim];
}

function helmetBack(helmet: readonly SpritePixel[]) {
    const edges = new Map<number, number>();
    for (const { x, y } of helmet) edges.set(y, Math.min(edges.get(y) ?? x, x));
    const last = Math.max(...edges.keys()), edge = edges.get(last)!;
    return (y: number) => edges.get(y) ?? (y > last && y <= CHIN ? edge + Math.max(0, y - Math.max(last, CHIN - 2)) : -Infinity);
}

export function battlePicture(form: HeroForm, gear: HeroGear, sword: number): Picture {
    const { colors, tails, band } = LOOKS[form], palette: Record<Key, string> = { ...SHARED, ...colors };
    const worn = (id: HeroSkillId) => gear[id] === undefined ? [] : pixelsOf(WORN_GEAR[id][gear[id]]);
    const painted = (chosen: readonly Part[]) => chosen.map(({ x, y, key }) => ({ x, y, color: hex(palette[key]) }));
    const hatted = gear.pbr !== undefined, helmeted = (gear.pbr ?? 0) >= HELMET_FROM;
    const headgear = moved(helmeted ? worn('pbr') : withLongBrim(worn('pbr')), -2, RIM - DRAWN_RIM);
    const back = helmeted ? helmetBack(headgear) : () => -Infinity;
    const tail = FORM_DRAWINGS.warrior.back!, tailColors = Object.values(TAIL_KEYS).map(key => palette[key]).join(' ');
    const figure = parts.filter(({ x, y }) => !(hatted && y < RIM) && x >= back(y)).map(({ x, y, key }) => {
        const shadow = hatted && SHADED.includes(key) ? RIM_SHADOW[y - RIM] ?? 1 : 1;
        return { x, y, color: scale(hex(palette[key]), shadow) };
    });
    const cuffs = worn('roe'), blade = moved(swordPicture(sword).pixels, 15, -4) as Picture['pixels'];

    return { width: CANVAS.width, height: CANVAS.height, pixels: moved([
        ...blade.filter(({ alpha }) => alpha !== undefined),
        ...moved(worn('liquid'), -3, -7),
        ...tails.flatMap(([x, y]) => moved(pixelsOf({ ...tail, colors: tailColors }), x + (helmeted ? HELMET_TAIL_SHIFT : 0), y)),
        ...figure,
        ...band && !hatted ? Array.from({ length: BAND.to - BAND.from + 1 }, (_, index) => BAND.from + index).map(x => ({ x, y: BAND.y, color: hex(band[x % BAND.gemEvery ? 0 : 1]) })) : [],
        ...moved(worn('per'), -1, -8),
        ...moved(worn('mktcap'), -2, -7),
        ...moved(cuffs.filter(({ x }) => x < BODY_MIDDLE), -2, -5),
        ...moved(worn('w52'), -3, -6),
        ...moved(cuffs.filter(({ x }) => x >= BODY_MIDDLE), -2, -9),
        ...headgear,
        ...helmeted ? painted(parts.filter(isFace)) : [],
        ...blade.filter(({ alpha }) => alpha === undefined),
        ...painted(parts.filter(isFist)),
        ...moved(worn('ncav'), 1, -12),
        ...moved(worn('clean'), -3, -8),
    ], CANVAS.left, CANVAS.top) };
}
