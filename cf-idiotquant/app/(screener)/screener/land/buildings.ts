import type { ConditionId } from '../build';
import { STAR_NODES, starNode, type StarNodeId } from '../starBuild';
import { buildingBrush, type BuildingBrush, type Paint } from './buildingBrush';
import type { KeystoneLand, LandId } from './grid';
import type { Sprite } from './pixels';

type Drawing = (b: BuildingBrush, stage: number) => void;
type BuildingKind = ConditionId | 'root' | KeystoneLand;
export type LandFamily = ConditionId | 'root' | 'key';

const LAND_BUILDING_SIZE = .86;
const GROWTH_STAGES = 3;

function lighthouse(b: BuildingBrush, height: number, radius: number) {
    b.rocks([[-9, -2, 4], [9, -2, 4]], '#8d929e');
    b.turned(0, -height - 1, height, j => radius - 2 * (1 - j / height), (_, j) => Math.floor(j / 4) % 2 ? '#2c5f9e' : '#f7f4ec', [0, .2, 0, -.3], () => 1.4);
    b.box(-6, -height - 2, 13, 2, '#4a4f5c'); b.box(-3, -height - 7, 7, 5, '#ffd24a'); b.box(-1, -height - 6, 3, 4, '#fffbe0');
    b.dot(-3, -height - 5, '#4a4f5c'); b.dot(3, -height - 5, '#4a4f5c');
    b.cone(0, -height - 7, 5, 5, '#c0392b'); b.dot(0, -height - 13, 'gold'); b.arch(0, 0, 4, 6, '#4a2a16');
}

function pagodaFloor(b: BuildingBrush, base: number, half: number, height: number) {
    const eaves = base - height - 3;
    b.box(-half + 1, base - height, half * 2 - 1, height, '#d8402f');
    for (let x = -half + 1; x < half; x += 4) b.box(x, base - height, 1, height, '#8a2418');
    b.box(-2, base - height + 2, 4, height - 2, base ? '#ffd24a' : '#3a1a14');
    for (let j = 0; j < 4; j++) {
        const reach = half + 3 - Math.max(0, 2 - j);
        for (let x = -reach; x <= reach; x++) b.dot(x, eaves + j - (Math.abs(x) > half + 1 ? 1 : 0), '#2f7a5c', j === 0 ? .35 : j === 3 ? -.35 : x % 3 === 0 ? -.18 : .05);
    }
    b.dot(-half - 4, eaves + 1, 'gold'); b.dot(half + 4, eaves + 1, 'gold');
}

function pagodaTop(b: BuildingBrush, base: number) {
    b.cone(0, base, 4, 4, '#2f7a5c'); b.dot(0, base - 5, 'gold'); b.dot(0, base - 6, 'gold');
}

