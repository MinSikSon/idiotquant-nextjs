import { pixelsOf, type Drawing, type Picture } from './drawing';
import type { Plus } from './forge';
import { GEAR_ICONS, WORN_GEAR } from './gearDrawings';
import { CAPE_FUR, FORM_DRAWINGS } from './heroDrawings';
import type { HeroForm, HeroSkillId } from './skills';

export type HeroGear = Readonly<Partial<Record<HeroSkillId, Plus>>>;

const PORTRAIT = { width: 24, height: 30, top: 9 };
const FIGURE = { width: 34, height: 40 };
const GEAR_ICON = 24;
const JEWEL_DETAIL = 2;
const HELMET_FROM = 5;
const HELMET_RIM = 16;
const RIM_SHADOW: Readonly<Record<number, readonly number[]>> = { 17: [.72, .62, .66], 18: [.92, .84, .84] };
const FURRED_FROM = 5;

const stacked = (layers: readonly (Drawing | false | undefined)[], down = 0) => layers.flatMap(layer => layer ? pixelsOf(layer, down) : []);

function headBelowHelmet(body: Drawing, hair: Drawing, fringe?: Drawing) {
    const head = [...pixelsOf(body).filter(({ y }) => y in RIM_SHADOW), ...pixelsOf(hair).filter(({ y }) => y > HELMET_RIM)];
    const shadowed = head.map(pixel => ({ ...pixel, color: pixel.color.map((value, channel) => Math.round(value * (RIM_SHADOW[pixel.y]?.[channel] ?? 1))) }));
    return [...shadowed, ...stacked([fringe])];
}

export function heroPicture(form: HeroForm): Picture {
    const { back, body, collar, hair, knot } = FORM_DRAWINGS[form];
    return { width: PORTRAIT.width, height: PORTRAIT.height, pixels: stacked([back, body, collar, hair, knot], -PORTRAIT.top) };
}

export function gearedPicture(form: HeroForm, gear: HeroGear): Picture {
    const { back, body, collar, fringe, hair, knot } = FORM_DRAWINGS[form];
    const worn = (id: HeroSkillId) => {
        const plus = gear[id];
        return plus !== undefined && WORN_GEAR[id][plus];
    };
    const headgear = worn('pbr'), helmeted = (gear.pbr ?? 0) >= HELMET_FROM;
    return { ...FIGURE, pixels: [
        ...stacked([worn('liquid'), worn('w52'), back, body, worn('per'), collar, worn('mktcap'), (gear.liquid ?? 0) >= FURRED_FROM && !worn('mktcap') && CAPE_FUR, worn('roe'), worn('ncav')]),
        ...helmeted ? headBelowHelmet(body, hair, fringe) : pixelsOf(hair),
        ...stacked([!headgear && knot, headgear, worn('clean')]),
    ] };
}

export const gearDetail = (id: HeroSkillId) => id === 'roe' || id === 'ncav' || id === 'clean' ? JEWEL_DETAIL : 1;

export function gearPicture(id: HeroSkillId, plus: Plus): Picture {
    const detail = gearDetail(id), size = GEAR_ICON * detail;
    return { width: size, height: size, detail, pixels: pixelsOf(GEAR_ICONS[id][plus]) };
}
