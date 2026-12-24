type Weather = 'snow' | 'petals' | 'rain' | 'clouds' | 'dragonflies' | 'leaves';
type Growth = 'grass' | 'flowers' | 'sunflowers' | 'rice' | 'fallen';
type Season = { sky: string; haze: string; hill: string; bush: string; ground: string; shade: string; tree: [string, string] | null; growth: Growth; weather: Weather; drift: [string, string] };

const SNOW: Season = { sky: '#b4d0ec', haze: '#e8f0f8', hill: '#a4bcd8', bush: '#6c98a4', ground: '#f0f4fc', shade: '#c4d4e8', tree: ['#f4f8ff', '#b8d0e4'], growth: 'grass', weather: 'snow', drift: ['#ffffff', '#ffffff'] };
const SPRING: Season = { sky: '#8cd0f4', haze: '#c4ecf4', hill: '#7cc4a0', bush: '#4ca048', ground: '#64b840', shade: '#3c8830', tree: ['#48a040', '#70c050'], growth: 'flowers', weather: 'petals', drift: ['#ff9cb8', '#ffd8e4'] };
const SEASONS: Record<number, Season> = {
    1: SNOW,
    2: { ...SNOW, sky: '#c4d4e4', haze: '#f0ece4', hill: '#b4c0cc', bush: '#7c988c', shade: '#b8c8c8' },
    3: { ...SPRING, sky: '#a8d8ec', haze: '#f0f0d8', hill: '#a8c094', bush: '#88a858', ground: '#98b850', shade: '#6c9038', tree: ['#a0c050', '#c8dc78'], drift: ['#f8d848', '#fff0a0'] },
    4: { ...SPRING, haze: '#f8e4ec', hill: '#a8ccb0', bush: '#78b468', ground: '#80c458', tree: ['#f4a0c0', '#ffd0e0'] },
    5: { ...SPRING, drift: ['#ffffff', '#e8f8d0'] },
    6: SPRING,
    7: { sky: '#a8c8d4', haze: '#cce0e0', hill: '#5c9c88', bush: '#2c7c44', ground: '#3c9038', shade: '#2c6c30', tree: ['#2c7438', '#70c050'], growth: 'grass', weather: 'rain', drift: ['#e4f4f8', '#cfe8ec'] },
    8: { sky: '#58b8f0', haze: '#b0e4f8', hill: '#60b078', bush: '#389038', ground: '#58b030', shade: '#3c8c28', tree: ['#349030', '#70c050'], growth: 'sunflowers', weather: 'clouds', drift: ['#ffffff', '#d4ecf8'] },
    9: { sky: '#90c8e8', haze: '#f0ecc0', hill: '#a8b468', bush: '#b89c38', ground: '#e0b840', shade: '#b88820', tree: ['#a89830', '#d0c048'], growth: 'rice', weather: 'dragonflies', drift: ['#fff8e0', '#d8e8e8'] },
    10: { sky: '#a8d4ec', haze: '#f8e4c0', hill: '#d89050', bush: '#c04c24', ground: '#c88c3c', shade: '#a85c20', tree: ['#d85020', '#f08830'], growth: 'fallen', weather: 'leaves', drift: ['#e85c20', '#f8b030'] },
    11: { sky: '#c0ccd4', haze: '#e8dcc8', hill: '#a08c78', bush: '#846048', ground: '#a88058', shade: '#7c5838', tree: null, growth: 'grass', weather: 'leaves', drift: ['#9c5c2c', '#b87838'] },
    12: SNOW,
};
const TREES = [-2, 20, 78, 96, 126, 160], BARK = '#6a4020';
const DITHER = [.12, .62, .87, .37];
const FALL: Partial<Record<Weather, { count: number; speed: number; wind: number }>> = {
    snow: { count: 40, speed: 16, wind: 0 }, petals: { count: 14, speed: 13, wind: -7 }, leaves: { count: 18, speed: 18, wind: 14 },
};

export type Pixels = CanvasRenderingContext2D;
export type Box = { x: number; y: number; width: number; height: number };

export function fill(pixels: Pixels, color: string, x: number, y: number, width: number, height: number) {
    pixels.fillStyle = color;
    pixels.fillRect(Math.round(x), Math.round(y), Math.round(width), Math.round(height));
}

export const scatter = (seed: number) => {
    const wave = Math.sin(seed * 127.1) * 43758.5;
    return wave - Math.floor(wave);
};
const wrap = (value: number, size: number) => ((value % size) + size) % size;

export function drawing(width: number, height: number, paint: (pixels: Pixels) => void) {
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    paint(canvas.getContext('2d', { willReadFrequently: true })!);
    return canvas;
}

function drawTree(pixels: Pixels, x: number, ground: number, leaves: Season['tree']) {
    fill(pixels, BARK, x, ground - 7, 2, 8);
    if (leaves) {
        fill(pixels, leaves[0], x - 4, ground - 15, 10, 8);
        fill(pixels, leaves[0], x - 2, ground - 18, 6, 3);
        fill(pixels, leaves[1], x - 2, ground - 16, 4, 2);
        return;
    }
    fill(pixels, BARK, x, ground - 13, 1, 6);
    fill(pixels, BARK, x - 3, ground - 11, 1, 3);
    fill(pixels, BARK, x - 2, ground - 8, 2, 1);
    fill(pixels, BARK, x + 3, ground - 13, 1, 5);
}

