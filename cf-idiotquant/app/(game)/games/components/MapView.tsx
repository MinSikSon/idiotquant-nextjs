"use client";

/**
 * 던전 — 고정폭 글자 한 판.
 *
 * 캔버스를 안 쓴다. 80×22 짜리 글자판은 DOM 이 그리는 것이 본업이고, 그러면 글꼴·확대·
 * 선택·스크린리더가 전부 공짜로 따라온다. 예전 게임이 캔버스라 손으로 만들어야 했던
 * 것들이다.
 *
 * **한 칸에 한 엘리먼트를 두지 않는다.** 1,760개를 매 턴 새로 만들면 폰에서 눈에 띄게
 * 느리다. 같은 색이 이어지는 구간을 한 덩어리로 묶어 그린다 — 던전은 바닥과 바위가
 * 길게 이어지므로 실제로는 줄당 대여섯 덩이면 끝난다.
 *
 * **화면이 지도보다 좁으면 나를 따라다닌다.** 폰의 390px 에 80칸을 밀어 넣으면 한 칸이
 * 4.8px 이라 글자가 안 읽힌다. 글자 크기를 재서 들어갈 만큼만 잘라 보여 주고, 창은
 * `@` 를 가운데 둔다.
 */

import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";

import { glyphAt } from "@/lib/rogue/game";
import { hasRing, hungerOf } from "@/lib/rogue/hero";
import { MAP_H, MAP_W, type GameState, type SpiritElement } from "@/lib/rogue/types";
import { zapLight, type ZapCell } from "../zapFx";

/**
 * 협동에서 `heroes` 칸 번호마다의 색. 파티 줄도 이것을 쓴다.
 *
 * **온라인 정원(`MAX_PARTY`, `Rogue.tsx`)만큼 있어야 한다** — 모자라면 `PARTY_INK[p]` 가
 * `undefined` 가 되어 그 사람만 몬스터·벽 색으로 떨어진다(`?? INK[...]` 로 숨죽어 있다).
 */
export const PARTY_INK = ["var(--rg-leader)", "var(--rg-mate)", "var(--rg-third)", "var(--rg-fourth)"];
/** 그 사람의 `@` 밑에 까는 바닥 — 글자색만으로는 작은 글씨에서 여럿이 헷갈린다. */
export const PARTY_BG = ["var(--rg-leader-bg)", "var(--rg-mate-bg)", "var(--rg-third-bg)", "var(--rg-fourth-bg)"];

/** 정령의 원소별 색 — 지도의 `E` 와 고르기 단추(`Rogue.tsx`)의 문양이 같은 값을 읽는다. */
export const SPIRIT_INK: Record<SpiritElement, string> = {
    fire: "var(--rg-spirit-fire)",
    water: "var(--rg-spirit-water)",
    air: "var(--rg-spirit-air)",
    earth: "var(--rg-spirit-earth)",
};

/** 내부 종 키는 유지하고, 지도에는 NetHack처럼 몬스터 부류 기호를 쓴다. */
const MONSTER_GLYPH: Record<string, string> = {
    A: "R", B: "B", C: "C", D: "D", E: "B", F: "F", G: "Y", H: "o",
    I: "E", J: "J", K: "B", L: "l", M: "@", N: "n", O: "o", P: "W",
    Q: "q", R: "S", S: "S", T: "T", U: "&", V: "V", W: "W", X: "m",
    Y: "Y", Z: "Z", p: "P",
};

