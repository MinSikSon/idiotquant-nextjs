import { drawing, drawLandscape, drawWeather, fill, scatter, type Pixels } from './seasons';

export const SCENE_WIDTH = 114, CLOCK_HEIGHT = 146, CALENDAR_HEIGHT = 90;
export type Traveler = { hero: CanvasImageSource; sword: CanvasImageSource };

const INK = '#5a2a22', CREAM = '#fff0c8', RED = '#a82420', BRASS = '#f0a850', BRASS_DARK = '#c87838';
const DIGITS = ['111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001', '111100111001111', '111100111101111', '111001001010010', '111101111101111', '111101111001111'];
const CENTER = { x: SCENE_WIDTH / 2, y: CLOCK_HEIGHT / 2 }, RIM = 54, FACE = 41;
const REWIND = 1.25, SPIN = 2.5, OPEN = .6, REST = .35, FLIP = .75;
const PAGE = { x: 7, y: 9, height: CALENDAR_HEIGHT - 17 }, HEADER = 17;
const pageWidth = (scene: number) => scene - 14;
const SPIRAL = ['#8a3c0c', '#b05a20', '#d88838', CREAM].map(color => [1, 3, 5].map(at => parseInt(color.slice(at, at + 2), 16)));
const NUMBER_EDGES = [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 2]];

const clamp = (value: number) => Math.max(0, Math.min(1, value));
const ease = (value: number) => value < .5 ? 2 * value * value : 1 - 2 * (1 - value) ** 2;
const angleOf = (month: number) => month / 12 * Math.PI * 2 - Math.PI / 2;
const monthNumber = (month: string) => Number(month.slice(5));

const landscapes = new Map<string, HTMLCanvasElement>();
function landscape(month: number, width: number, height: number) {
    const key = `${month}:${width}:${height}`;
    const known = landscapes.get(key) ?? drawing(width, height, pixels => drawLandscape(pixels, month, width, height));
    landscapes.set(key, known);
    return known;
}

function drawNumber(pixels: Pixels, value: number, centerX: number, centerY: number, color: string, size = 1) {
    const digits = String(value), left = Math.round(centerX - (digits.length * 4 - 1) * size / 2), top = Math.round(centerY - 2.5 * size);
    [...digits].forEach((digit, place) => [...DIGITS[Number(digit)]].forEach((dot, index) => {
        if (dot === '1') fill(pixels, color, left + (place * 4 + index % 3) * size, top + Math.floor(index / 3) * size, size, size);
    }));
}

function drawBoxed(pixels: Pixels, color: string, x: number, y: number, width: number, height: number) {
    fill(pixels, INK, x, y, width, height);
    fill(pixels, color, x + 1, y + 1, width - 2, height - 2);
}

function drawTraveler(pixels: Pixels, { hero, sword }: Traveler, x: number, feet: number) {
    pixels.fillStyle = 'rgb(32 16 16 / 30%)';
    pixels.fillRect(Math.round(x) - 13, Math.round(feet) - 3, 26, 3);
    pixels.drawImage(hero, Math.round(x) - 12, Math.round(feet) - 40);
    pixels.drawImage(sword, Math.round(x) + 5, Math.round(feet) - 23);
}

function drawTumbling(pixels: Pixels, { hero, sword }: Traveler, time: number) {
    pixels.save();
    pixels.translate(CENTER.x, CENTER.y + Math.sin(time * 5) * 3);
    pixels.rotate(-.15 + Math.sin(time * 3.4) * .22);
    pixels.drawImage(hero, -12, -20);
    pixels.drawImage(sword, 5, -3);
    pixels.restore();
}

const clockRing = () => drawing(SCENE_WIDTH, CLOCK_HEIGHT, pixels => {
    for (let y = -RIM - 2; y <= RIM + 2; y++) for (let x = -RIM - 2; x <= RIM + 2; x++) {
        const distance = Math.hypot(x, y);
        if (distance > RIM + 1.5 || distance < FACE - 1.5) continue;
        const color = distance > RIM || distance < FACE ? INK : distance > RIM - 1.2 ? CREAM : distance < FACE + 1.2 ? BRASS_DARK : BRASS;
        fill(pixels, color, CENTER.x + x, CENTER.y + y, 1, 1);
    }
    for (let month = 1; month <= 12; month++) drawNumber(pixels, month, ...onRing(month), INK);
});
const onRing = (month: number): [number, number] => {
    const radius = (RIM + FACE) / 2;
    return [Math.round(CENTER.x + Math.cos(angleOf(month)) * radius) + .5, Math.round(CENTER.y + Math.sin(angleOf(month)) * radius) + .5];
};
let ring: HTMLCanvasElement | undefined;

