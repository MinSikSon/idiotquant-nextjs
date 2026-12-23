import { FORM_DRAWINGS, GEAR_ICONS, HELMET_PLUMES, SWORD_ICONS, WORN_GEAR, type Drawing } from './heroDrawings';
import { hex, type SpritePixel } from './pixels';
import type { Picture } from './relics';
import type { HeroForm, HeroSkillId, SkillTier } from './skills';

export type HeroGear = Readonly<Record<HeroSkillId, SkillTier>>;

const KEYS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
const PORTRAIT = { width: 24, height: 30, top: 9 };
const FIGURE = { width: 34, height: 40 };
const ICON = 16;
const CROWN_DROP = [2, 1, -1];

function pixelsOf({ x: left, y: top, colors, rows }: Drawing, down = 0): SpritePixel[] {
    const shades = colors.split(' ').map(hex);
    return rows.split(' ').flatMap((row, y) => [...row].flatMap((key, x) => key === '.' ? [] : [{ x: left + x, y: top + y + down, color: shades[KEYS.indexOf(key)] }]));
}

const stacked = (layers: readonly (Drawing | false | undefined)[], down = 0) => layers.flatMap(layer => layer ? pixelsOf(layer, down) : []);

export function heroPicture(form: HeroForm): Picture {
    const { back, body, collar, hair, knot } = FORM_DRAWINGS[form];
    return { width: PORTRAIT.width, height: PORTRAIT.height, pixels: stacked([back, body, collar, hair, knot], -PORTRAIT.top) };
}

export function gearedPicture(form: HeroForm, gear: HeroGear): Picture {
    const { back, body, collar, hair, knot } = FORM_DRAWINGS[form];
    const worn = (id: HeroSkillId) => gear[id] > 0 && WORN_GEAR[id][gear[id] - 1];
    const crown = worn('roe');
    return { ...FIGURE, pixels: [
        ...stacked([worn('liquid'), worn('w52'), back, body, worn('per'), collar, worn('mktcap'), worn('ncav'), hair,
            !gear.pbr && knot, worn('pbr'), !crown && gear.pbr > 1 && HELMET_PLUMES[gear.pbr - 2]]),
        ...crown ? pixelsOf(crown, gear.pbr ? CROWN_DROP[gear.roe - 1] : 0) : [],
        ...stacked([worn('clean')]),
    ] };
}

const iconPicture = (drawing: Drawing): Picture => ({ width: ICON, height: ICON, pixels: pixelsOf(drawing) });
export const gearPicture = (id: HeroSkillId, tier: Exclude<SkillTier, 0>) => iconPicture(GEAR_ICONS[id][tier - 1]);
export const swordPicture = (level: number) => iconPicture(SWORD_ICONS[level - 1]);
