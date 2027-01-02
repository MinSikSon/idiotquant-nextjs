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
import { landArt } from './terrain';
import type { Material, Plus } from './forge';
import { materialPicture, whetstonePicture } from './materials';
import { foePicture } from './foes';
import { doorPicture, mapPicture } from './signs';
import { slashPicture } from './slash';
import { cardPicture, type CardFace } from './cards';
import type { ExpeditionLocation, Floor } from '@/lib/staminaExpedition';

export { gearedImage, heroImage } from './heroImages';

const ICON_SIZE = 30;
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
export const gearImage = (id: HeroSkillId, plus: Plus) => cached(`gear:${id}:${plus}`, () => gearPicture(id, plus));
export const gearGlowImage = (id: HeroSkillId, plus: Plus) => cached(`gearGlow:${id}:${plus}`, () => gearGlowPicture(id, plus));
export const swordImage = (level: number) => cached(`sword:${level}`, () => swordPicture(level));
export const materialImage = (material: Material) => cached(`material:${material}`, () => materialPicture(material));
export const whetstoneImage = () => cached('whetstone', whetstonePicture);
export const foeImage = (location: ExpeditionLocation, floor: Floor) => cached(`foe:${location}:${floor}`, () => foePicture(location, floor));
export const doorImage = () => cached('door', doorPicture);
export const mapImage = () => cached('map', mapPicture);
export const slashImage = () => cached('slash', slashPicture);
export const cardImage = (face: CardFace) => cached(`card:${face}`, () => cardPicture(face));
export const landMapImage = (scene: LandScene) => paintedUrl(LAND_WIDTH, LAND_HEIGHT, image => drawLand(image, landArt(), scene));