function drawClock(pixels: Pixels, traveler: Traveler, today: number, back: number, elapsed: number) {
    const turned = ease(clamp(elapsed / REWIND)), hand = today - back * turned, ripple = (elapsed + turned * 9) * 3;
    pixels.drawImage(landscape(today, SCENE_WIDTH, CLOCK_HEIGHT), 0, 0);
    drawWeather(pixels, today, { x: 0, y: 0, width: SCENE_WIDTH, height: CLOCK_HEIGHT }, elapsed);
    for (let y = -FACE; y <= FACE; y++) for (let x = -FACE; x <= FACE; x++) {
        const distance = Math.hypot(x, y);
        if (distance <= FACE) fill(pixels, Math.floor(distance / 4 - ripple) & 1 ? '#ffd890' : '#f0b058', CENTER.x + x, CENTER.y + y, 1, 1);
    }
    pixels.drawImage(ring ??= clockRing(), 0, 0);
    const month = (Math.round(hand) + 11) % 12 + 1, [markX, markY] = onRing(month), angle = angleOf(hand);
    drawBoxed(pixels, RED, markX - 5.5, markY - 5.5, 11, 11);
    drawNumber(pixels, month, markX, markY, CREAM);
    for (const [color, size] of [[INK, 3], [RED, 1]] as const) for (let radius = 6; radius < 36; radius++) {
        fill(pixels, color, CENTER.x + Math.cos(angle) * radius - (size - 1) / 2, CENTER.y + Math.sin(angle) * radius - (size - 1) / 2, size, size);
    }
    drawTraveler(pixels, traveler, CENTER.x, CENTER.y + FACE - 1 - Math.abs(Math.sin(elapsed * 9)) * 3);
    const zoom = clamp((elapsed - REWIND + .3) / .3);
    if (!zoom) return;
    const scale = 1 + zoom * zoom * 2.2, seen = drawing(SCENE_WIDTH, CLOCK_HEIGHT, copy => copy.drawImage(pixels.canvas, 0, 0));
    pixels.drawImage(seen, CENTER.x * (1 - scale), CENTER.y * (1 - scale), SCENE_WIDTH * scale, CLOCK_HEIGHT * scale);
}

type Polar = { distance: number; depth: number; turn: number };
let polar: Polar[] | undefined;
const polarMap = () => polar ??= Array.from({ length: SCENE_WIDTH * CLOCK_HEIGHT }, (_, index) => {
    const x = index % SCENE_WIDTH - CENTER.x + .5, y = Math.floor(index / SCENE_WIDTH) - CENTER.y + .5, distance = Math.hypot(x, y);
    return { distance, depth: Math.log(distance + .5) * 3.4, turn: Math.atan2(y, x) / (Math.PI * 2) };
});

function drawSpiral(pixels: Pixels, time: number, opened: number) {
    const image = pixels.getImageData(0, 0, SCENE_WIDTH, CLOCK_HEIGHT), fallen = time * 3 + time * time * .9;
    polarMap().forEach(({ distance, depth, turn }, index) => {
        if (distance < opened) return;
        const layer = depth - fallen, streak = ((turn - time * .16 + depth * .018) % 1 + 2) % 1;
        const lit = streak * 24 % 1 < .17 && layer - Math.floor(layer) < .55;
        image.data.set(SPIRAL[lit ? 3 : (Math.floor(layer) % 3 + 3) % 3], index * 4);
        image.data[index * 4 + 3] = 255;
    });
    pixels.putImageData(image, 0, 0);
}

function drawPassingMonths(pixels: Pixels, today: number, back: number, time: number) {
    for (let step = 0; step <= back; step++) {
        const flown = (time - step * SPIN / (back + 1.6)) / .95;
        if (flown < 0 || flown > 1) continue;
        const radius = 6 + flown * flown * 92, angle = step * 2.2 + time * .5, size = flown > .62 ? 4 : flown > .3 ? 3 : 2;
        const x = CENTER.x + Math.cos(angle) * radius * .62, y = CENTER.y + Math.sin(angle) * radius, month = (today - step + 11) % 12 + 1;
        for (const [dx, dy] of NUMBER_EDGES) drawNumber(pixels, month, x + dx, y + dy, INK, size);
        drawNumber(pixels, month, x, y, CREAM, size);
    }
}

export function drawTravel(pixels: Pixels, traveler: Traveler, { today, back, elapsed, readyAt }: { today: number; back: number; elapsed: number; readyAt: number | null }) {
    pixels.imageSmoothingEnabled = false;
    if (elapsed < REWIND) { drawClock(pixels, traveler, today, back, elapsed); return false; }
    const time = elapsed - REWIND, since = readyAt === null ? 0 : time - Math.max(SPIN, readyAt - REWIND), open = clamp(since / OPEN);
    if (open) {
        const month = (today - back + 11) % 12 + 1;
        pixels.drawImage(landscape(month, SCENE_WIDTH, CLOCK_HEIGHT), 0, 0);
        drawWeather(pixels, month, { x: 0, y: 0, width: SCENE_WIDTH, height: CLOCK_HEIGHT }, elapsed);
        drawTraveler(pixels, traveler, CENTER.x, CENTER.y + 46 - (1 - open) ** 2 * 60);
    }
    drawSpiral(pixels, time, open * open * 125);
    drawPassingMonths(pixels, today, back, time);
    if (!open) drawTumbling(pixels, traveler, time);
    return since > OPEN + REST;
}

