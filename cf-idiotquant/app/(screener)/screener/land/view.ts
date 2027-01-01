import { LAND_HEIGHT, LAND_WIDTH, type Point } from './grid';

export type View = Point & { zoom: number };
export type Size = { width: number; height: number };

export const PIXEL = 2;
const MIN_ZOOM = .3;
const MAX_ZOOM = 2;
const REVEAL_MARGIN = 48;
const RIM = 34;
const FIT = { side: 30, above: 36, below: 24, badge: 24 };

export const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
export const held = ({ x, y, zoom }: View): View => ({ x: clamp(x, 0, LAND_WIDTH), y: clamp(y, 0, LAND_HEIGHT), zoom: clamp(zoom, MIN_ZOOM, MAX_ZOOM) });
const within = (at: number, whole: number, shown: number) => shown >= whole + RIM * 2 ? whole / 2 : clamp(at, shown / 2 - RIM, whole + RIM - shown / 2);
export const inFrame = (view: View, { width, height }: Size): View => width < 768 ? view
    : { ...view, x: within(view.x, LAND_WIDTH, width / PIXEL / view.zoom), y: within(view.y, LAND_HEIGHT, height / PIXEL / view.zoom) };
export const reveal = (view: View, land: Point, { width, height }: Size, covered: number): View => {
    const shift = (from: number, at: number, shown: number, hidden: number) => {
        const screen = (at - from) * view.zoom * PIXEL + shown / 2;
        const room = shown - hidden, margin = Math.min(REVEAL_MARGIN, room / 2);
        return from + (screen - clamp(screen, margin, room - margin)) / view.zoom / PIXEL;
    };
    return inFrame(held({ ...view, x: shift(view.x, land.x, width, 0), y: shift(view.y, land.y, height, covered) }), { width, height });
};
export function fit(points: readonly Point[], { width, height }: Size, covered: number): View {
    const xs = points.map(point => point.x), ys = points.map(point => point.y);
    const left = Math.min(...xs) - FIT.side, right = Math.max(...xs) + FIT.side, top = Math.min(...ys) - FIT.above, bottom = Math.max(...ys) + FIT.below;
    const zoom = clamp(Math.min(width / PIXEL / (right - left), (height - covered - FIT.badge) / PIXEL / (bottom - top)), MIN_ZOOM, 1);
    return inFrame({ x: (left + right) / 2, y: (top + bottom) / 2 + (covered - FIT.badge) / 2 / zoom / PIXEL, zoom }, { width, height });
}
