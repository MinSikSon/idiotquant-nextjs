
import type Phaser from "phaser";
import { formatKrw } from "@/i18n/money";
import { gameLocale } from "../i18n";

export const W = 390;

export const H = 844;

const clamp = (v: number, lo: number, hi: number) => Math.round(Math.min(hi, Math.max(lo, v)));

const LANDSCAPE_RATIO = 1.5;

const TWO_COL_MIN_W = 560;

const STACK_MIN = 398;

const STRIP_H = 52;
const STRIP_MIN = 40;
const LOG_MIN = 40;
export const CLIENT_ROW = 40;
const LOG_MAX = 156;
const MARKET_MIN = 190;

export const TITLE_H = 20;
export const WIN_CHROME = 2 + 1 + TITLE_H + 2 + 2 + 2;

export function isStacked(w: number, h: number): boolean {
    return !(w >= TWO_COL_MIN_W && w / h >= LANDSCAPE_RATIO);
}

const ACTION_ONE_ROW = 64;

export const ACTION_FRAMED_MIN = WIN_CHROME + 20 + 44;

export interface DesignSize {
    width: number;
    height: number;
    portrait: boolean;
}

export function designSize(hostW: number, hostH: number): DesignSize {
    if (!(hostW > 0) || !(hostH > 0)) return { width: W, height: H, portrait: true };

    const stackedH = (W * hostH) / hostW;

    if (stackedH >= STACK_MIN && isStacked(W, stackedH)) {
        return { width: W, height: Math.round(stackedH), portrait: true };
    }

    const height = clamp(hostH, 300, 560);
    const width = Math.round((height * hostW) / hostH);
    return { width, height, portrait: isStacked(width, height) };
}


const MAX_PX = 3;

export function pixelScale(dpr: number): number {
    return Math.min(MAX_PX, Math.max(1, dpr || 1));
}

export function pxOf(scene: Phaser.Scene): number {
    return (scene.game.registry.get("pixelScale") as number) || 1;
}

type TextStyle = Phaser.Types.GameObjects.Text.TextStyle;

function upscale(style: TextStyle, k: number): TextStyle {
    const out: TextStyle = { ...style };
    if (typeof style.fontSize === "string") out.fontSize = `${parseFloat(style.fontSize) * k}px`;
    else if (typeof style.fontSize === "number") out.fontSize = style.fontSize * k;
    if (style.wordWrap?.width) out.wordWrap = { ...style.wordWrap, width: style.wordWrap.width * k };
    if (style.lineSpacing) out.lineSpacing = style.lineSpacing * k;
    if (style.fixedWidth) out.fixedWidth = style.fixedWidth * k;
    if (style.fixedHeight) out.fixedHeight = style.fixedHeight * k;
    return out;
}

export function mkText(
    scene: Phaser.Scene, x: number, y: number, text: string, style: TextStyle,
): Phaser.GameObjects.Text {
    const k = pxOf(scene);
    if (k === 1) return scene.add.text(x, y, text, style);
    return scene.add.text(x, y, text, upscale(style, k)).setScale(1 / k);
}

export interface Band { x: number; y: number; w: number; h: number }

export interface Bands {
    portrait: boolean;
    strip: Band;
    log: Band;
    market: Band;
    action: Band;
}


export function bandsOf(w: number, h: number): Bands {
    if (isStacked(w, h)) return stackedBands(w, h);
    return splitBands(w, h);
}

function stackedBands(w: number, h: number): Bands {
    let left = Math.max(0, h);
    const take = (want: number): number => {
        const got = Math.min(Math.max(0, want), left);
        left -= got;
        return got;
    };

    const action = take(clamp(h * 0.14, ACTION_ONE_ROW, 112));
    let market = take(MARKET_MIN);
    let strip = take(STRIP_MIN);
    let log = take(LOG_MIN + CLIENT_ROW);
    strip += take(STRIP_H - STRIP_MIN);

    log += take(LOG_MAX - (LOG_MIN + CLIENT_ROW));
    market += take(left);

    let y = 0;
    const strip_ = { x: 0, y, w, h: strip }; y += strip;
    const log_ = { x: 0, y, w, h: log }; y += log;
    const market_ = { x: 0, y, w, h: market }; y += market;
    const action_ = { x: 0, y, w, h: Math.max(0, h - y) };

    return { portrait: true, strip: strip_, log: log_, market: market_, action: action_ };
}

