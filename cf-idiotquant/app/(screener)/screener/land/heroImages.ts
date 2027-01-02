import type { Picture } from './drawing';
import { gearedPicture, heroPicture, type Facing, type HeroGear } from './heroes';
import type { HeroForm } from './skills';

const cache = new Map<string, string>();

export function paintedUrl(width: number, height: number, paint: (image: ImageData) => void) {
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    const context = canvas.getContext('2d')!, image = context.createImageData(width, height);
    paint(image);
    context.putImageData(image, 0, 0);
    return canvas.toDataURL();
}

export function cached(key: string, picture: () => Picture) {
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

export const heroImage = (form: HeroForm) => cached(`hero:${form}`, () => heroPicture(form));
export const gearedImage = (form: HeroForm, gear: HeroGear, facing: Facing = 'S') => cached(`geared:${form}:${facing}:${JSON.stringify(gear)}`, () => gearedPicture(form, gear, facing));
