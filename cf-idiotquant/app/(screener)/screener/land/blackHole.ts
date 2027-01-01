export const holeHeight = (width: number) => Math.round(width * 76 / 120);
export type HoleTone = 'ember' | 'ice' | 'rose';

type Crossing = { spot: number; ring: number; turn: number; glow: number };
type Lens = { shadow: readonly number[]; crossings: readonly Crossing[] };

const CAMERA = { away: 30, wide: 27, tilt: .17 };
const DISK = { inner: 2.6, outer: 10.5 };
const DARK = .118;
const RINGS = 40;
const TURNS = 256;
const SPIN = .0011;
const STEPS = 420;
const SEEN_TIMES = 2;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const TONES: Record<HoleTone, readonly (readonly [number, number, number])[]> = {
    ember: [[40, 12, 22], [92, 26, 24], [158, 52, 24], [214, 94, 32], [246, 148, 60], [255, 200, 112], [255, 232, 180], [255, 250, 236]],
    ice: [[14, 20, 52], [24, 44, 104], [38, 84, 166], [64, 134, 214], [112, 184, 242], [168, 218, 255], [214, 240, 255], [248, 254, 255]],
    rose: [[34, 12, 48], [76, 22, 86], [134, 36, 120], [194, 60, 138], [236, 104, 150], [255, 156, 168], [255, 206, 204], [255, 246, 242]],
};
const ROLL: Record<HoleTone, number> = { ember: -.16, ice: .22, rose: -.4 };

function traceLens(roll: number, width: number): Lens {
    const height = holeHeight(width), around = [-width - 1, -width, -width + 1, -1, 1, width - 1, width, width + 1];
    const shadow: number[] = [], crossings: Crossing[] = [], sin = Math.sin(CAMERA.tilt), cos = Math.cos(CAMERA.tilt);
    for (let spot = 0; spot < width * height; spot++) {
        const across = ((spot % width + .5) / width - .5) * CAMERA.wide, up = (.5 - (Math.floor(spot / width) + .5) / height) * CAMERA.wide * height / width;
        const right = across * Math.cos(roll) + up * Math.sin(roll), rise = up * Math.cos(roll) - across * Math.sin(roll);
        if (Math.hypot(across, up) < DARK * CAMERA.wide) shadow.push(spot);
        let x = right, y = CAMERA.away * sin + rise * cos, z = CAMERA.away * cos - rise * sin, vx = 0, vy = -sin, vz = -cos;
        let seen = 0;
        const bend = (y * vz - z * vy) ** 2 + (z * vx - x * vz) ** 2 + (x * vy - y * vx) ** 2;
        for (let step = 0; step < STEPS; step++) {
            const away = Math.hypot(x, y, z);
            if (away < 1) { shadow.push(spot); break; }
            if (away > DISK.outer && x * vx + y * vy + z * vz > 0) break;
            const stride = away * .045, pull = -1.5 * bend / away ** 5 * stride, above = y;
            vx += x * pull; vy += y * pull; vz += z * pull;
            x += vx * stride; y += vy * stride; z += vz * stride;
            if (above * y >= 0 || ++seen > SEEN_TIMES) continue;
            const radius = Math.hypot(x, z);
            if (radius < DISK.inner || radius > DISK.outer) continue;
            const depth = (radius - DISK.inner) / (DISK.outer - DISK.inner), speed = Math.sqrt(.5 / radius), toward = -speed * (x / radius) * Math.cos(CAMERA.tilt);
            crossings.push({ spot, ring: Math.min(RINGS - 1, Math.floor(depth * RINGS)), turn: Math.atan2(z, x) / Math.PI / 2, glow: (1 - depth) ** 1.5 * Math.min(1, depth * 9 + .35) * (1 + toward) ** 3.2 });
        }
    }
    const lit = new Set(crossings.map(({ spot }) => spot)), isSpeck = (spot: number) => around.filter(step => lit.has(spot + step)).length < 3;
    return { shadow, crossings: crossings.filter(({ spot }) => !isSpeck(spot)) };
}

const streaks = (() => {
    const values = new Float32Array(RINGS * TURNS);
    for (let ring = 0; ring < RINGS; ring++) for (let turn = 0; turn < TURNS; turn++) {
        const angle = turn / TURNS * Math.PI * 2, wave = (times: number, drift: number) => Math.sin(angle * times + ring * drift + Math.sin(ring * 2.3 + times) * 2);
        values[ring * TURNS + turn] = .74 + wave(2, .31) * .13 + wave(5, .47) * .13 + wave(11, .9) * .1 + Math.sin(ring * 1.9) * .1;
    }
    return values;
})();

const lenses = new Map<string, Lens>();
const lensOf = (tone: HoleTone, width: number) => {
    const key = `${tone}:${width}`, lens = lenses.get(key) ?? traceLens(ROLL[tone], width);
    lenses.set(key, lens);
    return lens;
};

export function paintHole(image: ImageData, tone: HoleTone, now: number) {
    const { width, height } = image, { shadow, crossings } = lensOf(tone, width), light = new Float32Array(width * height), colors = TONES[tone];
    for (const { spot, ring, turn, glow } of crossings) {
        const spin = now * SPIN / (1 + ring * .09), at = ((Math.floor((turn + spin / 6) * TURNS) % TURNS) + TURNS) % TURNS;
        light[spot] += glow * streaks[ring * TURNS + at];
    }
    image.data.fill(0);
    for (const spot of shadow) image.data.set([3, 3, 8, 255], spot * 4);
    light.forEach((value, spot) => {
        const dither = (BAYER[(Math.floor(spot / width) % 4) * 4 + spot % width % 4] - 7.5) / 16, step = Math.floor((1 - Math.exp(-value * 2.1)) * 9 + dither) - 1;
        if (step >= 0) image.data.set([...colors[Math.min(step, colors.length - 1)], 255], spot * 4);
    });
}
