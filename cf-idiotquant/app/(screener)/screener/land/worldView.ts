import type { LandId, Point } from './grid';
import { standing, toMap } from './realm';
import { portalsOf, type BoardId } from './worldRules';

export type Size = { width: number; height: number };
export type Box = Size & { left: number; top: number };
export type WorldEntry = { lands: readonly LandId[]; door?: LandId };
type Spot = readonly [x: number, y: number, size: number];
type Layout = { base: Size; holes: Record<BoardId, Spot>; home: readonly [x: number, y: number, width: number, height: number] };

const TALL: Layout = {
    base: { width: 390, height: 844 },
    holes: { level: [.56, .185, 352], lands: [.71, .875, 232], gear: [.25, .82, 200] },
    home: [.5, .525, 344, 284],
};
const WIDE: Layout = {
    base: { width: 1440, height: 810 },
    holes: { level: [.7, .36, 600], lands: [.87, .8, 260], gear: [.47, .8, 240] },
    home: [.22, .53, 580, 640],
};
const EDGE = 60;
const MAX_SCALE = .68;
const PORTAL_AWAY = 52;
const FOOT = 10;

export function worldLayout({ width, height }: Size) {
    const { base, holes, home } = width > height ? WIDE : TALL, unit = Math.min(width / base.width, height / base.height);
    const hole = ([x, y, size]: Spot) => ({ x: x * width, y: y * height, size: size * unit });
    const [x, y, wide, tall] = home, homeWidth = wide * unit, homeHeight = tall * unit;
    return {
        unit, holes: { level: hole(holes.level), lands: hole(holes.lands), gear: hole(holes.gear) },
        home: { left: x * width - homeWidth / 2, top: y * height - homeHeight / 2, width: homeWidth, height: homeHeight },
    };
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
