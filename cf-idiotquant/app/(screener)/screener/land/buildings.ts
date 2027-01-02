import type { ConditionId } from '../build';
import { STAR_NODES, starNode, type StarNodeId } from '../starBuild';
import { buildingBrush, type BuildingBrush, type Material } from './buildingBrush';
import type { KeystoneLand, LandId } from './grid';
import type { Sprite } from './pixels';

type Drawing = (b: BuildingBrush) => void;
type BuildingKind = ConditionId | 'root' | KeystoneLand;
export type LandFamily = ConditionId | 'root' | 'key';

const GROWTH_STAGES = 3;

function lighthouse(b: BuildingBrush, height: number, radius: number) {
    b.ball(-radius - 2, -1, 2.5, 2, 'stone');
    b.ball(radius + 2, -1, 2.5, 2, 'stone');
    b.drum(0, 0, radius, height, 'white', 'plain', 1.6, 1.5, j => (Math.floor(j / 4) % 2 ? 'red' : 'white'));
    b.box(-radius, -height - 2, radius * 2 + 1, 2, 'stone', 2);
    b.box(-2, -height - 7, 5, 5, 'fire', 3);
    b.dots([[0, -height - 6], [0, -height - 5], [0, -height - 4]], 'fire', 4);
    b.cone(0, -height - 6, 4, 5, 'red');
    b.dots([[0, -height - 13]], 'gold', 3, true);
    b.door(0, 0, 3, 6, 'dark', 'stone');
}

function windmill(b: BuildingBrush, stage: number, height: number, radius: number, walls: Material, surface: 'plank' | 'stone') {
    b.drum(0, 0, radius, height, walls, surface, -1.5);
    b.cone(0, -height + 2, radius, [6, 8, 9][stage], 'teal');
    b.door(0, 0, 3, stage ? 6 : 5, 'red', 'dark');
    if (stage === 2) b.box(-radius - 2, -8, radius * 2 + 5, 1, 'wood', 3);
    const hub = -height + 1, start = [4, 5, 6][stage], reach = [10, 13, 15][stage], width = [2, 2, 3][stage];
    for (const [dx, dy] of [[0.71, 0.71], [-0.71, 0.71], [-0.71, -0.71], [0.71, -0.71]]) {
        b.shape(() => {
            for (let along = start; along <= reach; along += 0.4) for (let across = 0; across <= width; across += 0.4) {
                b.dot(dx * along - dy * across, hub + dy * along + dx * across, 'white', along > reach - 0.8 ? 4 : Math.round(along) % 4 === 0 ? 2 : 3);
            }
        });
        b.line(dx, hub + dy, dx * reach, hub + dy * reach, 'dark', 2, false);
    }
    b.ball(0, hub, 1.2, 1.2, 'gold');
}

function pagodaFloor(b: BuildingBrush, base: number, half: number, height: number) {
    b.wall(-half + 1, half * 2 - 1, height, 'red', 'board', base);
    if (base === 0) b.door(0, 0, 3, 5, 'dark', 'gold');
    else b.box(-1, base - height + 2, 3, 2, 'gold', 3);
    b.shape(() => {
        for (let j = 0; j < 4; j++) {
            const reach = half + j;
            for (let i = -reach; i <= reach; i++)
                b.dot(i, base - height - 3 + j - (Math.abs(i) > half ? 1 : 0), 'teal', j === 0 ? 4 : j === 3 ? 1 : (i + 40) % 3 === 0 ? 1 : i < 0 ? 3 : 2);
        }
    });
    b.dots([[-half - 4, base - height - 2], [half + 4, base - height - 2]], 'gold', 3);
}

function mound(b: BuildingBrush, rx: number, ry: number, x: number) {
    b.ball(x, -1, rx, ry, 'earth', 0);
    b.dots([[x - rx + 4, -ry + 3], [x + rx - 6, -ry + 4], [x + rx - 4, -3], [x - rx + 2, -4]], 'earth', 4);
}

