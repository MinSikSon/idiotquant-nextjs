import { addHex, bakeContinent } from './continent';
import type { LandId } from './grid';
import { canvasOf, shrink, type MapArt } from './mapArt';
import { HEX_RADIUS, HEX_WIDTH, landMiddle, type GrowthStage } from './realm';
import { HERO_SKILLS, type HeroSkillId } from './skills';
import type { WorldLands } from './worldRules';
import type { LandStack } from './worldView';

type Plate = { canvas: HTMLCanvasElement; left: number; top: number };
export type Plates = Record<HeroSkillId, Plate>;

const TONES: Record<HeroSkillId, string> = { pbr: '#c94f4a', per: '#8fa0b5', ncav: '#45b3c9', roe: '#eab23c', mktcap: '#a9683e', liquid: '#5f7fd6', w52: '#c58bd0', clean: '#67ad62' };
const SEAM = '#2a1a20';
const RIM = '#fff0c8';
const MARK = '#fff6e0';
const GLOW = 'rgb(255 190 90 / .4)';
const MARKS = [[.12, .52], [.3, .72]] as const;
const MARK_SPAN = .14;
const SLIPS = [0, 1, 0, -1] as const;
const SLOPE = 1 / Math.sqrt(3);
const PLATE_RIM = 4;
const STAGES = [90, 250] as const;

export const buildingStage = (count: number) => STAGES.filter(least => count >= least).length as GrowthStage;

export function bakePlates(art: MapArt, lands: WorldLands): Plates {
    return Object.fromEntries(HERO_SKILLS.map(({ id }) => {
        const land: LandId = `${id}.1`, { canvas: whole, box } = bakeContinent(art, [land], () => buildingStage(lands[id]));
        const middle = landMiddle(land), x = middle.x - box.left, y = middle.y - box.top, [canvas, brush] = canvasOf(whole.width, whole.height), top = new Path2D();
        top.rect(0, 0, whole.width, y);
        addHex(top, { x, y }, HEX_RADIUS + PLATE_RIM);
        brush.clip(top);
        brush.drawImage(whole, 0, 0);
        return [id, { canvas, left: -x, top: -y }];
    })) as Plates;
}

function drawChip(brush: CanvasRenderingContext2D, x: number, foot: number, width: number, thick: number, tone: string, marks: readonly number[]) {
    const radius = width * SLOPE, half = width / 2;
    for (let up = 0; up < thick; up++) {
        const y = foot - up, face = new Path2D(), isRim = up === thick - 1 && thick > 2;
        addHex(face, { x, y }, radius);
        brush.fillStyle = up === 0 ? SEAM : isRim ? RIM : tone;
        brush.fill(face);
        if (up === 0 || isRim) continue;
        brush.fillStyle = MARK;
        for (const side of [-1, 1]) for (const mark of marks) {
            const from = mark * half, to = from + MARK_SPAN * half, edge = (out: number) => y + radius - out * SLOPE;
            brush.beginPath();
            brush.moveTo(x + side * from, edge(from) - 1.2);
            brush.lineTo(x + side * to, edge(to) - 1.2);
            brush.lineTo(x + side * to, edge(to));
            brush.lineTo(x + side * from, edge(from));
            brush.fill();
        }
    }
}

export function paintPiles(brush: CanvasRenderingContext2D, plates: Plates, { piles, width: wide, thick: tall }: LandStack, pixel: number) {
    const width = wide / pixel, thick = tall / pixel, scale = width / HEX_WIDTH;
    brush.clearRect(0, 0, brush.canvas.width, brush.canvas.height);
    for (const { id, x: left, y: foot, chips } of piles) {
        const x = Math.round(left / pixel), y = Math.round(foot / pixel), { canvas, left: plateLeft, top } = plates[id], base = new Path2D();
        addHex(base, { x, y }, width * SLOPE);
        brush.save();
        brush.shadowColor = GLOW;
        brush.shadowBlur = 14;
        brush.fillStyle = TONES[id];
        brush.fill(base);
        brush.restore();
        for (let chip = 0; chip < chips; chip++) drawChip(brush, x + SLIPS[chip % SLIPS.length] * width / 70, y - chip * thick, width, thick, TONES[id], MARKS[chip % MARKS.length]);
        const wider = canvas.width * scale, taller = canvas.height * scale;
        brush.drawImage(shrink(canvas, wider, taller), x + plateLeft * scale, y - chips * thick + top * scale, wider, taller);
    }
}
