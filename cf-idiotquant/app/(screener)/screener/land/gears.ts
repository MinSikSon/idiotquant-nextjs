import type { Picture } from './drawing';
import type { Plus } from './forge';
import { dot, drawGlowing, EPIC, glowing, STAGE, type Glowing, type Moment } from './glow';
import { gearDetail, gearPicture } from './heroes';
import { fill, scatter, type Pixels } from './seasons';
import { gearRank, type HeroSkillId } from './skills';

const PADDING = 4;
const GLOW_WIDTHS = [0, 0, 1, 1, 1, 2, 2, 3, 3, 4];
const RARE_PLUS = 4;
const CENTER = STAGE / 2;
const JEWELS = ['#ff6858', '#58c8ff', '#80e868', '#ffe060', '#e088ff'];
const COIN_WIDTHS = [3, 2, 1, 2];

type Mark = { front: boolean; draw: (pixels: Pixels, time: number, strength: number, color: string) => void };
const times = (count: number, run: (index: number) => void) => { for (let index = 0; index < count; index++) run(index); };

function plate(pixels: Pixels, color: string, x: number, y: number, width: number, height: number, alpha = 1) {
    pixels.globalAlpha = alpha;
    fill(pixels, color, x, y, width, height);
    pixels.globalAlpha = 1;
}

export const GEAR_MARKS: Record<HeroSkillId, Mark> = {
    pbr: { front: true, draw: (pixels, time, strength) => times(strength * 4, flame => {
        const age = (time + flame * 3) % 12;
        plate(pixels, age < 4 ? '#fff0a0' : age < 8 ? '#ff9030' : '#e03818', CENTER + Math.sin(flame * 2.1 + age * .5) * (5 - age * .3), 13 - age, 2, 2, 1 - age / 14);
    }) },
    per: { front: false, draw: (pixels, time, strength) => times(strength, wave => {
        const age = (time + wave * 12) % 24, radius = 5 + age * .75;
        times(60, step => dot(pixels, '#ffffff', CENTER + Math.cos(step / 30 * Math.PI) * radius, CENTER + Math.sin(step / 30 * Math.PI) * radius, (1 - age / 24) * .8));
    }) },
    roe: { front: true, draw: (pixels, time, strength) => times(strength + 1, jewel => {
        const angle = time * .08 + jewel * Math.PI * 2 / (strength + 1), x = Math.round(CENTER + Math.cos(angle) * 14), y = Math.round(13 + Math.sin(angle) * 4);
        fill(pixels, '#1c1008', x - 1, y, 4, 2);
        fill(pixels, '#1c1008', x, y - 1, 2, 4);
        fill(pixels, JEWELS[jewel], x, y, 2, 2);
        dot(pixels, '#ffffff', x, y);
    }) },
    ncav: { front: false, draw: (pixels, time, strength) => {
        const width = 1 + Math.round((Math.sin(time * .35) + 1) * strength * .6);
        times(44, step => plate(pixels, '#a0f0ff', CENTER - width / 2, step + 2, width, 1, .75 - Math.abs(step - 26) / 50));
        times(40, step => dot(pixels, '#a0f0ff', step + 4, 28, .8 - Math.abs(step - 20) / 25));
    } },
    mktcap: { front: true, draw: (pixels, time, strength) => times(strength, bolt => {
        if ((time + bolt * 4) % 9 > 3) return;
        const strike = Math.floor(time / 9);
        let x = 8 + scatter(bolt + strike * 3) * 32;
        times(9, joint => {
            fill(pixels, joint % 2 ? '#ffffff' : '#a8e8ff', x, 4 + joint * 3, 2, 3);
            x += scatter(joint + bolt * 7 + strike) > .5 ? 2 : -2;
        });
    }) },
    liquid: { front: true, draw: (pixels, time, strength) => times(strength * 3, coin => {
        const age = (time + scatter(coin) * 30) % 30, width = COIN_WIDTHS[(time + coin) % 4], x = Math.round(6 + scatter(coin * 3 + 2) * 36 - width / 2), y = Math.round(4 + age * 1.35);
        fill(pixels, '#7c4008', x - 1, y, width + 2, 3);
        fill(pixels, '#ffd848', x, y, width, 3);
        dot(pixels, '#fff8c0', x, y);
    }) },
    w52: { front: false, draw: (pixels, time, strength, color) => {
        const hour = Math.floor(time / 3) % 12;
        times(12, mark => {
            const angle = mark * Math.PI / 6, behind = (hour - mark + 12) % 12, size = mark % 3 ? 2 : 3;
            plate(pixels, behind ? color : '#ffffff', CENTER + Math.sin(angle) * 21 - size / 2, CENTER - Math.cos(angle) * 21 - size / 2, size, size, Math.max(.25, 1 - behind / (strength * 4)));
        });
        times(20, step => plate(pixels, '#fff8c0', CENTER + Math.sin(hour * Math.PI / 6) * step, CENTER - Math.cos(hour * Math.PI / 6) * step, 1, 1, .8));
    } },
    clean: { front: false, draw: (pixels, time, strength) => times(6, side => {
        const from = time * .05 + side * Math.PI / 3, to = from + Math.PI / 3, size = strength > 1 ? 2 : 1;
        times(20, step => {
            const along = step / 20, x = Math.cos(from) * (1 - along) + Math.cos(to) * along, y = Math.sin(from) * (1 - along) + Math.sin(to) * along;
            plate(pixels, (step + time) % 20 < 4 ? '#ffffff' : '#90e0ff', CENTER + x * 21, CENTER + y * 21, size, 1, .9);
        });
    }) },
};

export function gearGlowPicture(id: HeroSkillId, plus: Plus, wider = 0): Picture {
    const { width, height, detail, pixels } = gearPicture(id, plus), padding = PADDING * gearDetail(id);
    const padded = { width: width + padding * 2, height: height + padding * 2, detail, pixels: pixels.map(pixel => ({ ...pixel, x: pixel.x + padding, y: pixel.y + padding })) };
    return glowing(padded, gearRank(plus), GLOW_WIDTHS[plus] + wider);
}

const gears = new Map<string, Glowing>();
function glowingGear(id: HeroSkillId, plus: Plus): Glowing {
    const key = `${id}${plus}`, { rank, step, color } = gearRank(plus);
    const gear = gears.get(key) ?? {
        picture: gearGlowPicture(id, plus), wider: gearGlowPicture(id, plus, 1), rank, color,
        rays: .8 + step * .05, rings: rank < EPIC ? 0 : rank > EPIC || step > 1 ? 2 : 1,
        embers: 2 + (plus - RARE_PLUS) * 2, sparkles: plus - 1, orbs: 0,
    };
    gears.set(key, gear);
    return gear;
}

export function drawGear(pixels: Pixels, id: HeroSkillId, plus: Plus, moment: Moment) {
    const { rank, step, color } = gearRank(plus), { front, draw } = GEAR_MARKS[id], strength = rank - EPIC + step;
    drawGlowing(pixels, glowingGear(id, plus), moment, rank < EPIC ? undefined : { front, draw: (canvas, time) => draw(canvas, time, strength, color) });
}
