export type Color = readonly number[];
export type SpritePixel = { x: number; y: number; color: Color };
export type Sprite = readonly SpritePixel[];

const clamp = (value: number) => Math.max(0, Math.min(255, value));

export const hex = (value: string): Color => [1, 3, 5].map(index => parseInt(value.slice(index, index + 2), 16));

export const shade = (color: Color, amount: number): Color =>
    color.map(value => clamp(amount >= 0 ? value + (255 - value) * amount : value * (1 + amount)));

export const scale = (color: Color, factor: number): Color => color.map(value => clamp(value * factor));

export function hash(x: number, y: number, seed: number) {
    let mixed = (x * 374761393 + y * 668265263 + seed * 1274126177) | 0;
    mixed = Math.imul(mixed ^ (mixed >>> 13), 1274126177);
    return ((mixed ^ (mixed >>> 16)) >>> 0) / 4294967296;
}

export function noise(x: number, y: number, seed: number) {
    const column = Math.floor(x), row = Math.floor(y), u = x - column, v = y - row;
    const across = u * u * (3 - 2 * u), down = v * v * (3 - 2 * v);
    const top = hash(column, row, seed) * (1 - across) + hash(column + 1, row, seed) * across;
    const bottom = hash(column, row + 1, seed) * (1 - across) + hash(column + 1, row + 1, seed) * across;
    return top * (1 - down) + bottom * down;
}

export function randomFrom(seed: number) {
    let state = seed;
    return () => {
        state = (state * 1664525 + 1013904223) >>> 0;
        return state / 4294967296;
    };
}

const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

export function outlined(pixels: ReadonlyMap<string, SpritePixel>, outline: Color): Sprite {
    const edge = new Map<string, SpritePixel>();
    for (const { x, y } of pixels.values()) for (const [dx, dy] of SIDES) {
        const key = `${x + dx},${y + dy}`;
        if (!pixels.has(key)) edge.set(key, { x: x + dx, y: y + dy, color: outline });
    }
    return [...edge.values(), ...pixels.values()];
}