function splitBands(w: number, h: number): Bands {
    const left = Math.round(w * 0.58);
    const right = w - left;
    const strip = clamp(h * 0.14, STRIP_MIN, STRIP_H);
    const action = clamp(h * 0.28, ACTION_ONE_ROW, 108);

    return {
        portrait: false,
        strip: { x: 0, y: 0, w, h: strip },
        market: { x: 0, y: strip, w: left, h: h - strip },
        log: { x: left, y: strip, w: right, h: h - strip - action },
        action: { x: left, y: h - action, w: right, h: action },
    };
}

export const PAD = 10;


export const C = {
    bg: 0x5a6068,
    panel: 0xc3c7cb,
    panelHi: 0xd6dade,
    panelLo: 0x9a9ea3,
    lit: 0xffffff,
    line: 0x6d7276,
    edge: 0x3b3f42,
    bar: 0x0a246a,
    barLit: 0x2b6fd0,
    banner: 0x101a44,
    screen: 0x06090a,
    grid: 0x1a2a24,
    up: 0x3cff8e,
    down: 0xff5a5a,
    ink: 0xd6e6dd,
    inkDim: 0x7d8f88,
    gold: 0xffd24a,
    neon: 0x3cff8e,
    danger: 0xff5ec8,
    steel: 0x5fd8ff,
} as const;

export const S = {
    bg: "#5a6068",
    panel: "#c3c7cb",
    line: "#6d7276",
    up: "#3cff8e",
    down: "#ff5a5a",
    ink: "#d6e6dd",
    inkDim: "#7d8f88",
    faceInk: "#101418",
    faceDim: "#4a5056",
    barInk: "#ffffff",
    title: "#ff5a3c",
    gold: "#ffd24a",
    neon: "#3cff8e",
    danger: "#ff5ec8",
    steel: "#5fd8ff",
} as const;

export const LOG = {
    turn: { ink: S.inkDim, chip: C.line },
    buy: { ink: S.up, chip: C.up },
    sell: { ink: S.down, chip: C.down },
    cash: { ink: S.ink, chip: C.ink },
    fee: { ink: S.gold, chip: C.gold },
    card: { ink: S.neon, chip: C.neon },
    relic: { ink: S.gold, chip: C.gold },
    up: { ink: S.up, chip: C.up },
    down: { ink: S.down, chip: C.down },
    system: { ink: S.steel, chip: C.steel },
    warn: { ink: S.danger, chip: C.danger },
} as const;

export type LogKind = keyof typeof LOG;

export const BTN = {
    primary: { face: C.panelHi, ink: S.faceInk, sub: "#3d4348", ring: true, sunken: false },
    normal: { face: C.panel, ink: S.faceInk, sub: S.faceDim, ring: false, sunken: false },
    off: { face: C.panelLo, ink: "#7d8288", sub: "#8b9096", ring: false, sunken: true },
} as const;

export type BtnSkin = typeof BTN[keyof typeof BTN];

export const FONT = 'ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace';

export function fontOf(scene: Phaser.Scene): string {
    return (scene.game.registry.get("fontFamily") as string) || FONT;
}

export const FS = { xs: 12, sm: 14, md: 16, lg: 21, xl: 29, xxl: 42 } as const;

const cellOf = (ch: string) => (ch.charCodeAt(0) > 0x1100 ? 2 : 1);

export function cells(s: string): number {
    let n = 0;
    for (const ch of s) n += cellOf(ch);
    return n;
}

export function wrapCells(s: string, room: number): string[] {
    if (room < 2) return [s];
    const out: string[] = [];
    let line = "";
    const flush = () => { if (line !== "") { out.push(line.trimEnd()); line = ""; } };

    const words = s.split(" ");
    for (let i = 0; i < words.length; i++) {
        let w = i === words.length - 1 ? words[i] : `${words[i]} `;
        if (cells(line) + cells(w) > room) flush();
        while (cells(w) > room) {
            let used = 0;
            let n = 0;
            for (const ch of w) {
                if (used + cellOf(ch) > room) break;
                used += cellOf(ch);
                n += ch.length;
            }
            out.push(w.slice(0, n));
            w = w.slice(n);
        }
        line += w;
    }
    flush();
    return out.length > 0 ? out : [""];
}

export function pct(v: number): string {
    return `${v >= 0 ? "+" : ""}${v.toFixed(2)}%`;
}

const SCALES = [
    { at: 10_000_000_000_000_000, name: "경" },
    { at: 1_000_000_000_000, name: "조" },
    { at: 100_000_000, name: "억" },
    { at: 10_000, name: "만" },
] as const;

