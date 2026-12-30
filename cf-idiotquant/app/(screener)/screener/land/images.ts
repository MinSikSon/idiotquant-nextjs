import { SEA_HEIGHT, SEA_WIDTH, seaColor } from './sea';
import type { CollectionStrategy } from '../discovery';
import { LAND_HEIGHT, LAND_WIDTH, landCenter, type LandId } from './grid';
import { gearPicture } from './heroes';
import { cached, paintedUrl } from './heroImages';
import type { Picture } from './drawing';
import { relicPicture } from './relics';
import { drawLand, type LandScene } from './scene';
import type { HeroSkillId } from './skills';
import { gearGlowPicture } from './gears';
import { swordPicture } from './swords';
import { boxAround, paintLands } from './soil';
import { landArt } from './terrain';
import type { Material, Plus } from './forge';
import { materialPicture } from './materials';

export { gearedImage, heroImage } from './heroImages';

const ICON_SIZE = 30;
function landPicture(id: LandId): Picture {
    const { color } = landArt(), { x: cx, y: cy } = landCenter(id);
    return { width: ICON_SIZE, height: ICON_SIZE, pixels: Array.from({ length: ICON_SIZE ** 2 }, (_, index) => {
        const x = index % ICON_SIZE, y = Math.floor(index / ICON_SIZE), at = ((cy - 21 + y) * LAND_WIDTH + cx - 15 + x) * 3;
        return { x, y, color: [color[at], color[at + 1], color[at + 2]] };
    }) };
}

function tilePicture(id: LandId): Picture {
    const data = new Uint8ClampedArray(LAND_WIDTH * LAND_HEIGHT * 4), box = boxAround([id]), painted: Picture['pixels'][number][] = [];
    paintLands({ data }, new Set([id]), undefined, box);
    for (let y = box.top; y < box.bottom; y++) for (let x = box.left; x < box.right; x++) {
        const at = (y * LAND_WIDTH + x) * 4;
        if (data[at + 3]) painted.push({ x, y, color: [data[at], data[at + 1], data[at + 2]] });
    }
    const xs = painted.map(pixel => pixel.x), ys = painted.map(pixel => pixel.y), left = Math.min(...xs), top = Math.min(...ys);
    return { width: Math.max(...xs) - left + 1, height: Math.max(...ys) - top + 1, pixels: painted.map(({ x, y, color }) => ({ x: x - left, y: y - top, color })) };
}

export const seaImage = () => cached('sea', () => ({ width: SEA_WIDTH, height: SEA_HEIGHT, pixels: Array.from({ length: SEA_WIDTH * SEA_HEIGHT }, (_, index) => {
    const x = index % SEA_WIDTH, y = Math.floor(index / SEA_WIDTH);
    return { x, y, color: seaColor(x, y) };
}) }));
export const tileImage = (id: LandId) => cached(`tile:${id}`, () => tilePicture(id));
export const landImage = (id: LandId) => cached(`land:${id}`, () => landPicture(id));
export const relicImage = (id: CollectionStrategy) => cached(`relic:${id}`, () => relicPicture(id));
export const gearImage = (id: HeroSkillId, plus: Plus) => cached(`gear:${id}:${plus}`, () => gearPicture(id, plus));
export const gearGlowImage = (id: HeroSkillId, plus: Plus) => cached(`gearGlow:${id}:${plus}`, () => gearGlowPicture(id, plus));
export const swordImage = (level: number) => cached(`sword:${level}`, () => swordPicture(level));
export const materialImage = (material: Material) => cached(`material:${material}`, () => materialPicture(material));
export const landMapImage = (scene: LandScene) => paintedUrl(LAND_WIDTH, LAND_HEIGHT, image => drawLand(image, landArt(), scene));
