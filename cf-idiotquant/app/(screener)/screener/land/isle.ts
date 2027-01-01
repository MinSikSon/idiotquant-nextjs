import { bakeContinent } from './continent';
import { canvasOf, type MapArt } from './mapArt';
import { landMiddle, type Put } from './realm';

export type Lead = 'mine' | 'index' | null;
export type Isle = { isLit: boolean; lead: Lead };
type Paint = CanvasRenderingContext2D;
type Block = readonly [color: string, left: number, top: number, width: number, height: number];
type Flag = { x: number; cloth: string; shine: string; shade: string };

const WATER = 'mktcap.8';
const SIZE = 240, MIDDLE = SIZE / 2;
const SHORE: readonly (readonly [color: string, down: number, across: number, tall: number])[] = [
    ['#7fd6da', 20, 58, 29], ['#1b5e74', 22, 55, 27], ['#8a6a3c', 22, 53, 25], ['#e6c27c', 18, 53, 25], ['#f4dca0', 17, 50, 22], ['#3f7d22', 15, 43, 18], ['#63b02d', 13, 42, 17], ['#7cc83a', 10, 34, 11],
];
const PLANTS: readonly Put[] = [
    { name: 'mossrock', x: -2, y: 8, size: .42 }, { name: 'pine', x: -36, y: 14, size: .6 }, { name: 'pinks', x: -32, y: 28, size: .5 }, { name: 'daisies', x: 34, y: 24, size: .5 }, { name: 'cartA', x: 36, y: 14, size: .55 },
];
const FLAGS: Record<'mine' | 'index', Flag> = {
    mine: { x: -20, cloth: '#f08a24', shine: '#ffb95a', shade: '#b95a10' },
    index: { x: 12, cloth: '#2f6fd6', shine: '#6ea2f2', shade: '#1f4a9c' },
};
const POLE = { even: 76, ahead: 92, behind: 62 };
const CLOTH = { width: 34, notch: 24, wave: 260 };

const fill = (paint: Paint, blocks: readonly Block[]) => { for (const [color, left, top, width, height] of blocks) { paint.fillStyle = color; paint.fillRect(left, top, width, height); } };
const standAt = (x: number): readonly Block[] => [['#38302f', x - 12, 18, 24, 12], ['#a89c8b', x - 10, 20, 20, 8], ['#efe5d2', x - 10, 20, 20, 2]];

function drawFlag(paint: Paint, { x, cloth, shine, shade }: Flag, height: number, now: number) {
    const top = 20 - height;
    fill(paint, [['#38302f', x - 3, top, 6, height], ['#c98b3c', x - 1, top, 2, height], ['#ffcf57', x - 3, top - 4, 6, 5]]);
    for (let along = 0; along < CLOTH.width; along += 2) {
        const sway = Math.round(Math.sin(now / CLOTH.wave - along / 6) * along / 12), left = x + 3 + along, notch = Math.max(0, along - CLOTH.notch) / 2;
        fill(paint, [['#2b1d1a', left, top + 2 + sway, 2, 24], [cloth, left, top + 4 + sway, 2, 20], [shine, left, top + 4 + sway, 2, 4], [shade, left, top + 19 + sway - notch, 2, 5]]);
    }
}

const heightOf = (owner: 'mine' | 'index', lead: Lead) => lead === null ? POLE.even : lead === owner ? POLE.ahead : POLE.behind;
const drawFlags = (paint: Paint, lead: Lead, now: number) => {
    drawFlag(paint, FLAGS.index, heightOf('index', lead), now);
    drawFlag(paint, FLAGS.mine, heightOf('mine', lead), now);
};

export function bakeIsle(art: MapArt) {
    const [lit, paint] = canvasOf(SIZE, SIZE, true), water = bakeContinent(art, [WATER]), middle = landMiddle(WATER);
    paint.translate(MIDDLE, MIDDLE);
    paint.drawImage(water.canvas, water.box.left - middle.x, water.box.top - middle.y);
    for (const [color, down, across, tall] of SHORE) for (let y = -tall; y <= tall; y += 2) {
        const half = Math.round(across * Math.sqrt(1 - (y / tall) ** 2) / 2) * 2;
        fill(paint, [[color, -half, down + y, half * 2, 2]]);
    }
    for (const plant of PLANTS) art.drawPlain(paint, plant);
    fill(paint, [...standAt(FLAGS.mine.x), ...standAt(FLAGS.index.x)]);
    const [grey, greyPaint] = canvasOf(SIZE, SIZE, true);
    greyPaint.drawImage(lit, 0, 0);
    greyPaint.translate(MIDDLE, MIDDLE);
    drawFlags(greyPaint, null, 0);
    const image = greyPaint.getImageData(0, 0, SIZE, SIZE), { data } = image;
    for (let at = 0; at < data.length; at += 4) {
        const light = 120 + (data[at] * .35 + data[at + 1] * .5 + data[at + 2] * .15) * .42;
        data.set([light, light, light, data[at + 3] * .8], at);
    }
    greyPaint.putImageData(image, 0, 0);
    return (target: Paint, { x, y }: { x: number; y: number }, { isLit, lead }: Isle, now: number) => {
        target.save();
        target.translate(Math.round(x), Math.round(y));
        target.drawImage(isLit ? lit : grey, -MIDDLE, -MIDDLE);
        if (isLit) drawFlags(target, lead, now);
        target.restore();
    };
}
