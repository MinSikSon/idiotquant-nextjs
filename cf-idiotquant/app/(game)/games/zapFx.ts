
import { idx, inBounds } from "@/lib/rogue/types";

export interface ZapFlash {
    ink?: string;
    bg?: string;
}

export interface ZapFx {
    mode: "bolt" | "beam" | "flash";
    stepMs: number;
    ink: string;
    tailInk?: string;
    glyphs?: string[];
    tailGlyph?: string;
    tail?: number;
    impact: ZapFlash;
    ring?: ZapFlash;
    burst?: number;
    impactMs: number;
    bothEnds?: boolean;
    crumble?: boolean;
    shake?: boolean;
}

export const ZAP_FX: Record<string, ZapFx> = {
    "magic missile": { mode: "bolt", stepMs: 40, ink: "var(--rg-wand)", glyphs: ["*", "+"], tail: 1, tailGlyph: ".", tailInk: "var(--rg-wand)", impact: { ink: "var(--rg-wand)", bg: "rgba(139, 92, 246, 0.35)" }, impactMs: 240 },
    lightning: { mode: "flash", stepMs: 70, ink: "var(--rg-gold)", glyphs: ["*", "~"], impact: { ink: "var(--rg-gold)", bg: "rgba(250, 204, 21, 0.55)" }, ring: { bg: "rgba(250, 204, 21, 0.25)" }, burst: 1, impactMs: 260, shake: true },
    fire: { mode: "beam", stepMs: 35, ink: "var(--rg-trap)", glyphs: ["*", "&"], tailInk: "var(--rg-anvil)", impact: { ink: "var(--rg-trap)", bg: "rgba(249, 115, 22, 0.55)" }, ring: { bg: "rgba(239, 68, 68, 0.28)" }, burst: 1, impactMs: 340 },
    cold: { mode: "beam", stepMs: 50, ink: "var(--rg-scroll)", glyphs: ["*"], tailInk: "var(--rg-scroll)", impact: { ink: "var(--rg-scroll)", bg: "rgba(56, 189, 248, 0.5)" }, ring: { bg: "rgba(186, 230, 253, 0.3)" }, burst: 1, impactMs: 520 },
    digging: { mode: "beam", stepMs: 85, ink: "var(--rg-anvil)", glyphs: ["#"], tailGlyph: ":", tailInk: "var(--rg-door)", impact: { ink: "var(--rg-door)", bg: "rgba(146, 64, 14, 0.5)" }, ring: { bg: "rgba(180, 120, 60, 0.25)" }, burst: 1, crumble: true, impactMs: 420, shake: true },
    swapping: { mode: "bolt", stepMs: 30, ink: "var(--rg-weapon)", glyphs: ["o", "0"], impact: { ink: "var(--rg-weapon)", bg: "rgba(148, 163, 184, 0.5)" }, impactMs: 320, bothEnds: true },
    gust: { mode: "bolt", stepMs: 30, ink: "var(--rg-ring)", glyphs: ["~", "="], tail: 3, tailGlyph: "~", tailInk: "var(--rg-ring)", impact: { ink: "var(--rg-ring)", bg: "rgba(45, 212, 191, 0.35)" }, impactMs: 220 },
    "slow monster": { mode: "bolt", stepMs: 110, ink: "var(--rg-armor)", glyphs: [":", "."], impact: { ink: "var(--rg-armor)", bg: "rgba(59, 130, 246, 0.35)" }, impactMs: 600 },
    "haste monster": { mode: "bolt", stepMs: 15, ink: "var(--rg-fourth)", glyphs: ["!"], tail: 3, tailGlyph: "-", tailInk: "var(--rg-fourth)", impact: { ink: "var(--rg-fourth)", bg: "rgba(245, 158, 11, 0.4)" }, impactMs: 180 },
    "teleport away": { mode: "bolt", stepMs: 45, ink: "var(--rg-potion)", glyphs: ["?", "*"], impact: { ink: "var(--rg-potion)", bg: "rgba(217, 70, 239, 0.45)" }, ring: { bg: "rgba(217, 70, 239, 0.2)" }, burst: 1, impactMs: 360 },
    cancel: { mode: "bolt", stepMs: 60, ink: "var(--rg-faint)", glyphs: ["x", "+"], impact: { ink: "var(--rg-faint)", bg: "rgba(51, 65, 85, 0.55)" }, impactMs: 440 },
};

export type ZapCell = { x: number; y: number; ch: string; ink?: string };

export function zapLight(flags: Uint8Array, path: { x: number; y: number }[]): Uint8Array {
    const lit = flags.slice();
    for (const shot of path) {
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
            const x = shot.x + dx;
            const y = shot.y + dy;
            if (!inBounds(x, y)) continue;
            const i = idx(x, y);
            lit[i] |= 3;
        }
    }
    return lit;
}

export function zapFrames(fx: ZapFx, cells: { x: number; y: number; ch: string }[]): ZapCell[][] {
    const head = (i: number, ch: string) => fx.glyphs?.[i % fx.glyphs.length] ?? ch;
    if (fx.mode === "flash") {
        return [0, 1, 2].map((k) => cells.map((c, j) => ({ ...c, ch: (j + k) % 2 ? head(1, c.ch) : c.ch, ink: fx.ink })));
    }
    const frames = cells.map((c, i) => {
        const frame: ZapCell[] = [];
        const from = fx.mode === "beam" ? 0 : Math.max(0, i - (fx.tail ?? 0));
        for (let j = from; j < i; j++) frame.push({ ...cells[j]!, ch: fx.tailGlyph ?? cells[j]!.ch, ink: fx.tailInk ?? fx.ink });
        frame.push({ ...c, ch: head(i, c.ch), ink: fx.ink });
        return frame;
    });
    if (fx.mode === "beam") frames.push(cells.map((c) => ({ ...c, ch: fx.tailGlyph ?? c.ch, ink: fx.tailInk ?? fx.ink })));
    return frames;
}

export function zapImpact(fx: ZapFx, end: { x: number; y: number }, from?: { x: number; y: number }, dug: { x: number; y: number }[] = []): Record<string, ZapFlash> {
    const out: Record<string, ZapFlash> = {};
    const r = fx.burst ?? 0;
    const ring = fx.ring ?? { bg: fx.impact.bg };
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) out[`${end.x + dx},${end.y + dy}`] = dx || dy ? ring : fx.impact;
    if (fx.bothEnds && from) out[`${from.x},${from.y}`] = fx.impact;
    if (fx.crumble) for (const c of dug) out[`${c.x},${c.y}`] = fx.impact;
    return out;
}
