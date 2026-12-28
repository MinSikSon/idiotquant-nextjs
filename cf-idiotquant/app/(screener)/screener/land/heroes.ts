import { pixelsOf, type Drawing, type Picture } from './drawing';
import type { Plus } from './forge';
import { GEAR_ICONS, WORN_GEAR } from './gearDrawings';
import { CAPE_FUR, FORM_DRAWINGS } from './heroDrawings';
import type { HeroForm, HeroSkillId } from './skills';

export type HeroGear = Readonly<Partial<Record<HeroSkillId, Plus>>>;

const PORTRAIT = { width: 24, height: 30, top: 9 };
const FIGURE = { width: 34, height: 40 };
const GEAR_ICON = 24;
const HELMET_FROM = 5;
const HELMET_BOTTOM = 19;
const CHIN = 22;
const FURRED_FROM = 5;

const stacked = (layers: readonly (Drawing | false | undefined)[], down = 0) => layers.flatMap(layer => layer ? pixelsOf(layer, down) : []);

function hairBelowHelmet(hair: Drawing) {
    const strands = pixelsOf(hair);
    return strands.some(({ y }) => y > CHIN) ? strands.filter(({ y }) => y > HELMET_BOTTOM) : [];
}

export function heroPicture(form: HeroForm): Picture {
    const { back, body, collar, hair, knot } = FORM_DRAWINGS[form];
    return { width: PORTRAIT.width, height: PORTRAIT.height, pixels: stacked([back, body, collar, hair, knot], -PORTRAIT.top) };
}

export function gearedPicture(form: HeroForm, gear: HeroGear): Picture {
    const { back, body, collar, hair, knot } = FORM_DRAWINGS[form];
    const worn = (id: HeroSkillId) => {
        const plus = gear[id];
        return plus !== undefined && WORN_GEAR[id][plus];
    };
    const headgear = worn('pbr'), helmeted = (gear.pbr ?? 0) >= HELMET_FROM;
    return { ...FIGURE, pixels: [
        ...stacked([worn('liquid'), worn('w52'), back, body, worn('per'), collar, worn('mktcap'), (gear.liquid ?? 0) >= FURRED_FROM && !worn('mktcap') && CAPE_FUR, worn('ncav')]),
        ...helmeted ? hairBelowHelmet(hair) : pixelsOf(hair),
        ...stacked([!headgear && knot, headgear || worn('roe'), worn('clean')]),
    ] };
}

export const gearPicture = (id: HeroSkillId, plus: Plus): Picture => ({ width: GEAR_ICON, height: GEAR_ICON, pixels: pixelsOf(GEAR_ICONS[id][plus]) });
