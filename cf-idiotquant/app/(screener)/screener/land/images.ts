import type { CollectionStrategy } from '../discovery';
import { LAND_WIDTH, landCenter, type LandId } from './grid';
import { bagPicture, heroPicture, relicPicture, woodPicture, type Picture } from './relics';
import { landArt } from './terrain';

const ICON_SIZE = 30;
const cache = new Map<string, string>();

function cached(key: string, picture: () => Picture) {
    const known = cache.get(key);
    if (known) return known;
    const { width, height, pixels } = picture();
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    const context = canvas.getContext('2d')!, image = context.createImageData(width, height);
    for (const { x, y, color } of pixels) if (x >= 0 && y >= 0 && x < width && y < height) {
        image.data.set(color, (y * width + x) * 4);
        image.data[(y * width + x) * 4 + 3] = 255;
    }
    context.putImageData(image, 0, 0);
    const url = canvas.toDataURL();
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

export const landImage = (id: LandId) => cached(`land:${id}`, () => landPicture(id));
export const relicImage = (id: CollectionStrategy) => cached(`relic:${id}`, () => relicPicture(id));
export const heroImage = () => cached('hero', heroPicture);
export const bagImage = () => cached('bag', bagPicture);
export const woodImage = () => cached('wood', woodPicture);