const BUILDINGS: Record<BuildingKind, Drawing | readonly Drawing[]> = {
    root: b => {
        for (const [x, y, width, height] of [[-19, -34, 9, 24], [10, -34, 9, 24], [-10, -40, 8, 26], [3, -40, 8, 26]]) {
            b.box(x, y, width, height, 'wall', true); b.box(x - 1, y - 2, width + 2, 3, 'wall'); b.roof(x - 1, y - 11, width + 2, 9, 'blue');
            b.dot(x + width / 2, y + 7, 'dark'); b.dot(x + width / 2, y + 8, 'dark');
        }
        b.box(-9, -30, 18, 22, '#d8dae0', true); b.door(-4, -25, 8, 10, '#3b57c4'); b.box(-27, -14, 54, 13, 'wall', true);
        for (let i = 0; i < 14; i++) b.box(-27 + i * 4, -16, 2, 2, 'wall');
        for (const x of [-30, 22, -10, 4]) {
            b.box(x, -20, 7, 20, 'wall', true); b.box(x - 1, -22, 9, 3, 'wall');
            if (x === -10 || x === 4) b.roof(x - 1, -28, 9, 6, 'blue');
        }
        b.door(-3, -11, 6, 11, '#5b3a1e');
    },
    pbr: [
        b => {
            b.house(-10, 0, 12, 8, 7, 6, '#b9b4b4', '#56618c'); b.box(-7, -17, 4, 8, '#8d8890', true); b.arch(-4, 0, 6, 7, '#ff7a1c');
            b.box(-6, -3, 4, 3, '#ffe066'); b.anvil(8, 0);
        },
        b => {
            b.box(5, -25, 5, 14, '#8d8890', true); b.box(4, -26, 7, 2, '#5d5862'); b.smoke(8, -27);
            b.house(-12, 0, 15, 10, 9, 8, '#b9b4b4', '#56618c'); b.arch(-5, 0, 8, 9, '#ff5a14'); b.box(-8, -5, 6, 5, '#ffb02e');
            b.box(-7, -2, 4, 2, '#fff2a0'); b.litWindow(7, -9); b.anvil(10, 0);
        },
        b => {
            b.drum(8, 0, 7, 25, '#a49fa4', 'brick', 1.5); b.crown(8, -24, 7, '#c9c4c8'); b.flame(8, -27, .7);
            b.house(-14, 0, 16, 12, 7, 9, '#b9b4b4', '#56618c'); b.arch(-6, 0, 10, 11, '#ff5a14'); b.box(-10, -7, 8, 7, '#ffa02a');
            b.box(-8, -3, 5, 3, '#fff2a0'); b.box(-14, -26, 5, 12, '#8d8890', true); b.box(-15, -27, 7, 2, '#5d5862'); b.smoke(-11, -28);
            b.litWindow(8, -15, 2, 4); b.box(4, -6, 9, 1, '#ff7a1c'); b.box(5, -4, 7, 1, '#ffb02e');
        },
    ],
    per: [
        b => {
            b.house(-10, 0, 11, 7, 7, 6, '#b57a42', '#c4552f', 'log'); b.arch(-5, 0, 4, 6); b.logEnd(9, -4); b.box(9, -8, 5, 1, 'wood');
            b.line(12, -10, 10, -6, 1, '#d8dde6');
        },
        b => {
            b.box(4, -22, 4, 9, '#a9a4a0', true); b.smoke(6, -23); b.house(-13, 0, 15, 10, 9, 8, '#ead9b2', '#c4552f', 'frame');
            b.arch(-6, 0, 4, 7, '#4a2a16'); b.litWindow(-4, -8, 3, 3); b.litWindow(7, -9, 2, 3); b.logEnd(9, -3); b.logEnd(12, -3); b.logEnd(11, -6);
        },
        b => {
            b.box(3, -29, 4, 9, '#a9a4a0', true); b.smoke(5, -30); b.house(-14, 0, 16, 16, 8, 9, '#ead9b2', '#c4552f', 'frame');
            b.face(-14, 0, 16, 6, '#b9b4ac', 'brick', .05); b.arch(-8, 0, 5, 7, '#4a2a16'); b.litWindow(-12, -13, 3, 3); b.litWindow(-4, -13, 3, 3);
            b.litWindow(4, -14, 2, 3); b.disc(9, -6, 7, 7, '#5a3a20'); b.disc(9, -6, 5, 5, '#2a1c14', 0);
            for (let a = 0; a < 3.1; a += .52) b.line(9 - Math.cos(a) * 6, -6 - Math.sin(a) * 6, 9 + Math.cos(a) * 6, -6 + Math.sin(a) * 6, 1, '#c08a50');
            b.disc(9, -6, 1.4, 1.4, 'gold'); b.box(1, -1, 16, 2, '#4fb4ff');
            for (let i = 2; i < 16; i += 3) b.dot(1 + i, -1, 'white');
        },
    ],
    ncav: [
        b => {
            b.rocks([[-7, -2, 4], [6, -2, 5], [0, -2, 5]], '#8c7a74'); b.crystal(-5, -3, 5, 9); b.crystal(5, -3, 4, 7); b.crystal(0, -2, 7, 15);
        },
        b => {
            b.crystal(-9, -4, 6, 17); b.crystal(8, -4, 6, 20); b.crystal(0, -8, 8, 22); b.disc(0, -6, 13, 7, '#8c7a74');
            for (let i = 0; i < 9; i++) b.dot(-10 + i * 2.4, -9 + ((i * 7) % 5), '#6b5a55');
            b.box(-6, -10, 12, 2, 'wood'); b.box(-6, -9, 2, 9, 'wood'); b.box(4, -9, 2, 9, 'wood'); b.door(-4, -8, 8, 8); b.dot(-1, -3, 'water');
            b.dot(2, -2, 'water', .4); b.box(-13, 0, 26, 1, '#5a4a44');
        },
        b => {
            b.crystal(-11, -3, 6, 21); b.crystal(11, -3, 6, 18); b.crystal(0, -9, 11, 30); b.drum(0, 0, 10, 13, '#d8d3e6');
            b.crown(0, -12, 10, '#ece8f6'); b.arch(0, 0, 7, 9, '#2b63b8'); b.box(-2, -6, 4, 5, '#8fe0ff'); b.crystal(-7, 0, 5, 8);
            b.crystal(7, 0, 5, 9);
        },
    ],
    roe: [
        b => {
            b.disc(-1, -5, 12, 8, '#7d5238'); b.box(-7, -9, 11, 2, '#c98a4a'); b.box(-7, -8, 2, 8, '#c98a4a'); b.box(2, -8, 2, 8, '#c98a4a');
            b.door(-5, -7, 7, 7); b.pile(9, -5, 9, 5, 'gold'); b.dot(8, -5, 'white');
        },
        b => {
            b.disc(-2, -6, 13, 9, '#7d5238'); b.line(-9, -13, -3, -28, 2, '#c98a4a'); b.line(5, -13, -1, -28, 2, '#c98a4a');
            b.line(-7, -19, 3, -19, 1, '#c98a4a'); b.disc(-2, -27, 3.4, 3.4, '#4a4f5c'); b.disc(-2, -27, 1.2, 1.2, 'gold');
            b.box(-8, -11, 12, 2, '#c98a4a'); b.box(-8, -10, 2, 10, '#c98a4a'); b.box(2, -10, 2, 10, '#c98a4a'); b.door(-6, -9, 8, 9);
            b.pile(10, -10, 10, 5, 'gold'); b.polygon([[5, -6], [15, -6], [14, -1], [6, -1]], '#5d6472', .3); b.dot(7, 0, 'ink'); b.dot(12, 0, 'ink');
            b.dot(9, -10, 'white');
        },
        b => {
            for (const [base, half] of [[0, 15], [-7, 11.5], [-14, 8]]) for (let j = 0; j < 7; j++) for (let i = -half; i < half; i++) {
                const slab = i < -half + 2 ? .25 : i > half * .45 ? -.36 : -.06, joint = (i + 30) % 5 === 0 ? .14 : 0;
                b.dot(i, base - 7 + j, j === 0 ? '#fff0a8' : j === 6 ? '#8a5a10' : 'gold', j === 0 ? 0 : slab - joint);
            }
            for (let j = 0; j < 21; j++) for (let i = -2; i < 3; i++) b.dot(i, -21 + j, j % 2 ? '#f7e2a0' : '#b98420');
            b.box(-5, -28, 11, 7, '#2f63b8'); b.box(-6, -29, 13, 2, 'gold'); b.door(-1, -27, 3, 6);
            b.polygon([[-6, -29], [0, -34], [7, -29]], 'gold', .4); b.box(-15, -3, 4, 3, '#2f63b8'); b.box(11, -3, 4, 3, '#2f63b8');
        },
    ],
    mktcap: [
        b => {
            b.drum(0, 0, 7, 12, '#c9b596'); b.crown(0, -11, 8, '#dccbb0'); b.arch(0, 0, 4, 7, '#4a2a16'); b.dot(-4, -8, 'ink'); b.dot(4, -8, 'ink');
        },
        b => {
            b.drum(0, 0, 6, 20, '#c9b596'); b.drum(0, -18, 8, 5, '#dccbb0', 'plain'); b.cone(0, -23, 9, 11, '#3d55a8'); b.arch(0, 0, 4, 7, '#4a2a16');
            b.litWindow(-1, -15, 2, 3); b.flag(0, -34, 'red', 5); b.disc(8, -3, 4, 3, '#e8eef8');
        },
        b => {
            b.drum(0, -4, 6, 20, '#c9b596'); b.cone(0, -24, 7, 9, '#3d55a8'); b.drum(-10, 0, 4, 17, '#c9b596'); b.drum(10, 0, 4, 17, '#c9b596');
            b.cone(-10, -17, 5.6, 8, '#3d55a8'); b.cone(10, -17, 5.6, 8, '#3d55a8'); b.box(-7, -12, 14, 12, '#c9b596', true);
            for (let i = 0; i < 4; i++) b.box(-7 + i * 4, -14, 2, 2, '#dccbb0');
            b.arch(0, 0, 6, 9, '#4a2a16');
            for (let i = -2; i < 3; i += 2) for (let j = 0; j < 7; j++) b.dot(i, -7 + j, '#8a8f9c');
            b.litWindow(-1, -20, 2, 3); b.box(-10, -12, 2, 3, '#ffd24a'); b.box(9, -12, 2, 3, '#ffd24a'); b.flag(0, -33, 'red', 4);
        },
    ],
    liquid: (b, stage) => {
        const height = [11, 16, 20][stage], radius = [5, 6.4, 8][stage], base = stage ? 0 : -3, hub = -height - [2, 3, 4][stage];
        if (stage) b.rocks([[-radius - 2, -1, 2.4], [radius + 2, -1, 2.4]], '#9aa0a4');
        else { b.box(-4, -4, 2, 4, 'wood'); b.box(3, -4, 2, 4, 'wood'); b.line(-4, 0, 4, -4, 1, 'wood'); }
        b.drum(0, base, radius, height + base, stage === 2 ? '#f3ede0' : '#ead9b2', stage ? 'brick' : 'log', stage ? 1.8 : 0);
        if (stage === 2) {
            b.box(-10, -9, 21, 1, '#c98a4a');
            for (let x = -10; x < 11; x += 3) b.box(x, -12, 1, 3, '#8a5a30');
            b.box(-10, -12, 21, 1, '#c98a4a');
        }
        b.cone(0, -height, radius + 1, [6, 8, 9][stage], '#c0392b');
        b.arch(0, base, stage ? 4 : 3, stage ? 7 : 5, '#4a2a16');
        if (stage) b.litWindow(-1, -height + (stage === 2 ? 7 : 6), 2, 2);
        for (const [dx, dy] of [[1, .45], [-.45, 1], [-1, -.45], [.45, -1]]) b.sail(0, hub, dx, dy, [11, 13, 16][stage], [3, 4, 5][stage], stage === 2 ? '#e0a82a' : '#8a5a30');
        b.disc(0, hub, 1.4, 1.4, stage === 2 ? 'gold' : '#4a3020');
    },
    w52: [
        b => {
            b.rocks([[-7, -2, 4], [7, -2, 4], [0, -2, 6]], '#8d929e'); b.drum(0, -3, 4, 9, '#f4f1ea');
            b.box(-6, -13, 13, 2, '#4a4f5c'); b.flame(0, -13, .75);
        },
        b => lighthouse(b, 15, 5.4),
        b => {
            lighthouse(b, 22, 6.4);
            b.house(5, 0, 6, 5, 4, 4, '#f4f1ea', '#c0392b', 'plain');
            for (let far = 0; far < 11; far++) for (let j = -Math.floor(far * .3); j <= far * .3; j++) for (const side of [-1, 1]) b.dot(side * (4 + far), j - 27, '#fff0a0', .2 - far * .02);
        },
    ],
    graham: b => {
        for (let q = 0; q < 3; q++) b.box(-14 + q, -2 - q * 2, 28 - q * 2, 2, '#e9e4d6');
        for (let i = 0; i < 5; i++) b.drum(-10 + i * 5, -6, 1.4, 12, '#f7f3e8', 'plain');
        for (let i = 0; i < 4; i++) b.box(-8 + i * 5, -16, 2, 10, '#3a3f5c');
        b.box(-13, -20, 26, 3, '#e9e4d6'); b.box(-13, -18, 26, 1, 'gold'); b.roof(-14, -28, 28, 8, '#4a68b0');
        b.polygon([[-7, -21], [0, -25], [7, -21]], '#f7f3e8', .1); b.disc(0, -23, 1.3, 1.3, 'gold');
    },
    profit: b => {
        b.box(-12, -14, 2, 14, 'wood'); b.box(11, -14, 2, 14, 'wood'); b.box(-10, -13, 21, 8, '#4a2f20');
        for (let i = 0; i < 29; i++) {
            const c = Math.floor(i / 4) % 2;
            for (let j = 0; j < 9; j++) b.dot(-14 + i, -22 + j - (i > 3 && i < 25 ? 1 : 0), c ? '#d8402f' : '#fbf7ee', .12 - j * .05);
            b.dot(-14 + i, -13, c ? '#d8402f' : '#fbf7ee', -.3);
        }
        b.box(-12, -6, 25, 6, '#b57a42');
        for (let i = 0; i < 25; i += 4) b.box(-12 + i, -6, 1, 6, '#7a4a22');
        b.pile(-7, -10, 8, 4, 'gold'); b.disc(1, -8, 2, 2, '#e0452f'); b.disc(4, -8, 2, 2, '#e0452f'); b.disc(9, -8, 2.4, 2, '#58b03f');
        b.disc(-14, -3, 2.6, 3, '#a5621f'); b.dot(-8, -10, 'white');
    },
    cash: b => {
        b.drum(0, 0, 10, 8, '#c9cbd2');
        for (let y = -2; y <= 2; y++)
            for (let x = -9; x <= 9; x++) if ((x / 9.4) ** 2 + (y / 2.5) ** 2 < 1) b.dot(x, -8 + y, y < -1 ? '#1d4f86' : '#4fb4ff', (x + y * 3) % 7 === 0 ? .5 : 0);
        b.box(-10, -22, 2, 15, '#a86d3a'); b.box(8, -22, 2, 15, '#a86d3a'); b.box(-8, -20, 16, 2, '#7a4a22'); b.line(0, -18, 0, -13, 1, '#e8d8a8');
        b.box(-3, -13, 6, 4, '#b57a42'); b.box(-3, -12, 6, 1, '#5d6472'); b.cone(0, -22, 13, 9, '#2f8f7a'); b.coin(-11, -1); b.coin(12, -1);
    },
    tax: b => {
        b.house(-14, 0, 20, 12, 7, 8, '#e8dcc0', '#7a3f8f'); b.box(-9, -31, 10, 16, '#f1e8d2', true); b.cone(-4, -31, 7, 6, '#7a3f8f');
        b.disc(-4, -24, 3.4, 3.4, 'white'); b.dot(-4, -24, 'ink'); b.dot(-4, -25, 'ink'); b.dot(-4, -26, 'ink'); b.dot(-3, -24, 'ink');
        b.arch(-4, 0, 6, 8, '#4a2a16'); b.litWindow(-12, -8, 2, 4); b.litWindow(2, -8, 2, 4); b.litWindow(9, -10, 2, 3);
    },
    clean: b => {
        b.drum(0, 0, 6, 15, '#b9bcc6'); b.box(-9, -24, 18, 8, '#a86d3a');
        for (let i = 0; i < 18; i += 3) b.box(-9 + i, -24, 1, 8, '#6b4022');
        b.box(-9, -17, 18, 1, '#6b4022'); b.box(-9, -24, 18, 1, '#6b4022'); b.litWindow(-5, -22, 3, 3); b.litWindow(3, -22, 3, 3);
        b.cone(0, -24, 11, 9, '#3f8f4f'); b.arch(0, 0, 4, 7, '#4a2a16'); b.dot(8, -14, 'gold'); b.dot(8, -13, '#ffe066');
    },
    outlier: b => {
        b.drum(0, 0, 10, 10, '#e8dcc0'); b.disc(0, -12, 10, 10, '#4f86c6', 1.2); b.drum(0, 0, 10, 10, '#e8dcc0'); b.box(-10, -11, 21, 2, 'gold');
        b.polygon([[-2, -22], [3, -22], [5, -12], [0, -12]], '#1c2440', 0); b.line(2, -15, 11, -25, 4, '#d8a12a');
        b.line(10, -24, 12, -26, 4, '#8a5a10'); b.dot(13, -27, '#8fe0ff'); b.arch(0, 0, 4, 7, '#4a2a16'); b.litWindow(-7, -6, 2, 3);
        b.litWindow(6, -6, 2, 3);
    },
    preferred: b => {
        const stripe = (across: number): Paint => Math.floor((Math.asin(across) + 1.6) * 2.7) % 2 ? '#8a3fa8' : '#fbf5ea';
        b.turned(0, -12, 11, j => 11 + j * .25, stripe, [.1, .1, -.05, -.28], () => 1.6);
        b.turned(0, -24, 14, j => j < 4 ? j * .9 : j * 1.05 - .15, stripe, [.18, .18, 0, -.28], j => 1.5 * j / 13);
        for (let x = -13; x < 14; x += 2) b.dot(x, -10 + Math.round(Math.sqrt(1 - (x / 13.5) ** 2) * 1.6), 'gold');
        b.polygon([[-4, 1], [0, -9], [4, 1]], '#2a1830', 0); b.flag(0, -25, 'gold', 7);
    },
    holding: b => {
        b.house(1, -6, 9, 12, 5, 6, '#e8dcc0', '#2f7a86'); b.house(-13, 0, 10, 8, 5, 6, '#f3ead6', '#c4552f', 'frame');
        b.house(2, 0, 9, 7, 4, 5, '#f3ead6', '#c4552f', 'frame'); b.arch(-8, 0, 3, 5, '#4a2a16'); b.arch(6, 0, 3, 5, '#4a2a16');
        b.litWindow(4, -16, 2, 3); b.box(-3, -1, 5, 1, '#d8c08a'); b.bush(-1, 1);
    },
    adr: b => {
        for (let x = -15; x < 16; x++) for (let j = 0; j < 3; j++) b.dot(x, -2 + j, '#3f9fe8', (x + j * 2) % 5 === 0 ? .55 : -.05 * j);
        b.polygon([[-14, -10], [-9, -8], [9, -8], [15, -13], [11, -2], [-10, -2]], '#a5621f', .45);
        b.line(-13, -9, 13, -9, 1, 'gold'); b.box(9, -15, 5, 4, '#8a4a1c');
        b.line(-4, -29, -4, -9, 1, '#5a3a20'); b.line(5, -26, 5, -9, 1, '#5a3a20');
        for (const [mast, top, half, height] of [[-4, -27, 6, 7], [-4, -19, 7, 8], [5, -24, 5, 6], [5, -17, 5, 6]]) for (let j = 0; j < height; j++) {
            const reach = half - Math.abs(j - height / 2) * .35;
            for (let i = -reach; i < reach; i++) b.dot(mast + i, top + j, '#fbf7ee', .05 - i * .03 - (j === height - 1 ? .2 : 0));
        }
        b.flag(-4, -28, '#3558c9', 5);
        for (let x = -8; x < 8; x += 4) b.dot(x, -5, 'ink');
    },
    china: [
        b => { pagodaFloor(b, 0, 8, 8); pagodaFloor(b, -10, 6, 6); pagodaTop(b, -19); },
        b => { pagodaFloor(b, 0, 9, 8); pagodaFloor(b, -10, 7, 7); pagodaFloor(b, -19, 5, 6); pagodaTop(b, -28); },
    ],
    'key.contrarian': b => {
        for (let up = 0; up < 24; up++) for (let i = -6; i <= 6; i++) {
            const step = up % 6, across = i / 6.5;
            b.dot(i - 3 + up * .3, -1 - up, step === 0 ? '#a89a80' : step < 4 && (i + 7) % 3 === 1 ? '#4a4458' : '#f4eddc', across < -.6 ? 0 : across < -.1 ? .2 : across < .4 ? 0 : -.28);
        }
        b.box(0, -27, 9, 3, '#f4eddc'); b.box(-11, -1, 18, 2, '#a89a80'); b.flag(5, -28, '#59c36a', 4);
    },
    'key.deepValue': b => {
        b.disc(0, -12, 13, 11.4, '#8d8890'); b.disc(-5, -14, 3, 3.4, 'ink', 0); b.disc(5, -14, 3, 3.4, 'ink', 0); b.dot(-5, -14, '#ff5a14');
        b.dot(5, -14, '#ff5a14'); b.polygon([[-2, -8], [0, -11], [2, -8]], 'ink', 0); b.box(-8, -6, 17, 7, 'ink');
        for (let i = -7; i < 8; i += 3) b.box(i, -6, 2, 2, '#e2dfe4');
        b.pile(0, -4, 15, 4, 'gold'); b.dot(-2, -3, 'white'); b.gem(5, -2, 1, '#46b8ff'); b.gem(-5, -1, 1, '#e0302b');
    },
    'key.quality': b => {
        b.box(-14, -11, 28, 11, '#fbf5ea');
        for (const x of [-13, -8, 6, 11]) b.box(x, -11, 2, 11, 'gold');
        b.disc(0, -17, 8, 8, 'gold', 1.3); b.box(-9, -13, 18, 3, '#fbf5ea'); b.box(-9, -13, 18, 1, 'gold');
        for (const x of [-11, 11]) {
            b.drum(x, -10, 2.4, 8, '#fbf5ea', 'plain'); b.disc(x, -20, 3, 3, 'gold', 1.2); b.dot(x, -24, 'gold');
        }
        b.line(0, -29, 0, -26, 1, 'gold'); b.gem(0, -29, 1, '#e0302b'); b.arch(0, 0, 6, 9, '#7a1f3a'); b.dot(-1, -4, 'gold');
    },
    'key.smallCap': b => {
        b.drum(0, 0, 6, 11, '#f7ecd2', 'plain', 1);
        b.turned(0, -21, 11, j => Math.sqrt(1 - ((10 - j) / 10.6) ** 2) * 13, () => '#e0402f', [.05, .24, 0, -.28], j => .14 * j);
        for (const [x, y, radius] of [[-6, -15, 2], [1, -18, 2], [7, -14, 1.6], [-1, -12, 1.2]]) b.disc(x, y, radius, radius * .8, 'white', .3);
        b.arch(0, 0, 4, 6, '#4a2a16'); b.litWindow(3, -7, 2, 2); b.bush(-9, 0); b.bush(10, 0); b.disc(12, -3, 2, 1.4, '#e0402f');
    },
};

export const landFamily = (id: LandId) => id.split('.')[0] as LandFamily;
const buildingKind = (id: LandId) => (landFamily(id) === 'key' ? id : landFamily(id)) as BuildingKind;
const topLevels = new Map<ConditionId, number>();
for (const { condition, level } of STAR_NODES) topLevels.set(condition, Math.max(level, topLevels.get(condition) ?? 0));

export function buildingStage(id: StarNodeId) {
    const { condition, level } = starNode(id), top = topLevels.get(condition)!;
    return Math.floor((level - 1) / top * Math.min(GROWTH_STAGES, top));
}

const sprites = new Map<string, Sprite>();
export function buildingSprite(id: LandId): Sprite {
    const kind = buildingKind(id), stage = id === 'root' || landFamily(id) === 'key' ? 0 : buildingStage(id as StarNodeId), key = `${kind}:${stage}`;
    const known = sprites.get(key);
    if (known) return known;
    const b = buildingBrush(), drawing = BUILDINGS[kind];
    if (typeof drawing === 'function') drawing(b, stage);
    else drawing[stage](b, stage);
    const sprite = b.done(id === 'root' ? 1 : LAND_BUILDING_SIZE);
    sprites.set(key, sprite);
    return sprite;
}
