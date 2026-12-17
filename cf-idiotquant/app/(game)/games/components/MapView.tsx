"use client";


import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";

import { glyphAt } from "@/lib/rogue/game";
import { hasRing, hungerOf } from "@/lib/rogue/hero";
import { MAP_H, MAP_W, type GameState, type SpiritElement } from "@/lib/rogue/types";
import { zapLight, type ZapCell } from "../zapFx";

export const PARTY_INK = ["var(--rg-leader)", "var(--rg-mate)", "var(--rg-third)", "var(--rg-fourth)"];
export const PARTY_BG = ["var(--rg-leader-bg)", "var(--rg-mate-bg)", "var(--rg-third-bg)", "var(--rg-fourth-bg)"];

export const SPIRIT_INK: Record<SpiritElement, string> = {
    fire: "var(--rg-spirit-fire)",
    water: "var(--rg-spirit-water)",
    air: "var(--rg-spirit-air)",
    earth: "var(--rg-spirit-earth)",
};

const MONSTER_GLYPH: Record<string, string> = {
    A: "R", B: "B", C: "C", D: "D", E: "B", F: "F", G: "Y", H: "o",
    I: "E", J: "J", K: "B", L: "l", M: "@", N: "n", O: "o", P: "W",
    Q: "q", R: "S", S: "S", T: "T", U: "&", V: "V", W: "W", X: "m",
    Y: "Y", Z: "Z", p: "P",
};

const MONSTER_INK: Record<string, string> = {
    A: "var(--rg-nh-brown)", B: "var(--rg-nh-brown)", C: "var(--rg-nh-brown)", D: "var(--rg-nh-red)",
    E: "var(--rg-nh-orange)", F: "var(--rg-nh-green)", G: "var(--rg-nh-brown)", H: "var(--rg-nh-red)",
    I: "var(--rg-nh-light-blue)", J: "var(--rg-nh-orange)", K: "var(--rg-nh-light-cyan)", L: "var(--rg-nh-green)",
    M: "var(--rg-nh-green)", N: "var(--rg-nh-green)", O: "var(--rg-nh-green)", P: "var(--rg-nh-gray)",
    Q: "var(--rg-nh-brown)", R: "var(--rg-nh-red)", S: "var(--rg-nh-green)", T: "var(--rg-nh-brown)",
    U: "var(--rg-nh-red)", V: "var(--rg-nh-red)", W: "var(--rg-nh-black)", X: "var(--rg-nh-magenta)",
    Y: "var(--rg-nh-white)", Z: "var(--rg-nh-green)", p: "var(--rg-nh-black)",
};

const INK: Record<string, string> = {
    hero: "var(--rg-hero)",
    ally: "var(--rg-ally)",
    monster: "var(--rg-nh-orange)",
    shopkeeper: "var(--rg-gold)",
    "spirit-fire": SPIRIT_INK.fire,
    "spirit-water": SPIRIT_INK.water,
    "spirit-air": SPIRIT_INK.air,
    "spirit-earth": SPIRIT_INK.earth,
    "monster-sensed": "var(--rg-monster-sensed)",
    "item-gold": "var(--rg-gold)",
    "item-potion": "var(--rg-potion)",
    "item-scroll": "var(--rg-scroll)",
    "item-weapon": "var(--rg-weapon)",
    "item-armor": "var(--rg-armor)",
    "item-food": "var(--rg-food)",
    "item-ring": "var(--rg-ring)",
    "item-wand": "var(--rg-wand)",
    "item-amulet": "var(--rg-amulet)",
    "item-relic": "var(--rg-gold)",
    "item-gem": "var(--rg-gem)",
    "champion-blazing": "var(--rg-trap)",
    "champion-shadow": "var(--rg-wand)",
    "champion-gilded": "var(--rg-gold)",
    "champion-swift": "var(--rg-ring)",
    "champion-vampiric": "var(--rg-potion)",
    trap: "var(--rg-trap)",
    "trap-dim": "var(--rg-trap-dim)",
    anvil: "var(--rg-nh-cyan)",
    "anvil-dim": "var(--rg-anvil-dim)",
    altar: "var(--rg-nh-gray)",
    "altar-dim": "var(--rg-altar-dim)",
    fountain: "var(--rg-fountain)",
    "fountain-dim": "var(--rg-fountain-dim)",
    pool: "var(--rg-pool)",
    "pool-dim": "var(--rg-pool-dim)",
    stairs: "var(--rg-nh-gray)",
    door: "var(--rg-nh-brown)",
    "door-dim": "var(--rg-door-dim)",
    wall: "var(--rg-nh-gray)",
    "wall-dim": "var(--rg-wall-dim)",
    floor: "var(--rg-nh-gray)",
    "floor-dim": "var(--rg-floor-dim)",
    corridor: "var(--rg-nh-gray)",
    "corridor-dim": "var(--rg-corridor-dim)",
};

