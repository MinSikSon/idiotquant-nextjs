import { SEA_HEIGHT, SEA_WIDTH, seaColor } from './sea';
import type { CollectionStrategy } from '../discovery';
import { LAND_HEIGHT, LAND_WIDTH, landCenter, type LandId } from './grid';
import { gearPicture, gearedPicture, heroPicture, type HeroGear } from './heroes';
import type { Picture } from './drawing';
import { bagPicture, relicPicture } from './relics';
import { drawLand, type LandScene } from './scene';
import type { HeroForm, HeroSkillId } from './skills';
import { gearGlowPicture } from './gears';
import { swordPicture } from './swords';
import { landArt } from './terrain';
import type { Material, Plus } from './forge';
import { materialPicture } from './materials';

const ICON_SIZE = 30;
const cache = new Map<string, string>();

function paintedUrl(width: number, height: number, paint: (image: ImageData) => void) {
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    const context = canvas.getContext('2d')!, image = context.createImageData(width, height);
    paint(image);
    context.putImageData(image, 0, 0);
    return canvas.toDataURL();
}

function cached(key: string, picture: () => Picture) {
    const known = cache.get(key);
    if (known) return known;
    const { width, height, pixels } = picture();
    const url = paintedUrl(width, height, image => {
        for (const { x, y, color, alpha = 255 } of pixels) if (x >= 0 && y >= 0 && x < width && y < height) {
            image.data.set(color, (y * width + x) * 4);
            image.data[(y * width + x) * 4 + 3] = alpha;
        }
    });
    cache.set(key, url);
    return url;
}

function landPicture(id: LandId): Picture {
    const { color } = landArt(), { x: cx, y: cy } = landCenter(id);
    return { width: ICON_SIZE, height: ICON_SIZE, pixels: Array.from({ length: ICON_SIZE ** 2 }, (_, index) => {
        const x = index % ICON_SIZE, y = Math.floor(index / ICON_SIZE), at = ((cy - 21 + y) * LAND_WIDTH + cx - 15 + x) * 3;
        return { x, y, color: [color[at], color[at + 1], color[at + 2]] };
    }) };
}

export const seaImage = () => cached('sea', () => ({ width: SEA_WIDTH, height: SEA_HEIGHT, pixels: Array.from({ length: SEA_WIDTH * SEA_HEIGHT }, (_, index) => {
    const x = index % SEA_WIDTH, y = Math.floor(index / SEA_WIDTH);
    return { x, y, color: seaColor(x, y) };
}) }));
export const landImage = (id: LandId) => cached(`land:${id}`, () => landPicture(id));
export const relicImage = (id: CollectionStrategy) => cached(`relic:${id}`, () => relicPicture(id));
export const heroImage = (form: HeroForm) => cached(`hero:${form}`, () => heroPicture(form));
export const gearedImage = (form: HeroForm, gear: HeroGear) => cached(`geared:${form}:${JSON.stringify(gear)}`, () => gearedPicture(form, gear));
export const gearImage = (id: HeroSkillId, plus: Plus) => cached(`gear:${id}:${plus}`, () => gearPicture(id, plus));
export const gearGlowImage = (id: HeroSkillId, plus: Plus) => cached(`gearGlow:${id}:${plus}`, () => gearGlowPicture(id, plus));
export const swordImage = (level: number) => cached(`sword:${level}`, () => swordPicture(level));
export const materialImage = (material: Material) => cached(`material:${material}`, () => materialPicture(material));
export const bagImage = () => cached('bag', bagPicture);
export const landMapImage = (scene: LandScene) => paintedUrl(LAND_WIDTH, LAND_HEIGHT, image => drawLand(image, landArt(), scene));