/** 부류 문자는 공유하되, 잉크색으로 같은 부류의 종을 구분한다. */
const MONSTER_INK: Record<string, string> = {
    A: "var(--rg-nh-brown)", B: "var(--rg-nh-brown)", C: "var(--rg-nh-brown)", D: "var(--rg-nh-red)",
    E: "var(--rg-nh-orange)", F: "var(--rg-nh-green)", G: "var(--rg-nh-brown)", H: "var(--rg-nh-red)",
    I: "var(--rg-nh-light-blue)", J: "var(--rg-nh-orange)", K: "var(--rg-nh-light-cyan)", L: "var(--rg-nh-green)",
    M: "var(--rg-nh-green)", N: "var(--rg-nh-green)", O: "var(--rg-nh-green)", P: "var(--rg-nh-gray)",
    Q: "var(--rg-nh-brown)", R: "var(--rg-nh-red)", S: "var(--rg-nh-green)", T: "var(--rg-nh-brown)",
    U: "var(--rg-nh-red)", V: "var(--rg-nh-red)", W: "var(--rg-nh-black)", X: "var(--rg-nh-magenta)",
    Y: "var(--rg-nh-white)", Z: "var(--rg-nh-green)", p: "var(--rg-nh-black)",
};

/** 글자 색 — **한 곳에서만 정한다.** 화면마다 정하면 같은 `@` 가 달라 보인다. */
const INK: Record<string, string> = {
    hero: "var(--rg-hero)",
    // 동료 — 나와 같은 `@` 이되 **색이 달라야** 「지금 내가 조종하는 쪽」이 보인다.
    ally: "var(--rg-ally)",
    monster: "var(--rg-nh-orange)",
    // 화나지 않은 상점 주인 — 금빛. 화나면 `monster` 로 바뀐다(`glyphAt`).
    shopkeeper: "var(--rg-gold)",
    // 정령술사가 부른 정령 — 원소마다 색이 다르다. 같은 글자 `E` 의 에뮤(몬스터 색·몬스터 바닥)와 갈린다.
    "spirit-fire": SPIRIT_INK.fire,
    "spirit-water": SPIRIT_INK.water,
    "spirit-air": SPIRIT_INK.air,
    "spirit-earth": SPIRIT_INK.earth,
    // 감지 물약으로 벽 너머를 느끼는 것 — **본 것과 색이 달라야 한다.**
    // 같은 색으로 그리면 벽 뒤의 놈이 눈앞에 있는 것처럼 읽힌다.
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

/**
 * 글자 한 줄의 높이 ÷ 글꼴 크기 — 아래 `<pre>` 의 `leading-[1.32]` 와 **같은 수여야 한다.**
 *
 * 이름표가 칸 크기를 재는 데 쓴다. 잰 것은 칸의 폭·높이뿐이라, 거기서 글꼴 크기를
 * 되짚으려면 이 비율이 필요하다(`글꼴 = 칸높이 ÷ 이 값`). 클래스만 고치고 여기를
 * 안 고치면 이름표만 칸 밖으로 삐져나간다 — `test/rogue-layout.test.ts` 가 둘을 맞춰 본다.
 */
const LEADING = 1.32;

/**
 * 지도 위의 **이름표** — 넉 자를 2×2 로, 그 사람이 선 **한 칸에** 앉힌다.
 *
 * ── 왜 칸 안에 그리나 ────────────────────────────────────────────────
 * 지도는 고정폭 글자판 한 장이라(`못 박은 규칙 4`) 한 칸에 두 칸짜리를 넣으면 **그 줄의
 * 오른쪽이 통째로 밀린다** — 벽 `|` 이 위아래 줄과 어긋난다. 그래서 폭이 정확히 한 칸인
 * 상자를 그 칸 **위에 덮는다.** 덮는 것은 제 `@` 하나뿐이라 가리는 것도 없다.
 *
 * ── 크기 ────────────────────────────────────────────────────────────
 * 390px 에서 한 칸은 **7.8 × 17.16px**. 넉 자를 한 줄에 놓으면 글자 하나가 1.95px 라
 * 브라우저가 그리지도 못한다(재 봤다 — 얼룩으로 나온다). **두 줄로 나누면** 줄당
 * 8.58px 을 쓰고, 가로만 눌러(SVG `textLength`) 두 글자를 한 칸 폭에 앉힌다.
 * 한 글자 이름은 작게 줄일 까닭이 없다 — 한글 한 글자와 기호 하나는 칸 전체를 쓴다.
 * 세로를 안 줄이는 것이 핵심이다 — 균등 축소면 6.5px 로 떨어진다.
 *
 * ── 안 그리는 때 ────────────────────────────────────────────────────
 * **쓰러진 사람에게는 안 붙인다.** `†` 를 덮어 버리면 생사가 지도에서 안 보인다.
 * 이름이 없으면(혼자 하는 판) 당연히 안 붙는다 — `@` 그대로다.
 */
function NickTag({ nick, ink, bg, opacity = 1, cell, left, top }: {
    nick: string;
    ink: string;
    /** `background` 로 그대로 쓴다 — 번쩍임은 **반투명이라 겹쳐 깔아야** 밑의 `@` 가 안 비친다. */
    bg?: string;
    opacity?: number;
    cell: { w: number; h: number };
    left: number;
    top: number;
}) {
    const chars = Array.from(nick);
    // 한 자는 칸 전체, 두 자는 위아래로 한 자씩(한글도 칸 폭을 다 쓴다), 서너 자는 2×2.
    // 글자마다 제 자리를 따로 갖게 해서 한글과 영문이 섞여도 자리가 안 밀린다.
    const cols = chars.length > 2 ? 2 : 1;
    const rows = Math.ceil(chars.length / cols);
    const font = cell.h / rows;
    // 틈은 **칸의 바깥 끝에만** 넉넉히 둔다. 획이 글자 폭(advance)보다 오른쪽으로 더 나가는
    // 글꼴(굵기를 흉내 낸 한글 등)은 맨 오른쪽 열의 끝만 칸 밖으로 잘린다 — 오른쪽 끝을 조금 더 비운다.
    // 가운데 틈까지 넓히면 글자만 작아진다(자리마다 양옆 15% 를 비웠더니 가운데가 30% 비었다).
    const edgeL = cell.w * 0.04;
    const edgeR = cell.w * 0.08;
    const gap = cell.w * 0.04;
    const glyphW = (cell.w - edgeL - edgeR - (cols - 1) * gap) / cols;
    const glyphH = font * 0.92;
    // **SVG 의 `textLength` 로 누른다.** 전에는 CSS `scaleX` 로 눌렀는데, 누르기 전 글자
    // 상자가 칸보다 훨씬 넓어지는 때(한 자 · 서너 자 — 절반 아래로 눌러야 한다)에 기기에 따라
    // 글자가 잘렸다(두 자는 거의 안 눌러서 멀쩡했다). `textLength` + `spacingAndGlyphs` 는
    // 브라우저가 **그 글자를 정확히 그 폭에 그린다** — 글꼴 폭을 재지도 짐작하지도 않는다.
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
                // 세로도 줄 높이를 꽉 채우면 한글 받침이 아래 칸 밖으로 잘린다 — 줄의 92% 로 그린다.
                style={{ fill: ink, fontSize: glyphH }}
            >
                {chars.map((ch, i) => {
                    const wide = /[\p{Script=Hangul}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Extended_Pictographic}]/u.test(ch);
                    // 안 누른 폭의 짐작 — **누를지 말지만** 가른다(영문 두 자는 칸보다 좁아 안 넓힌다).
                    // 전각은 1em, 영문·숫자는 지도 글자 폭(`cell.w`, 글꼴 `cell.h / LEADING`)의 환산.
                    const natural = wide ? glyphH : cell.w * (glyphH / (cell.h / LEADING));
                    const squeeze = natural > glyphW;
                    const x0 = edgeL + (i % cols) * (glyphW + gap);
                    return (
                        <text
                            key={i}
                            x={squeeze ? x0 : x0 + glyphW / 2}
                            // 기준선을 직접 잡는다 — `dominant-baseline: central` 은 브라우저마다 달라 한글이
                            // 아래로 처졌다. 한글 획의 가운데(기준선 위 약 0.29em, 390px 에서 쟀다)를 줄 가운데에 둔다.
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
    /** 이 화면이 **조종하는** 영웅. 지도는 그 사람을 가운데 두고, 그 사람만 밝게 그린다. */
    who?: number;
    cellFlashes?: Record<string, CellFlash>;
    /** 엔진이 기록한 투사체 궤적. 화면은 한 칸씩 잠깐 드러내기만 한다. */
    projectileCells?: ZapCell[];
    /** 지팡이가 이미 지나간 칸. 발사 중에만 주변 지형을 비춘다. */
    projectileLight?: ZapCell[];
    shake?: boolean;
    /** 흔들기 연출이 끝났다 — 부모가 `shake` 를 내린다. */
    onShakeEnd?: () => void;
}) {
    const t = useTranslations("gameUi");
    const probeRef = useRef<HTMLSpanElement>(null);
    const [fontSize, setFontSize] = useState(13);
    const [cell, setCell] = useState({ w: 8.4, h: 17 });
    const [view, setView] = useState({ cols: MAP_W, rows: MAP_H });

    // 글자 한 칸이 실제로 몇 px 인지 재 본다. 글꼴이 늦게 와도 다시 잰다.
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
            // 폰에서 22줄 전체가 들어가는 높이라면 글자를 키워 남는 칸을 지도에 쓴다.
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

    // **조종하는 사람을 가운데 둔다** — 온라인이면 화면마다 가운데가 다르다.
    const me = state.heroes[who] ?? state.heroes[0];
    const ox = clamp(me.x - Math.floor(view.cols / 2), 0, MAP_W - view.cols);
    const oy = clamp(me.y - Math.floor(view.rows / 2), 0, MAP_H - view.rows);

    // 지팡이의 빛은 화면에서만 보인다. 탐험 기록(flags)은 건드리지 않고, 발사체가
    // 지나간 칸과 바로 곁 칸만 이 프레임의 지도에 비춘다.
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
            // 은신 반지는 지도의 흐린 기억처럼 캐릭터와 이름표를 함께 옅게 보이게 한다.
            const opacity = characterIndex >= 0 && hasRing(state.heroes[characterIndex], "stealth") ? 0.35 : 1;
            // 협동이면 `@` 는 **사람마다 정한 색** — 조종을 넘겨도 누가 누구인지 안 바뀐다.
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
        // 지도는 가운데에 선다. 왼쪽에 붙여 두면 넓은 화면에서 던전이 한쪽 구석에 몰리고
        // 오른쪽 절반이 통째로 검은 여백이 된다 — 예전 게임이 겪은 그 자리다.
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
                                // 투사체도 지도와 같은 문자다. 별도 광원·바탕을 까면 글자
                                // 던전 위에 게임 밖의 그래픽 하나가 얹힌 것처럼 보인다.
                                // 지팡이는 제 색으로 날아간다(`ZAP_FX`) — 무엇을 쐈는지가 궤적에서 갈린다.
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
                    // **번쩍임이 이름표를 이긴다.** 이름표가 그 칸을 통째로 덮으므로, 아래
                    // `<pre>` 에 칠한 피격·치유 색이 이름표 뒤로 숨는다 — 이름을 지은 사람만
                    // 맞아도 나아도 화면이 가만히 있게 된다.
                    //
                    // 번쩍임의 바닥색은 **반투명**이라 그대로 깔면 밑의 `@` 가 이름표 글자와
                    // 겹쳐 비친다. 제 바닥색 **위에 겹쳐** 깐다.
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
                    // 이름이 있으면 `2P` 대신 그것을 적는다 — 여기는 한 칸이 아니라 띄운
                    // 표라서 넉 자가 그대로 들어간다.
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