function clamp(v: number, lo: number, hi: number) {
    return Math.max(lo, Math.min(hi, v));
}

const LEADING = 1.32;

function NickTag({ nick, ink, bg, opacity = 1, cell, left, top }: {
    nick: string;
    ink: string;
    bg?: string;
    opacity?: number;
    cell: { w: number; h: number };
    left: number;
    top: number;
}) {
    const chars = Array.from(nick);
    const cols = chars.length > 2 ? 2 : 1;
    const rows = Math.ceil(chars.length / cols);
    const font = cell.h / rows;
    const edgeL = cell.w * 0.04;
    const edgeR = cell.w * 0.08;
    const gap = cell.w * 0.04;
    const glyphW = (cell.w - edgeL - edgeR - (cols - 1) * gap) / cols;
    const glyphH = font * 0.92;
    return (
        <span
            aria-hidden
            className="pointer-events-none absolute overflow-hidden"
            style={{ left, top, width: cell.w, height: cell.h, background: bg, opacity }}
        >
            <svg
                width={cell.w}
                height={cell.h}
                className="absolute inset-0 block font-[family-name:var(--font-plex-mono)] font-bold"
                style={{ fill: ink, fontSize: glyphH }}
            >
                {chars.map((ch, i) => {
                    const wide = /[\p{Script=Hangul}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Extended_Pictographic}]/u.test(ch);
                    const natural = wide ? glyphH : cell.w * (glyphH / (cell.h / LEADING));
                    const squeeze = natural > glyphW;
                    const x0 = edgeL + (i % cols) * (glyphW + gap);
                    return (
                        <text
                            key={i}
                            x={squeeze ? x0 : x0 + glyphW / 2}
                            y={(Math.floor(i / cols) + 0.5) * font + glyphH * 0.29}
                            textAnchor={squeeze ? "start" : "middle"}
                            {...(squeeze ? { textLength: glyphW, lengthAdjust: "spacingAndGlyphs" } : {})}
                        >
                            {ch}
                        </text>
                    );
                })}
            </svg>
        </span>
    );
}

function isMonsterKind(kind: string): boolean {
    return kind === "monster" || kind === "monster-sensed" || kind.startsWith("champion-");
}

function monsterBg(kind: string | undefined): string | undefined {
    if (kind === "monster-sensed") return "var(--rg-monster-sensed-bg)";
    return kind && isMonsterKind(kind) ? "var(--rg-monster-bg)" : undefined;
}

interface Run {
    text: string;
    ink: string;
    bg?: string;
    opacity?: number;
}

export interface CellFlash {
    ink?: string;
    bg?: string;
}

