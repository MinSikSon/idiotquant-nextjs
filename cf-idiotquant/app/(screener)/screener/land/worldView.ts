import type { LandId, Point } from './grid';
import { standing, toMap } from './realm';
import { HERO_SKILLS, type HeroSkillId } from './skills';
import { portalsOf, type BoardId, type WorldLands } from './worldRules';

export type Size = { width: number; height: number };
export type Box = Size & { left: number; top: number };
export type WorldEntry = { lands: readonly LandId[]; door?: LandId };
type Spot = readonly [x: number, y: number, size: number];
type Layout = { base: Size; holes: Record<BoardId, Spot>; home: readonly [x: number, y: number, width: number, height: number]; lands: { columns: readonly number[]; front: number; top: number; gap: number; width: number } };
export type LandStack = { piles: { id: HeroSkillId; x: number; y: number; chips: number }[]; width: number; thick: number };

const TALL: Layout = {
    base: { width: 390, height: 844 },
    holes: { level: [.66, .1, 252], lands: [.78, .725, 192], gear: [.22, .71, 172] },
    home: [.5, .889, 170, 116],
    lands: { columns: [.128, .376, .624, .872], front: .585, top: .2, gap: 156, width: 76 },
};
const WIDE: Layout = {
    base: { width: 1440, height: 810 },
    holes: { level: [.84, .27, 400], lands: [.9, .74, 240], gear: [.74, .84, 216] },
    home: [.115, .56, 260, 400],
    lands: { columns: [.278, .394, .511, .628], front: .86, top: .07, gap: 276, width: 140 },
};
const EDGE = 60;
const MAX_SCALE = .68;
const PORTAL_AWAY = 52;
const FOOT = 10;
const CHIP_WORTH = 50;
const MOST_CHIPS = 32;
const CHIP_SHARE = .1;
export const PIXEL = 2;
export const LABEL = 28;
const BACK_ORDER = [2, 0, 1, 3] as const;
const FRONT_ORDER = [6, 4, 5, 7] as const;

export function worldLayout({ width, height }: Size) {
    const { base, holes, home } = width > height ? WIDE : TALL, unit = Math.min(width / base.width, height / base.height);
    const hole = ([x, y, size]: Spot) => ({ x: x * width, y: y * height, size: size * unit });
    const [x, y, wide, tall] = home, homeWidth = wide * unit, homeHeight = tall * unit;
    return {
        unit, holes: { level: hole(holes.level), lands: hole(holes.lands), gear: hole(holes.gear) },
        home: { left: x * width - homeWidth / 2, top: y * height - homeHeight / 2, width: homeWidth, height: homeHeight },
    };
}

export function stackLands(counts: WorldLands, size: Size): LandStack {
    const { base, lands: { columns, front, top, gap, width: wide } } = size.width > size.height ? WIDE : TALL, unit = Math.min(size.width / base.width, size.height / base.height);
    const ranked = HERO_SKILLS.map(({ id }) => id).sort((a, b) => counts[b] - counts[a]), first = counts[ranked[0]], fifth = counts[ranked[BACK_ORDER.length]];
    let worth = CHIP_WORTH;
    const chipsOf = (count: number) => 1 + Math.floor(count / worth);
    while (chipsOf(first) + chipsOf(fifth) > MOST_CHIPS) worth *= 2;
    const width = wide * unit, radius = width / Math.sqrt(3), frontY = front * size.height, backMost = chipsOf(first), frontMost = chipsOf(fifth), room = frontY - top * size.height - radius;
    const tallest = Math.min(width * CHIP_SHARE + 1, (room - radius * 2 - LABEL) / (backMost + frontMost), (room - gap * unit) / backMost), thick = PIXEL * Math.max(2, Math.floor(tallest / PIXEL));
    const backY = frontY - Math.max(gap * unit, frontMost * thick + radius * 2 + LABEL);
    const row = (order: readonly number[], y: number) => order.map((rank, column) => ({ id: ranked[rank], x: columns[column] * size.width, y, chips: chipsOf(counts[ranked[rank]]) }));
    return { piles: [...row(BACK_ORDER, backY), ...row(FRONT_ORDER, frontY)], width, thick };
}

export function placeMiniature({ lands, door }: WorldEntry, picture: Box, home: Box) {
    const portal = portalsOf(lands).find(({ land }) => land === door), out = portal && toMap(portal.at), foot = standing(portal?.land ?? 'root');
    const left = Math.min(picture.left, out ? out.x - EDGE : Infinity), right = Math.max(picture.left + picture.width, out ? out.x + EDGE : -Infinity);
    const top = Math.min(picture.top, out ? out.y - EDGE : Infinity), bottom = Math.max(picture.top + picture.height, out ? out.y + EDGE : -Infinity);
    const scale = Math.min(MAX_SCALE, home.width / (right - left), home.height / (bottom - top));
    const place = ({ x, y }: Point): Point => ({ x: home.left + home.width / 2 + (x - (left + right) / 2) * scale, y: home.top + home.height / 2 + (y - (top + bottom) / 2) * scale });
    const hero = place(foot), corner = place({ x: picture.left, y: picture.top }), map = { left: corner.x, top: corner.y, width: picture.width * scale, height: picture.height * scale };
    hero.y += FOOT * (1 - scale);
    const door2d = out && place(out), middle = { x: hero.x, y: hero.y - FOOT * 2 }, far = door2d ? Math.hypot(door2d.x - middle.x, door2d.y - middle.y) : 1, push = Math.max(1, PORTAL_AWAY / far);
    const gate = door2d && { x: middle.x + (door2d.x - middle.x) * push, y: middle.y + (door2d.y - middle.y) * push };
    return { scale, map, hero, gate, label: { x: map.left + map.width / 2, y: Math.max(map.top + map.height, gate ? gate.y + 28 : 0) } };
}