function drawGrowth(pixels: Pixels, growth: Growth, index: number, x: number, y: number) {
    if (growth === 'flowers' && index % 4 === 0) {
        fill(pixels, '#ffffff', x, y - 2, 1, 1);
        fill(pixels, '#f06090', x + 1, y - 1, 1, 1);
    }
    if (growth === 'sunflowers' && index % 3 === 0) {
        fill(pixels, '#f8d030', x - 1, y - 3, 3, 3);
        fill(pixels, '#704010', x, y - 2, 1, 1);
    }
    if (growth === 'rice') fill(pixels, '#f8dc70', x, y - 3, 1, 3);
    if (growth === 'fallen' && index % 2) fill(pixels, '#e05820', x, y - 1, 2, 1);
}

export function drawLandscape(pixels: Pixels, month: number, width: number, height: number) {
    const season = SEASONS[month], ground = Math.round(height * .72);
    fill(pixels, season.sky, 0, 0, width, height);
    for (let y = 0; y < ground; y++) for (let x = 0; x < width; x++) {
        if (y / ground * 1.5 - .35 > DITHER[(x & 1) + (y & 1) * 2]) fill(pixels, season.haze, x, y, 1, 1);
    }
    for (let x = 0; x < width; x++) {
        const hill = Math.round(ground - height * .2 - Math.sin(x / 17) * height * .07 - Math.sin(x / 7.3) * height * .025);
        const bush = Math.round(ground - height * .07 - Math.abs(Math.sin(x / 9)) * height * .05);
        fill(pixels, season.hill, x, hill, 1, height);
        fill(pixels, season.bush, x, bush, 1, height);
        if ((x * 7 + bush) % 5 === 0) fill(pixels, season.hill, x, bush + 2, 1, 1);
    }
    fill(pixels, season.ground, 0, ground, width, height);
    fill(pixels, season.shade, 0, ground, width, 1);
    for (let index = 0; index < width * height / 30; index++) {
        const x = Math.floor(scatter(index) * 400), y = ground + 3 + Math.floor(scatter(index + 50) * (height - ground - 3));
        if (x >= width) continue;
        fill(pixels, season.shade, x, y, 2, 1);
        drawGrowth(pixels, season.growth, index, x, y);
    }
    if (season.weather === 'clouds') {
        fill(pixels, '#fff0a0', width - 20, 6, 9, 9);
        fill(pixels, '#ffd840', width - 19, 7, 7, 7);
    }
    for (const x of TREES) drawTree(pixels, x, ground + 1, season.tree);
}

function drawRain(pixels: Pixels, { x, y, width, height }: Box, [drop, splash]: [string, string], time: number) {
    for (let index = 0; index < 46; index++) {
        const fallen = (scatter(index + 9) * height + time * 95) % height;
        fill(pixels, drop, x + wrap(scatter(index + 77) * width - fallen * .25, width), y + fallen, 1, 4);
    }
    for (let index = 0; index < 5; index++) {
        const beat = time * 1.4 + index * .37, spread = beat % 1 * 3, at = scatter(index + Math.floor(beat) * 7) * width, low = y + height - 6 - scatter(index) * 12;
        fill(pixels, splash, x + at - spread, low, 1, 1);
        fill(pixels, splash, x + at + spread, low, 1, 1);
    }
}

function drawClouds(pixels: Pixels, { x, y, width }: Box, [light, shade]: [string, string], time: number) {
    for (let index = 0; index < 3; index++) {
        const left = x + (scatter(index + 4) * width + time * (2 + index)) % (width + 34) - 24, top = y + 5 + index * 8;
        fill(pixels, light, left, top + 2, 20, 4);
        fill(pixels, light, left + 4, top, 10, 3);
        fill(pixels, shade, left + 1, top + 5, 18, 1);
    }
}

function drawDragonflies(pixels: Pixels, { x, y, width, height }: Box, wings: [string, string], time: number) {
    for (let index = 0; index < 4; index++) {
        const left = x + (scatter(index + 2) * width + time * (9 + index * 3)) % (width + 12) - 6;
        const top = y + height * .3 + index * 7 + Math.sin(time * 2 + index * 2) * 4, beat = Math.floor(time * 14 + index) % 2;
        fill(pixels, '#b02c18', left, top, 5, 1);
        fill(pixels, wings[beat], left + 2, top - 2, 1, 2);
        fill(pixels, wings[1 - beat], left + 3, top - 2, 1, 2);
    }
}

export function drawWeather(pixels: Pixels, month: number, area: Box, time: number) {
    const { weather, drift } = SEASONS[month], { x, y, width, height } = area;
    pixels.save();
    pixels.beginPath();
    pixels.rect(x, y, width, height);
    pixels.clip();
    if (weather === 'rain') drawRain(pixels, area, drift, time);
    if (weather === 'clouds') drawClouds(pixels, area, drift, time);
    if (weather === 'dragonflies') drawDragonflies(pixels, area, drift, time);
    const { count, speed, wind } = FALL[weather] ?? { count: 0, speed: 0, wind: 0 };
    for (let index = 0; index < count; index++) {
        const top = y + (scatter(index + 9) * height + time * speed * (.7 + scatter(index) * .6)) % height;
        const left = x + wrap(scatter(index + 77) * width + Math.sin(time * 1.6 + index) * 4 + time * wind, width);
        const flat = Math.floor(time * 4 + index) % 2, size = index % 3 ? 1 : 2;
        fill(pixels, drift[index % 2], left, top, weather === 'snow' ? size : 1 + flat, weather === 'snow' ? size : 2 - flat);
    }
    pixels.restore();
}