export type CalendarPage = { month: string; from: string; to: string };
function drawDay(pixels: Pixels, day: string, right: number, top: number, sign = '') {
    const text = `${sign}${Number(day.slice(4, 6))}.${Number(day.slice(6, 8))}`;
    let x = right;
    for (const letter of [...text].reverse()) {
        x -= letter === '.' ? 2 : 4;
        if (letter === '.') fill(pixels, CREAM, x, top + 4, 1, 1);
        else if (letter === '-') fill(pixels, CREAM, x, top + 2, 3, 1);
        else drawNumber(pixels, Number(letter), x + 1.5, top + 2.5, CREAM);
    }
    return x;
}

const calendarPage = (width: number, { month, from, to }: CalendarPage, time: number, tabbed: boolean) => drawing(width, PAGE.height, pixels => {
    const picture = { width: width - 6, height: PAGE.height - HEADER - 3 };
    const number = monthNumber(month);
    drawBoxed(pixels, CREAM, 0, 0, width, PAGE.height);
    fill(pixels, RED, 1, 1, width - 2, 14);
    fill(pixels, '#c84838', 1, 1, width - 2, 2);
    if (!tabbed) {
        drawNumber(pixels, Number(month.slice(0, 4)), 13, 8.5, CREAM);
        drawNumber(pixels, number, width / 2, 8, CREAM, 2);
        drawDay(pixels, from, drawDay(pixels, to, width - 4, 6, '-'), 6);
    }
    pixels.drawImage(landscape(number, picture.width, picture.height), 3, HEADER);
    drawWeather(pixels, number, { x: 3, y: HEADER, ...picture }, time);
    if (tabbed) {
        fill(pixels, INK, 5, PAGE.height - 22, 26, 17);
        drawDay(pixels, from, 30, PAGE.height - 20);
        drawDay(pixels, to, 30, PAGE.height - 12, '-');
    }
});

const calendarWall = (scene: number) => drawing(scene, CALENDAR_HEIGHT, pixels => {
    fill(pixels, '#c8783c', 0, 0, scene, CALENDAR_HEIGHT);
    for (let y = 0; y < CALENDAR_HEIGHT; y += 13) {
        fill(pixels, '#a85a28', 0, y, scene, 1);
        fill(pixels, '#dc9050', 0, y + 1, scene, 1);
        for (let grain = 0; grain < 8; grain++) fill(pixels, '#b86830', scatter(grain + y) * scene, y + 3 + scatter(grain * 3 + y) * 8, 8, 1);
    }
    for (let depth = 3; depth; depth--) drawBoxed(pixels, '#e8d0a0', PAGE.x + depth, PAGE.y + depth, pageWidth(scene), PAGE.height);
});
const walls = new Map<number, HTMLCanvasElement>();

function drawTornPage(pixels: Pixels, page: HTMLCanvasElement, torn: number) {
    pixels.save();
    pixels.translate(PAGE.x + page.width / 2 - torn * 52, PAGE.y + PAGE.height / 2 - torn * torn * CALENDAR_HEIGHT * 1.35 + Math.sin(torn * Math.PI) * 8);
    pixels.rotate(-torn * .95);
    pixels.scale(1 - torn * .2, 1 - Math.sin(torn * Math.PI) * .35);
    pixels.drawImage(page, -page.width / 2, -PAGE.height / 2);
    pixels.restore();
}

export function drawCalendar(pixels: Pixels, traveler: Traveler, { from, page, elapsed, tabbed }: { from: CalendarPage; page: CalendarPage; elapsed: number; tabbed: boolean }) {
    const scene = pixels.canvas.width, width = pageWidth(scene), wall = walls.get(scene) ?? calendarWall(scene);
    walls.set(scene, wall);
    pixels.imageSmoothingEnabled = false;
    const turned = from.month === page.month ? 1 : clamp(elapsed / FLIP), forward = page.month > from.month;
    pixels.drawImage(wall, 0, 0);
    pixels.drawImage(calendarPage(width, turned < 1 && !forward ? from : page, elapsed, tabbed), PAGE.x, PAGE.y);
    if (turned < 1) drawTornPage(pixels, calendarPage(width, forward ? from : page, elapsed, tabbed), forward ? ease(turned) : 1 - ease(turned));
    for (const side of [.31, .69]) {
        fill(pixels, INK, PAGE.x + width * side - 1, PAGE.y - 3, 4, 7);
        fill(pixels, '#d8d0c0', PAGE.x + width * side, PAGE.y - 2, 2, 5);
    }
    const lift = turned < 1 ? Math.abs(Math.sin(turned * Math.PI)) * 9 : Math.floor(elapsed * 1.6) % 2;
    drawTraveler(pixels, traveler, scene / 2, PAGE.y + PAGE.height - 6 - lift);
}
