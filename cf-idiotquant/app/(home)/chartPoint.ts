export type Point = { time: string; value: number; amount?: number };

export function shortTime(time: string) {
    return time.slice(2).replaceAll("-", ".");
}