function glassWall(b: BuildingBrush, left: number, base: number, width: number, height: number) {
    b.shape(() => {
        for (let i = 0; i < width; i++) for (let j = 0; j < height; j++) {
            const frame = i % 4 === 0 || j === 0 || j === height - 1 || j === height >> 1;
            b.dot(left + i, base - 1 - j, frame ? 'cream' : 'teal', frame ? (i === width - 1 ? 1 : 3) : (i + j) % 7 < 2 ? 4 : 3);
        }
    });
}

function glassRoof(b: BuildingBrush, base: number, half: number, height: number) {
    b.shape(() => {
        for (let j = 0; j < height; j++) {
            const reach = Math.round(half - ((height - 1 - j) * half * 0.55) / height);
            for (let i = -reach; i <= reach; i++) {
                const frame = Math.abs(i) === reach || j === 0 || j === height - 1 || Math.round((i * half) / reach) % 4 === 0;
                b.dot(i, base - height + j, frame ? 'cream' : 'teal', frame ? (i > 0 ? 2 : 4) : (i - j + 60) % 8 < 2 ? 4 : i < 0 ? 3 : 2);
            }
        }
    });
}

const BUILDINGS: Record<BuildingKind, Drawing | readonly Drawing[]> = {
    root: b => {
        for (const x of [-14, 14]) {
            b.drum(x, -8, 5, 26, 'white', 'stone');
            b.cone(x, -32, 7, 14, 'blue');
            b.window(x + (x < 0 ? -3 : 1), -26, 2, 3, 'wood');
        }
        for (const x of [-7, 7]) {
            b.drum(x, -8, 4, 32, 'white', 'stone');
            b.cone(x, -37, 6, 12, 'blue');
            b.flag(x, -47, 'red', 4);
        }
        b.wall(-9, 19, 27, 'white', 'stone', -6);
        b.gable(0, -25, 11, 0.7, 9, 'blue');
        b.window(-2, -25, 5, 5, 'gold', 'night');
        b.wall(-25, 51, 14, 'white', 'stone');
        for (let x = -24; x < 24; x += 5) b.box(x, -17, 3, 3, 'white', 3);
        for (const x of [-25, 25]) {
            b.drum(x, 0, 4, 19, 'white', 'stone');
            b.cone(x, -17, 5, 10, 'blue');
        }
        for (const x of [-9, 9]) {
            b.drum(x, 0, 3, 15, 'white', 'stone');
            b.cone(x, -13, 5, 7, 'blue');
        }
        b.door(0, 0, 8, 11, 'dark', 'gold');
        b.window(-18, -9, 3, 4, 'wood');
        b.window(16, -9, 3, 4, 'wood');
    },
    pbr: [
        b => {
            b.chimney(5, -20, 3, 8);
            b.house(0, 17, 6, 0.8, 8, 'blue', 'sand', 'stone');
            b.furnace(-3, 0, 5, 6);
            b.box(4, -3, 5, 1, 'stone', 3);
            b.box(5, -2, 3, 2, 'stone', 1);
        },
        b => {
            b.chimney(6, -26, 4, 12);
            b.smoke(8, -27);
            b.house(0, 21, 7, 0.85, 9, 'blue', 'sand', 'stone');
            b.furnace(-5, 0, 6, 7);
            b.door(5, 0, 4, 6, 'dark', 'stone');
            b.window(-1, -15, 3, 2, 'stone');
        },
        b => {
            b.chimney(-11, -27, 4, 14);
            b.smoke(-9, -28);
            b.chimney(8, -29, 4, 16);
            b.house(0, 25, 9, 0.8, 10, 'blue', 'sand', 'stone');
            b.furnace(-5, 0, 8, 8);
            b.door(7, 0, 4, 7, 'dark', 'stone');
            b.window(-1, -17, 3, 3, 'stone', 'fire');
            b.box(-11, -2, 3, 2, 'gold', 2);
        },
    ],
    per: [
        b => {
            b.house(-1, 17, 6, 0.8, 8, 'orange', 'wood', 'plank');
            b.door(-1, 0, 4, 6, 'red');
            b.ball(9, -2, 2, 2, 'wood');
            b.dots([[9, -2]], 'wood', 1);
        },
        b => {
            b.chimney(5, -26, 3, 11);
            b.house(-2, 21, 7, 0.85, 9, 'orange', 'wood', 'plank', { posts: 'dark' });
            b.door(-2, 0, 4, 6, 'red');
            b.window(-10, -7, 2, 3);
            b.window(5, -7, 2, 3);
            b.window(-3, -15, 3, 2);
            b.ball(11, -2, 2, 2, 'wood');
            b.dots([[11, -2]], 'wood', 1);
        },
        b => {
            b.chimney(-10, -29, 4, 14);
            b.smoke(-8, -30);
            b.house(-3, 23, 9, 0.85, 10, 'orange', 'wood', 'plank', { posts: 'dark' });
            b.door(-8, 0, 4, 7, 'red');
            b.window(-3, -8, 3, 3);
            b.window(-5, -18, 4, 3);
            b.ball(8, -7, 6.5, 6.5, 'dark');
            b.ball(8, -7, 4, 4, 'night');
            for (const [dx, dy] of [[1, 0], [0, 1], [0.7, 0.7], [0.7, -0.7]]) b.line(8 - dx * 6, -7 - dy * 6, 8 + dx * 6, -7 + dy * 6, 'wood', 3, false);
            b.dots([[8, -7]], 'gold', 3);
            b.shape(() => {
                for (let i = 2; i < 16; i++) b.dot(i, -1, 'water', i % 3 ? 2 : 4);
            });
        },
    ],
    ncav: [
        b => {
            glassWall(b, -8, 0, 17, 7);
            glassRoof(b, -6, 10, 6);
            b.door(0, 0, 3, 5, 'green', 'cream');
        },
        b => {
            b.wall(-11, 23, 3, 'stone', 'stone');
            glassWall(b, -10, -3, 21, 8);
            glassRoof(b, -10, 13, 9);
            b.door(0, 0, 4, 7, 'green', 'cream');
            b.bush(-9, 0);
            b.bush(9, 0);
        },
        b => {
            b.wall(-14, 29, 3, 'stone', 'stone');
            glassWall(b, -14, -3, 29, 8);
            glassRoof(b, -10, 16, 7);
            glassWall(b, -6, -16, 13, 6);
            glassRoof(b, -21, 9, 8);
            b.ball(0, -30, 1.4, 1.4, 'gold');
            b.door(0, 0, 5, 8, 'green', 'gold');
            b.bush(-11, 0);
            b.bush(11, 0);
            b.ball(-11, -4, 1, 1, 'red');
            b.ball(11, -4, 1, 1, 'pink');
        },
    ],
    roe: [
        b => {
            mound(b, 11, 10, -1);
            b.hole(-3, 0, 7, 7, 'wood');
            b.pile(8, 0, 9, 5);
        },
        b => {
            b.line(-8, -10, -2, -28, 'wood', 3);
            b.line(6, -10, 0, -28, 'wood', 2);
            b.line(-5, -19, 3, -19, 'wood', 3);
            b.ball(-1, -28, 2.4, 2.4, 'stone');
            mound(b, 13, 13, -1);
            b.hole(-3, 0, 8, 8, 'wood');
            b.pile(9, -5, 9, 5);
            b.polygon([[4, -5], [15, -5], [13, -1], [6, -1]], 'stone', 2);
            b.ball(7, 0, 1, 1, 'dark');
            b.ball(12, 0, 1, 1, 'dark');
        },
        b => {
            b.flag(0, -29, 'red', 5);
            b.wall(-13, 27, 11, 'gold', 'stone');
            b.wall(-8, 17, 9, 'gold', 'stone', -11);
            b.gable(0, -18, 11, 0.6, 7, 'blue');
            b.hip(-15, 8, -15, 5, 'blue', 2);
            b.hip(8, 8, -15, 5, 'blue', 2);
            b.door(0, 0, 6, 9, 'red', 'cream');
            b.window(-10, -7, 2, 3, 'cream');
            b.window(9, -7, 2, 3, 'cream');
            b.ball(0, -16, 2, 2, 'gold');
        },
    ],
    mktcap: [
        b => {
            b.drum(0, 0, 6, 13, 'sand', 'stone');
            for (const x of [-6, -1, 4]) b.box(x, -17, 3, 3, 'sand', 3);
            b.box(-7, -14, 15, 2, 'sand', 3);
            b.door(0, 0, 3, 6, 'dark', 'stone');
        },
        b => {
            b.drum(0, 0, 6, 20, 'sand', 'stone');
            b.box(-8, -22, 17, 4, 'sand', 2);
            b.cone(0, -20, 9, 13, 'blue');
            b.door(0, 0, 4, 7, 'red', 'stone');
            b.window(-1, -14, 2, 3, 'wood');
            b.flag(0, -32, 'red', 4);
        },
        b => {
            b.drum(0, 0, 5, 24, 'sand', 'stone');
            b.cone(0, -22, 7, 10, 'blue');
            b.window(-1, -20, 2, 3, 'wood');
            b.drum(-10, 0, 4, 17, 'sand', 'stone');
            b.drum(10, 0, 4, 17, 'sand', 'stone');
            b.cone(-10, -15, 5, 9, 'blue');
            b.cone(10, -15, 5, 9, 'blue');
            b.wall(-7, 15, 11, 'sand', 'stone');
            for (const x of [-7, -3, 1, 5]) b.box(x, -14, 2, 3, 'sand', 3);
            b.door(0, 0, 5, 8, 'red', 'stone');
            b.window(-11, -11, 1, 3, 'wood');
            b.window(10, -11, 1, 3, 'wood');
            b.flag(0, -31, 'red', 3);
        },
    ],
    liquid: [
        b => windmill(b, 0, 11, 4, 'wood', 'plank'),
        b => windmill(b, 1, 17, 5, 'cream', 'stone'),
        b => {
            windmill(b, 2, 21, 6, 'cream', 'stone');
            b.pile(-9, 0, 6, 4);
            b.bush(10, 0);
        },
    ],
    w52: [
        b => {
            b.ball(-6, -2, 4, 3, 'stone');
            b.ball(7, -2, 4, 3, 'stone');
            b.drum(0, 0, 5, 9, 'white', 'stone');
            b.box(-6, -11, 13, 2, 'stone', 2);
            b.polygon([[-4, -12], [-3, -16], [-1, -15], [0, -21], [2, -16], [4, -17], [4, -12]], 'fire', (x, y) => (y > -15 && Math.abs(x) < 3 ? 4 : y > -18 ? 3 : 2));
        },
        b => lighthouse(b, 15, 5),
        b => {
            b.house(8, 11, 5, 0.8, 6, 'red', 'wood', 'plank');
            b.window(8, -6, 2, 2);
            lighthouse(b, 21, 6);
        },
    ],
    graham: b => {
        b.wall(-11, 23, 13, 'cream', 'plain');
        for (const x of [-11, -5, 3, 9])
            b.shape(() => {
                for (let j = 0; j < 13; j++) for (let i = 0; i < 3; i++) b.dot(x + i, -1 - j, 'white', i === 0 ? 4 : i === 1 ? 3 : 1);
            });
        b.box(-13, -2, 27, 2, 'white', 2);
        b.door(0, -2, 4, 8, 'blue', 'gold');
        b.gable(0, -12, 14, 0.55, 8, 'blue');
        b.ball(0, -14, 1.6, 1.6, 'gold');
    },
    profit: b => {
        b.box(-11, -14, 2, 14, 'wood', 2);
        b.box(10, -14, 2, 14, 'wood', 2);
        b.box(-9, -12, 19, 8, 'dark', 1, false);
        b.pile(-6, -6, 7, 4);
        b.ball(1, -8, 1.8, 1.8, 'red');
        b.ball(5, -8, 1.8, 1.8, 'orange');
        b.ball(8, -8, 1.5, 1.5, 'leaf');
        b.wall(-12, 25, 6, 'wood', 'board');
        b.box(-13, -7, 27, 1, 'wood', 3);
        b.shape(() => {
            for (let i = -14; i <= 14; i++) {
                const stripe = Math.floor((i + 14) / 4) % 2 ? 'white' : 'red', column = (i + 14) % 4, length = column === 0 || column === 3 ? 10 : 11;
                for (let j = 0; j < length; j++) if (Math.abs(i) <= 11 + j * 0.45) b.dot(i, -23 + j, stripe, j < 2 ? 4 : j > 7 ? 2 : 3);
            }
        });
    },
    cash: b => {
        b.drum(0, 0, 9, 8, 'stone', 'stone', 0, 2);
        b.shape(() => {
            for (let y = -2; y <= 1; y++)
                for (let x = -7; x <= 7; x++) if ((x / 7.6) ** 2 + (y / 2.2) ** 2 < 1) b.dot(x, -9 + y, 'water', (x + y * 3 + 30) % 7 === 0 ? 4 : y < -1 ? 1 : 2);
        });
        b.box(-9, -20, 2, 13, 'wood', 2);
        b.box(8, -20, 2, 13, 'wood', 2);
        b.box(-7, -18, 15, 2, 'dark', 2);
        b.line(0, -16, 0, -13, 'cream', 3, false);
        b.box(-2, -13, 5, 4, 'wood', 2);
        b.gable(0, -18, 12, 0.6, 7, 'teal');
    },
    tax: b => {
        b.house(0, 27, 9, 0.4, 9, 'purple', 'cream', 'plank');
        b.wall(-5, 11, 24, 'cream', 'plain');
        b.cone(0, -22, 7, 9, 'purple');
        b.ball(0, -17, 3.6, 3.6, 'gold');
        b.ball(0, -17, 2.4, 2.4, 'white');
        b.dots([[0, -17], [0, -18], [0, -19], [1, -17]], 'night', 0);
        b.door(0, 0, 5, 8, 'purple');
        b.window(-11, -7, 3, 3);
        b.window(9, -7, 3, 3);
    },
    clean: b => {
        b.drum(0, 0, 5, 14, 'stone', 'stone');
        b.wall(-8, 17, 9, 'wood', 'board', -14);
        b.box(-9, -15, 19, 1, 'wood', 3);
        b.window(-5, -21, 3, 3);
        b.window(3, -21, 3, 3);
        b.cone(0, -21, 11, 11, 'green');
        b.door(0, 0, 4, 7, 'green', 'stone');
        b.ball(8, -11, 1.4, 1.8, 'fire');
    },
    outlier: b => {
        b.ball(0, -12, 10, 10, 'blue', -10);
        b.drum(0, 0, 10, 10, 'cream', 'stone');
        b.box(-11, -12, 23, 2, 'gold', 2);
        b.polygon([[-2, -22], [4, -22], [5, -12], [-1, -12]], 'night', 1);
        b.shape(() => {
            for (let along = 0; along < 12; along++) for (const side of [-1, 0, 1]) {
                b.dot(2 + along * 0.75 + side * 0.7, -15 - along * 0.85 + side * 0.7, 'gold', side < 0 ? 4 : side > 0 ? 1 : 3);
            }
        });
        b.ball(11, -26, 1.6, 1.6, 'ice');
        b.door(0, 0, 4, 7, 'blue');
        b.window(-7, -6, 2, 3);
        b.window(6, -6, 2, 3);
    },
    preferred: b => {
        const stripe = (across: number) => (Math.floor((Math.asin(across) + 1.6) * 2.6) % 2 ? 'purple' : 'white');
        b.drum(0, 0, 11, 10, 'purple', 'plain', 0, 1.5, (_, across) => stripe(across));
        b.cone(0, -7, 14, 15, 'purple', stripe);
        b.shape(() => {
            for (let i = -13; i <= 13; i += 3) b.dot(i, -7 + Math.round(Math.sqrt(1 - (i / 14) ** 2) * 1.5), 'gold', 3);
        });
        b.polygon([[-4, 0], [0, -8], [4, 0]], 'night', 0);
        b.flag(0, -23, 'gold', 5);
    },
    holding: b => {
        b.house(1, 17, 14, 0.8, 7, 'teal', 'cream', 'plank');
        b.window(0, -17, 3, 3);
        b.house(-8, 13, 5, 0.8, 6, 'red', 'wood', 'plank', { over: 1 });
        b.house(8, 13, 5, 0.8, 6, 'orange', 'wood', 'plank', { over: 1 });
        b.door(-8, 0, 3, 5, 'red');
        b.door(8, 0, 3, 5, 'green');
    },
    adr: b => {
        b.line(-4, -8, -4, -29, 'dark', 2);
        b.line(6, -8, 6, -25, 'dark', 2);
        const sail = (x: number, y: number, width: number, height: number) =>
            b.shape(() => {
                for (let j = 0; j < height; j++) {
                    const half = width - Math.abs(j - height * 0.6) * 0.35;
                    for (let i = -half; i < half; i++) b.dot(x + i, y + j, 'cream', j === height - 1 ? 1 : i < 0 ? 4 : 3);
                }
            });
        sail(-4, -28, 5, 8);
        sail(-4, -19, 6, 8);
        sail(6, -24, 4, 7);
        sail(6, -16, 5, 6);
        b.polygon([[-15, -11], [-10, -8], [9, -8], [15, -12], [11, 0], [-10, 0]], 'wood', (x, y) => (y % 3 === 0 ? 1 : y < -7 ? 4 : 2));
        b.shape(() => {
            for (let i = -14; i < 15; i++) for (let j = 0; j < 2; j++) b.dot(i, -2 + j, 'water', (i + j * 2 + 30) % 5 === 0 ? 4 : 2);
        });
        b.flag(-4, -28, 'red', 4);
    },
    china: [
        b => {
            pagodaFloor(b, 0, 8, 7);
            pagodaFloor(b, -10, 6, 5);
            b.cone(0, -17, 4, 4, 'teal');
            b.dots([[0, -23], [0, -24]], 'gold', 3, true);
        },
        b => {
            pagodaFloor(b, 0, 9, 7);
            pagodaFloor(b, -10, 7, 6);
            pagodaFloor(b, -19, 5, 5);
            b.cone(0, -26, 4, 4, 'teal');
            b.dots([[0, -32], [0, -33]], 'gold', 3, true);
        },
    ],
    equity: b => {
        b.box(-13, -2, 27, 2, 'stone', 2);
        b.box(-11, -16, 23, 14, 'night', 2);
        for (const left of [-11, -5, 2, 8]) b.box(left, -16, 4, 14, 'white', 3);
        b.box(-13, -19, 27, 3, 'stone', 3);
        b.polygon([[-13, -19], [0, -27], [13, -19]], 'blue', 3);
        b.ball(0, -21, 1.6, 1.6, 'gold');
    },
    price: [
        b => {
            b.pile(0, 0, 18, 9);
            b.flag(0, -8, 'red', 7);
        },
        b => {
            b.pile(-5, 0, 16, 11);
            b.pile(7, 0, 13, 8);
            b.flag(-4, -10, 'red', 9);
        },
    ],
    ratio: b => {
        b.box(-1, -20, 3, 20, 'stone', 2);
        b.box(-6, -2, 13, 2, 'stone', 1);
        b.box(-13, -21, 27, 2, 'wood', 3);
        for (const [cx, material] of [[-10, 'water'], [11, 'gold']] as const) {
            b.line(cx, -19, cx, -10, 'dark', 3, false);
            b.drum(cx, -5, 5, 4, 'wood', 'plank', 0, 2);
            b.ball(cx, -9, 3.6, 1.6, material);
        }
        b.ball(0, -23, 2, 2, 'gold');
    },
    operating: b => {
        b.wall(-12, 25, 11, 'stone', 'stone');
        b.polygon([[-13, -11], [-13, -18], [-5, -11], [-5, -18], [4, -11], [4, -18], [13, -11]], 'teal', 2);
        b.box(8, -25, 4, 14, 'red', 2);
        b.window(-9, -7);
        b.window(6, -7);
        b.door(0, 0, 5, 7, 'wood');
    },
    revenue: [
        b => {
            b.box(-11, -7, 21, 5, 'wood', 2);
            b.pile(0, -7, 16, 6);
            b.ball(-7, -1, 2.6, 2.6, 'dark');
            b.ball(6, -1, 2.6, 2.6, 'dark');
        },
        b => {
            b.house(0, 23, 9, 0.5, 8, 'orange', 'wood', 'board');
            b.door(0, 0, 7, 7, 'dark');
            b.pile(11, 0, 9, 5);
        },
    ],
    impaired: b => {
        b.box(-12, -2, 25, 2, 'stone', 1);
        b.box(-10, -18, 5, 16, 'bone', 2);
        b.box(-2, -9, 5, 7, 'bone', 2);
        b.box(6, -13, 5, 11, 'bone', 2);
        b.polygon([[-12, -18], [-4, -22], [-3, -18]], 'stone', 3);
        b.box(-6, -3, 6, 2, 'stone', 3);
    },
    'key.contrarian': b => {
        b.box(-9, -2, 17, 2, 'white', 2);
        b.shape(() => {
            for (let up = 0; up < 25; up++) for (let i = -6; i <= 6; i++) {
                const step = up % 6, across = i / 6.5, arch = step > 1 && step < 5 && (i + 7) % 3 === 1;
                b.dot(i - 2 + up * 0.28, -3 - up, 'white', step === 0 ? 1 : arch ? 0 : across < -0.6 ? 3 : across < 0.1 ? 4 : across < 0.55 ? 3 : 2);
            }
        });
        b.box(1, -31, 9, 4, 'white', 3);
        b.flag(5, -32, 'leaf', 4);
    },
    'key.deepValue': b => {
        b.ball(0, -11, 12.5, 11, 'bone');
        b.box(-7, -14, 5, 4, 'night', 0);
        b.box(3, -14, 5, 4, 'night', 0);
        b.dots([[-5, -12], [5, -12]], 'fire', 2);
        b.polygon([[-1, -6], [0, -9], [2, -6]], 'night', 0, false);
        b.box(-7, -5, 15, 5, 'night', 0);
        b.shape(() => {
            for (let i = -6; i < 8; i += 3) for (let k = 0; k < 2; k++) for (let j = 0; j < 2; j++) b.dot(i + k, -5 + j, 'bone', 4);
        }, false);
        b.pile(0, 0, 14, 3);
        b.crystal(5, 0, 3, 4);
    },
    'key.quality': b => {
        b.wall(-14, 29, 11, 'white', 'plain');
        for (const x of [-14, -8, 6, 12]) b.box(x, -11, 3, 11, 'gold', 2);
        b.ball(0, -14, 8.5, 9, 'gold', -10);
        b.box(-10, -13, 21, 2, 'white', 3);
        for (const x of [-12, 12]) {
            b.drum(x, -11, 2, 7, 'white', 'plain', 0, 0);
            b.ball(x, -19, 3, 3, 'gold');
            b.dots([[x, -23]], 'gold', 3, true);
        }
        b.door(0, 0, 6, 8, 'pink', 'gold');
        b.dots([[0, -25], [0, -26]], 'gold', 3, true);
        b.ball(0, -28, 1.2, 1.2, 'red');
    },
    'key.smallCap': b => {
        b.drum(0, 0, 6, 11, 'cream', 'plain', 0, 1);
        b.ball(0, -11, 13, 11, 'red', -8);
        for (const [x, y, r] of [[-7, -13, 2], [1, -18, 2.3], [8, -14, 1.8], [-1, -11, 1.2]])
            b.ball(x, y, r, r * 0.8, 'white');
        b.door(0, 0, 4, 6, 'dark');
        b.window(4, -6, 1, 2);
        b.bush(-9, 0);
        b.bush(10, 0);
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

function drawn(drawing: Drawing | readonly Drawing[], stage: number) {
    const b = buildingBrush();
    (typeof drawing === 'function' ? drawing : drawing[stage])(b);
    return b.done();
}

const sprites = new Map<string, Sprite>();
export function buildingSprite(id: LandId): Sprite {
    const kind = buildingKind(id), stage = id === 'root' || landFamily(id) === 'key' ? 0 : buildingStage(id as StarNodeId), key = `${kind}:${stage}`;
    const known = sprites.get(key);
    if (known) return known;
    const sprite = drawn(BUILDINGS[kind], stage);
    sprites.set(key, sprite);
    return sprite;
}
