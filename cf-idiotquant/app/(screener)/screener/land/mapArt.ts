import { buildingSprite } from './buildings';
import { keystoneLand, type Point } from './grid';
import { MAP_SPRITES } from './mapSprites';
import type { Sprite } from './pixels';
import type { DrawnPicture, Put } from './realm';
import { sceneryBrush } from './scenery';

type Box = readonly [x: number, y: number, width: number, height: number];
type Texture = { data: Uint8ClampedArray; size: number };
export type ShipKind = 'merchant' | 'sailboat' | 'explorer';
export type MapArt = Awaited<ReturnType<typeof readArt>>;

const FOLDER = '/images/map';
const SHADES = 5;
const DRAWN: readonly DrawnPicture[] = ['contrarian', 'deepValue', 'quality', 'smallCap', 'volcano'];
const TEXTURES = { grass: 380, rock: 380, sand: 380, path: 384, sea: 384 };
const TEXTURE_ROW = 384;
const SHIP_FRAME = 128;
const SHIP_COLUMNS = 8;
const SHIP_KINDS: readonly ShipKind[] = ['merchant', 'sailboat', 'explorer'];
export const HEADINGS = 16;

export const canvasOf = (width: number, height: number, willReadFrequently = false) => {
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(width); canvas.height = Math.ceil(height);
    return [canvas, canvas.getContext('2d', { willReadFrequently })!] as const;
};
export function shrink(picture: HTMLCanvasElement, width: number, height: number) {
    let current = picture;
    while (current.width > Math.ceil(width)) {
        const isLast = current.width < width * 2, [next, brush] = canvasOf(isLast ? width : current.width / 2, isLast ? height : current.height / 2);
        brush.drawImage(current, 0, 0, next.width, next.height);
        current = next;
    }
    return current;
}
const loadImage = (name: string) => new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Map picture failed: ${name}`));
    image.src = `${FOLDER}/${name}.webp`;
});

export const darken = (red: number, green: number, blue: number, gloom: number) => {
    const light = red * .35 + green * .5 + blue * .15, mix = .6 * gloom, dim = 1 - .44 * gloom;
    return [(red + (light * .92 - red) * mix) * dim, (green + (light * .86 - green) * mix) * dim, (blue + (light * 1.2 - blue) * mix) * dim] as const;
};
const isGlowing = (red: number, green: number, blue: number) => red > 205 && green > 105 && red - blue > 115 || red > 150 && blue > 190 && green < 140;

function volcanoSprite(): Sprite {
    const pixels: Sprite[number][] = [];
    sceneryBrush((x, y, color) => pixels.push({ x, y, color })).volcano(0, 0, 92, 54);
    return pixels;
}

async function readArt() {
    const [land, grown, ground] = await Promise.all([loadImage('land'), loadImage('grown'), loadImage('ground')]), cutHeight = land.naturalHeight + grown.naturalHeight;
    const pictures = DRAWN.map(name => {
        const pixels = name === 'volcano' ? volcanoSprite() : buildingSprite(keystoneLand(name)), xs = pixels.map(pixel => Math.floor(pixel.x)), ys = pixels.map(pixel => Math.floor(pixel.y));
        return { name, pixels, left: Math.min(...xs), top: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs) + 1, height: Math.max(...ys) - Math.min(...ys) + 1 };
    });
    const [atlas, paint] = canvasOf(land.naturalWidth, cutHeight + Math.max(...pictures.map(picture => picture.height)));
    paint.drawImage(land, 0, 0);
    paint.drawImage(grown, 0, land.naturalHeight);
    let across = 0;
    const drawn = Object.fromEntries(pictures.map(({ name, pixels, left, top, width, height }) => {
        const box: Box = [across, cutHeight, width, height];
        for (const { x, y, color } of pixels) {
            paint.fillStyle = `rgb(${color.join()})`;
            paint.fillRect(across + Math.floor(x) - left, cutHeight + Math.floor(y) - top, 1, 1);
        }
        across += width + 2;
        return [name, box];
    })) as Record<DrawnPicture, Box>;
    const sprites: Record<Put['name'], Box> = { ...MAP_SPRITES, ...drawn, explorer: [0, 0, SHIP_FRAME, SHIP_FRAME] };

    const recolor = (change: (red: number, green: number, blue: number) => readonly number[] | null) => {
        const [canvas, context] = canvasOf(atlas.width, atlas.height), image = paint.getImageData(0, 0, atlas.width, atlas.height), { data } = image;
        for (let at = 0; at < data.length; at += 4) {
            const next = data[at + 3] ? change(data[at], data[at + 1], data[at + 2]) : null;
            if (next) data.set(next, at);
        }
        context.putImageData(image, 0, 0);
        return canvas;
    };
    const shades: HTMLCanvasElement[] = [atlas];
    const shadeOf = (gloom: number) => {
        const level = Math.min(SHADES - 1, Math.max(0, Math.round(gloom)));
        return shades[level] ??= recolor((red, green, blue) => isGlowing(red, green, blue) ? null : darken(red, green, blue, level / (SHADES - 1)));
    };
    let grey: HTMLCanvasElement | undefined;

    const [, groundPaint] = canvasOf(ground.naturalWidth, ground.naturalHeight, true);
    groundPaint.drawImage(ground, 0, 0);
    const textures = Object.entries(TEXTURES).map(([, size], row): Texture => ({ size, data: groundPaint.getImageData(0, row * TEXTURE_ROW, size, size).data }));

    const boxOf = ({ name, x, y, size }: Put, grow = 0) => {
        const [, , width, height] = sprites[name];
        return { left: x - width * size / 2 - grow, top: y - height * size - grow, right: x + width * size / 2 + grow, bottom: y + grow };
    };
    const draw = (context: CanvasRenderingContext2D, put: Put, sheet: HTMLCanvasElement) => {
        const [x, y, width, height] = sprites[put.name], { left, top } = boxOf(put);
        context.imageSmoothingEnabled = !(put.name in drawn);
        context.drawImage(sheet, x, y, width, height, left, top, width * put.size, height * put.size);
        context.imageSmoothingEnabled = true;
    };
    return {
        sprites, textures, boxOf, draw, shadeOf,
        drawPlain: (context: CanvasRenderingContext2D, put: Put) => draw(context, put, atlas),
        drawGrey: (context: CanvasRenderingContext2D, put: Put) => draw(context, put, grey ??= recolor((red, green, blue) => {
            const light = 96 + (red * .35 + green * .5 + blue * .15) * .42;
            return [light, light, light];
        })),
    };
}

let reading: Promise<MapArt> | undefined, sailing: Promise<HTMLImageElement> | undefined;
export const loadMapArt = () => reading ??= readArt().catch(error => { reading = undefined; throw error; });
export const loadShips = () => sailing ??= loadImage('ships').catch(error => { sailing = undefined; throw error; });

export function drawShip(context: CanvasRenderingContext2D, ships: HTMLImageElement, kind: ShipKind, { x, y }: Point, heading: number, size: number) {
    const turn = (heading % HEADINGS + HEADINGS) % HEADINGS, frame = SHIP_KINDS.indexOf(kind) * HEADINGS + turn, angle = turn * Math.PI * 2 / HEADINGS, wide = SHIP_FRAME * size;
    context.fillStyle = 'rgb(4 34 48 / 28%)';
    context.beginPath();
    context.ellipse(x + 3, y + 1, 40 * size * (.55 + .45 * Math.abs(Math.cos(angle))), 15 * size * (.8 + .8 * Math.abs(Math.sin(angle))), 0, 0, Math.PI * 2);
    context.fill();
    context.drawImage(ships, frame % SHIP_COLUMNS * SHIP_FRAME, Math.floor(frame / SHIP_COLUMNS) * SHIP_FRAME, SHIP_FRAME, SHIP_FRAME, x - wide / 2, y - wide * .76, wide, wide);
}