export default function MapView({
    state,
    who = 0,
    cellFlashes = {},
    projectileCells = [],
    projectileLight = [],
    shake = false,
    onShakeEnd,
}: {
    state: GameState;
    who?: number;
    cellFlashes?: Record<string, CellFlash>;
    projectileCells?: ZapCell[];
    projectileLight?: ZapCell[];
    shake?: boolean;
    onShakeEnd?: () => void;
}) {
    const t = useTranslations("gameUi");
    const probeRef = useRef<HTMLSpanElement>(null);
    const [fontSize, setFontSize] = useState(13);
    const [cell, setCell] = useState({ w: 8.4, h: 17 });
    const [view, setView] = useState({ cols: MAP_W, rows: MAP_H });

    useLayoutEffect(() => {
        const probe = probeRef.current;
        if (!probe) return;
        const measure = () => {
            const r = probe.getBoundingClientRect();
            if (r.width > 0) setCell({ w: r.width / 20, h: r.height });
        };
        measure();
        const fonts = (document as Document & { fonts?: FontFaceSet }).fonts;
        fonts?.ready?.then(measure).catch(() => {});
    }, [fontSize]);

    const fitMap = useCallback((box: HTMLDivElement | null) => {
        if (!box) return;
        const fit = () => {
            const r = box.getBoundingClientRect();
            setFontSize(window.innerWidth < 768 ? Math.max(13, r.height / (MAP_H * LEADING)) : 15);
            setView({
                cols: clamp(Math.floor(r.width / cell.w), 20, MAP_W),
                rows: clamp(Math.floor(r.height / cell.h), 8, MAP_H),
            });
        };
        fit();
        const ro = new ResizeObserver(fit);
        ro.observe(box);
        return () => ro.disconnect();
    }, [cell]);

    const me = state.heroes[who] ?? state.heroes[0];
    const ox = clamp(me.x - Math.floor(view.cols / 2), 0, MAP_W - view.cols);
    const oy = clamp(me.y - Math.floor(view.rows / 2), 0, MAP_H - view.rows);

    let litState = state;
    if (projectileLight.length > 0 && (me.blind ?? 0) <= 0) {
        litState = { ...state, level: { ...state.level, flags: zapLight(state.level.flags, projectileLight) } };
    }

    const rows: Run[][] = [];
    for (let y = oy; y < oy + view.rows; y++) {
        const runs: Run[] = [];
        for (let x = ox; x < ox + view.cols; x++) {
            const g = glyphAt(litState, x, y, who);
            const ch = g
                ? (g.kind === "monster" || g.kind === "monster-sensed"
                    ? MONSTER_GLYPH[g.ch] ?? g.ch
                    : g.kind === "shopkeeper" ? "@" : g.ch)
                : " ";
            const flash = cellFlashes[`${x},${y}`];
            const characterIndex = g?.kind === "hero" || g?.kind === "ally"
                ? state.heroes.findIndex((h) => h.x === x && h.y === y)
                : -1;
            const opacity = characterIndex >= 0 && hasRing(state.heroes[characterIndex], "stealth") ? 0.35 : 1;
            const p = (g?.kind === "hero" || g?.kind === "ally") && state.heroes.length > 1
                ? state.heroes.findIndex((h) => h.x === x && h.y === y)
                : -1;
            const ink = flash?.ink ?? PARTY_INK[p] ?? (g ? (g.ink ?? (g.kind === "monster" ? MONSTER_INK[g.ch] : undefined) ?? INK[g.kind] ?? "var(--rg-wall)") : "transparent");
            const bg = flash?.bg ?? PARTY_BG[p] ?? monsterBg(g?.kind);
            const last = runs[runs.length - 1];
            if (last && last.ink === ink && last.bg === bg && last.opacity === opacity) {
                last.text += ch;
            } else {
                runs.push({ text: ch, ink, bg, opacity });
            }
        }
        rows.push(runs);
    }

    return (
        <div ref={fitMap} className="relative grid h-full w-full place-items-center overflow-hidden">
            {/* 재기용. 화면 밖에 두되 display:none 은 안 된다 — 크기가 0 이 된다. */}
            <span
                ref={probeRef}
                aria-hidden
                className="pointer-events-none absolute -left-[9999px] top-0 whitespace-pre font-[family-name:var(--font-plex-mono)] leading-[1.32]"
                style={{ fontSize }}
            >
                00000000000000000000
            </span>

            <div
                className={`relative inline-block ${shake ? "shake-crit" : ""}`}
                onAnimationEnd={(e) => { if (e.target === e.currentTarget) onShakeEnd?.(); }}
            >
                <pre
                    aria-label={t("map.label", { depth: state.level.depth })}
                    className="m-0 select-none whitespace-pre font-[family-name:var(--font-plex-mono)] leading-[1.32]"
                    style={{ fontSize }}
                >
                    {rows.map((runs, i) => (
                        <div key={i}>
                            {runs.map((r, j) => (
                                <span key={j} style={{ color: r.ink, backgroundColor: r.bg, opacity: r.opacity }}>
                                    {r.text}
                                </span>
                            ))}
                        </div>
                    ))}
                </pre>
                {/* 원작의 불꽃처럼 글자 한 칸씩 지나간 뒤 사라진다. 지도 글자를 바꾸지
                    않고 그 위에 얹어야, 궤적이 끝난 뒤 벽·물건·괴물이 그대로 남는다. */}
                {projectileCells.map((shot, i) => {
                    const cx = shot.x - ox;
                    const cy = shot.y - oy;
                    if (cx < 0 || cy < 0 || cx >= view.cols || cy >= view.rows) return null;
                    return (
                        <span
                            key={`${shot.x},${shot.y},${i}`}
                            aria-hidden
                            className="pointer-events-none absolute text-center font-[family-name:var(--font-plex-mono)]"
                            style={{
                                left: cx * cell.w,
                                top: cy * cell.h,
                                width: cell.w,
                                height: cell.h,
                                color: shot.ink ?? "var(--rg-text)",
                                fontSize: cell.h / LEADING,
                                lineHeight: `${cell.h}px`,
                            }}
                        >
                            {shot.ch}
                        </span>
                    );
                })}
                {/* **이름표** — 화면 **안**에 서 있고 이름이 있는 사람에게만.
                    화면 밖은 아래의 화살표가 맡는다. */}
                {state.heroes.map((h, i) => {
                    if (!h.nick || h.hp <= 0 || h.x < 0) return null;
                    const cx = h.x - ox;
                    const cy = h.y - oy;
                    if (cx < 0 || cy < 0 || cx >= view.cols || cy >= view.rows) return null;
                    const flash = cellFlashes[`${h.x},${h.y}`];
                    const base = PARTY_BG[i] ?? "var(--rg-bg)";
                    return (
                        <NickTag
                            key={i}
                            nick={h.nick}
                            ink={flash?.ink ?? PARTY_INK[i] ?? INK[i === who ? "hero" : "ally"]}
                            bg={flash?.bg ? `linear-gradient(${flash.bg}, ${flash.bg}), ${base}` : base}
                            opacity={hasRing(h, "stealth") ? 0.35 : 1}
                            cell={cell}
                            left={cx * cell.w}
                            top={cy * cell.h}
                        />
                    );
                })}

                {/* **화면 밖의 동료** — 좁은 화면에서 지도가 나를 따라가면 동료가 잘려 나간다.
                    그 사람 쪽 가장자리에 제 색 화살표와 거리(칸)를 세운다. */}
                {state.heroes.map((h, i) => {
                    if (i === who || h.x < 0) return null;
                    const dx = h.x < ox ? -1 : h.x >= ox + view.cols ? 1 : 0;
                    const dy = h.y < oy ? -1 : h.y >= oy + view.rows ? 1 : 0;
                    if (!dx && !dy) return null;
                    const arrow = ["↖", "↑", "↗", "←", "", "→", "↙", "↓", "↘"][(dy + 1) * 3 + dx + 1];
                    const dist = Math.max(Math.abs(h.x - me.x), Math.abs(h.y - me.y));
                    const tag = h.nick ?? `${i + 1}P`;
                    const hunger = hungerOf(h);
                    const hungerMark = hunger === "Hungry" ? "!" : hunger === "Weak" ? "‼" : hunger === "Faint" ? "×" : "";
                    const hungerLabel = hunger === "Hungry" ? t("hunger.hungry") : hunger === "Weak" ? t("hunger.weak") : hunger === "Faint" ? t("hunger.faint") : "";
                    const downed = h.hp <= 0;
                    return (
                        <span
                            key={i}
                            aria-label={t("map.offscreen", { tag, dist, down: downed ? t("map.downSuffix") : "", hunger: hungerLabel ? `, ${hungerLabel}` : "" })}
                            className="pointer-events-none absolute whitespace-nowrap rounded-[2px] px-1 font-[family-name:var(--font-plex-mono)] text-[11px] font-bold leading-[1.4]"
                            style={{
                                color: PARTY_INK[i],
                                backgroundColor: PARTY_BG[i],
                                outline: `1px solid ${PARTY_INK[i]}`,
                                ...(dx < 0 ? { left: 0 } : dx > 0 ? { right: 0 } : { left: (h.x - ox) * cell.w, transform: "translateX(-50%)" }),
                                ...(dy < 0 ? { top: 0 } : dy > 0 ? { bottom: 0 } : { top: (h.y - oy) * cell.h, transform: dx ? undefined : "translateX(-50%)" }),
                            }}
                        >
                            {dx < 0 || (!dx && dy) ? arrow : ""}
                            {downed ? "†" : "@"}
                            {tag} {dist}
                            {downed && <span className="ml-1 text-[var(--rg-trap)]">{t("map.down")}</span>}
                            {hungerMark && <span title={t("map.hungerTitle", { label: hungerLabel })} className={`ml-1 ${hunger === "Faint" ? "text-[var(--rg-trap)]" : hunger === "Weak" ? "text-[var(--rg-monster)]" : "text-[var(--rg-gold)]"}`}>{hungerMark}</span>}
                            {dx > 0 ? arrow : ""}
                        </span>
                    );
                })}
            </div>
        </div>
    );
}
