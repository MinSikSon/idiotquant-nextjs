import { hex, type SpritePixel } from './pixels';

export type Picture = { width: number; height: number; pixels: readonly (SpritePixel & { alpha?: number })[]; detail?: number };
export type Drawing = { x: number; y: number; colors: string; rows: string };

const KEYS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
const ICON = 16;

export function pixelsOf({ x: left, y: top, colors, rows }: Drawing, down = 0): SpritePixel[] {
    const shades = colors.split(' ').map(hex);
    return rows.split(' ').flatMap((row, y) => [...row].flatMap((key, x) => key === '.' ? [] : [{ x: left + x, y: top + y + down, color: shades[KEYS.indexOf(key)] }]));
}

export const iconPicture = (drawing: Drawing): Picture => ({ width: ICON, height: ICON, pixels: pixelsOf(drawing) });