export function money(v: number): string {
    const locale = gameLocale();
    if (locale !== "ko") return formatKrw(v, locale);
    const n = Math.round(v);
    const neg = n < 0 ? "-" : "";
    const a = Math.abs(n);

    const i = SCALES.findIndex(s => a >= s.at);
    if (i < 0) return `${neg}${a.toLocaleString()}`;

    const top = SCALES[i]!;
    const next = SCALES[i + 1];
    const head = Math.floor(a / top.at);
    const rest = next ? Math.floor((a % top.at) / next.at) : 0;
    return `${neg}${head.toLocaleString()}${top.name}${rest ? ` ${rest.toLocaleString()}${next!.name}` : ""}`;
}

export function price(v: number): string {
    return Math.round(v).toLocaleString();
}

export function tone(v: number): string {
    return v > 0 ? S.up : v < 0 ? S.down : S.inkDim;
}


const PRESS_SHADE = 0.32;
const PRESS_DROP = 2;

export interface Pressable {
    zone: Phaser.GameObjects.Zone;
    shade: Phaser.GameObjects.Graphics;
}

export function pressable(
    scene: Phaser.Scene,
    x: number, y: number, w: number, h: number,
    move: Phaser.GameObjects.GameObject[],
    onTap: () => void,
    canTap: () => boolean = () => true,
): Pressable {
    const shade = scene.add.graphics();
    shade.fillStyle(0x000000, PRESS_SHADE).fillRect(x, y, w, h);
    shade.setVisible(false);

    let down = false;
    const shift = (dy: number) => {
        for (const o of move) (o as unknown as { y: number }).y += dy;
        shade.y += dy;
    };
    const press = () => {
        if (down) return;
        down = true;
        shade.setVisible(true);
        shift(PRESS_DROP);
    };
    const release = (fire: boolean) => {
        if (!down) return;
        down = false;
        shade.setVisible(false);
        shift(-PRESS_DROP);
        if (fire && canTap()) onTap();
    };

    const zone = scene.add.zone(x, y, w, h).setOrigin(0, 0).setInteractive({ useHandCursor: true });
    zone.on("pointerdown", press);
    zone.on("pointerup", () => release(true));
    zone.on("pointerout", () => release(false));
    zone.on("pointerupoutside", () => release(false));

    return { zone, shade };
}


export const STACK = { ROW: 20, HEAD: 18, INNER: 6, GAP: 9, GAP_MAX: 34 } as const;

export function blockH(rows: number): number {
    return STACK.HEAD + rows * STACK.ROW + STACK.INNER * 2;
}

export function stackGaps(blocks: number, headH: number): number {
    return Math.max(0, blocks - 1) + (headH > 0 ? 1 : 0);
}

export function stackH(rowCounts: readonly number[], headH: number): number {
    const sum = rowCounts.reduce((a, n) => a + blockH(n), 0);
    return sum + STACK.GAP * stackGaps(rowCounts.length, headH) + headH;
}

export interface StackPlan {
    gap: number;
    used: number;
    top: number;
}

export function stackPlan(rowCounts: readonly number[], headH: number, room: number): StackPlan {
    const gaps = stackGaps(rowCounts.length, headH);
    const base = stackH(rowCounts, headH);
    const spare = Math.max(0, room - base);
    const gap = STACK.GAP + Math.min(STACK.GAP_MAX, Math.floor(spare / Math.max(1, gaps)));
    const used = base - STACK.GAP * gaps + gap * gaps;
    return { gap, used, top: Math.max(0, Math.floor((room - used) / 2)) };
}

export function fitRows(
    keep: readonly (readonly boolean[])[], headH: number, room: number,
): number[][] {
    const live = keep.map(rows => rows.map((_, i) => i));
    const height = () => stackH(live.map(r => r.length).filter(n => n > 0), headH);

    const dropOne = (pass: "optional" | "middle" | "last"): boolean => {
        for (let i = live.length - 1; i >= 0; i--) {
            const idx = live[i]!;
            if (idx.length === 0) continue;
            const from = pass === "middle" ? idx.length - 2 : idx.length - 1;
            const to = pass === "last" ? idx.length - 1 : 0;
            for (let j = from; j >= to; j--) {
                if (pass === "optional" && keep[i]![idx[j]!]!) continue;
                idx.splice(j, 1);
                return true;
            }
        }
        return false;
    };

    for (const pass of ["optional", "middle", "last"] as const) {
        while (height() > room && dropOne(pass)) {  }
    }
    return live;
}

export function setSize(scene: Phaser.Scene, t: Phaser.GameObjects.Text, px: number): void {
    t.setFontSize(px * pxOf(scene));
}

export const MIN_FS = 10;
