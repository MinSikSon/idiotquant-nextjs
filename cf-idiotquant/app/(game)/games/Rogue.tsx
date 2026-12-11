"use client";

/**
 * Rogue — 화면.
 *
 * **규칙은 여기 없다.** `lib/rogue/game.ts` 의 `perform(state, cmd)` 하나가 판을 바꾸고
 * 이 파일은 명령을 만들어 보내고 돌아온 것을 그린다. 「계단 위인가」 같은 판단을 여기
 * 적기 시작하면 규칙이 두 벌이 되고, 어느 날 한쪽만 바뀐다 — 예전 게임이 무너진 자리다.
 *
 * 단추가 잠기는 이유만은 화면이 안다(`stairsHere` 따위). 그것도 **판단이 아니라 값을
 * 읽는 것**이라 규칙이 두 벌이 되지 않는다. 눌러도 규칙이 한 번 더 막는다.
 *
 * ── 배낭이 조작의 중심이다 ───────────────────────────────────────────────
 * 원작은 `w`(쥔다)·`W`(입는다)·`P`(낀다) 처럼 **행동마다 키가 따로**다. 키보드에서는
 * 그게 빠르지만, 폰에서 그 키들을 단추로 다 세우면 열 개가 넘고 그중 대부분이 늘
 * 잠겨 있다. 그래서 **물건을 먼저 고르고 할 일을 고른다** — 갑옷을 누르면 「입는다」가
 * 뜬다. 키는 원작 그대로 살아 있다.
 */

import { PageShareTools } from "@/components/page-share";
import { useCallback, useRef, useState } from "react";
import { useLocale, useMessages } from "next-intl";
import { rogueLocale, setRogueLocale, tr, trRich, trText } from "@/lib/rogue/i18n";
import type { DataConnection, Peer } from "peerjs";
import { loadOnlineConfig, onlineErrorMessage } from "@/lib/rogue/online";

import {
    type Command,
    type Sighting,
    NICK_MAX,
    bestiaryProgress,
    bestiarySlots,
    cleanNick,
    enchantTarget,
    joinGame,
    leaveGame,
    newGame,
    perform,
    partyAmulet,
    score,
    setNick,
    standing,
    survey,
    setChest,
    spiritWait,
    tombScore,
    TRANSMUTE_SWALLOW_CHANCE,
} from "@/lib/rogue/game";
import { TRANSMUTE_ALTAR_USES } from "@/lib/rogue/dungeon";
import {
    ARMORS,
    AMULETS,
    AMULET_EFFECTS,
    ENCHANT_MAX,
    CHEST_SLOTS,
    MELT_RETURN,
    POTIONS,
    RING_EFFECTS,
    RINGS,
    SCROLLS,
    WANDS,
    WEAPONS,
    HAND_THROWN_AMMO,
    describe,
    defenseOf,
    isThrowable,
    itemChar,
    itemInk,
    itemDepthRange,
    makeItem,
    weaponSkillOf,
} from "@/lib/rogue/items";
import {
    type CodexCategory,
    type CodexEntry,
    CODEX_ENTRIES,
    itemCodexProgress,
    itemCodexStage,
    weaponCodexSource,
    rareStartSource,
} from "@/lib/rogue/codexData";
import { DETAIL, isDetail } from "@/lib/rogue/combat";
import { runHighlights } from "@/lib/rogue/runHighlights";
import { armorSkillLevel, armorSkillRankName, heldPickAxe, heroArmor, heroConstitution, isDualWielding, rapidFireOf, heroArmorClass, heroDexterity, heroStr, hungerOf, prayerTimeoutLimit, weaponSkillBonus, weaponSkillLevel, weaponSkillName, weaponSkillRankName, wornAmulet, wornRings } from "@/lib/rogue/hero";
import {
    bury,
    clear,
    graves,
    load,
    loadBestiary,
    loadItemCodex,
    loadChest,
    loadItemUsage,
    loadSpecials,
    deserialize,
    save,
    saveBestiary,
    saveItemCodex,
    saveChest,
    saveItemUsage,
    saveSpecials,
    serialize,
    type Tomb,
    type TombHero,
    type TombItem,
} from "@/lib/rogue/storage";
import { T, idx, fountainAt, type GameState, type Item, type ItemKind, type SpiritElement } from "@/lib/rogue/types";
import { SPIRIT_GLYPHS, SPIRIT_NAMES } from "@/lib/rogue/monsters";
import { ADVANCE_LEVEL, ALIGNMENT_NAME, ARMOR_SKILL_MAX, ORIGIN_ALIGNMENT, ORIGINS, ORIGIN_LIST, RACE_NAME, SPIRIT_COOLDOWN, WEAPON_SKILL_MAX, type HeroOrigin, type OriginDef } from "@/lib/rogue/origins";
import { sharedRun, sharedRunUrl } from "@/lib/rogue/share";

import Desk, { type DeskHandle, type DeskMode } from "./components/Desk";
import MapView, { PARTY_BG, PARTY_INK, SPIRIT_INK, type CellFlash } from "./components/MapView";
import { ZAP_FX, zapFrames, zapImpact, type ZapCell } from "./zapFx";
import Panel from "./components/Panel";
import TouchPad, { repeatWhileHeld, type PadAction } from "./components/TouchPad";
import { monsterArt } from "./monsterArt";
import { billOf, forSale, inShop, price, shopkeeperOf } from "@/lib/rogue/shop";

const FLOOR_EVENT_BANNER: Record<string, { title: string; desc: string; icon: string }> = {
    fog: {
        get title() { return tr("rogueUi.FLOOR_EVENT_BANNER.m1"); },
        get desc() { return tr("rogueUi.FLOOR_EVENT_BANNER.m2"); },
        icon: "🌫️",
    },
    frenzy: {
        get title() { return tr("rogueUi.FLOOR_EVENT_BANNER.m3"); },
        get desc() { return tr("rogueUi.FLOOR_EVENT_BANNER.m4"); },
        icon: "⚡",
    },
    vault: {
        get title() { return tr("rogueUi.FLOOR_EVENT_BANNER.m5"); },
        get desc() { return tr("rogueUi.FLOOR_EVENT_BANNER.m6"); },
        icon: "💰",
    },
    armory_floor: {
        get title() { return tr("rogueUi.FLOOR_EVENT_BANNER.m7"); },
        get desc() { return tr("rogueUi.FLOOR_EVENT_BANNER.m8"); },
        icon: "⚔️",
    },
};

function runGoals(depth: number, hasAmulet: boolean, won: boolean) {
    return [
        { label: tr("rogueUi.runGoals.m1"), done: depth >= 5 },
        { label: tr("rogueUi.runGoals.m2"), done: depth >= 10 },
        { label: tr("rogueUi.runGoals.m3"), done: depth >= 20 },
        { label: tr("rogueUi.runGoals.m4"), done: depth >= 26 },
        { label: tr("rogueUi.runGoals.m5"), done: hasAmulet },
        { label: tr("rogueUi.runGoals.m6"), done: won },
    ];
}

function RunGoalList({ depth, hasAmulet, won }: { depth: number; hasAmulet: boolean; won: boolean }) {
    const goals = runGoals(depth, hasAmulet, won);
    const achieved = goals.filter((goal) => goal.done).length;
    const next = goals.find((goal) => !goal.done);

    return (
        <section aria-label={tr("rogueUi.RunGoalList.m3")} className="rounded border border-[var(--rg-line-soft)] bg-[var(--rg-raised)] p-3">
            <div className="mb-2 flex items-center justify-between gap-2">
                <h3 className="font-bold text-[var(--rg-strong)]">{tr("rogueUi.RunGoalList.m3")}</h3>
                <span className="text-xs font-semibold text-[var(--rg-label)]">{trRich("rogueUi.RunGoalList.m1", { achieved: achieved, length: goals.length })}</span>
            </div>
            <ul className="grid grid-cols-1 gap-1.5 text-sm sm:grid-cols-2">
                {goals.map((goal) => (
                    <li key={goal.label} className={`flex items-center gap-2 rounded bg-[var(--rg-bg)] px-2.5 py-1.5 ${goal.done ? "text-[var(--rg-strong)]" : "text-[var(--rg-faint)]"}`}>
                        <span aria-hidden="true" className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${goal.done ? "border-[var(--rg-amulet)] bg-[var(--rg-amulet)] text-[var(--rg-bg)]" : "border-[var(--rg-line)]"}`}>
                            {goal.done ? "✓" : "·"}
                        </span>
                        <span>{goal.label}</span>
                    </li>
                ))}
            </ul>
            {next && <p className="mt-2 text-xs text-[var(--rg-faint)]">{trRich("rogueUi.RunGoalList.m2", { label: next.label })}</p>}
        </section>
    );
}

/** 기록 한 줄 — 협동의 앞머리를 그 사람 색으로 칠하고, 이름이 있으면 `1P` 대신 쓴다. */
/**
 * 계산 줄 두 줄 — **엔진이 적은 것을 그대로 접어 보여 준다.**
 *
 * 기록에 이렇게 한 줄로 들어온다:
 *
 * ```
 * · 명중 굴림: 나 13(d20 굴림)
 *   13+2(숙련)+3(힘)+2(진은검)=20(명중)
 * ```
 *
 * 제목 아래 산식은 한 칸 들여 엔진이 준 줄바꿈만 그린다. 화면은 숫자를 만들거나 계산하지
 * 않는다(못 박은 규칙 1).
 */
function Roll({ text }: { text: string }) {
    const body = text.slice(DETAIL.length);
    const [title, formula] = body.split("\n", 2);
    return (
        <span className="block">
            <span className="block font-bold text-[var(--rg-label)]">{title}</span>
            {formula && <span className="block pl-2 text-[var(--rg-text)]">{formula}</span>}
        </span>
    );
}

/** 지난 판 날짜 — 한국어는 예전처럼 브라우저 기본 형식, 다른 언어는 그 언어 형식. */
function dateLocale(): string | undefined {
    return rogueLocale() === "ko" ? undefined : rogueLocale();
}

function Msg({ text, heroes }: { text: string; heroes: GameState["heroes"] }) {
    // 계산 줄에는 협동 앞머리가 안 붙는다(`game.say`) — 그래서 먼저 걸러도 안전하다.
    if (isDetail(text)) return <Roll text={text} />;
    const turn = /^(T:\d+ )/.exec(text);
    const body = turn ? text.slice(turn[0].length) : text;
    // 엔진은 저장·협동 동기화가 흔들리지 않도록 `1P`라는 붙박이 표식을 남긴다. 화면만
    // 그 표식을 이름으로 읽는다 — 이름을 바꿔도 지난 기록과 네트워크 판의 문법은 같다.
    // `▸`는 행동한 사람, 없는 것은 허기처럼 그 사람의 상태가 바뀐 기록이다.
    const m = /^([1-4])P(▸)? /.exec(body);
    // 네트워크 안내(`note`)는 한국어 원문으로 쌓인다 — 화면에서 지금 언어로 바꾼다.
    if (!m) return <>{trText(text)}</>;
    const who = Number(m[1]) - 1;
    const label = heroes[who]?.nick ?? `${m[1]}P`;
    return (
        <>
            {turn?.[1]}
            <span className="font-bold" style={{ color: PARTY_INK[who] }}>
                {label}{m[2] ?? ""}
            </span>{" "}
            {trText(body.slice(m[0].length))}
        </>
    );
}

function RunHighlights({ logs, heroes }: { logs: string[]; heroes?: GameState["heroes"] }) {
    const { dangers, finds } = runHighlights(logs);
    if (dangers.length === 0 && finds.length === 0) return null;

    const groups = [
        { title: tr("rogueUi.groups.m1"), icon: "⚠", entries: dangers, ink: "var(--rg-trap)" },
        { title: tr("rogueUi.groups.m2"), icon: "✦", entries: finds, ink: "var(--rg-amulet)" },
    ];

    return (
        <section className="mb-3 rounded-[4px] border border-[var(--rg-line)] bg-[var(--rg-raised)] p-3">
            <h4 className="mb-2 text-sm font-bold text-[var(--rg-strong)]">{tr("rogueUi.RunHighlights.m1")}</h4>
            <div className="grid gap-3 sm:grid-cols-2">
                {groups.map((group) => group.entries.length > 0 && (
                    <div key={group.title} className="min-w-0">
                        <h5 className="mb-1 text-xs font-bold" style={{ color: group.ink }}>
                            {group.icon} {group.title}
                        </h5>
                        <ul className="space-y-1.5 text-xs leading-relaxed text-[var(--rg-muted)]">
                            {group.entries.map(({ log }, index) => (
                                <li key={`${index}:${log}`} className="break-words rounded bg-[var(--rg-bg)] px-2 py-1.5">
                                    {heroes ? <Msg text={log} heroes={heroes} /> : log}
                                </li>
                            ))}
                        </ul>
                    </div>
                ))}
            </div>
        </section>
    );
}

/**
 * 직업 표 — **지도의 물건 글자를 그 물건 색으로** 세운다(`]` 갑옷 · `)` 무기 · `!` 포션 ·
 * `?` 주문서). 이름과 표를 여러 화면이 함께 쓰므로 한 자리에서 그린다.
 */
function OriginTag({
    origin,
    nick,
    title = false,
    level,
}: {
    origin?: HeroOrigin;
    nick?: string;
    title?: boolean;
    /** 전직(`ADVANCE_LEVEL`) 여부를 가른다. 없으면 늘 기본 이름 — 방 만들기·손님 화면처럼
        레벨이 아직 뜻이 없는 자리에서 쓴다. */
    level?: number;
}) {
    const o = ORIGINS[origin ?? "knight"];
    if (!o) return null;
    const advanced = (level ?? 0) >= ADVANCE_LEVEL;
    return (
        <>
            {/* **이름이 있으면 직업 앞에 선다.** 직업만 적힌 화면에서는 「누구의 근위대인가」가
                안 보인다 — 지도·상태 줄에서 이름으로 찾아 놓고 여기서 못 찾으면 헛걸음이다.
                혼자 한 판에는 이름이 없어 이 자리가 통째로 빈다(예전 그대로). */}
            {nick && <span className="font-bold">{nick} · </span>}
            <span className="font-[family-name:var(--font-plex-mono)] font-bold" style={{ color: o.iconInk }}>
                {o.icon}
            </span>{" "}
            {advanced ? o.advancedName : o.name}
            {title && <span className="text-[var(--rg-faint)]"> ({advanced ? o.advancedTitle : o.title})</span>}
        </>
    );
}

const ORIGIN_STATS = [
    { key: "baseStr", short: "St", get name() { return tr("rogueUi.ORIGIN_STATS.m1"); }, get description() { return tr("rogueUi.ORIGIN_STATS.m2"); } },
    { key: "baseDex", short: "Dx", get name() { return tr("rogueUi.ORIGIN_STATS.m3"); }, get description() { return tr("rogueUi.ORIGIN_STATS.m4"); } },
    { key: "baseCon", short: "Co", get name() { return tr("rogueUi.ORIGIN_STATS.m5"); }, get description() { return tr("rogueUi.ORIGIN_STATS.m6"); } },
    { key: "baseInt", short: "In", get name() { return tr("rogueUi.ORIGIN_STATS.m7"); }, get description() { return tr("rogueUi.ORIGIN_STATS.m8"); } },
    { key: "baseWis", short: "Wi", get name() { return tr("rogueUi.ORIGIN_STATS.m9"); }, get description() { return tr("rogueUi.ORIGIN_STATS.m10"); } },
    { key: "baseCha", short: "Ch", get name() { return tr("rogueUi.ORIGIN_STATS.m11"); }, get description() { return tr("rogueUi.ORIGIN_STATS.m12"); } },
] as const;

function OriginStatRadar({ origin, className }: { origin: OriginDef; className: string }) {
    const point = (index: number, radius: number) => {
        const angle = -Math.PI / 2 + index * Math.PI / 3;
        return { x: 90 + Math.cos(angle) * radius, y: 80 + Math.sin(angle) * radius };
    };
    const outline = (radius: number) => ORIGIN_STATS.map((_, index) => {
        const { x, y } = point(index, radius);
        return `${x},${y}`;
    }).join(" ");
    const values = ORIGIN_STATS.map((stat, index) => point(index, 52 * origin[stat.key] / 18));

    return (
        <svg aria-hidden="true" viewBox="0 0 180 160" className={className}>
            {[6, 12, 18].map((score) => <polygon key={score} points={outline(52 * score / 18)} fill="none" stroke="var(--rg-line)" strokeWidth="1" />)}
            {ORIGIN_STATS.map((stat, index) => {
                const edge = point(index, 52);
                const label = point(index, 72);
                const value = origin[stat.key];
                return (
                    <g key={stat.key}>
                        <line x1="90" y1="80" x2={edge.x} y2={edge.y} stroke="var(--rg-line-soft)" />
                        <text x={label.x} y={label.y} textAnchor="middle" dominantBaseline="middle" fill={value >= 15 ? "var(--rg-gold)" : "var(--rg-muted)"} fontSize="11" fontWeight={value >= 15 ? "bold" : "normal"}>{stat.short} {value}</text>
                    </g>
                );
            })}
            <polygon points={values.map(({ x, y }) => `${x},${y}`).join(" ")} fill="var(--rg-gold)" fillOpacity="0.22" stroke="var(--rg-gold)" strokeWidth="2" strokeLinejoin="round" />
            {values.map(({ x, y }, index) => <circle key={ORIGIN_STATS[index].key} cx={x} cy={y} r="2.5" fill="var(--rg-gold)" />)}
        </svg>
    );
}

/** 상대 책상의 이름 — 온라인에서 상대 줄에 붙는다. */
const DESK_DOING: Record<DeskMode, string> = { none: "", get pack() { return tr("rogueUi.DESK_DOING.m1"); }, get picker() { return tr("rogueUi.DESK_DOING.m2"); }, get aim() { return tr("rogueUi.DESK_DOING.m3"); } };

const KEY_DIRS: Record<string, [number, number]> = {
    h: [-1, 0], ArrowLeft: [-1, 0],
    l: [1, 0], ArrowRight: [1, 0],
    k: [0, -1], ArrowUp: [0, -1],
    j: [0, 1], ArrowDown: [0, 1],
    y: [-1, -1], u: [1, -1], b: [-1, 1], n: [1, 1],
};

/**
 * 한 화면 협동의 키 — **사람마다 3×3 한 덩이 · 배낭 하나**뿐이다.
 *
 * 덩이의 테두리 여덟이 방향이고 **가운데가 확인**이다(`QWE/ASD/ZXC` 의 `S`,
 * `UIO/JKL/M,.` 의 `K`). 걸을 때는 행동, 배낭·고르기에서는 고르기다.
 *
 * 행동 키는 발밑을 읽어 할 일을 고른다: 물건이 있으면 줍고, 계단이면 내려가고, 아니면
 * 뒤진다(한 턴 쉬는 셈). 마시기·읽기 같은 나머지는 **자기 배낭**을 열어서 한다.
 * 키는 `e.code`(자판 자리)로 읽는다 — 한글 입력 상태에서도 같다.
 */
const COOP_KEYS: { dirs: Record<string, [number, number]>; act: string[]; pack: string[]; cancel: string[] }[] = [
    // 방장 — 왼손
    {
        dirs: {
            KeyW: [0, -1], KeyA: [-1, 0], KeyX: [0, 1], KeyD: [1, 0],
            KeyQ: [-1, -1], KeyE: [1, -1], KeyZ: [-1, 1], KeyC: [1, 1],
        },
        // Space 는 안 쓴다 — 맥북에서는 두 사람 엄지가 다 닿는 한가운데다.
        act: ["KeyS"],
        pack: ["Tab", "KeyR"],
        // **닫기는 사람마다 따로다** — Esc 는 하나라 둘의 판을 한꺼번에 닫는다.
        cancel: ["KeyF"],
    },
    // 동료 — 오른손. 방장의 거울이다: UIO/JKL/M,. = QWE/ASD/ZXC, P = R.
    // (오른쪽 Shift 는 안 쓴다 — `?` 를 누르려다 배낭이 열린다.)
    {
        dirs: {
            KeyI: [0, -1], KeyJ: [-1, 0], Comma: [0, 1], KeyL: [1, 0],
            KeyU: [-1, -1], KeyO: [1, -1], KeyM: [-1, 1], Period: [1, 1],
            ArrowUp: [0, -1], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowRight: [1, 0],
        },
        act: ["KeyK", "Enter"],
        pack: ["KeyP"],
        cancel: ["Semicolon"],
    },
];

/** 온라인 방 코드 앞에 붙는 이름 — 공개 PeerJS 브로커에서 남의 방과 안 겹치게. */
const PEER_PREFIX = "idiotquant-rogue-";
/** 들어 있던 방 — 새로고침해도 다시 잇는다. */
const ROOM_KEY = "rogue-room";
/** 지도에 적을 이름 — **판이 아니라 그 사람의 것**이라 저장 판과 따로 둔다. */
const NICK_KEY = "rogue-nick";
const RETRY_MS = 3000;

/**
 * 방 상태는 탭마다 따로 둔다. 같은 아이폰 Safari에서 초대 링크를 새 탭으로 열어
 * 방장과 손님을 시험할 때 localStorage 를 쓰면 한 탭의 역할이 다른 탭을 덮어쓴다.
 * sessionStorage 는 새로고침에는 남고 탭이 닫히면 정리된다.
 */
function readRoomRecord(): { role?: string; code?: string; origin?: HeroOrigin } | null {
    try {
        const current = sessionStorage.getItem(ROOM_KEY);
        if (current) return JSON.parse(current);
        // 한 번만 옛 저장을 현재 탭으로 옮긴다. 옛 localStorage 키를 남겨 두면 다음 탭도
        // 같은 방장/손님 역할을 물려받으므로 옮긴 뒤 지운다.
        const legacy = localStorage.getItem(ROOM_KEY);
        if (!legacy) return null;
        sessionStorage.setItem(ROOM_KEY, legacy);
        localStorage.removeItem(ROOM_KEY);
        return JSON.parse(legacy);
    } catch {
        return null;
    }
}

function writeRoomRecord(room: { role: "host" | "guest"; code: string; origin?: HeroOrigin }): void {
    try {
        sessionStorage.setItem(ROOM_KEY, JSON.stringify(room));
        localStorage.removeItem(ROOM_KEY);
    } catch { }
}

function clearRoomRecord(): void {
    try {
        sessionStorage.removeItem(ROOM_KEY);
        localStorage.removeItem(ROOM_KEY);
    } catch { }
}

/**
 * 그 방에서 **이미 고른 직업** — 없으면 아직 안 골랐다.
 *
 * 고르기는 한 번이면 된다. 그런데 끊겨서 다시 잇는 길도 `joinRoom` 을 지나고, 그때
 * 넘어오는 `origin` 은 **처음 붙을 때의 값**이라 비어 있다(그 사이에 골랐으므로).
 * 그래서 「고를 것인가」는 클로저가 아니라 **적어 둔 것**을 봐야 한다 — 안 그러면
 * 끊길 때마다 고르기 창이 다시 뜬다.
 *
 * 방 코드가 다르면 안 쓴다 — 나갔다 다른 방에 들어간 사람에게 옛 직업을 먹이면 안 된다.
 */
/** `.` 토글 사격의 한 발 — 지팡이는 휘두르고(`zap`), 화살·투척 무기는 던진다(`throw`, 활을 쥐었으면 엔진이 쏜다). */
function fireCommand(shot: NonNullable<ReturnType<typeof rapidFireOf>>, dx: number, dy: number): Command {
    return shot.kind === "zap"
        ? { t: "zap", letter: shot.item.letter!, dx, dy }
        : { t: "throw", letter: shot.item.letter!, dx, dy };
}

function savedOrigin(code: string): HeroOrigin | undefined {
    try {
        const r = readRoomRecord();
        if (!r || r.code !== code || typeof r.origin !== "string") return undefined;
        return r.origin in ORIGINS ? (r.origin as HeroOrigin) : undefined;
    } catch {
        return undefined;
    }
}

/** 기억해 둔 이름. 없거나 못 읽으면 빈 값. */
function savedNick(): string | undefined {
    try {
        return cleanNick(localStorage.getItem(NICK_KEY));
    } catch {
        return undefined;
    }
}

/**
 * 이름을 묻는다 — **온라인에 들어설 때만.** 혼자 하는 판은 이름이 필요 없다(`@` 그대로).
 *
 * `ask` 가 거짓이면 기억해 둔 것을 그대로 쓴다 — 초대 링크로 들어온 사람에게 창이 먼저
 * 뜨는 것을 막는다. 취소하면 `undefined`, 그러면 이름표 없이 `@` 로 논다.
 */
function askNick(ask = true): string | undefined {
    const had = savedNick();
    if (!ask) return had;
    let typed: string | null;
    try {
        typed = window.prompt(tr("rogueUi.askNick.m1", { NICK_MAX }), had ?? "");
    } catch {
        // 앱 내 브라우저에서 prompt를 지원하지 않아도 접속은 계속한다.
        return had;
    }
    if (typed === null) return had;
    const nick = cleanNick(typed);
    try {
        if (nick) localStorage.setItem(NICK_KEY, nick);
        else localStorage.removeItem(NICK_KEY);
    } catch { }
    return nick;
}

/**
 * 온라인에서 오가는 말. **방장이 순서를 정한다** — 손님의 명령도 방장에게 갔다가
 * 방장이 적용한 순서대로 되돌아온다. 엔진이 결정적이라 같은 판에 같은 순서면 같은 판이다
 * (`test/rogue-coop.test.ts`).
 *
 * **방장은 이제 손님을 여럿(`MAX_PARTY - 1`) 받는다.** 그래서 방장이 보내는 것은 전부
 * **모든 이어진 손님에게 뿌린다**(`broadcast`) — 예전에는 손님이 하나라 「보낸다」와
 * 「그 사람에게 보낸다」가 같은 말이었다.
 */
type NetMsg =
    | { t: "init"; state: string }
    | { t: "cmd"; cmd: Command }
    // 손님이 이으면 먼저 제 출신과 이름을 알린다 — 방장이 그 직업으로 동료를 세운다.
    // **이름은 믿고 그리는 값이 아니다** — 받는 쪽이 `cleanNick` 으로 다시 다듬는다.
    // 상자도 같이 보낸다 — **손님의 상자는 손님 브라우저의 것**이라 방장이 알 길이 없다.
    // **자리표(`guestKey`)도 같이 보낸다** — 방장이 이 값으로 「돌아온 그 사람」을 고른다.
    | { t: "hello"; origin: HeroOrigin; nick?: string; chest?: Item[]; guestKey: string }
    // **아직 안 골랐다** — 방장이 지금 누구누구인지부터 묻는다. 이게 있어야 손님이
    // **보고** 고를 수 있다. 이 말로는 판에 들어가지 않는다(자리도 안 차지한다).
    | { t: "peek" }
    // 그 답 — **지금 판에 있는 모두**(방장 + 이미 들어온 손님들)의 출신·이름.
    // 판을 통째로 보내지 않는 까닭은, 아직 손님이 아니기 때문이다.
    | { t: "room"; party: { origin: HeroOrigin; nick?: string }[] }
    // **나간다는 인사.** 이것 없이 끊기면 사고(망 끊김)로 보고 자리를 지켜 기다린다.
    | { t: "bye" }
    // **방장이 내보냈다.** `bye` 와 갈라 둔다 — 손님 화면에 적는 까닭이 다르고,
    // 이쪽은 **그 손님을 다시 안 받는다**(`banned`).
    | { t: "kick" }
    // **방이 이미 찼다** — 정원(`MAX_PARTY`)을 넘겨 붙은 손님에게 보낸다. 자리도 안 주고
    // 곧바로 끊는다.
    | { t: "full" }
    // 살아 있다는 신호. WebRTC 는 상대가 창을 닫아도 한참 「열림」으로 남는다.
    | { t: "ping" }
    // 게임 오버 뒤 다음 판의 직업을 다시 고른다. 방장이 `round`를 열고, 손님은 같은
    // 번호에 자기 선택만 돌려 보낸다 — 늦게 온 지난 선택이 다음 판에 섞이지 않는다.
    | { t: "rematch"; round: number; origin?: HeroOrigin; party?: { origin: HeroOrigin; nick?: string }[] }
    // 내 책상에 무엇이 떠 있나 — 상대 화면이 「2P 배낭 보는 중」을 적는다. `who` 없이
    // 오면 방장이 보낸 것이다(방장은 자신의 `heroes` 칸 번호를 모르는 사람이 없다).
    | { t: "ui"; mode: DeskMode; who?: number };

/** 온라인 방의 정원 — 방장 + 손님 셋. */
const MAX_PARTY = 4;

/**
 * 이 브라우저의 **붙박이 손님 자리표.** 한 번 만들면 계속 쓴다(`localStorage`).
 *
 * 손님이 하나뿐이던 시절에는 「대기석에 있으면 그 사람」으로 충분했다. 손님이 여럿이면
 * **누가 돌아왔는지**를 가려야 하고, 이 값이 그 열쇠다 — 방장은 이 값으로 `state.benched`
 * 를 뒤진다(`joinGame`). 방마다 다를 필요는 없다: 어느 방이든 「이 브라우저」는 하나다.
 */
const GUEST_KEY = "rogue-guest-key";
function guestKey(): string {
    try {
        const had = localStorage.getItem(GUEST_KEY);
        if (had) return had;
        const fresh = crypto.randomUUID();
        localStorage.setItem(GUEST_KEY, fresh);
        return fresh;
    } catch {
        // 저장을 못 쓰면(시크릿 창 등) 이 세션 동안만 쓰는 값 — 재접속 재세우기는 못 하지만
        // 판 자체는 돈다.
        return crypto.randomUUID();
    }
}

/**
 * 연결이 살아 있는지 본다 — **말이 끊긴 지 `DEAD_MS` 가 지나면 닫는다.** 닫히면 양쪽의
 * `close` 처리(방장은 기다리기, 손님은 다시 잇기)가 그대로 돈다. 이게 없으면 방장이 창을
 * 닫았다 열었을 때 손님은 죽은 연결을 쥔 채 영영 다시 잇지 않는다.
 */
const PING_MS = 2000;
const DEAD_MS = 6000;
// ICE 후보 교환·TURN 우회는 heartbeat보다 오래 걸릴 수 있다.
const CONNECT_MS = 30000;
function destroyPeer(peer: Peer) {
    // PeerJS는 destroy 안에서도 destroyed를 세우기 전에 disconnected를 내보낸다.
    peer.removeAllListeners("disconnected");
    peer.destroy();
}
function watchPeer(peer: Peer, timedOut: () => void) {
    const timer = setTimeout(timedOut, CONNECT_MS);
    const done = () => clearTimeout(timer);
    peer.on("open", done);
    peer.on("error", done);
    peer.on("close", done);
}
type RoomHandshake = { deadline?: number; timedOut: () => void };
function watchConn(conn: DataConnection, timedOut?: () => void, handshake?: RoomHandshake) {
    let last = Date.now();
    conn.on("open", () => {
        last = Date.now();
    });
    conn.on("data", () => {
        last = Date.now();
    });
    let timer = setTimeout(check, PING_MS);
    function check() {
        const now = Date.now();
        if (handshake?.deadline !== undefined && now >= handshake.deadline) {
            handshake.timedOut();
            return;
        }
        if (now - last > (conn.open ? DEAD_MS : CONNECT_MS)) {
            timedOut?.();
            conn.close();
            return;
        }
        // send() 중 연결이 닫히면 close에서 다음 점검을 취소한다.
        timer = setTimeout(check, PING_MS);
        if (conn.open) conn.send({ t: "ping" } satisfies NetMsg);
    }
    conn.on("close", () => clearTimeout(timer));
}

/** 판을 넘어 남는 기록 둘을 합칠 때 쓴다 — **칸마다 큰 쪽**을 남긴다. */
function higher(a: Record<string, number>, b: Record<string, number>): Record<string, number> {
    const out = { ...a };
    for (const [ch, n] of Object.entries(b)) out[ch] = Math.max(out[ch] ?? 0, n);
    return out;
}

function ConnectionNotice({ online, netText, netLost, onLeave, onCopyInvite }: {
    online: "host" | "guest";
    netText: string;
    netLost: boolean;
    onLeave: () => void;
    onCopyInvite: () => void;
}) {
    const [netOpen, setNetOpen] = useState(false);
    return (
        <>
            <button
                type="button"
                onClick={() => setNetOpen((v) => !v)}
                aria-label={netText}
                aria-expanded={netOpen}
                title={netText}
                className={`absolute top-1 right-1 z-20 grid h-7 w-7 place-items-center rounded-[3px] border border-[var(--rg-line)] bg-[var(--rg-panel)]/90 font-[family-name:var(--font-plex-mono)] text-[13px] leading-none ${netLost ? "text-[var(--rg-trap)]" : "text-[var(--rg-gold)]"
                    }`}
            >
                {netLost ? "⚠" : "⋯"}
            </button>
            {netOpen && (
                <div className="absolute top-9 right-1 z-20 flex max-w-[calc(100%-0.5rem)] flex-col items-end gap-1.5 rounded-[3px] border border-[var(--rg-line)] bg-[var(--rg-panel)] px-3 py-2 font-[family-name:var(--font-plex-mono)] text-[12px] text-[var(--rg-strong)] shadow-[0_0_0_1px_var(--rg-shadow)]">
                    <span className="text-right">{netText}</span>
                    {online === "guest" && (
                        <button
                            type="button"
                            onClick={onLeave}
                            className="rounded-[3px] border border-[var(--rg-line)] bg-[var(--rg-hover)] px-2 py-0.5 hover:bg-[var(--rg-raised)]"
                        >
                            {tr("rogueUi.ConnectionNotice.m1")}
                        </button>
                    )}
                    {online === "host" && (
                        <button
                            type="button"
                            onClick={onCopyInvite}
                            className="rounded-[3px] border border-[var(--rg-line)] bg-[var(--rg-hover)] px-2 py-0.5 hover:bg-[var(--rg-raised)]"
                        >
                            {tr("rogueUi.ConnectionNotice.m2")}
                        </button>
                    )}
                </div>
            )}
        </>
    );
}

export default function Rogue() {
    // 엔진과 표가 만드는 문장의 언어를 그리기 전에 맞춘다(`lib/rogue/i18n.ts`).
    setRogueLocale(useLocale(), useMessages());
    const [state, setState] = useState<GameState | null>(null);
    const [sheet, setSheet] = useState<
        "none" | "log" | "help" | "graves" | "options" | "bestiary" | "origins" | "status" | "roomCode"
    >("none");
    const [roomCodeInput, setRoomCodeInput] = useState("");
    const [statusKind, setStatusKind] = useState<"origin" | "str" | "dexterity" | "constitution" | "charisma" | "intelligence" | "defense" | "wisdom" | "luck" | "hunger" | "dlvl" | "gold" | "xp" | "turn">("origin");
    const [expandedPartyStats, setExpandedPartyStats] = useState<number | null>(null);
    /**
     * 사람마다의 배낭·고르기·겨누기(`Desk`). 둘이서면 둘이 따로 연다.
     * `modes` 는 그 책상이 지금 무엇을 띄웠는지 — 걷기를 막을지, 끝난 판을 덮을지 읽는다.
     */
    const desks = useRef<(DeskHandle | null)[]>([]);
    const [modes, setModes] = useState<DeskMode[]>(["none", "none"]);
    const [fireMode, setFireMode] = useState<boolean[]>([false, false]);
    const onDeskMode = useCallback((w: number, m: DeskMode) => {
        setModes((ms) => (ms[w] === m ? ms : Object.assign([...ms], { [w]: m })));
    }, []);
    const [tombs, setTombs] = useState<Tomb[]>([]);
    /** 지난 판들 중 상세 조회로 선택한 판 */
    const [selectedTomb, setSelectedTomb] = useState<Tomb | null>(null);
    /** 도감에서 펼쳐 둔 종 — 그 줄 아래에 얼굴이 뜬다. */
    const [openMon, setOpenMon] = useState<string | null>(null);
    /** 도감에서 선택된 탭 */
    const [codexTab, setCodexTab] = useState<"monster" | CodexCategory>("monster");
    const [codexQuery, setCodexQuery] = useState("");
    const [codexKnownOnly, setCodexKnownOnly] = useState(false);
    /** 아이템 도감에서 펼쳐 둔 아이템 키 */
    const [openItemKey, setOpenItemKey] = useState<string | null>(null);
    const [seedLinkNote, setSeedLinkNote] = useState<string | null>(null);
    const [saveFailed, setSaveFailed] = useState(false);
    const buried = useRef(false);

    /** 키를 누르고 있는 동안의 이동 반복 — 판이 바뀌면 반드시 같이 멈춘다. */
    const holds = useRef<({ code: string; stop: () => void } | null)[]>([]);
    const stopHold = useCallback((w: number) => {
        holds.current[w]?.stop();
        holds.current[w] = null;
    }, []);
    const stopAllHolds = useCallback(() => holds.current.forEach((_, w) => stopHold(w)), [stopHold]);
    // 새 판을 고르는 동안에도 물리 키는 눌린 채일 수 있다. 그 키는 한 번 뗄 때까지 새 판에 안 보낸다.
    const heldDirections = useRef(new Set<string>());
    const ignoredDirections = useRef(new Set<string>());
    const ignoreHeldDirections = useCallback(() => {
        ignoredDirections.current = new Set(heldDirections.current);
    }, []);

    /** 전투 피드백 & 특수 효과 연출 상태 (P6 - 칸 내 색상 점멸) */
    const [cellFlashes, setCellFlashes] = useState<Record<string, CellFlash>>({});
    const [projectileCells, setProjectileCells] = useState<ZapCell[]>([]);
    const [projectileLight, setProjectileLight] = useState<ZapCell[]>([]);
    /** 지팡이 궤적이 끝난 칸의 착탄 번쩍임 — 턴마다의 `cellFlashes` 와 따로 둬야 서로 안 지운다. */
    const [zapImpactFlash, setZapImpactFlash] = useState<{ flashes: Record<string, CellFlash>; ms: number } | null>(null);
    /** 원작처럼 투사체가 지나가는 동안에는 다음 명령을 받지 않는다. */
    const projectilePlaying = useRef(false);
    const [shake, setShake] = useState(false);
    const [showBanner, setShowBanner] = useState(false);
    const [advanceBanner, setAdvanceBanner] = useState<HeroOrigin | null>(null);
    const lastStateRef = useRef<{
        /** **사람마다** 든다 — 한 사람 것만 보면 동료가 맞아도 낫아도 화면이 가만히 있다. */
        heroes: { hp: number; gold: number; exp: number; level: number }[];
        depth: number;
        turn: number;
        messagesLen: number;
        monsters: { id: number; x: number; y: number; hp: number }[];
    } | null>(null);

    // 첫 그림은 서버에서 못 그린다 — 새 판이 난수로 만들어지므로 서버와 값이 어긋난다.
    const runLoaded = useRef(false);
    const loadRun = useCallback((loadingScreen: HTMLDivElement | null) => {
        if (!loadingScreen || runLoaded.current) return;
        runLoaded.current = true;
        const kept = loadBestiary();
        const knownSpecials = loadSpecials();
        const keptCodex = loadItemCodex();
        const keptUsage = loadItemUsage();
        // 공유 링크는 저장된 판보다 먼저다. 링크를 열었는데 내 지난 판이 뜨면 같은 던전을
        // 같이 보자는 약속이 깨진다. 주소는 한 번 읽고 지워 새로고침마다 새 판을 만들지 않는다.
        const shared = sharedRun(location.search);
        if (shared) {
            history.replaceState(null, "", location.pathname);
            setState(newGame(shared.seed, kept, knownSpecials, keptCodex, keptUsage, shared.origin, loadChest(0)));
            return;
        }
        const saved = load();
        if (saved && saved.phase === "playing") {
            // 저장된 판과 저장소의 도감 중 **큰 쪽**을 남긴다. 판을 띄워 둔 채 다른
            // 탭에서 한 판을 더 돌았을 수 있고, 그때 잡은 것을 잃으면 안 된다.
            saved.bestiary = higher(saved.bestiary, kept);
            saved.specials = higher(saved.specials, knownSpecials);
            saved.itemCodex = { ...keptCodex, ...(saved.itemCodex ?? {}) };
            saved.itemUsage = higher(saved.itemUsage ?? {}, keptUsage);
            // **상자는 판이 아니라 그 사람의 것이다.** 저장된 판에도 한 벌이 들어 있지만,
            // 그 사이에 같은 브라우저로 남의 방에 손님으로 들어가 맡겼을 수 있다 — 그쪽이
            // 더 나중이다. 두 벌을 화해시키는 규칙은 하나다: **저장소가 참이다.**
            setState(setChest(saved, 0, loadChest(0)));
            return;
        }
        setState(newGame(undefined, kept, knownSpecials, keptCodex, keptUsage, undefined, loadChest(0)));
    }, []);

    function persistRun(state: GameState) {
        // 도감은 **판과 따로** 적는다 — 죽어서 판이 지워져도 남아야 한다.
        saveBestiary(state.bestiary);
        saveSpecials(state.specials);
        saveItemCodex(state.itemCodex);
        saveItemUsage(state.itemUsage);
        // ── 캠프 상자 — **제 몫만 적는다.**
        //
        // 상자는 판의 것이 아니라 **그 사람의 것**이라, 판을 저장하느냐와 따로 간다.
        // 그래서 아래의 「손님은 판을 안 적는다」보다 **먼저** 선다 — 손님도 제 상자는
        // 적어야 한다. 누가 무엇을 적는지는 셋뿐이다:
        //
        //   · 손님  → 제 브라우저의 **0번**에. 판에서는 `heroes[who]`(정원이 늘며 1번이라고
        //             못 박을 수 없어졌다 — `who` 로 제 칸을 찾는다)지만 제 브라우저에서는
        //             「나」다. 방장일 때와 손님일 때 딴 상자가 열리면 상자가 둘인 것이다.
        //   · 방장  → 제 **0번**. 온라인 손님들의 자리는 **안 적는다** — 그 상자는 그
        //             손님 브라우저의 것이고, 여기 적으면 방장의 것을 손님 것으로 덮는다.
        //   · 한 화면 둘 → 방장의 0번과 곁의 사람의 **1번**. 한 브라우저에 두 사람이므로
        //             한 칸에 담으면 둘의 상자가 한 벌이 된다.
        if (online === "guest") {
            if (state.heroes[who]) saveChest(0, state.heroes[who].chest);
        } else {
            saveChest(0, state.heroes[0].chest);
            if (!online && state.heroes[1]) saveChest(1, state.heroes[1].chest);
        }
        // **손님은 남의 판을 제 저장 칸에 안 쓴다** — 혼자 하던 판이 덮인다.
        if (online === "guest") {
            setSaveFailed(false);
            return;
        }
        if (state.phase === "playing") {
            setSaveFailed(!save(state));
            buried.current = false;
            return;
        }
        setSaveFailed(false);
        if (!buried.current) {
            buried.current = true;
            // **적은 쪽이 돌려준 목록을 그대로 받는다** — 죽음 화면의 등수는 이번 판이
            // 들어 있는 목록에서 센다. 다시 `graves()` 를 부르면 「벌써 들어갔는가」를
            // 여기서 짐작해야 한다.
            setTombs(bury(state));
            clear();
        }
    }

    // 원작은 한 글자를 한 칸씩 옮기고, 지난 칸을 바로 원래 바닥으로 되돌렸다. 엔진이
    // 남긴 궤적을 화면에서만 재생한다 — 시간이나 피해는 여기서 계산하지 않는다.
    function playProjectile(shot: NonNullable<GameState["projectile"]>) {
        projectilePlaying.current = true;
        // 한 칸을 눈으로 따라갈 수 있어야 한다. 16ms는 브라우저가 여러 칸을 한 번에
        // 그려 투사체가 순간이동하는 것처럼 보일 수 있다.
        //
        // 지팡이는 제 연출(`ZAP_FX`)대로 — 속도·꼬리·광선·번쩍임이 지팡이마다 다르다. 던진 것과
        // 용의 숨결은 원작처럼 한 글자가 한 칸씩 옮겨 간다(직전 칸은 곧바로 지운다).
        const fx = shot.fx ? ZAP_FX[shot.fx] : undefined;
        const frames = fx ? zapFrames(fx, shot.cells) : shot.cells.map((c) => [c]);
        const stepMs = fx?.stepMs ?? 45;
        // 화면이 그려질 때마다 흐른 시간으로 지금 보일 프레임을 정한다 — 프레임 k 는 k·stepMs 에 뜨고,
        // 마지막 프레임이 stepMs 만큼 머문 뒤 궤적이 걷힌다.
        let shown = 1;
        let start: number | undefined;
        setProjectileCells(frames[0]!);
        if (fx) setProjectileLight(shot.cells.slice(0, fx.mode === "flash" ? shot.cells.length : 1));
        let raf = requestAnimationFrame(function step(now) {
            start ??= now;
            const due = Math.floor((now - start) / stepMs) + 1;
            if (due > frames.length) {
                setProjectileCells([]);
                setProjectileLight([]);
                projectilePlaying.current = false;
                // 지팡이는 끝 칸에서 제 색으로 터진다 — 입력은 이미 풀렸고, 보는 것만 남는다.
                if (fx) {
                    setZapImpactFlash({ flashes: zapImpact(fx, shot.cells[shot.cells.length - 1]!, shot.from, shot.dug), ms: fx.impactMs });
                    if (fx.shake) setShake(true);
                }
                return;
            }
            if (due > shown) {
                shown = due;
                setProjectileCells(frames[shown - 1]!);
                if (fx) setProjectileLight(shot.cells.slice(0, fx.mode === "flash" ? shot.cells.length : Math.min(shown, shot.cells.length)));
            }
            raf = requestAnimationFrame(step);
        });
        return () => {
            cancelAnimationFrame(raf);
            setZapImpactFlash(null);
            projectilePlaying.current = false;
        };
    }

    // ── 전투 피드백 & 특수 효과 추적 (P6 - 절제된 칸 내 색상 점멸) ──────────────────────────
    function updateCombatFeedback(state: GameState) {
        const prev = lastStateRef.current;
        const curr = {
            heroes: state.heroes.map((h) => ({ hp: h.hp, gold: h.gold, exp: h.exp, level: h.level })),
            depth: state.level.depth,
            turn: state.turn,
            messagesLen: state.messages.length,
            monsters: state.level.monsters.map((m) => ({ id: m.id, x: m.x, y: m.y, hp: m.hp })),
        };
        lastStateRef.current = curr;

        if (!prev) {
            if (state.level.mutator) setShowBanner(true);
            return;
        }
        if (prev.turn === curr.turn && prev.depth === curr.depth) return;

        const flashes: Record<string, CellFlash> = {};
        let triggerShake = false;

        // 1. 층 변경 시 이벤트 배너 (2.6초간 단정하게 표시)
        if (prev.depth !== curr.depth && state.level.mutator) {
            setShowBanner(true);
        }

        // 2. 이번 턴에 새롭게 추가된 메시지만 분석
        const newMsgs = state.messages.slice(prev.messagesLen);
        const hasCritMsg = newMsgs.some((m) => m.includes(tr("rogueUi.hasCritMsg.m1")) || m.includes("CRIT") || m.includes(tr("rogueUi.hasCritMsg.m2")));
        const hasPhoenixMsg = newMsgs.some((m) => m.includes(tr("rogueUi.hasPhoenixMsg.m1")));
        const advanced = state.heroes.find((h, i) => (prev.heroes[i]?.level ?? h.level) < ADVANCE_LEVEL && h.level >= ADVANCE_LEVEL);
        if (advanced) {
            setAdvanceBanner(advanced.origin ?? "knight");
        }

        // 3. 몬스터 피격 / 처치 감지 (영웅의 공격 대상 칸 플래시)
        const damagedMonster = prev.monsters?.find((pm) => {
            const cm = state.level.monsters.find((m) => m.id === pm.id);
            return cm && cm.hp < pm.hp;
        });
        const killedMonster = prev.monsters?.find((pm) => !state.level.monsters.some((m) => m.id === pm.id));
        const targetMonster = damagedMonster ?? killedMonster;

        if (targetMonster) {
            const key = `${targetMonster.x},${targetMonster.y}`;
            if (hasCritMsg) {
                // 치명타 적중: 황금빛 텍스트 & 반투명 하이라이트
                flashes[key] = { ink: "var(--rg-gold)", bg: "rgba(234, 179, 8, 0.25)" };
                triggerShake = true;
            } else {
                // 일반 적중: 적색 피격 플래시
                flashes[key] = { ink: "var(--rg-trap)" };
            }
        }

        // 4. 영웅 체력 변동 (피격 / 치유 — 그 사람 칸 플래시)
        //
        // **사람마다 본다.** 예전에는 `heroes[0]` 하나만 봤고, 그래서 협동에서 **동료가
        // 맞아도 나아도 화면이 가만히 있었다** — 2P 쪽에서는 무슨 일이 난 건지 기록 줄을
        // 읽어야만 알 수 있었다. 흔드는 것(`shake`)은 화면 전체의 것이라 누구의 일이든 한 번이다.
        for (let i = 0; i < state.heroes.length; i++) {
            const h = state.heroes[i];
            const was = prev.heroes[i];
            if (!was || h.x < 0) continue;
            const hpDiff = h.hp - was.hp;
            const heroKey = `${h.x},${h.y}`;
            if (hpDiff < 0) {
                const isHeavyHit = Math.abs(hpDiff) >= Math.max(6, Math.floor(h.maxHp * 0.3));
                if (hasCritMsg) {
                    // 영웅 치명타 피격: 황금+적색 경고
                    flashes[heroKey] = { ink: "var(--rg-gold)", bg: "rgba(239, 68, 68, 0.3)" };
                    triggerShake = true;
                } else {
                    // 영웅 일반 피격: 붉은색 플래시
                    flashes[heroKey] = { ink: "var(--rg-trap)" };
                    if (isHeavyHit) triggerShake = true;
                }
            } else if (hpDiff > 0 && prev.depth === curr.depth) {
                // 영웅 치유: 녹색 플래시
                flashes[heroKey] = { ink: "var(--rg-ring)", bg: "rgba(34, 197, 94, 0.2)" };
            }
            if (h.origin === "knight" && h.level >= ADVANCE_LEVEL && was.hp > h.maxHp / 2 && h.hp <= h.maxHp / 2) {
                flashes[heroKey] = { ink: "var(--rg-armor)", bg: "rgba(234, 179, 8, 0.25)" };
            }
            if (newMsgs.some((m) => m.includes(tr("rogueUi.updateCombatFeedback.m1"))) && h.origin === "rogue") {
                flashes[heroKey] = { ink: "var(--rg-faint)", bg: "rgba(100, 116, 139, 0.3)" };
            } else if (newMsgs.some((m) => m.includes(tr("rogueUi.updateCombatFeedback.m2"))) && h.origin === "scholar") {
                flashes[heroKey] = { ink: "var(--rg-scroll)", bg: "rgba(168, 85, 247, 0.25)" };
            }
        }

        if (hasPhoenixMsg) {
            triggerShake = true;
            // 깃털은 **살아난 사람** 칸에서 탄다 — 그 턴에 체력이 최대로 찬 사람이다.
            const rose = state.heroes.find((h, i) => (prev.heroes[i]?.hp ?? 1) <= 0 && h.hp > 0) ?? state.heroes[0];
            flashes[`${rose.x},${rose.y}`] = { ink: "var(--rg-trap)", bg: "rgba(239, 68, 68, 0.35)" };
        }

        if (Object.keys(flashes).length > 0) {
            setCellFlashes(flashes);
        }

        if (triggerShake) {
            setShake(true);
        }
    }

    /**
     * 이 화면이 **조종하는** 영웅(`heroes` 의 칸 번호).
     *
     * 화면의 값이지 판의 값이 아니다 — 온라인이 되면 방장 화면은 0, 손님 화면은 1 을
     * 들고 **같은 판**을 본다. 그래서 `GameState` 에 안 넣는다.
     */
    const [who, setWho] = useState(0);

    /**
     * **남의 눈을 빌린다** — 지도가 따라가는 영웅. `null` 이면 내가 조종하는 사람(`who`)이다.
     *
     * `who` 와 **갈라 두는 까닭은 하나**다: 쓰러졌을 때 옮기는 것은 **시점뿐이고 조종은
     * 절대 안 옮긴다.** 한 값으로 묶으면 온라인에서 방장이 손님의 영웅을 움직이게 되고,
     * 그건 협동이 아니라 대리 조종이다. 한 화면 둘이서는 이름표가 조종째 넘기므로
     * (`setWho`) 이 칸을 안 쓴다 — 거기서는 넘기는 것이 곧 옳다.
     */
    const [view, setView] = useState<number | null>(null);

    /** 온라인이면 내 자리와 방 코드. 연결은 `net` 에 든다 — 화면이 다시 그려질 까닭이 아니다. */
    const [online, setOnline] = useState<"host" | "guest" | null>(null);
    const [room, setRoom] = useState<string | null>(null);
    /**
     * **지금 방에 있는 사람들의 출신·이름** — 손님이 제 것을 고르기 전에 본다.
     * 방장이 맨 앞이다.
     *
     * 고르는 줄에 「다른 쪽을 고르면 서로 메웁니다」라고 적어 놓고 정작 **누가 무엇인지는
     * 안 보여 주고 있었다.** 알 길이 붙기 전까지는 그 한 줄이 조언이 아니라 수수께끼다.
     * 손님이 하나뿐이던 시절에는 방장 혼자였지만, 정원이 늘며 **이미 들어온 손님들**도
     * 같이 보여야 한다 — 셋째로 들어오는 사람은 방장뿐 아니라 먼저 온 둘도 보고 고른다.
     */
    const [roomParty, setRoomParty] = useState<{ origin: HeroOrigin; nick?: string }[]>([]);
    /** 지금 상대와 이어져 있는가 — 끊겨도 방(`online`·`room`)은 남는다. 방장은 **손님이 하나라도** 있으면 참이다. */
    const [linked, setLinked] = useState(false);
    const [netStatus, setNetStatus] = useState<string | null>(null);
    /**
     * 방장이 보는 **손님 명부** — 몇째 자리인지 · 자리표 · 이름 · 출신 · 지금 이어져
     * 있는지. 내보내기 단추(사람마다 하나)와 「몇 명 접속」 안내가 이것을 읽는다.
     *
     * `state.heroes` 에서 뽑아낼 수 있는 값(`nick`·`origin`)과 `net` 의 연결 여부를
     * 합친 것이라, 화면이 다시 그려질 자리(state)가 아니면 굳이 하나 더 둘 필요가
     * 없었을 것이다 — 그런데 `net` 은 `ref` 라 그것만으로는 다시 안 그려진다. 그래서
     * 손님이 붙고 떠날 때마다 `syncGuests` 가 이 칸을 **직접** 채운다.
     */
    const [guests, setGuests] = useState<{ who: number; nick?: string; origin?: HeroOrigin; linked: boolean }[]>([]);
    /** 지도 하단 단추 줄의 「성장」 단추를 눌러 펼쳤는가. */
    const [altarOpen, setAltarOpen] = useState(false);
    /** 정령술사의 ★ 단추를 눌러 원소 고르기 줄을 펼쳤는가. */
    const [spiritOpen, setSpiritOpen] = useState(false);
    /**
     * 내보낸 손님들의 **자리표**(`guestKey`) — 이 방이 열려 있는 동안 다시 안 받는다.
     *
     * 이게 없으면 내보내도 그 사람이 곧바로 다시 붙어서, 내보낸 것이 아니라 잠깐 끊은
     * 것이 된다. 방을 닫으면(`closeRoom`) 피어가 통째로 사라지므로 명부도 같이 간다.
     *
     * **피어 id 가 아니라 자리표로 막는다.** 피어 id 는 접속마다 새로 뽑는 값이라
     * (`joinRoom` 이 `new Peer()` 를 매번 새로 만든다), 그것으로 막으면 창을 닫았다 다시
     * 열기만 해도 도로 들어온다. 자리표는 그 브라우저가 계속 쓰는 값이라 안 새어 나간다.
     */
    const banned = useRef<Set<string>>(new Set());
    /**
     * 이어진 곳 — **방장은 여럿(정원까지), 손님은 하나(방장)뿐이다.**
     *
     * 손님 쪽은 예전 그대로(`conn` 한 칸)다. 방장 쪽만 `guests` 로 늘었다 — 이어진 손님의
     * `DataConnection` 마다 그 사람의 **자리표**(`guestKey`)를 적어 둔다. `who`(그 사람이
     * `heroes` 의 몇 번인가)는 안 적는다 — 가운데 자리가 빠지면 뒤엣사람들이 밀리므로
     * (`leaveGame`), 굳이 캐시해 두면 매번 다시 맞춰야 한다. 필요할 때
     * `state.heroes.findIndex(h => h.guestKey === key)` 로 그때그때 찾는다.
     */
    const net = useRef<
        | { role: "host"; peer: Peer; guests: Map<DataConnection, string> }
        | { role: "guest"; peer: Peer; conn?: DataConnection }
        | null
    >(null);
    /** 설정을 불러오는 중 나가면 늦게 도착한 응답이 방을 다시 열지 않는다. */
    const netAttempt = useRef(0);
    /** 이미 열린 다음 판에 아직 합류하지 않은 손님들의 직업 선택. */
    const rematch = useRef<{
        round: number;
        hostOrigin: HeroOrigin;
        picks: Map<string, HeroOrigin>;
        guests: { guestKey: string; nick?: string; chest?: Item[] }[];
    } | null>(null);
    const rematchRound = useRef(0);
    /** 내 선택을 이미 보낸 라운드는, 다른 사람이 고른 뒤 온 현황 갱신으로 다시 열지 않는다. */
    const rematchPicked = useRef<number | null>(null);
    const stateRef = useRef<GameState | null>(null);
    const activeProjectile = useRef<{ id: string; stop: () => void }>();
    const keyboardHandler = useRef<(event: KeyboardEvent) => void>();
    const pendingRoom = useRef<() => void>();

    /** 방장이 지금 판의 누가 몇 번인지를 손님 명부에 다시 맞춘다 — 붙고 떠날 때마다 부른다. */
    const syncGuests = useCallback((s: GameState) => {
        const n = net.current;
        const liveKeys = new Set(n?.role === "host" ? [...n.guests.values()] : []);
        const rows = s.heroes.slice(1).map((h, i) => ({
            who: i + 1,
            nick: h.nick,
            origin: h.origin,
            linked: !!h.guestKey && liveKeys.has(h.guestKey),
        }));
        setGuests(rows);
        setLinked(rows.some((g) => g.linked));
    }, []);

    /** 이어진 곳 모두에게 뿌린다 — 방장은 손님 전부에게, 손님은 방장 하나에게. */
    const broadcast = useCallback((msg: NetMsg) => {
        const n = net.current;
        if (!n) return;
        if (n.role === "guest") {
            if (n.conn?.open) n.conn.send(msg);
            return;
        }
        for (const conn of n.guests.keys()) if (conn.open) conn.send(msg);
    }, []);

    /**
     * 명령이 판에 닿는 **유일한 길**. 키보드·단추·네트워크 모두 여기로 온다.
     * 손님은 적용하지 않고 방장에게 보낸다 — 방장이 되돌려 준 것만 적용한다.
     */
    /**
     * **판이 멈추는가 — 멈추는 것은 손님뿐이다.**
     *
     * 손님은 제 화면에서 판을 굴릴 수 없다(굴리면 방장의 판과 갈린다). 방장은 **판의
     * 주인**이라 손님이 끊긴 동안에도 계속 논다 — 방장이 멈추면 방을 열어 둔 채 기다리는
     * 동안 아무것도 못 하고, 그건 방을 연 값이 아니다. 손님이 돌아오면 **그때의 판을
     * 통째로 받아 간다**(`hello` → `init`), 그래서 그 사이의 걸음은 따로 세지 않아도 된다.
     */
    const frozen = online === "guest" && !linked;
    const frozenRef = useRef(frozen);
    frozenRef.current = frozen;

    const dispatchCmd = useCallback(
        (cmd: Command) => {
            // 단추 판도 키와 같이 막는다.
            if (frozenRef.current || projectilePlaying.current) return;
            if (online === "guest") {
                // 끊긴 동안 누른 것은 버린다 — 다시 이어지면 방장의 판을 통째로 받는다.
                broadcast({ t: "cmd", cmd });
                return;
            }
            setState((s) => (s ? perform(s, cmd) : s));
            // **손님 전부에게** 뿌린다 — 방장의 걸음도 다른 손님들의 지도를 움직인다.
            if (online === "host") broadcast({ t: "cmd", cmd });
        },
        [online, linked, broadcast],
    );

    const run = useCallback(
        (cmd: Command) => {
            // **누가 하는 명령인지를 여기서 싣는다** — 엔진이 다시 판단하지 않는다.
            dispatchCmd({ ...cmd, who });
        },
        [who, dispatchCmd],
    );

    /** 한 화면 협동 — 누른 키가 누구 것인지로 조종이 따라 넘어간다. */
    const runAs = useCallback(
        (w: number, cmd: Command) => {
            setWho(w);
            dispatchCmd({ ...cmd, who: w });
        },
        [dispatchCmd],
    );

    /** 끊겨도 **방을 안 닫는다** — 나가기를 누르기 전까지 같은 코드로 다시 잇는다. */
    const note = useCallback((m: string) => {
        setState((s) => (s ? { ...s, messages: [...s.messages, m] } : s));
    }, []);

    /**
     * 방을 **스스로** 나간다(또는 상대가 나간다고 알려 왔다).
     *
     * 상대에게 `bye` 를 보내고 판을 혼자로 되돌린다:
     *   · 방장 — 동료를 보낸다(`leaveGame`). 직업·배낭은 그 판에 남아 다시 들어오면 돌아온다.
     *   · 손님 — 남의 판을 들고 있으면 안 된다. **제 저장 판**으로 돌아간다(손님일 동안은 안 썼다).
     */
    const closeRoom = useCallback((why: string) => {
        netAttempt.current++;
        const n = net.current;
        net.current = null;
        // **방장은 이어진 손님 전부에게** 인사를 보낸다 — 예전에는 손님이 하나라
        // `n.conn` 한 줄이면 됐다.
        if (n) {
            const conns = (n.role === "guest" ? (n.conn ? [n.conn] : []) : [...n.guests.keys()]).filter((conn) => conn.open);
            // 곧바로 부수면 방금 보낸 인사가 안 나간다. `flush` 는 인사 뒤에 닫자는 신호를 붙여
            // 보내고, 상대가 받아 닫으면 여기도 닫힌다 — 마지막 연결이 닫힐 때 peer 를 부순다.
            let left = conns.length;
            if (left === 0) destroyPeer(n.peer);
            for (const conn of conns) {
                conn.send({ t: "bye" } satisfies NetMsg);
                conn.once("close", () => { if (--left === 0) destroyPeer(n.peer); });
                conn.close({ flush: true });
            }
        }
        clearRoomRecord();
        if (onlineRef.current === "guest") {
            const own = load();
            setState(
                own && own.phase === "playing"
                    // 손님으로 노는 동안 맡긴 것이 있으면 **그쪽이 더 나중**이다 — 세워 둔
                    // 제 판의 상자를 그대로 쓰면 그 사이에 맡긴 물건이 사라진다.
                    ? setChest(own, 0, loadChest(0))
                    : newGame(undefined, loadBestiary(), loadSpecials(), loadItemCodex(), loadItemUsage(), undefined, loadChest(0)),
            );
        } else {
            // 방장 — 손님을 **자리마다 하나씩** 보낸다. 한꺼번에 `heroes.length = 1` 로
            // 자르지 않는 까닭은, 몬스터의 어그로(`m.target`)가 칸 번호라 자리 하나가
            // 빠질 때마다 뒤엣사람들 몫을 다시 매겨야 하기 때문이다(`leaveGame`).
            setState((g) => {
                let s = g;
                while (s && s.heroes.length > 1) s = leaveGame(s, 1);
                return s;
            });
        }
        setOnline(null);
        setRoom(null);
        setLinked(false);
        setNetStatus(null);
        setGuests([]);
        setWho(0);
        setView(null);
        if (why) note(why);
    }, [note]);
    /**
     * 들어온 손님 하나를 **내보낸다**(`who` = `heroes` 의 그 사람 칸) — 방은 그대로 열어 둔다.
     *
     * 방 나가기(`closeRoom`)와 다르다. 방 코드도 피어도 살아 있고 나가는 것은 그 손님뿐이라,
     * 곧바로 다른 사람을 부를 수 있다. 내보낸 사람은 **이 방이 열려 있는 동안 다시 못
     * 들어온다**(`banned`) — 다시 붙을 수 있으면 그건 내보낸 것이 아니라 잠깐 끊은 것이다.
     * **자리표(`guestKey`)로 막는다** — 접속마다 바뀌는 피어 id로 막으면, 창을 닫았다
     * 새로 열어 딴 id로 오는 순간 도로 들어온다.
     *
     * 동료 자리는 `leaveGame` 이 **그 판 안에** 앉혀 둔다(직업·배낭 그대로). 나가기와 같은
     * 자리를 쓰는 까닭은, 규칙을 두 벌로 두면 한쪽만 고치는 날이 오기 때문이다.
     */
    const kickGuest = useCallback(
        (who: number) => {
            const n = net.current;
            const s = stateRef.current;
            if (!n || n.role !== "host" || !s) return;
            const hero = s.heroes[who];
            if (!hero) return;
            if (hero.guestKey) banned.current.add(hero.guestKey);
            for (const [conn, key] of n.guests) {
                if (key !== hero.guestKey) continue;
                if (conn.open) conn.send({ t: "kick" } satisfies NetMsg);
                // **먼저 명부에서 지운다** — 그래야 뒤따라 오는 `close` 가 「끊겼다」로 안 읽힌다.
                n.guests.delete(conn);
                // 곧바로 닫으면 방금 보낸 인사가 안 나간다 — 다 보낸 뒤에 닫는다.
                conn.close({ flush: true });
            }
            setState((g) => {
                if (!g) return g;
                const next = leaveGame(g, who);
                syncGuests(next);
                // **남은 손님 전부에게** 새 판을 보낸다 — 그 자리 뒤의 사람들은 칸 번호가
                // 당겨졌으므로(`leaveGame`), 걸음(`cmd`)만으로는 못 따라잡는다.
                broadcast({ t: "init", state: serialize(next) });
                return next;
            });
            note("동료를 내보냈다. 방은 그대로 열려 있다."); // i18n-ignore
        },
        [note, syncGuests, broadcast],
    );

    // 네트워크 콜백은 방을 열 때 한 번 걸린다 — 그때의 `online` 이 아니라 **지금** 것을 읽는다.
    const onlineRef = useRef(online);
    onlineRef.current = online;

    /**
     * 이름을 바꾼다 — **판의 주인이 고쳐야** 양쪽 화면이 같은 것을 본다.
     *
     *   · 방장 — 제 판을 고치고 **판을 통째로 다시 보낸다**(`init`). 걸음(`cmd`)만 오가는
     *     사이라 이름 같은 값은 그 길로는 안 건너간다.
     *   · 손님 — 남의 판을 제 손으로 못 고친다. **다시 인사한다**(`hello`) — 방장이
     *     `setNick` 으로 고쳐 `init` 로 되돌려 준다. 들어올 때와 같은 길이다.
     */
    const changeNick = useCallback(() => {
        const nick = askNick();
        if (onlineRef.current === "guest") {
            let origin: HeroOrigin = "knight";
            try {
                const r = readRoomRecord();
                if (r?.origin && r.origin in ORIGINS) origin = r.origin;
            } catch { }
            broadcast({ t: "hello", origin, nick, chest: loadChest(0), guestKey: guestKey() });
            return;
        }
        const s = stateRef.current;
        if (!s) return;
        const next = setNick(s, 0, nick);
        setState(next);
        broadcast({ t: "init", state: serialize(next) });
    }, [broadcast]);
    const closeRoomRef = useRef(closeRoom);
    closeRoomRef.current = closeRoom;

    /**
     * 브로커와의 연결이 깨지면 피어를 새로 만든다. 같은 코드가 브로커에 잠깐 남아 있으면
     * (`unavailable-id`) 그것도 몇 초 뒤 다시 된다. 나간 뒤에는 안 돈다(`net.current` 로 본다).
     */
    const retry = useCallback((peer: Peer, again: () => void, delay = RETRY_MS) => {
        if (net.current?.peer !== peer) return;
        const attempt = netAttempt.current;
        // destroy 안에서 close/error가 다시 와도 재시도를 중복 예약하지 않는다.
        net.current = null;
        destroyPeer(peer);
        setTimeout(() => netAttempt.current === attempt && again(), delay);
    }, []);

    /** 끝난 판에서 남은 화면·입력 상태를 새 판으로 넘기지 않는다. */
    const resetRunInput = useCallback(() => {
        stopAllHolds();
        // 아직 누르고 있는 방향 키는 한 번 떼기 전까지 새 던전을 걷지 않는다.
        ignoreHeldDirections();
        projectilePlaying.current = false;
        setProjectileCells([]);
        setModes(["none", "none"]);
        setPeerModes({});
        setSheet("none");
        setView(null);
        setAltarOpen(false);
        setSpiritOpen(false);
    }, [stopAllHolds, ignoreHeldDirections]);

    /** 방장이 고르는 즉시 새 판을 열고, 손님은 자기 선택을 마친 때에만 합류한다. */
    const beginRematch = useCallback((hostOrigin: HeroOrigin): boolean => {
        const n = net.current;
        const s = stateRef.current;
        if (n?.role !== "host" || !s) return false;
        const guests = s.heroes.slice(1)
            // 연결이 잠깐 끊긴 손님도 다음 판의 초대 명단에 남긴다.
            // 돌아오면 현재 새 판과 직업 선택을 다시 받아 합류한다.
            .filter((hero) => !!hero.guestKey)
            .map((hero) => ({ guestKey: hero.guestKey!, nick: hero.nick, chest: hero.chest }));
        if (guests.length === 0) return false;

        const round = ++rematchRound.current;
        rematch.current = { round, hostOrigin, picks: new Map(), guests };
        resetRunInput();
        clear();
        buried.current = false;
        const next = newGame(undefined, loadBestiary(), loadSpecials(), loadItemCodex(), loadItemUsage(), hostOrigin, loadChest(0));
        setState(next);
        syncGuests(next);
        broadcast({ t: "init", state: serialize(next) });
        // `init` 다음에 보내므로 손님은 새 지도를 본 뒤 자기 직업을 고른다. 이때 다른
        // 사람이 아직 고르지 않았어도 방장과 먼저 고른 사람은 이미 걸을 수 있다.
        broadcast({ t: "rematch", round, party: next.heroes.map((hero) => ({ origin: hero.origin ?? "knight", nick: hero.nick })) });
        return true;
    }, [broadcast]);

    const hostRoom = useCallback(async (code = String(1000 + Math.floor(Math.random() * 9000))) => {
        const attempt = ++netAttempt.current;
        const { Peer } = await import("peerjs");
        const ice = await loadOnlineConfig();
        if (attempt !== netAttempt.current) return;
        const peer = new Peer(PEER_PREFIX + code, { config: ice.config });
        net.current = { role: "host", peer, guests: new Map() };
        writeRoomRecord({ role: "host", code });
        // **내 이름을 판에 올린다** — 판을 통째로 보내므로(`init`) 이 한 줄로 손님 화면까지 간다.
        setState((g) => (g ? setNick(g, 0, savedNick()) : g));
        setOnline("host");
        setRoom(code);
        setLinked(false);
        setGuests([]);
        setNetStatus(tr("rogueUi.hostRoom.m1"));
        watchPeer(peer, () => {
            if (net.current?.peer !== peer) return;
            setNetStatus(onlineErrorMessage("network", ice.relay));
            retry(peer, () => hostRoom(code));
        });
        peer.on("open", () => { if (net.current?.peer === peer) setNetStatus(null); });
        peer.on("error", (error) => {
            if (net.current?.peer !== peer) return;
            setNetStatus(onlineErrorMessage(error.type, ice.relay));
            if (error.type !== "webrtc" && error.type !== "peer-unavailable") retry(peer, () => hostRoom(code));
        });
        peer.on("disconnected", () => !peer.destroyed && peer.reconnect());
        peer.on("connection", (conn) => {
            // **자리는 아직 안 준다.** 예전에는(손님이 하나뿐이던 시절) 붙는 순간 그 사람이
            // 곧 그 자리였는데, 이제는 **`hello` 를 받아야 누구인지, 자리가 있는지 안다**
            // (`peek` 만 하고 갈 수도 있다). 살아 있는지만 여기서부터 지켜본다.
            watchConn(conn);
            conn.on("data", (raw) => {
                const m = raw as NetMsg;
                const n = net.current;
                if (n?.role !== "host") return;
                if (m?.t === "ui") {
                    const key = n.guests.get(conn);
                    const s = stateRef.current;
                    const w = key ? (s?.heroes.findIndex((h) => h.guestKey === key) ?? -1) : -1;
                    if (w < 1) return;
                    setPeerModes((pm) => ({ ...pm, [w]: m.mode in DESK_DOING ? m.mode : "none" }));
                    // 다른 손님들에게도 넘긴다 — 보낸 사람에게도 그대로 가지만 제 것이라 무해하다.
                    broadcast({ t: "ui", mode: m.mode, who: w });
                    return;
                }
                // **아직 손님이 아니다** — 지금 누구누구인지만 알려 주고 자리는 안 준다.
                // `linked` 도 안 세운다: 이어진 것은 사람이 아니라 물음 하나다.
                if (m?.t === "peek") {
                    const s = stateRef.current;
                    if (!s) return;
                    if (s.heroes.length >= MAX_PARTY) {
                        conn.send({ t: "full" } satisfies NetMsg);
                        return;
                    }
                    conn.send({
                        t: "room",
                        party: s.heroes.map((h) => ({ origin: h.origin ?? "knight", nick: h.nick })),
                    } satisfies NetMsg);
                    return;
                }
                if (m?.t === "hello") {
                    const s = stateRef.current;
                    if (!s) return;
                    // **내보낸 사람은 안 받는다.** 자리가 있는지 보기 **전에** 본다 — 자리가
                    // 비었다고 받아 주면 내보내기가 잠깐 끊은 것과 같아진다.
                    if (banned.current.has(m.guestKey)) {
                        conn.send({ t: "kick" } satisfies NetMsg);
                        conn.close({ flush: true });
                        return;
                    }
                    // 남이 보낸 값이다 — 없는 직업이면 기사로 받는다.
                    const origin = m.origin in ORIGINS ? m.origin : "knight";
                    const plan = rematch.current;
                    const returningToRematch = plan?.guests.some((guest) => guest.guestKey === m.guestKey);
                    if (plan && returningToRematch && s.heroes.findIndex((h) => h.guestKey === m.guestKey) < 0) {
                        n.guests.set(conn, m.guestKey);
                        const picked = plan.picks.get(m.guestKey);
                        if (picked) {
                            const guest = plan.guests.find((entry) => entry.guestKey === m.guestKey)!;
                            const next = joinGame(s, picked, guest.nick, guest.chest, guest.guestKey);
                            setState(next);
                            syncGuests(next);
                            broadcast({ t: "init", state: serialize(next) });
                            if (plan.picks.size === plan.guests.length) rematch.current = null;
                        } else {
                            conn.send({ t: "init", state: serialize(s) } satisfies NetMsg);
                            conn.send({
                                t: "rematch",
                                round: plan.round,
                                party: s.heroes.map((hero) => ({ origin: hero.origin ?? "knight", nick: hero.nick })),
                            } satisfies NetMsg);
                        }
                        return;
                    }
                    // **이미 앉아 있는 손님인가** — 자리표로 고른다(칸 번호가 아니다, 셋 이상이면
                    // 누가 몇 번인지 이어질 때마다 바뀐다). 방장(0번)은 자리표가 없으니 안 걸린다.
                    const already = s.heroes.findIndex((h) => h.guestKey === m.guestKey);
                    let g: GameState;
                    if (already > 0) {
                        // 다시 들어온 손님에게는 **지금 판**을 통째로 준다 — 끊긴 사이의 명령을
                        // 셀 필요가 없다. 자리는 처음 고른 그대로다. 다만 **이름은 늘 다시
                        // 받는다** — 직업과 달리 그 판의 것이 아니라 그 사람의 것이다.
                        g = setNick(s, already, m.nick);
                    } else if (s.heroes.length >= MAX_PARTY) {
                        // 붙어서 고르는 사이에 자리가 다 찼다 — 늦게 온 사람이 밀린다.
                        conn.send({ t: "full" } satisfies NetMsg);
                        conn.close({ flush: true });
                        return;
                    } else {
                        // **상자도 남이 보낸 값이다** — 칸 수와 물건의 모양은 `joinGame` 쪽에서
                        // 다시 자른다(`seatChest`). 대기석에 이 자리표로 보낸 동료가 있으면
                        // `joinGame` 이 그 사람을 돌려준다(직업·배낭 그대로, 상자는 안 덮는다).
                        g = joinGame(s, origin, m.nick, Array.isArray(m.chest) ? m.chest : [], m.guestKey);
                    }
                    n.guests.set(conn, m.guestKey);
                    setState(g);
                    syncGuests(g);
                    // **모두에게** 판을 다시 보낸다 — 새로 온 사람은 물론, 이미 있던 손님들도
                    // 늘어난(또는 이름이 바뀐) 파티를 봐야 한다.
                    broadcast({ t: "init", state: serialize(g) });
                    return;
                }
                if (m?.t === "rematch") {
                    const key = n.guests.get(conn);
                    const plan = rematch.current;
                    if (!key || !plan || plan.round !== m.round || !m.origin || !(m.origin in ORIGINS)) return;
                    // 이 다음 판에 초대한 사람만 고를 수 있다. 뒤늦게 다시 붙은 다른 연결이
                    // 이전 라운드의 선택을 끼워 넣지 못하게 한다.
                    if (!plan.guests.some((guest) => guest.guestKey === key)) return;
                    if (plan.picks.has(key)) return;
                    plan.picks.set(key, m.origin);
                    const guest = plan.guests.find((entry) => entry.guestKey === key)!;
                    setState((current) => {
                        if (!current) return current;
                        const next = joinGame(current, m.origin!, guest.nick, guest.chest, guest.guestKey);
                        syncGuests(next);
                        broadcast({ t: "init", state: serialize(next) });
                        // 아직 고르는 사람의 패널에도 먼저 고른 사람의 직업을 바로 적는다.
                        broadcast({ t: "rematch", round: plan.round, party: next.heroes.map((hero) => ({ origin: hero.origin ?? "knight", nick: hero.nick })) });
                        return next;
                    });
                    if (plan.picks.size === plan.guests.length) rematch.current = null;
                    return;
                }
                if (m?.t === "bye") {
                    const key = n.guests.get(conn);
                    if (key === undefined) return; // 아직 자리가 없던 연결이 나간 것 — 할 일이 없다.
                    n.guests.delete(conn);
                    setState((g) => {
                        if (!g) return g;
                        const w = g.heroes.findIndex((h) => h.guestKey === key);
                        const next = w > 0 ? leaveGame(g, w) : g;
                        syncGuests(next);
                        broadcast({ t: "init", state: serialize(next) });
                        return next;
                    });
                    note(tr("rogueUi.hostRoom.m2"));
                    return;
                }
                if (m?.t !== "cmd" || !m.cmd) return;
                // **보낸 `who` 를 믿지 않는다** — 이 연결의 자리표로 다시 찾는다.
                const key = n.guests.get(conn);
                const s = stateRef.current;
                const w = key ? (s?.heroes.findIndex((h) => h.guestKey === key) ?? -1) : -1;
                if (w < 1) return;
                const cmd = { ...m.cmd, who: w };
                setState((s2) => (s2 ? perform(s2, cmd) : s2));
                // **손님 전부에게** 뿌린다(보낸 사람에게도 — 제가 한 일의 결과를 그 길로만 받는다).
                broadcast({ t: "cmd", cmd });
            });
            conn.on("close", () => {
                const n = net.current;
                if (n?.role !== "host" || !n.guests.has(conn)) return;
                // **자리는 그대로 둔다** — 사고(망 끊김)로 보고 기다린다. `bye` 를 받아야
                // 자리를 비운다(그건 나가겠다는 인사다).
                n.guests.delete(conn);
                const s = stateRef.current;
                if (s) syncGuests(s);
                note(tr("rogueUi.hostRoom.m3"));
            });
        });
    }, [note, retry, broadcast, syncGuests]);

    /**
     * 방에 들어간다. **`origin` 이 없으면 아직 안 고른 것**이다 — 먼저 붙어서 방장의
     * 직업을 물어보고(`peek`), 그 답(`room`)을 받아 고르기 판을 연다. 고른 뒤에
     * `hello` 를 보내야 비로소 판에 앉는다.
     *
     * 다시 잇는 길(`ROOM_KEY`)에는 이미 고른 직업이 있어 곧바로 `hello` 로 간다.
     */
    const joinRoom = useCallback(async (code: string, origin?: HeroOrigin) => {
        const attempt = ++netAttempt.current;
        // **적어 둔 직업을 지우지 않는다.** 다시 잇는 길도 이 함수를 지나는데, 그때 넘어오는
        // `origin` 은 처음 붙을 때의 값이라 비어 있다 — 그것으로 덮어쓰면 고른 것이 날아가
        // 고르기 창이 다시 뜬다.
        const chosen = origin ?? savedOrigin(code);
        writeRoomRecord({ role: "guest", code, ...(chosen ? { origin: chosen } : {}) });
        if (!chosen) {
            setRoomParty([]);
            setOriginFor((current) => current.t === "guest" && current.code === code ? current : { t: "guest", code });
            setSheet("origins");
        }
        // **끊긴 동안에도 손님이다** — 제 저장 칸을 안 덮고, 자리를 쥔 채 기다린다.
        setOnline("guest");
        setRoom(code);
        setLinked(false);
        setNetStatus((current) => current ?? "온라인 연결 서버에 접속 중…"); // i18n-ignore
        const { Peer } = await import("peerjs");
        const ice = await loadOnlineConfig();
        if (attempt !== netAttempt.current) return;
        const peer = new Peer({ config: ice.config });
        net.current = { role: "guest", peer };
        /**
         * **판을 받았는가.** 물어보기만 하는 동안(`peek`)에도 줄은 열려 있어서, 방장이
         * 제 걸음을 실어 보내는 `cmd` 가 그대로 날아온다. 그걸 적용하면 **아직 손님도
         * 아닌 사람의 제 저장 판**이 남의 걸음으로 굴러간다.
         */
        let joined = false;
        const again = () => retry(peer, () => joinRoom(code, origin));
        const failed = (type: string) => {
            if (net.current?.peer !== peer) return;
            setNetStatus(onlineErrorMessage(type, ice.relay));
            setLinked(false);
            again();
        };
        watchPeer(peer, () => failed("network"));
        peer.on("error", (error) => failed(error.type));
        peer.on("open", () => {
            if (net.current?.peer !== peer) return;
            setNetStatus("방장에게 연결 요청 중…"); // i18n-ignore
            const conn = peer.connect(PEER_PREFIX + code, { reliable: true });
            net.current = { role: "guest", peer, conn };
            const handshake: RoomHandshake = { timedOut: () => failed("room-timeout") };
            watchConn(conn, () => { if (net.current?.peer === peer) setNetStatus(onlineErrorMessage("webrtc", ice.relay)); }, handshake);
            conn.on("error", () => failed("webrtc"));
            conn.on("open", () => {
                if (net.current?.peer !== peer) return;
                setNetStatus("방장 정보를 받는 중…"); // i18n-ignore
                handshake.deadline = Date.now() + CONNECT_MS;
                // **이어졌다고 `linked` 가 서지는 않는다** — 판을 받아야(`init`) 같이 보는 것이다.
                // 안 그러면 아직 자리도 없는데 키가 먹어, 방장 쪽에서 없는 영웅을 움직이게 된다.
                // **보낼 때 다시 읽는다** — 붙은 뒤에 고르고서 끊겼으면 이 클로저의
                // `origin` 은 여전히 비어 있다. 그대로 믿으면 다시 물어보게 된다.
                const mine = origin ?? savedOrigin(code);
                conn.send(
                    mine
                        ? ({ t: "hello", origin: mine, nick: savedNick(), chest: loadChest(0), guestKey: guestKey() } satisfies NetMsg)
                        : ({ t: "peek" } satisfies NetMsg),
                );
            });
            conn.on("data", (raw) => {
                if (net.current?.peer !== peer) return;
                const m = raw as NetMsg;
                if (m?.t === "room") {
                    handshake.deadline = undefined;
                    setNetStatus(null);
                    // **이미 고른 사람에게는 다시 안 묻는다.** 방장이 답을 늦게 보냈거나
                    // 그 사이에 골랐을 수 있다 — 고르기 창을 또 띄우면 이미 정해진 것을
                    // 다시 고르게 된다(고쳐도 판에는 안 앉는다, 방장이 그 사람을 이미 안다).
                    const already = savedOrigin(code);
                    if (already) {
                        conn.send({ t: "hello", origin: already, nick: savedNick(), chest: loadChest(0), guestKey: guestKey() } satisfies NetMsg);
                        return;
                    }
                    // 지금 있는 사람들(방장 + 이미 들어온 손님들)을 받았다 — 이제 **그것을 보고** 고른다.
                    setRoomParty(m.party.map((p) => ({ origin: p.origin in ORIGINS ? p.origin : "knight", nick: cleanNick(p.nick) })));
                    setOriginFor((current) => current.t === "guest" && current.code === code ? current : { t: "guest", code });
                    setSheet("origins");
                } else if (m?.t === "rematch" && typeof m.round === "number") {
                    // 방장은 다음 판을 혼자 만들지 않는다. 이 선택만 되돌려 보내고,
                    // 완성된 판은 평소처럼 `init`으로 받는다.
                    if (m.party) setRoomParty(m.party.map((hero) => ({ origin: hero.origin in ORIGINS ? hero.origin : "knight", nick: cleanNick(hero.nick) })));
                    else setRoomParty((stateRef.current?.heroes ?? []).map((hero) => ({ origin: hero.origin ?? "knight", nick: hero.nick })));
                    if (rematchPicked.current === m.round) return;
                    setOriginFor({ t: "rematch", round: m.round });
                    setSheet("origins");
                } else if (m?.t === "init") {
                    handshake.deadline = undefined;
                    const s = deserialize(m.state);
                    if (s) {
                        // 게임 오버 뒤 방장이 여는 새 판이다. 손님 쪽에 남은 배낭·겨누기
                        // 모드가 있으면 키보드가 그 판에만 들어가므로, 새 판을 받는 순간
                        // 입력 상태부터 비운다. 평상시 재접속 `init`은 건드리지 않는다.
                        if (stateRef.current?.phase !== "playing" && s.phase === "playing") resetRunInput();
                        setState(s);
                        // **내 자리는 자리표로 다시 찾는다** — 앞선 누군가 나가면 내 칸 번호가
                        // 당겨질 수 있다(`leaveGame`). `who` 는 판의 값이 아니라 화면의 값이므로
                        // (`GameState.heroes` 의 `guestKey` 로) 여기서 매번 다시 맞춘다.
                        const mine = s.heroes.findIndex((h) => h.guestKey === guestKey());
                        if (mine > 0) setWho(mine);
                    }
                    joined = true;
                    setNetStatus(null);
                    setLinked(true);
                } else if (m?.t === "cmd" && m.cmd && joined) {
                    setState((s) => (s ? perform(s, m.cmd) : s));
                } else if (m?.t === "ui") {
                    if (m.mode in DESK_DOING && typeof m.who === "number") {
                        setPeerModes((pm) => ({ ...pm, [m.who!]: m.mode }));
                    }
                } else if (m?.t === "kick") {
                    closeRoomRef.current("방장이 나를 내보냈다. 내 판으로 돌아왔다."); // i18n-ignore
                } else if (m?.t === "bye") {
                    closeRoomRef.current("방장의 판이 끝나 방이 닫혔다. 내 판으로 돌아왔다."); // i18n-ignore
                } else if (m?.t === "full") {
                    closeRoomRef.current("방이 다 찼다(최대 " + (MAX_PARTY - 1) + "명). 내 판으로 돌아왔다."); // i18n-ignore
                }
            });
            conn.on("close", () => {
                if (net.current?.peer !== peer) return;
                setLinked(false);
                note("방장과 끊겼다 — 다시 잇는 중…"); // i18n-ignore
                again();
            });
        });
    }, [note, retry, resetRunInput]);

    // iOS Safari may suspend the tab's WebRTC/socket timers while the screen is locked or
    // another app is foregrounded. Recover as soon as this tab becomes visible again instead
    // of waiting for the six-second heartbeat timeout to notice a dead guest connection.
    const bindGameWindow = useCallback((game: HTMLDivElement | null) => {
        if (!game) return;
        let mounted = true;
        // ref 를 다시 붙이는 동안 곧바로 취소할 연결은 열지 않는다.
        if (pendingRoom.current) queueMicrotask(() => {
            if (!mounted) return;
            const openRoom = pendingRoom.current;
            pendingRoom.current = undefined;
            openRoom?.();
        });
        let hiddenAt: number | null = null;
        const resume = () => {
            if (document.visibilityState !== "visible") {
                hiddenAt ??= Date.now();
                return;
            }
            const awayFor = hiddenAt === null ? 0 : Date.now() - hiddenAt;
            hiddenAt = null;
            if (awayFor < PING_MS) return;

            const current = net.current;
            if (current?.role === "host") {
                if (current.peer.disconnected && !current.peer.destroyed) current.peer.reconnect();
                return;
            }
            if (current?.role !== "guest") return;
            const saved = readRoomRecord();
            if (!saved?.code) return;
            setLinked(false);
            note("방으로 다시 잇는 중…"); // i18n-ignore
            retry(current.peer, () => joinRoom(saved.code!, saved.origin), 0);
        };
        const onKey = (event: KeyboardEvent) => keyboardHandler.current?.(event);
        const onUp = (e: KeyboardEvent) => {
            heldDirections.current.delete(e.code);
            ignoredDirections.current.delete(e.code);
            holds.current.forEach((hold, index) => hold?.code === e.code && stopHold(index));
        };
        document.addEventListener("visibilitychange", resume);
        window.addEventListener("pageshow", resume);
        window.addEventListener("keydown", onKey);
        window.addEventListener("keyup", onUp);
        window.addEventListener("blur", stopAllHolds);
        return () => {
            mounted = false;
            document.removeEventListener("visibilitychange", resume);
            window.removeEventListener("pageshow", resume);
            window.removeEventListener("keydown", onKey);
            window.removeEventListener("keyup", onUp);
            window.removeEventListener("blur", stopAllHolds);
            stopAllHolds();
            netAttempt.current++;
            const peer = net.current?.peer;
            net.current = null;
            if (peer) destroyPeer(peer);
            activeProjectile.current?.stop();
            activeProjectile.current = undefined;
        };
    }, [joinRoom, note, retry, stopAllHolds, stopHold]);

    /**
     * 같이 보는 판(도감·기록·도움말·옵션·지난 판)을 **연 사람.** 한 화면 둘이서는 그 사람
     * 쪽 반쪽에만 열리고, **그 사람만 멈춘다** — 동료가 도감을 보는 동안 나는 계속 걷는다.
     */
    const [sheetOwner, setSheetOwner] = useState(0);
    /** 내가 조종하는 영웅이 쓰러져 있는가 — 눈은 **그동안만** 빌린다. */
    const iAmDown = !!state && (state.heroes[who]?.hp ?? 1) <= 0;
    if (!iAmDown && view !== null) setView(null);
    /** 지도가 따라가는 사람 — 빌린 눈이 있으면 그쪽이다. */
    const eye = iAmDown ? view ?? who : who;
    const [previousSheet, setPreviousSheet] = useState(sheet);
    if (previousSheet !== sheet) {
        setPreviousSheet(sheet);
        if (sheet !== "none" && sheet !== "status") setSheetOwner(who);
    }

    /** 남들의 책상에 떠 있는 것 — `heroes` 칸 번호마다. 이어져 있을 때만 적는다. */
    const [peerModes, setPeerModes] = useState<Record<number, DeskMode>>({});
    const lastPeerUi = useRef<{ online: typeof online; linked: boolean; modes: DeskMode[]; who: number }>();

    /** 초대 링크 — 받은 사람이 열면 직업만 고르고 바로 들어온다(아래 `?room=`). */
    const copyInvite = useCallback(() => {
        if (!room) return;
        const url = `${location.origin}${location.pathname}?room=${room}`;
        const said = () => note(tr("rogueUi.said.m1", { url }));
        navigator.clipboard?.writeText(url).then(said, () => note(tr("rogueUi.copyInvite.m1", { url }))) ?? note(tr("rogueUi.copyInvite.m1", { url }));
    }, [room, note]);

    // 새로고침·탭을 닫았다 연 뒤에도 **들어 있던 방으로** 돌아간다.
    const resumed = useRef(false);
    const loadGame = useCallback((loadingScreen: HTMLDivElement | null) => {
        if (!loadingScreen) return;
        loadRun(loadingScreen);
        if (resumed.current) return;
        resumed.current = true;
        const invited = new URLSearchParams(location.search).get("room");
        const validInvite = invited && /^\d{4}$/.test(invited) ? invited : null;
        // 명시적인 초대 링크는 이 탭에 남은 방 상태보다 우선한다. 그래야 같은 Safari에서
        // 방장 탭을 둔 채 새 탭으로 초대 링크를 열어도 손님으로 합류한다.
        if (!validInvite) {
            const r = readRoomRecord();
            const code = r?.code;
            if (r?.role === "host" && code) pendingRoom.current = () => { void hostRoom(code); };
            // 직업이 안 적혀 있으면 **아직 안 고르고 나간 것**이다 — 다시 붙어서 다시 묻는다.
            else if (r?.role === "guest" && code) {
                setOnline("guest");
                setRoom(code);
                pendingRoom.current = () => { void joinRoom(code, r.origin); };
            }
        }
        // 초대 링크로 왔다 — 주소에서 코드를 걷어 내고(새로고침에 또 묻지 않게) 직업부터 묻는다.
        // 명시한 초대 링크가 이 탭에 저장된 방보다 우선한다.
        if (validInvite) {
            history.replaceState(null, "", location.pathname);
            // **먼저 붙는다** — 방장의 직업을 받아 와야 고르는 판이 열린다(`joinRoom` 의 `room`).
            // 이름은 **묻지 않는다**(`ask = false`) — 링크를 열자마자 창이 뜨면 놀란다.
            // 기억해 둔 것이 없으면 이름 없이 들어가고, 옵션에서 나중에 정할 수 있다.
            askNick(false);
            setOnline("guest");
            setRoom(validInvite);
            pendingRoom.current = () => { void joinRoom(validInvite); };
        }
    }, [hostRoom, joinRoom, loadRun]);

    /**
     * 출신 고르기 판을 **누구를 위해** 열었나 — 새 판 · 온라인 방장 · 한 화면 동료 · 온라인 손님(방 코드).
     * 판은 하나고 고른 뒤 갈 곳만 다르다.
     */
    const [originFor, setOriginFor] = useState<
        { t: "new" } | { t: "host" } | { t: "mate" } | { t: "guest"; code: string } | { t: "rematch"; round: number }
    >({ t: "new" });
    const [selectedOrigin, setSelectedOrigin] = useState<HeroOrigin>("knight");
    const [selectedOriginStat, setSelectedOriginStat] = useState<(typeof ORIGIN_STATS)[number]["key"] | null>(null);
    const [originPickerTarget, setOriginPickerTarget] = useState<typeof originFor | null>(null);
    const activeOriginPicker = sheet === "origins" ? originFor : null;
    if (originPickerTarget !== activeOriginPicker) {
        setOriginPickerTarget(activeOriginPicker);
        if (activeOriginPicker) {
            setSelectedOrigin("knight");
            setSelectedOriginStat(null);
        }
    }

    const pickOrigin = (origin: HeroOrigin) => {
        const f = originFor;
        if ((f.t === "new" || f.t === "host") && state?.phase === "playing" &&
            !window.confirm(tr("rogueUi.pickOrigin.m1"))) return;
        setOriginFor({ t: "new" });
        if (f.t === "host") {
            // 방을 열기 전에 방장의 시작 장비부터 정한다. 손님은 이미 `peek` 뒤에 같은
            // 선택 판을 거치므로, 이 둘을 맞추면 온라인 첫 판도 직업이 우연히 정해지지 않는다.
            askNick();
            startWithOrigin(origin);
            void hostRoom();
        } else if (f.t === "mate") {
            // 한 화면 둘이서 — **여기는 정원이 둘로 못 박혀 있다.** 곁의 사람은 이
            // 브라우저의 1번 상자를 들고 온다. `guestKey` 는 안 준다 — 핫시트 동료는
            // 온라인 자리표가 없는 사람이다.
            setState((g) => (g && g.heroes.length < 2 ? joinGame(g, origin, undefined, loadChest(1)) : g));
            setSheet("none");
        } else if (f.t === "guest") {
            if (roomParty.length === 0) return;
            setSheet("none");
            const n = net.current;
            const conn = n?.role === "guest" ? n.conn : undefined;
            // 물어보려고 이미 붙어 있으면 **그 줄로 인사만** 보낸다 — 다시 붙으면 방장 쪽에
            // 죽은 연결이 하나 남고, 그 사이에 자리가 찼다고 튕길 수도 있다.
            if (conn?.open) {
                writeRoomRecord({ role: "guest", code: f.code, origin });
                conn.send({ t: "hello", origin, nick: savedNick(), chest: loadChest(0), guestKey: guestKey() } satisfies NetMsg);
            } else {
                void joinRoom(f.code, origin);
            }
        } else if (f.t === "rematch") {
            setSheet("none");
            const n = net.current;
            const conn = n?.role === "guest" ? n.conn : undefined;
            if (!conn?.open) {
                note(tr("rogueUi.pickOrigin.m2"));
                return;
            }
            if (room) writeRoomRecord({ role: "guest", code: room, origin });
            rematchPicked.current = f.round;
            conn.send({ t: "rematch", round: f.round, origin } satisfies NetMsg);
        } else {
            startWithOrigin(origin);
        }
    };

    const startWithOrigin = useCallback((origin: HeroOrigin) => {
        setSheet("none");
        // 손님의 새 판은 방장만 연다 — 제멋대로 열면 두 화면이 갈라진다.
        if (online === "guest") return;
        // 온라인 다음 판은 모두가 직업을 고른 뒤에만 연다. 이어진 손님이 없으면 곧바로
        // 혼자 새 판을 시작하는 아래 흐름으로 내려간다.
        if (online === "host" && beginRematch(origin)) return;
        // 이전 판의 키 반복·책상 모드가 새 판의 조작을 가로막지 않게 같이 비운다.
        resetRunInput();
        clear();
        buried.current = false;
        let next = newGame(undefined, loadBestiary(), loadSpecials(), loadItemCodex(), loadItemUsage(), origin, loadChest(0));
        if (online === "host") {
            setState(next);
            syncGuests(next);
            broadcast({ t: "init", state: serialize(next) });
            return;
        }
        setState(next);
    }, [online, resetRunInput, syncGuests, broadcast, beginRematch]);

    const restart = useCallback(() => {
        // 새 던전은 방장이 하나만 만든다. 손님도 방에 남아, 방장이 보낸 새 `init`을
        // 받으면 같은 방·같은 파티로 곧바로 이어서 한다.
        if (online === "guest") {
            note("방장이 새 판을 열기를 기다린다."); // i18n-ignore
            return;
        }
        setOriginFor({ t: "new" });
        setSheet("origins");
    }, [online, note]);

    const copySeedLink = useCallback(async () => {
        if (!state) return;
        const hero = state.heroes[who] ?? state.heroes[0];
        const url = sharedRunUrl(location.href, { seed: state.seed, origin: hero.origin ?? "knight" });
        try {
            await navigator.clipboard.writeText(url);
            setSeedLinkNote(tr("rogueUi.copySeedLink.m1", { seed: state.seed }));
        } catch {
            // 권한 없는 브라우저에서도 링크를 잃지 않는다. 직접 복사할 수 있게 한 번 보여 준다.
            window.prompt(tr("rogueUi.copySeedLink.m2"), url);
            setSeedLinkNote(tr("rogueUi.copySeedLink.m3"));
        }
    }, [state, who]);

    const shareTombSummary = useCallback(async (tomb: Tomb) => {
        const origin = tomb.hero?.origin ? ORIGINS[tomb.hero.origin]?.name : undefined;
        const summary = [
            tomb.won ? tr("rogueUi.summary.m1") : `† ${tomb.epitaph}`,
            origin,
            tr("rogueUi.summary.m2", { tombScore: tombScore(tomb), depth: tomb.depth, turns: tomb.turns, gold: tomb.gold }),
        ].filter(Boolean).join("\n");
        try {
            if (navigator.share) {
                await navigator.share({ title: tr("rogueUi.shareTombSummary.m1"), text: summary });
                setSeedLinkNote(tr("rogueUi.shareTombSummary.m2"));
                return;
            }
            await navigator.clipboard.writeText(summary);
            setSeedLinkNote(tr("rogueUi.shareTombSummary.m3"));
        } catch (error) {
            if (error instanceof DOMException && error.name === "AbortError") return;
            window.prompt(tr("rogueUi.shareTombSummary.m4"), summary);
            setSeedLinkNote(tr("rogueUi.shareTombSummary.m5"));
        }
    }, []);

    const shareTombSeed = useCallback(async (tomb: Tomb) => {
        if (tomb.seed === undefined) return;
        const origin = tomb.hero?.origin ?? "knight";
        const url = sharedRunUrl(location.href, { seed: tomb.seed, origin });
        try {
            await navigator.clipboard.writeText(url);
            setSeedLinkNote(tr("rogueUi.shareTombSeed.m1", { seed: tomb.seed }));
        } catch {
            window.prompt(tr("rogueUi.shareTombSeed.m2"), url);
            setSeedLinkNote(tr("rogueUi.shareTombSeed.m3"));
        }
    }, []);

    // ── 키보드 ─────────────────────────────────────────────────────────
    /** 한 화면 협동에서 사람마다 꾹 누르고 있는 방향 키. */
    const runAsRef = useRef(runAs);
    runAsRef.current = runAs;
    /**
     * 그 사람의 걷기를 막는가 — **자기 책상**이 떴거나, 둘 다 덮는 판(도감·도움말)이 떴거나.
     * 동료가 배낭을 여는 동안에도 나는 계속 걷는다.
     */
    const blocked = useRef<(w: number) => boolean>(() => false);
    blocked.current = (w) =>
        modes[w] !== "none" ||
        (sheet !== "none" && (w === sheetOwner || !!online)) ||
        frozen ||
        state?.phase !== "playing";

    /**
     * 둘이서의 **확인** — 3×3 덩이의 가운데 키와 화면 방향판의 가운데 단추가 같이 쓴다.
     * 책상이 떠 있으면 거기서 고르고, 아니면 발밑을 읽어 할 일을 고른다.
     */
    const confirm = useCallback(
        (w: number) => {
            const h = state?.heroes[w];
            if (!state || !h || h.hp <= 0) return;
            const onFountain = !!fountainAt(state.level, h.x, h.y);
            const onAltar = state.level.special?.kind === "altar" && !state.level.altarUsed && state.level.anvil?.x === h.x && state.level.anvil?.y === h.y;
            if (modes[w] === "aim") {
                setWho(w);
                desks.current[w]?.padKey({ act: true });
                return;
            }
            if (modes[w] === "none" && onFountain) {
                runAs(w, { t: "fountain" });
                return;
            }
            if (modes[w] === "none" && onAltar) {
                setWho(w);
                setAltarOpen((open) => !open);
                return;
            }
            if (modes[w] === "none" && rapidFireOf(h)) {
                setWho(w);
                setFireMode((current) => Object.assign([...current], { [w]: !current[w] }));
                return;
            }
            if (modes[w] !== "none") {
                setWho(w);
                desks.current[w]?.padKey({ act: true });
                return;
            }
            // 발밑을 **읽기만** 한다 — 할 수 있는지는 엔진이 다시 본다.
            const onItem = state.level.items.some((it) => it.x === h.x && it.y === h.y);
            const onDown = state.level.tiles[idx(h.x, h.y)] === T.STAIRS;
            runAs(w, onItem ? { t: "pickup" } : onFountain ? { t: "fountain" } : onDown ? { t: "descend" } : { t: "search" });
        },
        [state, modes, runAs],
    );

    const handleKey = useCallback(
        (e: KeyboardEvent) => {
            if (!state) return;
            const target = e.target as HTMLElement | null;
            if (target?.closest("input, textarea, select, [data-share-controls], .page-share-menu")) return;
            if (e.altKey && !e.metaKey && !e.ctrlKey && e.code === "KeyP") {
                if (!frozen && sheet === "none") {
                    e.preventDefault();
                    run({ t: "pray" });
                }
                return;
            }
            if (e.metaKey || e.ctrlKey || e.altKey) return;

            // **글자는 자판 자리로 읽는다** — 한글 입력 상태면 `e.key` 가 `ㅈ`·`ㅁ` 으로 와서
            // 어떤 키도 안 먹는다. 대문자(`W`·`P`·`R`)는 그대로 둔다.
            const key = /^Key[A-Z]$/.test(e.code) ? (e.shiftKey ? e.code[3] : e.code[3].toLowerCase()) : e.key;
            if (KEY_DIRS[key]) {
                heldDirections.current.add(e.code);
                if (ignoredDirections.current.has(e.code)) {
                    e.preventDefault();
                    return;
                }
            }
            const localCoop = !online && state.heroes.length > 1;
            // 멈춘 동안에는 **아무 키도 안 받는다**(모서리 알림이 까닭을 적는다).
            if (frozen) return;
            // 같이 보는 판이 떠 있어도 **연 사람만** 멈춘다(아래 협동 갈래에서 가린다).
            // 혼자·온라인은 화면이 하나뿐이라 그대로 다 멈춘다.
            if (sheet !== "none" && !localCoop) return;

            // Shift 를 누른 것은 두 사람 키가 아니다 — `<` 가 `,`(동료 대각선) 자리에 있다.
            if (localCoop && !e.shiftKey) {
                // **키 반복은 OS 에 맡기지 않는다** — macOS 는 마지막에 누른 키 하나만 반복해서,
                // 한 사람이 꾹 누르고 걷는 중에 다른 사람이 누르면 앞사람이 멈춘다.
                // 사람마다 따로 돌린다(`holds`). 책상의 줄 옮기기는 반복을 받는다.
                if (e.repeat && COOP_KEYS.some((k, w) => k.dirs[e.code] && modes[w] === "none")) {
                    e.preventDefault();
                    return;
                }
                for (let w = 0; w < COOP_KEYS.length; w++) {
                    const keys = COOP_KEYS[w];
                    const h = state.heroes[w];
                    const d = keys.dirs[e.code];
                    const isAct = keys.act.includes(e.code);
                    const isPack = keys.pack.includes(e.code);
                    const isCancel = keys.cancel.includes(e.code);
                    if (!h || (!d && !isAct && !isPack && !isCancel)) continue;
                    e.preventDefault();
                    if (h.hp <= 0) return; // 쓰러진 사람은 조종을 안 받는다
                    // 같이 보는 판을 **내가** 열어 뒀으면 내 키는 그 판의 것이다 — 취소로 닫는다.
                    if (sheet !== "none" && w === sheetOwner) {
                        if (isCancel) setSheet("none");
                        return;
                    }
                    // **자기 책상이 떠 있으면 키가 그 판으로 간다** — 줄을 옮기고, 고르고, 닫는다.
                    if (isPack || isCancel || modes[w] !== "none") {
                        setWho(w);
                        desks.current[w]?.padKey({ dir: d, act: isAct, pack: isPack, cancel: isCancel });
                    } else if (isAct) {
                        confirm(w);
                    } else if (d) {
                        const shot = rapidFireOf(h);
                        if (fireMode[w] && shot) {
                            runAs(w, fireCommand(shot, d[0], d[1]));
                            stopHold(w);
                            return;
                        }
                        const cmd: Command = { t: "move", dx: d[0], dy: d[1] };
                        runAs(w, cmd);
                        stopHold(w);
                        const hold = {
                            code: e.code,
                            stop: repeatWhileHeld(() => {
                                if (holds.current[w] !== hold || blocked.current(w)) {
                                    hold.stop();
                                    return stopHold(w);
                                }
                                runAsRef.current(w, cmd);
                            }),
                        };
                        holds.current[w] = hold;
                    }
                    return;
                }
            }

            const desk = desks.current[who];
            // 혼자일 때 떠 있는 책상(겨누기·고르기·배낭)이 키를 먼저 먹는다.
            if (!localCoop && desk?.soloKey(key, KEY_DIRS[key])) {
                e.preventDefault();
                return;
            }
            // 둘이서 누구 책상이든 떠 있으면 **글자 명령은 안 받는다** — 판이 겹친다.
            if (localCoop && (sheet !== "none" || modes.some((m) => m !== "none"))) return;

            const dir = KEY_DIRS[key];
            if (dir) {
                e.preventDefault();
                const hero = state.heroes[who] ?? state.heroes[0];
                const shot = rapidFireOf(hero);
                if (fireMode[who] && shot) {
                    runAs(who, fireCommand(shot, dir[0], dir[1]));
                    return;
                }
                run({ t: "move", dx: dir[0], dy: dir[1] });
                return;
            }
            switch (key) {
                case ".":
                    e.preventDefault();
                    if (rapidFireOf(state.heroes[who] ?? state.heroes[0]) && modes[who] === "none") confirm(who);
                    else run({ t: "rest" });
                    break;
                case "5":
                    e.preventDefault();
                    run({ t: "rest" });
                    break;
                case ">":
                    e.preventDefault();
                    run({ t: "descend" });
                    break;
                case "<":
                    e.preventDefault();
                    run({ t: "ascend" });
                    break;
                case ",":
                case "g":
                    e.preventDefault();
                    run({ t: "pickup" });
                    break;
                case "s":
                    e.preventDefault();
                    run({ t: "search" });
                    break;
                case "f":
                    e.preventDefault();
                    run({ t: "fountain" });
                    break;
                case "z":
                    e.preventDefault();
                    desk?.aim("zap");
                    break;
                case "t":
                    e.preventDefault();
                    desk?.aim("throw");
                    break;
                // `x` 는 「지금 보이는 놈을 본다」였다. 그 판이 도감 안으로 들어갔으므로
                // 키도 그리로 간다 — 누르던 사람의 손가락이 가던 자리가 그대로 산다.
                case "x":
                    e.preventDefault();
                    setSheet("bestiary");
                    break;
                case "i":
                    e.preventDefault();
                    desk?.togglePack();
                    break;
                case "m":
                    e.preventDefault();
                    setSheet("log");
                    break;
                case "?":
                    e.preventDefault();
                    setSheet("help");
                    break;
                default:
                    if (desk?.openPicker(key)) e.preventDefault();
            }
        },
        [state, modes, sheet, sheetOwner, frozen, run, runAs, online, who, stopHold, confirm, fireMode],
    );

    function bindGameBoard(board: HTMLDivElement | null) {
        if (!board || !state) return;
        keyboardHandler.current = handleKey;
        // 판, 투사체, 상대에게 보낼 책상 모드는 각각 바뀐 경우에만 반영한다.
        if (stateRef.current !== state) {
            stateRef.current = state;
            persistRun(state);
            updateCombatFeedback(state);
        }
        const shot = state.projectile;
        if (activeProjectile.current?.id !== shot?.id) {
            activeProjectile.current?.stop();
            activeProjectile.current = shot?.cells.length ? { id: shot.id, stop: playProjectile(shot) } : undefined;
        }
        const previous = lastPeerUi.current;
        if (previous?.online !== online || previous.linked !== linked || previous.modes !== modes || previous.who !== who) {
            lastPeerUi.current = { online, linked, modes, who };
            if (online && linked) broadcast({ t: "ui", mode: modes[who] ?? "none", who });
        }
    }

    if (!state) {
        return (
            <div ref={loadGame} className="grid h-full w-full place-items-center bg-[var(--rg-bg)]">
                <span className="font-[family-name:var(--font-plex-mono)] text-[12px] tracking-[0.14em] text-[var(--rg-ghost)]">
                    {tr("rogueUi.Rogue.m60")}
                </span>
            </div>
        );
    }

    const { level } = state;
    const hero = state.heroes[who] ?? state.heroes[0];
    const onStairs = level.tiles[idx(hero.x, hero.y)] === T.STAIRS;
    const onFountain = !!fountainAt(level, hero.x, hero.y);
    const onUpStairs = !!level.upStairs && level.upStairs.x === hero.x && level.upStairs.y === hero.y;
    const hereItem = level.items.find((i) => i.x === hero.x && i.y === hero.y);
    const onAnvil = !!level.anvil && level.anvil.x === hero.x && level.anvil.y === hero.y;
    const onAltar = onAnvil && level.special?.kind === "altar" && !level.altarUsed;
    // 가게 — 안에 섰거나, 화난 주인이 곁에 있을 때 값 치르는 단추가 선다.
    const shk = shopkeeperOf(level);
    const bill = billOf(hero.pack);
    const shopHere = !!level.shop && !!shk && (inShop(level, hero.x, hero.y) || (level.shop.angry && Math.max(Math.abs(shk.x - hero.x), Math.abs(shk.y - hero.y)) <= 1));
    const hereWare = hereItem && forSale(level, hereItem) ? price(hereItem) : null;
    // 외상인 것은 **없는 것으로** 센다 — 쓸 수 없으니 단추가 켜지면 눌러도 빈 목록이다.
    const has = (k: ItemKind) => hero.pack.some((p) => p.kind === k && !p.unpaid && (k !== "food" || !p.corpseOf));
    const itemText = (k: ItemKind) => {
        const it = hero.pack.find((p) => p.kind === k && !p.unpaid && (k !== "food" || !p.corpseOf));
        return it ? describe(it, state.known, state.appearance) : undefined;
    };
    // 도감이 읽는 것 — **화면이 세지 않는다.** 엔진이 낸 것을 늘어놓을 뿐이다.
    const sightings = survey(state);
    const progress = bestiaryProgress(state.bestiary);
    const itemProg = itemCodexProgress(state.itemCodex, state.itemUsage);
    const codexSearch = codexQuery.trim().toLocaleLowerCase();
    const monsterRows = bestiarySlots(state.bestiary, state.specials).filter((row) =>
        `${row.ch} ${row.name}`.toLocaleLowerCase().includes(codexSearch),
    );
    const itemRows = CODEX_ENTRIES.filter((entry) => {
        if (entry.category !== codexTab) return false;
        const stage = itemCodexStage(entry, state);
        if (codexKnownOnly && stage === 0) return false;
        // 모르는 물건의 참이름으로 검색 결과를 좁히면 도감 밖에서 정체를 알 수 있다.
        const visibleName = stage >= 3 ? entry.name : stage >= 1 ? state.appearance[entry.key] ?? entry.categoryLabel : "";
        return `${itemChar(entry.kind)} ${visibleName}`.toLocaleLowerCase().includes(codexSearch);
    });
    const classSkill = ORIGINS[hero.origin ?? "knight"];

    // **세 개씩 한 묶음**으로 늘어놓는다. 단추 판이 세 칸 격자라(`TouchPad`) 한 줄이
    // 곧 한 묶음이 된다 — 계단 둘이 나란히, 배낭에서 꺼내 쓰는 것들이 한 줄에.
    //
    // **여기 서는 것은 던전을 걷는 동안 쓰는 것들뿐이다.** 열다섯 개가 다섯 줄로 서던
    // 때에는 「도움말」과 「지난 판」이 「마신다」와 같은 크기로 붙어 있었다 — 급할 때
    // 손가락이 찾아야 하는 것과 한 판에 한 번 볼까 말까 한 것이 같은 무게였다.
    // 그래서 셋을 덜어 냈다.
    //
    //   · **기록** → 맨 위 메시지 줄을 누르면 열린다. 요약을 보다가 더 보고 싶어지는
    //     자리가 거기라, 단추를 따로 세울 까닭이 없다.
    //   · **도움말 · 지난 판** → 「⚙ 옵션」 안으로. 걸으면서 쓰는 것이 아니다.
    //   · **조사** → 도감 맨 위로. 「지금 보이는 놈」과 「여태 잡은 놈」은 같은 질문
    //     (이놈이 센가)의 앞뒤라, 판이 둘일 까닭이 없었다.
    /** 한 화면 둘이면 글자 키가 이동이 되므로 단추에 적는 키도 달라진다(`COOP_KEYS`). */
    const coopKeys = !online && state.heroes.length > 1;
    // 같이 보는 판도 둘이서면 **연 사람 쪽 반쪽**에 선다 — 그동안 동료는 계속 걷는다.
    const shared = coopKeys
        ? { side: (sheetOwner === 0 ? "left" : "right") as "left" | "right", accent: PARTY_INK[sheetOwner], closeKey: sheetOwner === 0 ? "F" : ";" }
        : {};
    const actions: PadAction[] = [
        // 발밑 — **줍기가 맨 앞이다.** 셋 다 발밑을 보는 일이지만 줍는 것이 압도적으로
        // 잦고(층마다 여러 번), 계단은 층에 한 번씩이다. 잦은 것이 첫 칸에 서야 손가락이
        // 제일 짧은 길을 간다.
        { label: tr("rogueUi.actions.m1"), detail: hereItem ? describe(hereItem, state.known, state.appearance) : tr("rogueUi.actions.m2"), mobileMark: hereItem ? itemChar(hereItem.kind) : undefined, hint: hereWare !== null ? tr("rogueUi.actions.m3", { hereWare }) : tr("rogueUi.actions.m4"), keys: coopKeys ? "S · K" : "g", on: () => run({ t: "pickup" }), off: hereItem ? undefined : tr("rogueUi.actions.m5"), hot: !!hereItem },
        // 곡괭이를 쥐었으면 계단 밖에서도 열린다 — 누르면 발밑을 판다(`descend` 가 가른다).
        { label: tr("rogueUi.actions.m6"), detail: heldPickAxe(hero) && !onStairs ? onFountain ? tr("rogueUi.actions.m7") : tr("rogueUi.actions.m8") : tr("rogueUi.actions.m9"), mobileMark: ">", hint: tr("rogueUi.actions.m10"), keys: coopKeys ? "S · K" : ">", on: () => run({ t: "descend" }), off: onStairs || heldPickAxe(hero) ? undefined : tr("rogueUi.actions.m11"), hot: onStairs },
        {
            label: tr("rogueUi.actions.m12"),
            detail: tr("rogueUi.actions.m13"),
            mobileMark: "<",
            hint: tr("rogueUi.actions.m14"),
            keys: "<",
            on: () => run({ t: "ascend" }),
            off: !onUpStairs
                ? tr("rogueUi.actions.m11")
                : level.depth === 1 && !hero.hasAmulet
                    ? tr("rogueUi.actions.m15")
                    : undefined,
            hot: onUpStairs && !(level.depth === 1 && !hero.hasAmulet),
        },
        // 배낭에서 꺼내 쓰는 것들
        { label: tr("rogueUi.actions.m16"), detail: itemText("weapon") ?? itemText("potion") ?? itemText("scroll") ?? tr("rogueUi.actions.m17"), hint: tr("rogueUi.actions.m18"), keys: coopKeys ? "R · P" : "i", on: () => desks.current[who]?.togglePack(), hot: onAnvil },
        { label: tr("rogueUi.actions.m19"), detail: itemText("potion") ?? tr("rogueUi.actions.m20"), mobileMark: "!", hint: "q", keys: coopKeys ? undefined : "q", on: () => desks.current[who]?.openPicker("q"), off: has("potion") ? undefined : tr("rogueUi.actions.m21") },
        { label: tr("rogueUi.actions.m22"), detail: itemText("scroll") ?? tr("rogueUi.actions.m23"), mobileMark: "?", hint: "r", keys: coopKeys ? undefined : "r", on: () => desks.current[who]?.openPicker("r"), off: has("scroll") ? undefined : tr("rogueUi.actions.m24") },
        { label: tr("rogueUi.actions.m25"), detail: itemText("food") ?? tr("rogueUi.actions.m26"), mobileMark: "%", hint: "e", keys: coopKeys ? undefined : "e", on: () => desks.current[who]?.openPicker("e"), off: has("food") ? undefined : tr("rogueUi.actions.m27") },
        { label: tr("rogueUi.actions.m28"), detail: itemText("wand") ?? tr("rogueUi.actions.m29"), mobileMark: "/", hint: "z", keys: coopKeys ? undefined : "z", on: () => desks.current[who]?.aim("zap"), off: has("wand") ? undefined : tr("rogueUi.actions.m30") },
        {
            label: tr("rogueUi.actions.m31"),
            detail: hero.pack.find((p) => isThrowable(p) && !p.unpaid) ? describe(hero.pack.find((p) => isThrowable(p) && !p.unpaid)!, state.known, state.appearance) : tr("rogueUi.actions.m32"),
            mobileMark: ")",
            hint: "t",
            keys: coopKeys ? undefined : "t",
            on: () => desks.current[who]?.aim("throw"),
            off: hero.pack.some((p) => isThrowable(p) && !p.unpaid) ? undefined : tr("rogueUi.actions.m33"),
        },
        // 살피는 것 · 그 밖
        { label: tr("rogueUi.actions.m34"), detail: tr("rogueUi.actions.m35"), hint: tr("rogueUi.actions.m36"), keys: coopKeys ? "S · K" : "s", on: () => run({ t: "search" }) },
        {
            label: tr("rogueUi.actions.m37"),
            detail: hero.prayerTimeout > prayerTimeoutLimit(hero) ? tr("rogueUi.actions.m38", { v1: hero.prayerTimeout - prayerTimeoutLimit(hero) }) : tr("rogueUi.actions.m39"),
            mobileMark: "†",
            hint: tr("rogueUi.actions.m40"),
            keys: "Alt+P",
            on: () => run({ t: "pray" }),
            off: hero.prayerTimeout > prayerTimeoutLimit(hero) ? tr("rogueUi.actions.m41", { v1: hero.prayerTimeout - prayerTimeoutLimit(hero) }) : undefined,
        },
        {
            label: tr("rogueUi.actions.m42"),
            detail: tr("rogueUi.actions.m43"),
            keys: coopKeys ? undefined : "x",
            hint: tr("rogueUi.actions.m44", { found: progress.found, total: progress.total, identifiedCount: itemProg.identifiedCount, totalCount: itemProg.totalCount }),
            on: () => setSheet("bestiary"),
        },
    ];

    // 띠는 **일어난 일**만 보여 준다. 계산 줄(`· 명중 …`)까지 넣으면 두 줄이 산수로
    // 차서 정작 무슨 일이 났는지가 밀려난다. 계산은 기록 판이 전부 갖고 있다.
    const visibleMessages = state.messages.filter((m) => !isDetail(m));
    // 기록이 쓰인 말로 가린다 — 틀은 사전에 있다(`rogueUi.important.pattern`).
    const importantPattern = new RegExp(tr("rogueUi.important.pattern"), "i");
    const isImportantMessage = (m: string) => importantPattern.test(m);
    // 중요 이벤트 여부와 관계없이 가장 최근 네 줄만 요약 띠에 둔다.
    const recent = [...visibleMessages.slice(-4)].reverse();
    /** 이번 판이 내 지난 판들 사이에서 선 자리 — 끝난 판에서만 쓴다. */
    const place = standing(score(state), tombs);

    /**
     * 끊긴 동안 우상단에 적는 것 — **한 자리에서 낸다.** 단추의 이름표(`aria-label`)와
     * 펼친 본문이 같은 글을 써야, 읽어 주는 것과 보이는 것이 안 갈린다.
     */
    const netLost = online === "guest" || state.heroes.length > 1;
    const netText = !online
        ? ""
        : netStatus != null ? trText(netStatus) : (online === "guest"
            ? tr("rogueUi.netText.m1")
            : netLost
                ? tr("rogueUi.netText.m2", { room })
                : tr("rogueUi.netText.m3", { room }));
    return (
        <div ref={bindGameWindow} className="relative flex h-full w-full flex-col bg-[var(--rg-bg)] text-[var(--rg-text)]">
            {/* 복사는 끝난 일이다 — 확인할 시간만 남기고 지도 위 안내는 저절로 걷는다. */}
            {seedLinkNote && (
                <div key={seedLinkNote} role="status" onAnimationEnd={() => setSeedLinkNote(null)} className="expire [--expire-ms:2600ms] pointer-events-none absolute top-2 left-1/2 z-30 -translate-x-1/2 rounded-[3px] border border-[var(--rg-line)] bg-[var(--rg-panel)] px-3 py-1 text-center text-[11px] text-[var(--rg-strong)] shadow-md">
                    {seedLinkNote}
                </div>
            )}
            <div className="flex shrink-0 items-start">
                <button
                    type="button"
                    onClick={() => setSheet("log")}
                    aria-label={tr("rogueUi.Rogue.m61")}
                    data-game-log
                    className="grid h-[5rem] min-w-0 flex-1 grid-rows-4 overflow-hidden border-b border-[var(--rg-line-faint)] bg-[var(--rg-bg)] py-0.5 text-left font-[family-name:var(--font-plex-mono)] text-[12px] text-[var(--rg-msg)] hover:bg-[var(--rg-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--rg-strong)] sm:text-[13px]"
                >
                    {recent.length === 0 && <span className="col-span-1 row-span-4 flex items-center justify-between gap-3 px-3 text-[var(--rg-faint)]"><span>{trRich("rogueUi.Rogue.m1", { x0: () => <span className="text-[var(--rg-gold)]">&gt; </span> })}</span><span className="hidden text-[10px] sm:inline">{tr("rogueUi.Rogue.m62")}</span></span>}
                    {recent.map((m, i) => (
                        <span key={`${state.turn}-${i}`} className={`flex min-w-0 items-center gap-1.5 overflow-hidden border-b border-[var(--rg-line-faint)] px-2 last:border-b-0 ${isImportantMessage(m) ? "font-bold text-[var(--rg-strong)]" : ""}`}>
                            <span aria-hidden className="shrink-0 text-[var(--rg-gold)]">{i === 0 ? ">" : ":"}</span>
                            <span className="min-w-0 truncate leading-[1.1]"><Msg text={m} heroes={state.heroes} /></span>
                        </span>
                    ))}
                </button>
                <div className="hidden md:block"><PageShareTools /></div>
            </div>
            {saveFailed && (
                <div role="alert" className="shrink-0 border-b border-[var(--rg-trap)] bg-[var(--rg-raised)] px-3 py-2 text-center text-xs font-bold text-[var(--rg-trap)]">
                    {tr("rogueUi.Rogue.m63")}
                </div>
            )}

            <div className="relative min-h-0 flex-1" ref={bindGameBoard}>
                <MapView state={state} who={eye} cellFlashes={{ ...cellFlashes, ...zapImpactFlash?.flashes }} projectileCells={projectileCells} projectileLight={projectileLight} shake={shake} onShakeEnd={() => setShake(false)} />
                {/* 번쩍임은 칸 색으로 칠해져 제 애니메이션이 없다 — 보이지 않는 수명 막대가 끝나면 걷는다.
                    key 가 바뀌면 새 번쩍임의 시간을 처음부터 다시 잰다. */}
                {Object.keys(cellFlashes).length > 0 && (
                    <span key={`${state.turn}:${state.level.depth}`} aria-hidden className="expire [--expire-ms:350ms] pointer-events-none absolute" onAnimationEnd={() => setCellFlashes({})} />
                )}
                {zapImpactFlash && (
                    <span aria-hidden className="expire pointer-events-none absolute" style={{ "--expire-ms": `${zapImpactFlash.ms}ms` } as React.CSSProperties} onAnimationEnd={() => setZapImpactFlash(null)} />
                )}

                {/* 온라인에서 **이어져 있지 않은 동안** — 누른 키가 안 먹는 까닭을 알린다.
                    **늘 떠 있는 것은 우상단의 작은 단추 하나**다. 본문은 눌러야 펼쳐진다.

                    거쳐 온 길이 둘이다. 처음에는 지도 한가운데 위에 띠로 떠 있었는데,
                    390px 에서 초대 단추까지 두 줄로 접히며 **내가 선 자리와 앞의 몬스터를
                    덮었다**(재 보니 13285px²). 그래서 지도 밖 한 줄로 내렸더니 이번에는
                    **지도가 그만큼 줄었다.** 둘 다 싫은 것이 맞다 — 끊긴 동안에도 방장은
                    계속 논다. 그래서 지금은 **모서리 한 칸만 쓰고**, 가리는 것은 내가 보자고
                    누른 순간뿐이다. */}
                {online && !linked && (
                    <ConnectionNotice
                        online={online}
                        netText={netText}
                        netLost={netLost}
                        onLeave={() => closeRoom(tr("rogueUi.Rogue.m64"))}
                        onCopyInvite={copyInvite}
                    />
                )}

                {/* ── 그때그때 생기는 단추들(직업 기술 · 제단 · 상점) — **지도 하단, 상태 줄 바로 위.**
                    한 줄로 모아 둔다. 지도 위쪽 모서리에 따로따로 떠 있으면 기록 줄 밑에 묻혀 찾기
                    어렵고, 엄지가 닿는 아래쪽이 폰에서 누르기 쉽다. 펼치는 판은 **위로** 연다. */}
                <div className="absolute bottom-1 left-1 z-20 flex max-w-[calc(100%-0.5rem)] flex-wrap items-end gap-1">
                    {/* 액티브 전직 기술만 층마다 한 번 단추 줄에 선다. 기사의 방벽은 패시브다.
                        정령술사의 소환은 직업 특성이라 레벨 1부터 같은 자리에 선다(엔진이 같은 명령으로 받는다).
                        소환은 같은 층에서 턴이 쌓이면 다시 열린다 — 남은 턴을 이름 옆에 적는다(폰에는 `title` 이 안 뜬다).
                        소환은 ★ 를 누르면 원소 넷의 **문양만** 펼쳐 고른다(`SPIRIT_GLYPHS`) — 원소의 쓰임은 싸움 기록에서 알아 간다. */}
                    {((hero.level >= ADVANCE_LEVEL && classSkill.advancedSkillKind === "active") || hero.origin === "elementalist") && (() => {
                        const summons = hero.origin === "elementalist";
                        const skillName = summons ? classSkill.traitName : classSkill.advancedSkillName;
                        const skillText = summons ? tr("rogueUi.skillText.m1", { SPIRIT_COOLDOWN }) : classSkill.advancedSkillDescription;
                        const wait = summons ? spiritWait(state, hero) : 0;
                        return (
                            <>
                            <button
                                type="button"
                                onClick={() => summons ? setSpiritOpen((v) => !v) : hero.origin === "alchemist" ? desks.current[who]?.craftBlessing() : run({ t: "classSkill" })}
                                aria-expanded={summons ? spiritOpen : undefined}
                                disabled={summons ? wait > 0 : hero.classSkillDepth === level.depth}
                                aria-label={`${skillName} — ${skillText}${wait > 0 ? tr("rogueUi.Rogue.m65", { wait }) : ""}`}
                                title={`${skillName} · ${skillText}`}
                                className="h-7 rounded-[3px] border border-[var(--rg-line)] bg-[var(--rg-panel)]/90 px-2 font-[family-name:var(--font-plex-mono)] text-[11px] font-bold text-[var(--rg-gold)] disabled:opacity-40"
                            >
                                ★ {skillName}{wait > 0 ? ` · ${wait}T` : ""}
                            </button>
                            {summons && spiritOpen && wait === 0 && (
                                <div className="absolute bottom-full left-0 z-20 mb-1 flex gap-1.5 rounded-[3px] border border-[var(--rg-gold)] bg-[var(--rg-panel)] p-1.5 shadow-[0_0_0_1px_var(--rg-shadow)]">
                                    {(Object.keys(SPIRIT_GLYPHS) as SpiritElement[]).map((element) => (
                                        // 문양만 보인다 — 이름은 읽어 주는 기계에게만(`aria-label`). 색은 지도에 선 그 원소 정령의 색이다.
                                        <button key={element} type="button" aria-label={SPIRIT_NAMES[element]} onClick={() => { run({ t: "classSkill", element }); setSpiritOpen(false); }} className="grid h-10 w-10 place-items-center rounded-[3px] border border-[var(--rg-line)] bg-[var(--rg-hover)] font-[family-name:var(--font-plex-mono)] text-[20px] font-bold hover:bg-[var(--rg-raised)]" style={{ color: SPIRIT_INK[element] }}>
                                            {SPIRIT_GLYPHS[element]}
                                        </button>
                                    ))}
                                </div>
                            )}
                            </>
                        );
                    })()}

                    {onAltar && altarOpen && (
                        <div className="absolute bottom-full left-0 z-20 mb-1 flex w-[min(18rem,calc(100vw-1rem))] flex-col gap-1.5 rounded-[3px] border border-[var(--rg-gold)] bg-[var(--rg-panel)] px-3 py-2 font-[family-name:var(--font-plex-mono)] text-[12px] text-[var(--rg-strong)] shadow-[0_0_0_1px_var(--rg-shadow)]">
                            <span className="font-bold text-[var(--rg-gold)]">{tr("rogueUi.Rogue.m66")}</span>
                            {([
                                ["blood", tr("rogueUi.Rogue.m67")],
                                ["hunger", tr("rogueUi.Rogue.m68")],
                                ["guardian", tr("rogueUi.Rogue.m69")],
                            ] as const).map(([choice, label]) => (
                                <button key={choice} type="button" onClick={() => { run({ t: "altar", choice }); setAltarOpen(false); }} className="rounded-[3px] border border-[var(--rg-line)] bg-[var(--rg-hover)] px-2 py-1 text-left hover:bg-[var(--rg-raised)]">
                                    {label}
                                </button>
                            ))}
                        </div>
                    )}

                    {shopHere && level.shop && (
                        // 가게의 단추는 **하나**다 — 치를 것이 있으면 치르고, 화났으면 빚을 갚는다. 파는 것은
                        // 배낭의 줄에서(「판다」), 돌려주는 것은 내려놓기로 한다.
                        <button
                            type="button"
                            onClick={() => run({ t: "pay" })}
                            disabled={!level.shop.angry && bill === 0}
                            className="h-7 rounded-[3px] border border-[var(--rg-gold)] bg-[var(--rg-panel)]/90 px-2 font-[family-name:var(--font-plex-mono)] text-[11px] font-bold text-[var(--rg-gold)] disabled:opacity-60"
                        >
                            {level.shop.angry
                                ? tr("rogueUi.Rogue.m70", { debt: level.shop.debt })
                                : bill > 0
                                    ? tr("rogueUi.Rogue.m71", { bill })
                                    : tr("rogueUi.Rogue.m72")}
                        </button>
                    )}
                </div>

                {/* 배너는 제 연출(`banner-pop`)이 끝나면 걷힌다 — 같은 배너가 또 오면 key 가 연출을 새로 돌린다. */}
                {advanceBanner && (
                    <div key={advanceBanner} onAnimationEnd={() => setAdvanceBanner(null)} className="banner-pop pointer-events-none absolute top-3 left-1/2 z-30 -translate-x-1/2 rounded border border-[var(--rg-gold)] bg-[var(--rg-panel)] px-4 py-2 text-center shadow-md">
                        {/* i18n-ignore — 테스트가 이 원문을 소스에서 찾는다. 화면에는 trText 가 사전 값을 낸다. */}
                        <div className="text-[11px] font-bold text-[var(--rg-gold)]">{trText("★ 전직 완료")}</div>
                        <div className="text-[13px] font-bold text-[var(--rg-strong)]">{ORIGINS[advanceBanner].advancedName}</div>
                        <div className="text-[11px] text-[var(--rg-muted)]">{trRich("rogueUi.Rogue.m2", { advancedSkillName: ORIGINS[advanceBanner].advancedSkillName, v1: ORIGINS[advanceBanner].advancedSkillKind === "active" ? tr("rogueUi.Rogue.m74") : tr("rogueUi.Rogue.m75") })}</div>
                    </div>
                )}
                {/* 층 돌발 이벤트 진입 알림 배너 */}
                {showBanner && level.mutator && FLOOR_EVENT_BANNER[level.mutator] && (
                    <div key={level.depth} onAnimationEnd={() => setShowBanner(false)} className="banner-pop pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 rounded border border-[var(--rg-line)] bg-[var(--rg-panel)] px-3 py-1.5 shadow-md">
                        <span className="text-base">{FLOOR_EVENT_BANNER[level.mutator].icon}</span>
                        <div className="text-left">
                            <div className="font-bold text-[13px] text-[var(--rg-strong)]">
                                {FLOOR_EVENT_BANNER[level.mutator].title}
                            </div>
                            <div className="text-[11px] text-[var(--rg-muted)]">
                                {FLOOR_EVENT_BANNER[level.mutator].desc}
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* 캐릭터 상태: 접힌 줄은 가로로 넘기고, 펼친 상세 줄은 세 줄 높이에서 안쪽으로 넘긴다. */}
            {(state.heroes.length > 1 ? state.heroes : [hero]).map((h, i) => {
                const coop = state.heroes.length > 1;
                const hHunger = hungerOf(h);
                const foodCount = h.pack.filter((it) => it.kind === "food" && !it.corpseOf).reduce((n, it) => n + it.count, 0);
                const hRings = wornRings(h).length;
                const cursedGear = h.pack.some((it) => it.cursed && (it.id === h.weaponId || it.id === h.armorId || it.id === h.leftRingId || it.id === h.rightRingId || it.id === h.wornAmuletId));
                const emptyWand = h.pack.some((it) => it.kind === "wand" && (it.charges ?? 0) === 0);
                const statChip = "p-0 font-inherit text-inherit hover:underline";
                const originInfo = ORIGINS[h.origin ?? "knight"];
                return (
                    <div
                        key={i}
                        data-game-status
                className={`flex h-auto shrink-0 content-start items-center gap-x-[1ch] px-2 py-1 font-[family-name:var(--font-plex-mono)] text-[12px] leading-[1.1] text-[var(--rg-text)] sm:text-[13px] ${expandedPartyStats !== i ? "flex-nowrap whitespace-nowrap overflow-x-auto overflow-y-hidden [scrollbar-width:none]" : "max-h-[3.5rem] flex-wrap whitespace-normal overflow-x-hidden overflow-y-auto [scrollbar-width:thin]"} ${i === 0 ? "border-t border-[var(--rg-line-faint)]" : "pt-0"}`}
                    >
                        {coop && (
                            <button
                                type="button"
                                // **쓰러진 사람에게는 조종을 안 넘긴다** — 넘겨 봐야 아무
                                // 명령도 안 먹는다(엔진이 막는다). 자물쇠는 둘이다.
                                //
                                // 온라인에서는 **내가 쓰러져 있을 때만** 눌린다. 그때 넘어가는
                                // 것은 **눈뿐**이다(`setView`) — 조종까지 넘기면 방장이 손님의
                                // 영웅을 움직이는 대리 조종이 된다.
                                onClick={() => {
                                    if (h.hp <= 0) return;
                                    if (!online) setWho(i);
                                    else if (iAmDown) setView(i);
                                }}
                                disabled={h.hp <= 0 || (!!online && !iAmDown)}
                                className={`shrink-0 rounded-[2px] border-2 px-1.5 font-bold ${i === eye ? "" : "border-transparent"}`}
                                style={{ color: PARTY_INK[i], backgroundColor: PARTY_BG[i], borderColor: i === eye ? PARTY_INK[i] : undefined }}
                            >
                                {/* 이름이 있으면 그것을 적는다 — 넉 자라 `1P` 보다 두 글자 길 뿐이고,
                                    지도에서 찾는 이름과 상태 줄의 이름이 같아야 눈이 안 헤맨다. */}
                                {h.hp > 0 ? "@" : "†"}{h.nick ?? `${i + 1}P`}
                            </button>
                        )}
                        {/* **쓰러진 사람에게 제일 먼저 알려 줄 것은 이것**이다 — 누워 있는 동안
                            화면에 할 일이 하나도 없으면 판이 끝난 줄 안다. 줄은 가로로 넘치므로
                            (`overflow-x-auto whitespace-nowrap`) **이름표 바로 뒤**에 세운다 —
                            줄 끝에 뒀더니 390px 에서 통째로 밀려 나가 안 보였다(재 봤다). */}
                        {coop && expandedPartyStats === i && i === who && iAmDown && state.heroes.some((o) => o.hp > 0) && (
                            <span className="font-bold text-[var(--rg-gold)]">
                                {tr("rogueUi.Rogue.m76")}
                            </span>
                        )}
                        {!coop && <span className="shrink-0">{h.nick ?? tr("rogueUi.Rogue.m77")}</span>}
                        <span className="shrink-0">[{expandedPartyStats === i ? <OriginTag origin={h.origin} level={h.level} /> : <span className="font-[family-name:var(--font-plex-mono)] font-bold" style={{ color: originInfo.iconInk }}>{originInfo.icon}</span>}]</span>
                        {expandedPartyStats === i && <button type="button" className="ml-auto shrink-0 rounded border border-[var(--rg-line-soft)] px-1 text-[var(--rg-faint)] hover:text-[var(--rg-strong)]" aria-expanded={true} onClick={() => setExpandedPartyStats(null)}>{tr("rogueUi.Rogue.m78")}</button>}
                        {expandedPartyStats === i && <span className="basis-full h-0" />}
                        {expandedPartyStats === i && <button type="button" className="shrink-0 hover:underline" onClick={() => { setStatusKind("str"); setSheetOwner(i); setSheet("status"); }}>St:{heroStr(h)}</button>}
                        {expandedPartyStats === i && <div className="flex shrink-0 flex-nowrap items-center gap-x-[1ch] text-[var(--rg-faint)]">
                            {([
                                ["dexterity", `Dx:${heroDexterity(h)}`],
                                ["constitution", `Co:${heroConstitution(h)}`],
                                ["intelligence", `In:${h.intelligence}`],
                                ["wisdom", `Wi:${h.wisdom}`],
                                ["charisma", `Ch:${h.charisma}`],
                                ["luck", `Lu:${h.luck}`],
                            ] as const).map(([kind, label]) => <button key={kind} type="button" className="rounded underline decoration-dotted underline-offset-2 hover:text-[var(--rg-strong)]" onClick={() => { setStatusKind(kind); setSheetOwner(i); setSheet("status"); }}>{label}</button>)}
                        </div>}
                        <button type="button" onClick={() => { setStatusKind("dlvl"); setSheetOwner(i); setSheet("status"); }} className="shrink-0 hover:underline">Dlvl:{level.depth}</button>
                        <button type="button" onClick={() => { setStatusKind("gold"); setSheetOwner(i); setSheet("status"); }} className={`${statChip} shrink-0 text-[var(--rg-gold)]`}>$:{h.gold}</button>
                        <span data-health={h.hp <= h.maxHp / 4 ? "danger" : "normal"} className={`shrink-0 ${h.hp <= h.maxHp / 4 ? "font-bold text-[var(--rg-trap)]" : "text-[var(--rg-strong)]"}`}>
                            HP:{h.hp}({h.maxHp}){h.hp <= 0 ? tr("rogueUi.Rogue.m79") : h.hp <= h.maxHp / 4 ? tr("rogueUi.Rogue.m80") : ""}
                        </span>
                        {([
                            ["defense", `AC:${heroArmorClass(h)}`],
                            ["xp", `Xp:${h.level}/${h.exp}`],
                        ] as const).map(([kind, label]) => <button key={kind} type="button" className="shrink-0 hover:underline" onClick={() => { setStatusKind(kind); setSheetOwner(i); setSheet("status"); }}>{label}</button>)}
                        <button type="button" className="shrink-0 hover:underline" onClick={() => { setStatusKind("turn"); setSheetOwner(i); setSheet("status"); }}>T:{coop || expandedPartyStats === i ? `${h.turns}/${state.turn}` : state.turn}</button>
                        {(hHunger || expandedPartyStats === i) && <button type="button" className={`shrink-0 font-bold ${hHunger ? "text-[var(--rg-monster)]" : "text-[var(--rg-faint)]"}`} onClick={() => { setStatusKind("hunger"); setSheetOwner(i); setSheet("status"); }}>{hHunger || "Well-fed"}</button>}
                        {/* i18n-ignore — 테스트가 이 원문을 소스에서 찾는다. 화면에는 trText 가 사전 값을 낸다. */}
                        {expandedPartyStats === i && h.hp > 0 && h.hp <= h.maxHp / 4 && <span className=" font-bold text-[var(--rg-trap)]">{trText("⚠ HP 낮음")}</span>}
                        {
                            expandedPartyStats === i && (h.timeStop ?? 0) > 0 && (
                                <span className=" text-[var(--rg-wand)] font-bold">TimeStop({h.timeStop})</span>
                            )
                        }
                        {expandedPartyStats === i && h.guarded && <span className=" text-[var(--rg-armor)] font-bold">Guarded ({h.guardTurns ?? 0})</span>}
                        {h.confused > 0 && <span className="text-[var(--rg-potion)]">Confused</span>}
                        {h.blind > 0 && <span className="text-[var(--rg-potion)]">Blind</span>}
                        {h.stuck > 0 && <span className="text-[var(--rg-monster)]">Held</span>}
                        {expandedPartyStats === i && h.race && <span className="text-[var(--rg-faint)]" title={tr("rogueUi.Rogue.m82")}>{RACE_NAME[h.race]}</span>}
                        {expandedPartyStats === i && (!coop || foodCount <= 2) && <span className={` ${foodCount <= 2 ? "font-bold text-[var(--rg-trap)]" : "text-[var(--rg-food)]"}`} title={tr("rogueUi.Rogue.m83")}>{trRich("rogueUi.Rogue.m3", { foodCount: foodCount })}</span>}
                        {expandedPartyStats === i && !coop && i === 0 && level.mutator && FLOOR_EVENT_BANNER[level.mutator] && (
                            <span className=" text-[var(--rg-gold)] font-medium">
                                {FLOOR_EVENT_BANNER[level.mutator].icon} {FLOOR_EVENT_BANNER[level.mutator].title}
                            </span>
                        )}
                        {expandedPartyStats === i && !coop && hRings > 0 && <span className=" text-[var(--rg-ring)]">Ring: {hRings}</span>}
                        {expandedPartyStats === i && h.poisonResistant && <span className="text-[var(--rg-ring)]" title={tr("rogueUi.Rogue.m84")}>{tr("rogueUi.Rogue.m85")}</span>}
                        {expandedPartyStats === i && h.fireResistant && <span className="text-[var(--rg-trap)]" title={tr("rogueUi.Rogue.m86")}>{tr("rogueUi.Rogue.m87")}</span>}
                        {expandedPartyStats === i && h.coldResistant && <span className="text-[var(--rg-ice)]" title={tr("rogueUi.Rogue.m88")}>{tr("rogueUi.Rogue.m89")}</span>}
                        {/* i18n-ignore — 테스트가 이 원문을 소스에서 찾는다. 화면에는 trText 가 사전 값을 낸다. */}
                        {expandedPartyStats === i && cursedGear && <span className="font-bold text-[var(--rg-trap)]">{trText("⚠ 저주 장비")}</span>}
                        {/* i18n-ignore — 테스트가 이 원문을 소스에서 찾는다. 화면에는 trText 가 사전 값을 낸다. */}
                        {expandedPartyStats === i && emptyWand && <span className="text-[var(--rg-wand)]">{trText("⚠ 빈 지팡이")}</span>}
                        {expandedPartyStats === i && h.hasAmulet && <span className="text-[var(--rg-amulet)] font-bold">Amulet</span>}
                        {coop && expandedPartyStats === i && <div className=" flex flex-nowrap items-center gap-x-[1ch] overflow-x-auto text-[var(--rg-faint)] [scrollbar-width:none]">
                            {hRings > 0 && <span>{trRich("rogueUi.Rogue.m4", { hRings: hRings })}</span>}
                            {wornAmulet(h) && <span>{trRich("rogueUi.Rogue.m5", { describe: describe(wornAmulet(h)!, state.known, state.appearance) })}</span>}
                        </div>}
                        {
                            online && linked && i !== who && expandedPartyStats === i && DESK_DOING[peerModes[i] ?? "none"] && (
                                <span className="font-bold" style={{ color: PARTY_INK[i] }}>
                                    {DESK_DOING[peerModes[i] ?? "none"]}
                                </span>
                            )
                        }
                        {
                            coop && expandedPartyStats === i && !online && i === state.heroes.length - 1 && (
                                <span className=" ml-auto shrink-0 text-[var(--rg-faint)]">
                                    {tr("rogueUi.Rogue.m92")}
                                </span>
                            )
                        }
                        {expandedPartyStats !== i && <button type="button" className="shrink-0 rounded border border-[var(--rg-line-soft)] px-1 text-[var(--rg-faint)] hover:text-[var(--rg-strong)]" aria-expanded={false} onClick={() => setExpandedPartyStats(i)}>{tr("rogueUi.Rogue.m93")}</button>}
                    </div >
                );
            })}

            <div data-game-controls className="shrink-0 border-t border-[var(--rg-line-faint)]">
                <TouchPad
                    onOptions={() => setSheet("options")}
                    onAutoPickup={() => run({ t: "toggleAutopickup" })}
                    autoPickup={(state.heroes[who] ?? state.heroes[0]).autoPickup}
                    centerLabel={(() => {
                        const activeHero = state.heroes[who] ?? state.heroes[0];
                        const shot = modes[who] === "none" ? rapidFireOf(activeHero) : undefined;
                        if (!shot) {
                            if (onAltar) return tr("rogueUi.Rogue.m94");
                            if (hereItem) return tr("rogueUi.Rogue.m95");
                            if (onFountain) return tr("rogueUi.Rogue.m96");
                            if (!coopKeys && modes[who] === "none" && activeHero.origin === "knight" && !isDualWielding(activeHero)) return tr("rogueUi.Rogue.m97");
                            return "·";
                        }
                        // 켜짐·꺼짐은 글자가 아니라 강조색(`centerWarn`)이 말한다 — 비전 속사와 같은 모양.
                        return shot.kind === "zap" ? tr("rogueUi.Rogue.m98") : activeHero.origin === "ranger" ? tr("rogueUi.Rogue.m99") : tr("rogueUi.Rogue.m100");
                    })()}
                    centerMark={onAltar ? "†" : hereItem ? itemChar(hereItem.kind) : onFountain ? "}" : undefined}
                    centerHint={(() => {
                        const activeHero = state.heroes[who] ?? state.heroes[0];
                        const shot = modes[who] === "none" ? rapidFireOf(activeHero) : undefined;
                        if (!shot) {
                            if (onAltar) return tr("rogueUi.Rogue.m101");
                            if (hereItem) return tr("rogueUi.Rogue.m102", { describe: describe(hereItem, state.known, state.appearance) });
                            if (onFountain) return tr("rogueUi.Rogue.m103");
                            if (!coopKeys && modes[who] === "none" && activeHero.origin === "knight" && !isDualWielding(activeHero)) return tr("rogueUi.Rogue.m104");
                            return tr("rogueUi.Rogue.m105");
                        }
                        return shot.kind === "zap"
                            ? tr("rogueUi.Rogue.m108", { v1: fireMode[who] ? tr("rogueUi.Rogue.m106") : tr("rogueUi.Rogue.m107") })
                            : tr("rogueUi.Rogue.m110", { v1: fireMode[who] ? tr("rogueUi.Rogue.m106") : tr("rogueUi.Rogue.m107"), v2: WEAPONS[shot.item.type]?.name ?? tr("rogueUi.Rogue.m109"), count: shot.item.count });
                    })()}
                    centerWarn={(() => {
                        const activeHero = state.heroes[who] ?? state.heroes[0];
                        return modes[who] === "none" && !!rapidFireOf(activeHero) && fireMode[who];
                    })()}
                    dirKeys={
                        coopKeys
                            ? [
                                { ink: PARTY_INK[0], keys: ["Q", "W", "E", "A", "S", "D", "Z", "X", "C"] },
                                { ink: PARTY_INK[1], keys: ["U", "I", "O", "J", "K", "L", "M", ",", "."] },
                            ]
                            : [{ keys: ["y", "k", "u", "h", ".", "l", "b", "j", "n"] }]
                    }
                    onMove={(dx, dy) => {
                        if (dx === 0 && dy === 0) {
                            if (coopKeys) return confirm(who);
                            if (onFountain || onAltar || hereItem) return confirm(who);
                            const hero = state.heroes[who] ?? state.heroes[0];
                            if (modes[who] === "none" && rapidFireOf(hero)) return confirm(who);
                            if (desks.current[who]?.aimAt(0, 0)) return;
                            runAs(who, { t: "rest" });
                            return;
                        }
                        if (desks.current[who]?.aimAt(dx, dy)) return;
                        const activeHero = state.heroes[who] ?? state.heroes[0];
                        const shot = rapidFireOf(activeHero);
                        if (fireMode[who] && shot) {
                            runAs(who, fireCommand(shot, dx, dy));
                            return;
                        }
                        run({ t: "move", dx, dy });
                    }}
                    actions={actions}
                    // 겨누는 중에는 연타를 끈다 — 한 번 고르면 끝나는 판이다.
                    hold={modes[who] !== "aim"}
                />
            </div>

            {/* ── 덮는 판들 ───────────────────────────────────────────── */}
            {/* 사람마다의 책상 — 둘이서면 제 반쪽에, 혼자면 한가운데. */}
            {
                (coopKeys ? [0, 1] : [who]).map((w) => (
                    <Desk
                        key={w}
                        ref={(d) => {
                            desks.current[w] = d;
                        }}
                        state={state}
                        w={w}
                        run={(cmd) => runAs(w, cmd)}
                        side={coopKeys ? (w === 0 ? "left" : "right") : undefined}
                        label={coopKeys ? (w === 0 ? tr("rogueUi.Rogue.m111") : tr("rogueUi.Rogue.m112")) : undefined}
                        accent={coopKeys ? PARTY_INK[w] : undefined}
                        closeKey={coopKeys ? (w === 0 ? "F" : ";") : undefined}
                        onMode={onDeskMode}
                    />
                ))
            }

            {
                sheet === "bestiary" && (
                    <Panel
                        {...shared}
                        title={
                            codexTab === "monster"
                                ? tr("rogueUi.Rogue.m113", { found: progress.found, total: progress.total })
                                : tr("rogueUi.Rogue.m114", { identifiedCount: itemProg.identifiedCount, totalCount: itemProg.totalCount })
                        }
                        onClose={() => {
                            setOpenMon(null);
                            setOpenItemKey(null);
                            setSheet("none");
                        }}
                        footer={
                            codexTab === "monster"
                                ? tr("rogueUi.Rogue.m115")
                                : tr("rogueUi.Rogue.m116")
                        }
                    >
                        {/* 카테고리 탭 목록 */}
                        <div className="mb-2.5 flex flex-nowrap gap-1 overflow-x-auto border-y border-[var(--rg-line-soft)] py-1.5 font-mono text-[11px] [scrollbar-width:none]">
                            {[
                                { id: "monster" as const, label: tr("rogueUi.Rogue.m117"), countStr: `${progress.found}/${progress.total}` },
                                { id: "weapon" as const, label: tr("rogueUi.Rogue.m118"), countStr: `${itemProg.byCategory.weapon.identified}/${itemProg.byCategory.weapon.total}` },
                                { id: "armor" as const, label: tr("rogueUi.Rogue.m119"), countStr: `${itemProg.byCategory.armor.identified}/${itemProg.byCategory.armor.total}` },
                                { id: "scroll" as const, label: tr("rogueUi.Rogue.m120"), countStr: `${itemProg.byCategory.scroll.identified}/${itemProg.byCategory.scroll.total}` },
                                { id: "potion" as const, label: tr("rogueUi.Rogue.m121"), countStr: `${itemProg.byCategory.potion.identified}/${itemProg.byCategory.potion.total}` },
                                { id: "ring" as const, label: tr("rogueUi.Rogue.m122"), countStr: `${itemProg.byCategory.ring.identified}/${itemProg.byCategory.ring.total}` },
                                { id: "wand" as const, label: tr("rogueUi.Rogue.m123"), countStr: `${itemProg.byCategory.wand.identified}/${itemProg.byCategory.wand.total}` },
                                { id: "other" as const, label: tr("rogueUi.Rogue.m124"), countStr: `${itemProg.byCategory.other.identified}/${itemProg.byCategory.other.total}` },
                            ].map((tab) => {
                                const active = codexTab === tab.id;
                                return (
                                    <button
                                        key={tab.id}
                                        type="button"
                                        onClick={() => {
                                            setCodexTab(tab.id);
                                            setCodexQuery("");
                                            setOpenMon(null);
                                            setOpenItemKey(null);
                                        }}
                                        aria-pressed={active}
                                        className={`shrink-0 px-1.5 py-1 transition-colors ${active
                                            ? "bg-[var(--rg-line)] font-bold text-[var(--rg-strong)]"
                                            : "text-[var(--rg-muted)] hover:bg-[var(--rg-hover)]"
                                            }`}
                                    >
                                        {tab.label} <span className="font-normal text-[var(--rg-faint)]">({tab.countStr})</span>
                                    </button>
                                );
                            })}
                        </div>

                        <div className="mb-2 flex min-w-0 items-center gap-1.5 border-b border-[var(--rg-line-soft)] pb-2 font-mono text-[11px]">
                            <label className="flex min-w-0 flex-1 items-center gap-1.5 border border-[var(--rg-line)] bg-[var(--rg-bg)] px-1.5 py-1.5 text-[var(--rg-muted)] focus-within:border-[var(--rg-strong)]">
                                <span className="shrink-0">{tr("rogueUi.Rogue.m125")}</span>
                                <input
                                    type="search"
                                    value={codexQuery}
                                    onChange={(e) => setCodexQuery(e.target.value)}
                                    placeholder={codexTab === "monster" ? tr("rogueUi.Rogue.m126") : tr("rogueUi.Rogue.m127")}
                                    aria-label={tr("rogueUi.Rogue.m128")}
                                    className="min-w-0 w-full bg-transparent text-[var(--rg-strong)] outline-none placeholder:text-[var(--rg-ghost)]"
                                />
                            </label>
                            {codexTab !== "monster" && (
                                <button
                                    type="button"
                                    aria-pressed={codexKnownOnly}
                                    onClick={() => setCodexKnownOnly((known) => !known)}
                                    className={`shrink-0 border px-1.5 py-1.5 ${codexKnownOnly ? "border-[var(--rg-strong)] bg-[var(--rg-raised)] text-[var(--rg-strong)]" : "border-[var(--rg-line)] text-[var(--rg-muted)] hover:bg-[var(--rg-hover)]"}`}
                                >
                                    {codexKnownOnly ? tr("rogueUi.Rogue.m129") : tr("rogueUi.Rogue.m130")}
                                </button>
                            )}
                        </div>

                        {codexTab === "monster" ? (
                            <>
                                {/* 기존 몬스터 도감 내용 */}
                                {sightings.length > 0 && (
                                    <div className="mb-3 border-b border-[var(--rg-line-soft)] pb-2">
                                        <p className="mb-1 text-[var(--rg-faint)]">{tr("rogueUi.Rogue.m131")}</p>
                                        <ul className="space-y-1 font-mono text-[12px]">
                                            {sightings.map((m: Sighting) => (
                                                <li key={m.id} className="min-w-0 border-b border-[var(--rg-line-soft)] py-1 break-words">
                                                    <div className="min-w-0 whitespace-normal">
                                                        <span className="text-[var(--rg-monster)]">{m.ch}</span>{" "}
                                                        <span className="text-[var(--rg-strong)]">{m.name}</span>
                                                        <span className="text-[var(--rg-faint)]">{trRich("rogueUi.Rogue.m6", { distance: m.distance, v1: m.awake ? tr("rogueUi.Rogue.m132") : tr("rogueUi.Rogue.m133") })}</span>
                                                        <span className={m.condition === "healthy" ? "text-[var(--rg-muted)]" : "text-[var(--rg-trap)]"}>
                                                            {{ healthy: tr("rogueUi.Rogue.m134"), hurt: tr("rogueUi.Rogue.m135"), half: tr("rogueUi.Rogue.m136"), dying: tr("rogueUi.Rogue.m137") }[m.condition]}
                                                        </span>
                                                    </div>
                                                    {m.known ? (
                                                        <div className="break-words text-[var(--rg-muted)]">
                                                            Lv:{m.level} · HP:{m.hp} · AC:{10 - (m.defense ?? 0)} · Dmg:{m.damage?.join("+") || tr("rogueUi.Rogue.m138")} · Xp:{m.exp}
                                                            {(m.traits?.length || m.mean) ? ` · ${[...(m.traits ?? []), ...(m.mean ? [tr("rogueUi.Rogue.m139")] : [])].join(" · ")}` : ""}
                                                        </div>
                                                    ) : (
                                                        <div className="break-words text-[var(--rg-faint)]">
                                                            {tr("rogueUi.Rogue.m140")}
                                                        </div>
                                                    )}
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                )}

                                {monsterRows.length === 0 ? (
                                    <p className="py-3 text-[var(--rg-faint)]">{progress.found === 0 ? tr("rogueUi.Rogue.m141") : tr("rogueUi.Rogue.m142")}</p>
                                ) : (
                                    <ul className="space-y-0 font-mono text-[12px]">
                                        {monsterRows.map((r) => {
                                            if (!r.known) return (
                                                <li key={r.ch} className="min-w-0 border-b border-[var(--rg-line-soft)] px-1 py-2 text-[var(--rg-faint)]">
                                                    <span className="mr-2">{r.ch}</span> ??? <span className="float-right">{tr("rogueUi.Rogue.m143")}</span>
                                                </li>
                                            );
                                            const open = openMon === r.ch;
                                            const art = monsterArt(r.ch);
                                            return (
                                                <li key={r.ch} className="min-w-0 border-b border-[var(--rg-line-soft)]">
                                                    {/* 목록은 한 종 한 줄로 훑고, 제원과 얼굴은 고른 뒤 읽는다. */}
                                                    <button
                                                        type="button"
                                                        onClick={() => setOpenMon(open ? null : r.ch)}
                                                        aria-expanded={open}
                                                        className={`flex w-full min-w-0 items-start gap-2 px-1 py-2 text-left whitespace-normal break-words ${open ? "bg-[var(--rg-raised)]" : "hover:bg-[var(--rg-hover)]"}`}
                                                    >
                                                        <span className="shrink-0 text-[var(--rg-monster)]">{r.ch}</span>
                                                        <span className="min-w-0 flex-1 text-[var(--rg-strong)]">{r.name}</span>
                                                        <span className="shrink-0 text-[var(--rg-gold)]">×{r.kills}</span>
                                                        <span className="shrink-0 text-[var(--rg-ghost)]">{open ? "[-]" : "[+]"}</span>
                                                    </button>
                                                    {open && (
                                                        <div className="border-l-2 border-[var(--rg-line)] bg-[var(--rg-raised)] px-2 py-2">
                                                            <dl className="grid min-w-0 grid-cols-2 gap-x-4 gap-y-1 break-words text-[var(--rg-muted)] [&>div]:grid [&>div]:min-w-0 [&>div]:grid-cols-[4ch_minmax(0,1fr)] [&>div]:gap-x-1 [&_dd]:m-0">
                                                                <div><dt>Lv</dt><dd>{r.level}</dd></div>
                                                                <div><dt>HP</dt><dd>{r.hp}</dd></div>
                                                                <div><dt>AC</dt><dd>{10 - r.defense}</dd></div>
                                                                <div><dt>Xp</dt><dd>{r.exp}</dd></div>
                                                                <div className="col-span-2"><dt>Dmg</dt><dd>{r.damage.join(" + ") || tr("rogueUi.Rogue.m138")}</dd></div>
                                                                {(r.traits.length > 0 || r.mean) && <div className="col-span-2"><dt>{tr("rogueUi.Rogue.m144")}</dt><dd>{[...r.traits, ...(r.mean ? [tr("rogueUi.Rogue.m139")] : [])].join(" · ")}</dd></div>}
                                                            {/* 종의 능력치는 층을 안 탄다 — 같은 트롤은 어디서나 같다.
                                                            층이 정하는 것은 **어느 종이 나오는가**뿐이라, 도감이 적을
                                                            수 있는 「층에 따른 것」은 이 띠 하나다. */}
                                                                {r.depths && <div className="col-span-2 text-[var(--rg-faint)]"><dt>{tr("rogueUi.Rogue.m145")}</dt><dd>{trRich("rogueUi.Rogue.m7", { min: r.depths.min, max: r.depths.max })}</dd></div>}
                                                            {/* **수법은 잡아서 아는 것이 아니라 당해서 아는 것이다.**
                                                            그래서 잡은 수와 따로 적는다 — 열 마리를 잡고도 한 번도
                                                            안 당했으면 여기는 아직 비어 있어야 맞다. */}
                                                                {r.hasSpecial && (
                                                                    r.special ? (
                                                                        <div className="col-span-2 text-[var(--rg-trap)]"><dt>{tr("rogueUi.Rogue.m146")}</dt><dd>{trRich("rogueUi.Rogue.m8", { special: r.special, suffered: r.suffered })}</dd></div>
                                                                    ) : (
                                                                        <div className="col-span-2 text-[var(--rg-faint)]"><dt>{tr("rogueUi.Rogue.m146")}</dt><dd>{tr("rogueUi.Rogue.m147")}</dd></div>
                                                                    )
                                                                )}
                                                            </dl>
                                                            {art && (
                                                                /* 고정폭 글꼴 그대로 — 그림은 칸이 어긋나면 무너진다.
                                                           좁은 폰에서도 안 접히게 스무 칸을 안 넘긴다(`monsterArt`). */
                                                                <pre className="mt-2 overflow-x-auto whitespace-pre text-[12px] leading-[1.15] text-[var(--rg-ring)]">
                                                                    {art}
                                                                </pre>
                                                            )}
                                                        </div>
                                                    )}
                                                </li>
                                            );
                                        })}
                                    </ul>
                                )}
                                <p className="mt-3 border-t border-[var(--rg-line-soft)] pt-2 text-[11px] text-[var(--rg-faint)]">
                                    {tr("rogueUi.Rogue.m148")}
                                </p>
                            </>
                        ) : (
                            /* 아이템 도감 목록 */
                            <>
                            <p className="mb-1 text-[11px] text-[var(--rg-faint)]">{tr("rogueUi.Rogue.m149")}</p>
                            {itemRows.length === 0 && <p className="py-3 text-[var(--rg-faint)]">{tr("rogueUi.Rogue.m150")}</p>}
                            <ul className="space-y-0 font-mono text-[12px]">
                                {itemRows.map((entry) => {
                                    const stage = itemCodexStage(entry, state);
                                    const open = openItemKey === entry.key;
                                    const usage = state.itemUsage?.[entry.key] ?? 0;
                                    const char = itemChar(entry.kind);
                                    const iconInk = itemInk(entry, stage >= 1 ? state.appearance : {});

                                    // 단계 기호와 색상
                                    const stageBadge =
                                        stage >= 3 ? (
                                            <span className="text-[var(--rg-strong)]">●</span>
                                        ) : stage === 2 ? (
                                            <span className="text-[var(--rg-muted)]">○</span>
                                        ) : stage === 1 ? (
                                            <span className="text-[var(--rg-faint)]">◌</span>
                                        ) : (
                                            <span className="text-[var(--rg-ghost)]">·</span>
                                        );

                                    // 이름 및 상태 문자열
                                    const appearanceName = state.appearance[entry.key] ?? entry.categoryLabel;
                                    const displayName =
                                        stage >= 3
                                            ? entry.name
                                            : stage >= 1
                                                ? `??? (${appearanceName})`
                                                : "──────";

                                    const currentHero = state.heroes[who] ?? state.heroes[0];
                                    const weaponSkillNow = entry.kind === "weapon"
                                        ? weaponSkillLevel(currentHero, entry.type)
                                        : null;
                                    const currentWeaponSkill = weaponSkillNow === null
                                        ? null
                                        : { rank: weaponSkillRankName(weaponSkillNow), ...weaponSkillBonus(weaponSkillNow) };
                                    const currentArmorSkill = entry.kind === "armor"
                                        ? armorSkillRankName(armorSkillLevel(currentHero, entry.type))
                                        : null;
                                    const rankTag = stage >= 3
                                        ? currentWeaponSkill?.rank ?? currentArmorSkill
                                        : null;
                                    const originCaps = stage < 3 ? [] : entry.kind === "weapon"
                                        ? ORIGIN_LIST
                                            // 곡괭이처럼 직업 전용인 무기는 쓸 수 있는 직업만 적는다.
                                            .filter((origin) => !WEAPONS[entry.type]?.origin || WEAPONS[entry.type]?.origin === origin.id)
                                            .map((origin) => ({
                                                id: origin.id,
                                                name: origin.name,
                                                rank: weaponSkillRankName(Math.max(1, WEAPON_SKILL_MAX[origin.id]?.[weaponSkillOf(entry.type)] ?? WEAPON_SKILL_MAX[origin.id]?.[entry.type] ?? 1)),
                                            }))
                                        : entry.kind === "armor"
                                            ? ORIGIN_LIST.map((origin) => ({
                                                id: origin.id,
                                                name: origin.name,
                                                rank: armorSkillRankName(ARMOR_SKILL_MAX[origin.id]?.[entry.type] ?? 1),
                                            }))
                                            : [];

                                    return (
                                        <li key={entry.key} className="min-w-0 border-b border-[var(--rg-line-soft)]">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    if (stage === 0) return;
                                                    setOpenItemKey(open ? null : entry.key);
                                                }}
                                                disabled={stage === 0}
                                                aria-expanded={open}
                                                title={displayName}
                                                className={`w-full min-w-0 px-1 py-1.5 text-left transition-colors ${stage === 0
                                                    ? "cursor-default opacity-60"
                                                    : open
                                                        ? "bg-[var(--rg-raised)]"
                                                        : "hover:bg-[var(--rg-hover)]"
                                                }`}
                                            >
                                                <div className="grid min-w-0 grid-cols-[2ch_2ch_minmax(0,1fr)_auto_auto] items-center gap-x-1 whitespace-nowrap">
                                                    <span className="text-center font-mono">{stageBadge}</span>
                                                    <span className="text-center font-mono" style={{ color: iconInk }}>{char}</span>
                                                    <span
                                                        className={`min-w-0 ${open ? "whitespace-normal break-words" : "truncate"} ${stage >= 3
                                                            ? "font-medium text-[var(--rg-strong)]"
                                                            : stage >= 1
                                                                ? "text-[var(--rg-muted)]"
                                                                : "text-[var(--rg-ghost)]"
                                                            }`}
                                                    >
                                                        {displayName}
                                                    </span>
                                                    {rankTag && <span className="shrink-0 text-[11px] font-medium text-[var(--rg-gold)]">{rankTag}</span>}
                                                    {stage > 0 && (
                                                        <span className="shrink-0 text-[var(--rg-ghost)] text-[10px]">
                                                            {open ? "[-]" : "[+]"}
                                                        </span>
                                                    )}
                                                </div>
                                            </button>

                                            {/* 상세 제원 및 플레이버 텍스트 (펼침) */}
                                            {open && stage > 0 && (
                                                <div className="my-1.5 min-w-0 border-l-2 border-[var(--rg-line)] bg-[var(--rg-bg)] p-2 text-[12px] space-y-2 break-words">
                                                    {stage < 3 ? (
                                                        /* 미식별 상세 (정보 누출 차단) */
                                                        <div className="min-w-0 space-y-1 text-[var(--rg-muted)]">
                                                            <div className="flex flex-wrap gap-x-4 gap-y-1">
                                                                <span className="text-[var(--rg-faint)]">{tr("rogueUi.Rogue.m151")}</span>
                                                                <span>{entry.categoryLabel}</span>
                                                                <span className="text-[var(--rg-faint)]">{tr("rogueUi.Rogue.m152")}</span>
                                                                <span>?</span>
                                                            </div>
                                                            <div className="text-[var(--rg-faint)] italic pt-1">
                                                                {stage === 2
                                                                    ? tr("rogueUi.Rogue.m153")
                                                                    : tr("rogueUi.Rogue.m154")}
                                                            </div>
                                                        </div>
                                                    ) : (
                                                        /* 식별 / 통달 상세 */
                                                        <>
                                                            <div className="grid min-w-0 grid-cols-1 gap-y-1 text-[var(--rg-muted)] border-b border-[var(--rg-line-soft)] pb-2 [&>div]:grid [&>div]:min-w-0 [&>div]:grid-cols-[36%_minmax(0,1fr)] [&>div]:items-start [&>div]:gap-x-2 [&>div]:break-words [&_span]:min-w-0 [&_span]:break-words">
                                                                {entry.kind === "weapon" && (
                                                                    <>
                                                                        {/* 활·석궁은 때리기와 쏘기가 다른 값이다 — 둘 다 적는다. 탄약은 쏠 때와 손으로 던질 때가 다르다. */}
                                                                        {WEAPONS[entry.type]?.fireDamage ? (
                                                                            <div>
                                                                                <span className="text-[var(--rg-faint)]">{tr("rogueUi.Rogue.m155")}</span>
                                                                                <span className="text-[var(--rg-strong)]">{WEAPONS[entry.type]?.damage} · {WEAPONS[entry.type]?.fireDamage}</span>
                                                                            </div>
                                                                        ) : WEAPONS[entry.type]?.launcher ? (
                                                                            <div>
                                                                                <span className="text-[var(--rg-faint)]">{tr("rogueUi.Rogue.m156")}</span>
                                                                                <span className="text-[var(--rg-strong)]">{WEAPONS[entry.type]?.damage} · {HAND_THROWN_AMMO.damage}</span>
                                                                            </div>
                                                                        ) : (
                                                                            <div>
                                                                                <span className="text-[var(--rg-faint)]">{tr("rogueUi.Rogue.m157")}</span>
                                                                                <span className="text-[var(--rg-strong)]">{WEAPONS[entry.type]?.damage ?? "1d2"}</span>
                                                                            </div>
                                                                        )}
                                                                        <div>
                                                                            <span className="text-[var(--rg-faint)]">{tr("rogueUi.Rogue.m158")}</span>
                                                                            <span className="font-bold text-[var(--rg-gold)]">{currentWeaponSkill && `${currentWeaponSkill.rank} ${currentWeaponSkill.hit >= 0 ? `+${currentWeaponSkill.hit}` : currentWeaponSkill.hit}/${currentWeaponSkill.damage >= 0 ? `+${currentWeaponSkill.damage}` : currentWeaponSkill.damage}`}</span>
                                                                        </div>
                                                                        <div>
                                                                            <span className="text-[var(--rg-faint)]">{tr("rogueUi.Rogue.m159")}</span>
                                                                            <span>{weaponSkillOf(entry.type)}</span>
                                                                        </div>
                                                                        <div>
                                                                            <span className="text-[var(--rg-faint)]">{WEAPONS[entry.type]?.noDrop ? tr("rogueUi.Rogue.m160") : tr("rogueUi.Rogue.m161")}</span>
                                                                            <span>{weaponCodexSource(entry.type)}</span>
                                                                        </div>
                                                                        <div>
                                                                            <span className="text-[var(--rg-faint)]">{tr("rogueUi.Rogue.m162")}</span>
                                                                            <span>{WEAPONS[entry.type]?.throwable ? tr("rogueUi.Rogue.m163") : tr("rogueUi.Rogue.m164")}</span>
                                                                        </div>
                                                                        <div>
                                                                            <span className="text-[var(--rg-faint)]">{tr("rogueUi.Rogue.m165")}</span>
                                                                            <span>{trRich("rogueUi.Rogue.m9", { usage: usage })}</span>
                                                                        </div>
                                                                        <div className="text-[11px] text-[var(--rg-faint)]">
                                                                            <span>{tr("rogueUi.Rogue.m166")}</span><span>{trRich("rogueUi.Rogue.m10", { ENCHANT_MAX: ENCHANT_MAX, round: Math.round(MELT_RETURN * 100) })}</span>
                                                                        </div>
                                                                    </>
                                                                )}
                                                                {entry.kind === "armor" && (
                                                                    <>
                                                                        <div>
                                                                            <span className="text-[var(--rg-faint)]">{tr("rogueUi.Rogue.m158")}</span>
                                                                            <span className="font-bold text-[var(--rg-gold)]">{armorSkillRankName(armorSkillLevel(currentHero, entry.type))}</span>
                                                                        </div>
                                                                        <div>
                                                                            <span className="text-[var(--rg-faint)]">{tr("rogueUi.Rogue.m167")}</span>
                                                                            <span className="text-[var(--rg-strong)]">{defenseOf(ARMORS[entry.type]?.armor ?? 10)}</span>
                                                                        </div>
                                                                        <div>
                                                                            <span className="text-[var(--rg-faint)]">{tr("rogueUi.Rogue.m168")}</span>
                                                                            <span>{trRich("rogueUi.Rogue.m11", { v1: currentHero.armorTraining?.[entry.type] ?? 0 })}</span>
                                                                        </div>
                                                                        <div>
                                                                            <span className="text-[var(--rg-faint)]">{tr("rogueUi.Rogue.m161")}</span>
                                                                            <span>{itemDepthRange("armor", entry.type) ? tr("rogueUi.Rogue.m169", { min: itemDepthRange("armor", entry.type)!.min, max: itemDepthRange("armor", entry.type)!.max }) : tr("rogueUi.Rogue.m170")}</span>
                                                                        </div>
                                                                        <div>
                                                                            <span className="text-[var(--rg-faint)]">{tr("rogueUi.Rogue.m171")}</span>
                                                                            <span>{trRich("rogueUi.Rogue.m12", { usage: usage })}</span>
                                                                        </div>
                                                                        <div className="text-[11px] text-[var(--rg-faint)]">
                                                                            <span>{tr("rogueUi.Rogue.m166")}</span><span>{trRich("rogueUi.Rogue.m13", { ENCHANT_MAX: ENCHANT_MAX, round: Math.round(MELT_RETURN * 100) })}</span>
                                                                        </div>
                                                                    </>
                                                                )}
                                                                {(entry.kind === "potion" || entry.kind === "scroll") && (
                                                                    <>
                                                                        <div>
                                                                            <span className="text-[var(--rg-faint)]">{tr("rogueUi.Rogue.m172")}</span>
                                                                            <span>{entry.categoryLabel}</span>
                                                                        </div>
                                                                        <div>
                                                                            <span className="text-[var(--rg-faint)]">{tr("rogueUi.Rogue.m161")}</span>
                                                                            <span>{itemDepthRange(entry.kind, entry.type) ? tr("rogueUi.Rogue.m169", { min: itemDepthRange(entry.kind, entry.type)!.min, max: itemDepthRange(entry.kind, entry.type)!.max }) : tr("rogueUi.Rogue.m170")}</span>
                                                                        </div>
                                                                        <div>
                                                                            <span className="text-[var(--rg-faint)]">{tr("rogueUi.Rogue.m173")}</span>
                                                                            <span>{trRich("rogueUi.Rogue.m14", { usage: usage })}</span>
                                                                        </div>
                                                                    </>
                                                                )}
                                                                {entry.kind === "wand" && (
                                                                    <>
                                                                        <div>
                                                                            <span className="text-[var(--rg-faint)]">{tr("rogueUi.Rogue.m172")}</span>
                                                                            <span>{tr("rogueUi.Rogue.m123")}</span>
                                                                        </div>
                                                                        <div>
                                                                            <span className="text-[var(--rg-faint)]">{WANDS[entry.type]?.noDrop ? tr("rogueUi.Rogue.m160") : tr("rogueUi.Rogue.m161")}</span>
                                                                            <span>{rareStartSource("wand", entry.type) ?? (itemDepthRange("wand", entry.type) ? tr("rogueUi.Rogue.m169", { min: itemDepthRange("wand", entry.type)!.min, max: itemDepthRange("wand", entry.type)!.max }) : tr("rogueUi.Rogue.m170"))}</span>
                                                                        </div>
                                                                        <div>
                                                                            <span className="text-[var(--rg-faint)]">{tr("rogueUi.Rogue.m174")}</span>
                                                                            <span>{trRich("rogueUi.Rogue.m14", { usage: usage })}</span>
                                                                        </div>
                                                                    </>
                                                                )}
                                                                {entry.kind === "ring" && (
                                                                    <>
                                                                        <div>
                                                                            <span className="text-[var(--rg-faint)]">{tr("rogueUi.Rogue.m175")}</span>
                                                                            <span className="text-[var(--rg-strong)]">{RING_EFFECTS[entry.type] ?? tr("rogueUi.Rogue.m176")}</span>
                                                                        </div>
                                                                        <div>
                                                                            <span className="text-[var(--rg-faint)]">{tr("rogueUi.Rogue.m172")}</span>
                                                                            <span>{tr("rogueUi.Rogue.m122")}</span>
                                                                        </div>
                                                                        <div>
                                                                            <span className="text-[var(--rg-faint)]">{tr("rogueUi.Rogue.m161")}</span>
                                                                            <span>{itemDepthRange("ring", entry.type) ? tr("rogueUi.Rogue.m169", { min: itemDepthRange("ring", entry.type)!.min, max: itemDepthRange("ring", entry.type)!.max }) : tr("rogueUi.Rogue.m170")}</span>
                                                                        </div>
                                                                        <div>
                                                                            <span className="text-[var(--rg-faint)]">{tr("rogueUi.Rogue.m177")}</span>
                                                                            <span>{entry.type === "slow digestion" ? tr("rogueUi.Rogue.m178") : tr("rogueUi.Rogue.m180", { v1: ["regeneration", "conflict", "hunger"].includes(entry.type) ? tr("rogueUi.Rogue.m179") : "" })}</span>
                                                                        </div>
                                                                        <div>
                                                                            <span className="text-[var(--rg-faint)]">{tr("rogueUi.Rogue.m171")}</span>
                                                                            <span>{trRich("rogueUi.Rogue.m12", { usage: usage })}</span>
                                                                        </div>
                                                                    </>
                                                                )}
                                                                {entry.kind === "food" && (
                                                                    <>
                                                                        <div>
                                                                            <span className="text-[var(--rg-faint)]">{tr("rogueUi.Rogue.m175")}</span>
                                                                            <span className="text-[var(--rg-strong)]">{tr("rogueUi.Rogue.m181")}</span>
                                                                        </div>
                                                                        <div>
                                                                            <span className="text-[var(--rg-faint)]">{tr("rogueUi.Rogue.m161")}</span>
                                                                            <span>{tr("rogueUi.Rogue.m170")}</span>
                                                                        </div>
                                                                    </>
                                                                )}
                                                                {entry.kind === "amulet" && (
                                                                    entry.type === "amulet" ? <>
                                                                        <div>
                                                                            <span className="text-[var(--rg-faint)]">{tr("rogueUi.Rogue.m182")}</span>
                                                                            <span className="text-[var(--rg-gold)] font-bold">{tr("rogueUi.Rogue.m183")}</span>
                                                                        </div>
                                                                        <div>
                                                                            <span className="text-[var(--rg-faint)]">{tr("rogueUi.Rogue.m184")}</span>
                                                                            <span>{tr("rogueUi.Rogue.m185")}</span>
                                                                        </div>
                                                                    </> : <>
                                                                        <div>
                                                                            <span className="text-[var(--rg-faint)]">{tr("rogueUi.Rogue.m172")}</span>
                                                                            <span>{trRich("rogueUi.Rogue.m15", { v1: itemDepthRange("amulet", entry.type) ? tr("rogueUi.Rogue.m169", { min: itemDepthRange("amulet", entry.type)!.min, max: itemDepthRange("amulet", entry.type)!.max }) : tr("rogueUi.Rogue.m186") })}</span>
                                                                        </div>
                                                                        <div>
                                                                            <span className="text-[var(--rg-faint)]">{tr("rogueUi.Rogue.m175")}</span>
                                                                            <span>{AMULET_EFFECTS[entry.type] ?? AMULETS[entry.type]?.name ?? tr("rogueUi.Rogue.m187")}</span>
                                                                        </div>
                                                                    </>
                                                                )}
                                                            </div>

                                                            {originCaps.length > 0 && (
                                                                <section className="border-b border-[var(--rg-line-soft)] pb-2">
                                                                    <h3 className="mb-1 text-[11px] font-bold text-[var(--rg-label)]">{tr("rogueUi.Rogue.m188")}</h3>
                                                                    <dl className="grid grid-cols-1 gap-x-4 sm:grid-cols-2 [&_dd]:m-0">
                                                                        {originCaps.map((origin) => {
                                                                            const mine = origin.id === (currentHero.origin ?? "knight");
                                                                            return (
                                                                                <div key={origin.id} className="flex min-w-0 items-baseline justify-between gap-3 border-b border-[var(--rg-line-soft)] py-0.5">
                                                                                    <dt className={`min-w-0 break-words ${mine ? "font-bold text-[var(--rg-strong)]" : "text-[var(--rg-muted)]"}`}>
                                                                                        {mine ? "› " : ""}{origin.name}
                                                                                    </dt>
                                                                                    <dd className={`shrink-0 ${mine ? "font-bold text-[var(--rg-gold)]" : "text-[var(--rg-label)]"}`}>{origin.rank}</dd>
                                                                                </div>
                                                                            );
                                                                        })}
                                                                    </dl>
                                                                </section>
                                                            )}

                                                            {/* 1문단 플레이버 텍스트 */}
                                                            <p className="break-words text-[var(--rg-muted)] leading-relaxed">{entry.flavor}</p>

                                                        </>
                                                    )}
                                                </div>
                                            )}
                                        </li>
                                    );
                                })}
                            </ul>
                            {codexTab === "weapon" && (
                                <p className="mt-3 border-t border-[var(--rg-line-soft)] pt-2 text-[11px] text-[var(--rg-faint)]">
                                    {tr("rogueUi.Rogue.m189")}
                                </p>
                            )}
                            </>
                        )}
                    </Panel>
                )
            }

            {sheet === "status" && (() => {
                const statusHero = state.heroes[sheetOwner] ?? state.heroes[0];
                const origin = ORIGINS[statusHero.origin ?? "knight"];
                const status = statusKind === "origin"
                    ? tr("rogueUi.status.m2", { name: origin.name, v1: statusHero.level >= ADVANCE_LEVEL ? origin.advancedName : tr("rogueUi.status.m1", { ADVANCE_LEVEL, advancedName: origin.advancedName }), traitDescription: origin.traitDescription })
                    : statusKind === "str"
                      ? `St:${heroStr(statusHero)}\n${trText("공격 명중·피해와 들 수 있는 무게를 정합니다. 힘 물약 등으로 올릴 수 있습니다.")}` // i18n-ignore — 테스트가 원문을 찾는다
                      : statusKind === "dexterity"
                        ? tr("rogueUi.status.m4", { heroDexterity: heroDexterity(statusHero) })
                      : statusKind === "constitution"
                        ? tr("rogueUi.status.m5", { heroConstitution: heroConstitution(statusHero) })
                      : statusKind === "charisma"
                        ? tr("rogueUi.status.m6", { charisma: statusHero.charisma })
                      : statusKind === "intelligence"
                        ? tr("rogueUi.status.m7", { intelligence: statusHero.intelligence })
                      : statusKind === "defense"
                        ? tr("rogueUi.status.m8", { heroArmorClass: heroArmorClass(statusHero) })
                      : statusKind === "wisdom"
                        ? tr("rogueUi.status.m9", { wisdom: statusHero.wisdom, power: statusHero.power, maxPower: statusHero.maxPower })
                      : statusKind === "luck"
                        ? tr("rogueUi.status.m10", { luck: statusHero.luck })
                        : statusKind === "hunger"
                          ? tr("rogueUi.status.m11", { v1: hungerOf(statusHero) || "Well-fed" })
                          : statusKind === "dlvl"
                            ? tr("rogueUi.status.m12", { depth: level.depth })
                            : statusKind === "gold"
                              ? tr("rogueUi.status.m13", { gold: statusHero.gold })
                              : statusKind === "xp"
                                ? tr("rogueUi.status.m14", { level: statusHero.level, exp: statusHero.exp })
                              : state.heroes.length > 1
                                ? tr("rogueUi.status.m15", { turns: statusHero.turns, turn: state.turn })
                                : tr("rogueUi.status.m16", { turn: state.turn });
                return (
                    <Panel {...shared} title={tr("rogueUi.Rogue.m190", { v1: sheetOwner + 1 })} onClose={() => setSheet("none")} footer={tr("rogueUi.Rogue.m191")}>
                        <p className="whitespace-pre-line leading-relaxed text-[var(--rg-muted)]">{status}</p>
                    </Panel>
                );
            })()}

            {/*
              * 기록은 **최신이 맨 위**다. 판을 열면 방금 일어난 일이 손 닿는 자리에
              * 있어야 한다 — 아래로 굴려 내려가서 찾을 일이 아니다.
              * 위쪽 네 줄 띠는 그대로 시간순이다(그쪽은 「방금」만 보여 주므로).
              */}
            {
                sheet === "log" && (
                    <Panel
                        {...shared}
                        title={tr("rogueUi.Rogue.m192")}
                        onClose={() => setSheet("none")}
                        /* 「이 d20 은 뭘 정하는 건가」를 여기서 답한다 — 줄에 이름은 붙였지만
                           스무면체가 명중에만 쓰인다는 것은 한 줄로 말해 주는 편이 빠르다. */
                        footer={tr("rogueUi.Rogue.m193", { turn: state.turn })}
                    >
                        {/* 결과가 먼저, 바로 아래 들여쓴 줄이 그 결과의 산식이다. 엔진이
                            `DETAIL` 로 가른 값을 읽기만 한다 — 화면이 전투 기록을 다시
                            분류하면 전투 규칙과 기록의 뜻이 갈릴 수 있다. */}
                        <div className="mb-3 border border-[var(--rg-line)] bg-[var(--rg-bg)] px-2 py-1.5 text-[11px] leading-relaxed text-[var(--rg-faint)]">
                            <div className="flex items-center justify-between gap-2 text-[var(--rg-label)]">
                                <span>┌─ MESSAGE LOG</span>
                                <span>TURN {state.turn}</span>
                            </div>
                            {/* i18n-ignore — 테스트가 이 원문을 소스에서 찾는다. 화면에는 trText 가 사전 값을 낸다. */}
                            <p className="mt-0.5">{trText("최신 기록이 위에 있습니다. ")}<span className="text-[var(--rg-strong)]">&gt;</span>{tr("rogueUi.Rogue.m195")}<span className="text-[var(--rg-muted)]">:</span>{trText(" 명중과 피해 계산")}</p>
                            {/* i18n-ignore — 테스트가 이 원문을 소스에서 찾는다. 화면에는 trText 가 사전 값을 낸다. */}
                            <span className="sr-only">{trText("결과를 먼저 읽고, 들여쓴 줄에서 명중과 피해 계산을 확인합니다.")}</span>
                        </div>
                        <ul className="overflow-hidden border border-[var(--rg-line)] bg-[var(--rg-bg)]">
                            {[...state.messages]
                                .reverse()
                                .map((m, i) => {
                                    const detail = isDetail(m);
                                    return (
                                    <li
                                        key={i}
                                        className={detail
                                            ? "ml-4 border-t border-[var(--rg-line-faint)] bg-[var(--rg-raised)]/40 py-1 pl-3 pr-2 text-[var(--rg-muted)] leading-[1.4] break-words"
                                            : `flex gap-2 border-t border-[var(--rg-line-faint)] px-2 py-1 leading-[1.4] break-words text-[var(--rg-strong)] first:border-t-0 ${isImportantMessage(m) ? "bg-[var(--rg-raised)] font-bold" : ""}`}
                                    >
                                        {!detail && <span aria-hidden className={`shrink-0 ${isImportantMessage(m) ? "text-[var(--rg-gold)]" : "text-[var(--rg-faint)]"}`}>&gt;</span>}
                                        <span className="min-w-0"><Msg text={m} heroes={state.heroes} /></span>
                                    </li>
                                    );
                                })}
                        </ul>
                    </Panel>
                )
            }

            {/* 걸으면서 쓰지 않는 것들이 여기 모인다. 단추 판에 나란히 세워 두면
                「도움말」이 「마신다」와 같은 무게로 보이고, 급할 때 손가락이 헤맨다. */}
            {
                sheet === "roomCode" && (
                    <Panel {...shared} title={tr("rogueUi.Rogue.m198")} onClose={() => setSheet("options")}>
                        <form
                            className="space-y-3 p-3"
                            onSubmit={(event) => {
                                event.preventDefault();
                                if (!/^\d{4}$/.test(roomCodeInput)) return;
                                askNick(false);
                                setSheet("none");
                                // **먼저 붙는다** — 방장의 직업을 받아야 고르는 판이 열린다.
                                void joinRoom(roomCodeInput);
                            }}
                        >
                            <label htmlFor="rogue-room-code" className="block text-[var(--rg-label)]">{tr("rogueUi.Rogue.m199")}</label>
                            <input
                                id="rogue-room-code"
                                type="tel"
                                inputMode="numeric"
                                pattern="[0-9]*"
                                autoComplete="one-time-code"
                                maxLength={4}
                                value={roomCodeInput}
                                onChange={(event) => setRoomCodeInput(event.target.value.replace(/\D/g, "").slice(0, 4))}
                                aria-label={tr("rogueUi.Rogue.m199")}
                                placeholder="0000"
                                className="w-full rounded-[3px] border border-[var(--rg-line)] bg-[var(--rg-bg)] px-3 py-2 text-center font-[family-name:var(--font-plex-mono)] text-2xl tracking-[0.35em] text-[var(--rg-strong)] outline-none focus:border-[var(--rg-strong)]"
                            />
                            <button
                                type="submit"
                                disabled={!/^\d{4}$/.test(roomCodeInput)}
                                className="w-full rounded-[3px] border border-[var(--rg-line)] bg-[var(--rg-raised)] px-3 py-2 font-bold text-[var(--rg-label)] enabled:hover:bg-[var(--rg-hover)] disabled:opacity-40"
                            >
                                {tr("rogueUi.Rogue.m200")}
                            </button>
                        </form>
                    </Panel>
                )
            }
            {
                sheet === "options" && (
                    <Panel {...shared} title={tr("rogueUi.Rogue.m201")} onClose={() => setSheet("none")} footer={tr("rogueUi.Rogue.m202")}>
                        <p className="border-b border-[var(--rg-line-soft)] bg-[var(--rg-raised)]/40 px-3 py-2 text-[11px] leading-relaxed text-[var(--rg-muted)]">
                            {/* i18n-ignore — 테스트가 이 원문을 소스에서 찾는다. 화면에는 trText 가 사전 값을 낸다. */}
                            {trText("항목 이름과 설명을 나눠 표시합니다. 오른쪽 상태 표시는 설정 토글의 현재 값입니다.")}
                        </p>
                        <ul className="text-sm">
                            {[
                                {
                                    section: tr("rogueUi.Rogue.m204"),
                                    label: tr("rogueUi.Rogue.m205"), hint: tr("rogueUi.Rogue.m206"), go: () => {
                                        setOriginFor({ t: "new" });
                                        setSheet("origins");
                                    }
                                },
                                {
                                    section: tr("rogueUi.Rogue.m204"),
                                    label: "시드 링크 복사", // i18n-ignore
                                    hint: tr("rogueUi.Rogue.m208", { seed: state.seed, name: ORIGINS[(state.heroes[who] ?? state.heroes[0]).origin ?? "knight"].name }),
                                    go: () => {
                                        void copySeedLink();
                                        setSheet("none");
                                    },
                                },
                                // **한 번 누르는 것이라 여기 있다.** 던전을 걷는 동안 누르는
                                // 것만 단추 판에 선다(`CLAUDE.md`).
                                ...(state.heroes.length > 1
                                    ? online
                                        ? []
                                        : [
                                            {
                                                section: tr("rogueUi.Rogue.m204"),
                                                label: tr("rogueUi.Rogue.m209"),
                                                hint: state.heroes[0].hp > 0 ? tr("rogueUi.Rogue.m210") : tr("rogueUi.Rogue.m211"),
                                                go: () => {
                                                    setState((g) => (g ? leaveGame(g) : g));
                                                    setWho(0);
                                                    setSheet("none");
                                                },
                                            },
                                        ]
                                    : [
                                        // 핫시트 동료는 자리표(`guestKey`)가 없는 사람이다 — 온라인 손님이
                                        // 나갔다 대기석에 남긴 것과 섞이면 안 된다.
                                        (() => {
                                            const hotseatBenched = state.benched?.find((h) => h.guestKey === undefined);
                                            return {
                                                section: tr("rogueUi.Rogue.m204"),
                                                label: hotseatBenched ? tr("rogueUi.Rogue.m212") : tr("rogueUi.Rogue.m213"),
                                                hint: hotseatBenched
                                                    ? tr("rogueUi.Rogue.m214", { name: ORIGINS[hotseatBenched.origin ?? "knight"]?.name, level: hotseatBenched.level })
                                                    : tr("rogueUi.Rogue.m215"),
                                                go: () => {
                                                    // 보냈던 동료는 **직업을 다시 안 묻는다** — 그 사람이 돌아온다.
                                                    if (hotseatBenched) {
                                                        setState((g) => (g ? joinGame(g) : g));
                                                        setSheet("none");
                                                        return;
                                                    }
                                                    setOriginFor({ t: "mate" });
                                                    setSheet("origins");
                                                },
                                            };
                                        })(),
                                    ]),
                                // **온라인일 때만** 선다 — 혼자 하는 판의 지도는 `@` 그대로라 적을 데가 없다.
                                ...(online
                                    ? [
                                        {
                                            section: tr("rogueUi.Rogue.m216"),
                                            label: tr("rogueUi.Rogue.m217"),
                                            hint: state.heroes[online === "guest" ? who : 0]?.nick
                                                ? tr("rogueUi.Rogue.m218", { nick: state.heroes[online === "guest" ? who : 0]?.nick })
                                                : tr("rogueUi.Rogue.m219", { NICK_MAX }),
                                            go: () => {
                                                changeNick();
                                                setSheet("none");
                                            },
                                        },
                                    ]
                                    : []),
                                // **방장이 보는 손님 명부** — 사람마다 내보내기 단추 하나. 정원이
                                // 늘며 「동료 내보내기」한 줄로는 **누구를** 내보내는지 못 적게 됐다.
                                ...(room && online === "host"
                                    ? guests.map((g2) => ({
                                        section: tr("rogueUi.Rogue.m216"),
                                        label: tr("rogueUi.Rogue.m220", { v1: g2.nick ?? `${g2.who + 1}P` }),
                                        hint:
                                            (g2.linked ? tr("rogueUi.Rogue.m221") : tr("rogueUi.Rogue.m222")) +
                                            (g2.origin ? ` · ${ORIGINS[g2.origin]?.name}` : "") +
                                            tr("rogueUi.Rogue.m223"),
                                        go: () => {
                                            kickGuest(g2.who);
                                            setSheet("none");
                                        },
                                    }))
                                    : []),
                                ...(room && online === "host"
                                    ? [
                                        {
                                            section: tr("rogueUi.Rogue.m216"),
                                            // 방을 닫고 **다시 혼자로.** 판이 끝날 때까지 열어 두는 것이 기본이지만
                                            // (창을 닫았다 열어도 손님이 다시 붙는다), 그만두고 싶을 때가 있다.
                                            // 동료 자리는 `closeRoom` 이 `leaveGame` 으로 비운다 — 직업·배낭은 그
                                            // 판 안에 남아, 다시 열어 부르면 그대로 돌아온다.
                                            label: tr("rogueUi.Rogue.m224"),
                                            hint: linked
                                                ? tr("rogueUi.Rogue.m225")
                                                : tr("rogueUi.Rogue.m226"),
                                            go: () => {
                                                closeRoom(tr("rogueUi.Rogue.m227"));
                                                setSheet("none");
                                            },
                                        },
                                    ]
                                    : []),
                                ...(room
                                    ? [
                                        {
                                            section: tr("rogueUi.Rogue.m216"),
                                            // 방은 **판이 끝날 때까지** 열려 있다 — 창을 닫았다 열어도 손님이
                                            // 기다렸다 다시 붙는다. 저절로 닫히는 것은 새 판을 열 때다.
                                            label: online === "guest" ? tr("rogueUi.Rogue.m228", { room }) : tr("rogueUi.Rogue.m229", { room }),
                                            hint:
                                                (online === "guest"
                                                    ? linked ? tr("rogueUi.Rogue.m221") : tr("rogueUi.Rogue.m230")
                                                    : tr("rogueUi.Rogue.m231", { length: guests.length, v1: MAX_PARTY - 1 })) +
                                                (online === "guest" ? "" : tr("rogueUi.Rogue.m232")),
                                            go: () => {
                                                if (online === "guest") closeRoom(tr("rogueUi.Rogue.m64"));
                                                else copyInvite();
                                                setSheet("none");
                                            },
                                        },
                                    ]
                                    : [
                                        {
                                            section: tr("rogueUi.Rogue.m216"),
                                            label: "온라인 방 만들기", // i18n-ignore
                                            hint: tr("rogueUi.Rogue.m234", { v1: MAX_PARTY - 1 }),
                                            go: () => {
                                                // 방장의 시작 직업도 손님처럼 먼저 고른다. 방을 열고 난
                                                // 뒤에 고르면 먼저 붙은 손님에게 기본 기사가 보인다.
                                                setOriginFor({ t: "host" });
                                                setSheet("origins");
                                            },
                                        },
                                        {
                                            section: tr("rogueUi.Rogue.m216"),
                                            label: "온라인 방 들어가기", // i18n-ignore
                                            hint: tr("rogueUi.Rogue.m235"),
                                            go: () => {
                                                setRoomCodeInput("");
                                                setSheet("roomCode");
                                            },
                                        },
                                    ]),
                                {
                                    section: tr("rogueUi.Rogue.m236"),
                                    // i18n-ignore — 이름표·상태는 목록 끝에서 trText 로 바꾼다(테스트가 원문으로 찾는다).
                                    label: "자동 줍기",
                                    status: /* i18n-ignore */ (state.heroes[who] ?? state.heroes[0]).autoPickup ? "켜짐" : "꺼짐",
                                    pressed: (state.heroes[who] ?? state.heroes[0]).autoPickup,
                                    hint: tr("rogueUi.Rogue.m238"),
                                    go: () => run({ t: "toggleAutopickup" }),
                                },
                                { section: tr("rogueUi.Rogue.m236"), label: tr("rogueUi.Rogue.m239"), hint: tr("rogueUi.Rogue.m240"), go: () => setSheet("help") },
                                {
                                    section: tr("rogueUi.Rogue.m236"),
                                    label: tr("rogueUi.Rogue.m241"),
                                    hint: tr("rogueUi.Rogue.m242"),
                                    go: () => {
                                        setTombs(graves());
                                        setSelectedTomb(null);
                                        setSheet("graves");
                                    },
                                },
                            ]
                                // 테스트가 원문으로 찾는 이름표·상태는 한국어로 들고 와서 여기서 바꾼다.
                                .map((o) => ({ ...o, label: trText(o.label), ...("status" in o ? { status: trText(o.status ?? "") } : {}) }))
                                .map((o, index, all) => (
                                <li key={o.label}>
                                    {(index === 0 || o.section !== all[index - 1]?.section) && (
                                        <p className={`${index === 0 ? "" : "mt-4"} mb-2 border-b border-[var(--rg-line)] pb-1.5 text-xs font-bold tracking-wide text-[var(--rg-label)]`}>
                                            {o.section}
                                        </p>
                                    )}
                                    <button
                                        type="button"
                                        onClick={o.go}
                                        aria-pressed={"pressed" in o ? o.pressed : undefined}
                                        className="mb-1.5 flex w-full items-start justify-between gap-3 rounded border border-[var(--rg-line-soft)] bg-[var(--rg-raised)]/30 px-3 py-2.5 text-left transition-colors hover:border-[var(--rg-line)] hover:bg-[var(--rg-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--rg-strong)]"
                                    >
                                        <span className="flex min-w-0 items-start gap-2">
                                            <span aria-hidden="true" className="mt-0.5 shrink-0 text-[var(--rg-label)]">›</span>
                                            <span className="min-w-0 leading-snug break-words">
                                                <span className="block font-semibold text-[var(--rg-strong)]">{o.label}</span>
                                                <span className="mt-1 block text-xs leading-relaxed text-[var(--rg-label)]">{o.hint}</span>
                                            </span>
                                        </span>
                                        {"status" in o && <span className={`mt-0.5 shrink-0 rounded border px-2 py-1 text-[11px] font-bold ${"pressed" in o && o.pressed ? "border-[var(--rg-strong)] bg-[var(--rg-strong)]/10 text-[var(--rg-strong)]" : "border-[var(--rg-line)] text-[var(--rg-label)]"}`}>{o.status}</span>}
                                    </button>
                                </li>
                            ))}
                        </ul>
                    </Panel>
                )
            }

            {
                sheet === "origins" && (
                    <Panel
                        title={originFor.t === "rematch" ? tr("rogueUi.Rogue.m243") : originFor.t === "host" ? tr("rogueUi.Rogue.m244") : originFor.t === "new" ? tr("rogueUi.Rogue.m245") : tr("rogueUi.Rogue.m246")}
                        accent={originFor.t === "new" || originFor.t === "host" ? undefined : PARTY_INK[1]}
                        onClose={() => {
                            // **안 고르고 닫으면 방에서 나온다.** 물어보려고 붙어만 있는 상태라,
                            // 그냥 닫으면 들어가지도 나가지도 않은 채 「잇는 중…」으로 남는다.
                            if (originFor.t === "guest") {
                                setOriginFor({ t: "new" });
                                setSheet("none");
                                closeRoom(tr("rogueUi.Rogue.m247"));
                            } else if (originFor.t === "rematch") {
                                // 선택 없이 닫아 방장과 다른 동료를 영원히 기다리게 하지 않는다.
                                pickOrigin("knight");
                            } else if (originFor.t !== "new" || (state && state.phase === "playing")) {
                                setOriginFor({ t: "new" });
                                setSheet("none");
                            } else startWithOrigin("knight");
                        }}
                    >
                        <div className="space-y-3 text-xs">
                            {originFor.t === "new" && <div className="border-l-2 border-[var(--rg-gold)] bg-[var(--rg-hover)] px-3 py-3">
                                <p className="mb-1 text-[10px] tracking-[0.18em] text-[var(--rg-gold)]">ROGUE / DUNGEON EXPEDITION</p>
                                <h2 className="text-lg font-bold text-[var(--rg-strong)]">{tr("rogueUi.Rogue.m248")}</h2>
                                <p className="mt-2 leading-relaxed text-[var(--rg-muted)]">{tr("rogueUi.Rogue.m249")}</p>
                                <p className="mt-2 text-[10px] text-[var(--rg-faint)]">{tr("rogueUi.Rogue.m250")}</p>
                            </div>}
                            <div role="group" aria-label={tr("rogueUi.Rogue.m251")} className="grid grid-cols-7 gap-1">
                                {ORIGIN_LIST.map((orig) => (
                                    <button key={orig.id} type="button" aria-label={tr("rogueUi.Rogue.m252", { name: orig.name })} aria-pressed={selectedOrigin === orig.id}
                                        title={orig.name} onClick={() => setSelectedOrigin(orig.id)}
                                        className={`grid min-h-11 min-w-0 place-items-center rounded-[3px] border font-mono text-xl leading-none transition-colors hover:bg-[var(--rg-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--rg-strong)] ${selectedOrigin === orig.id ? "border-[var(--rg-gold)] bg-[var(--rg-hover)]" : "border-[var(--rg-line-soft)] bg-[var(--rg-raised)]"}`}
                                        style={{ color: orig.iconInk }}>
                                        <span aria-hidden>{orig.icon}</span>
                                        <span className="text-[9px] leading-tight">{orig.name.split(" ").pop()}</span>
                                    </button>
                                ))}
                            </div>
                            <p className="text-[11px] text-[var(--rg-faint)]">
                                {originFor.t === "new"
                                    ? tr("rogueUi.Rogue.m253")
                                    : originFor.t === "host"
                                        ? tr("rogueUi.Rogue.m254")
                                    : originFor.t === "rematch"
                                        ? tr("rogueUi.Rogue.m255")
                                    : tr("rogueUi.Rogue.m256")}
                            </p>
                            {originFor.t === "guest" && roomParty.length === 0 && (
                                <p role="status" className="text-[11px] text-[var(--rg-label)]">{trRich("rogueUi.Rogue.m16", { code: originFor.code, v1: netStatus != null ? trText(netStatus) : tr("rogueUi.Rogue.m257") })}</p>
                            )}
                            {/* **지금 누가 무엇인가.** 위의 「다른 쪽을 고르면 서로 메웁니다」가
                            조언이 되려면 이 줄이 있어야 한다 — 없으면 그건 수수께끼다. 정원이
                            늘며 **방장뿐 아니라 먼저 들어온 손님들**도 같이 보여야 한다 —
                            셋째로 들어오는 사람은 둘을 보고 고른다. */}
                            {(originFor.t === "guest" || originFor.t === "rematch") && roomParty.length > 0 && (
                                <p className="flex flex-col gap-0.5 rounded-[3px] border border-[var(--rg-line-soft)] bg-[var(--rg-raised)] px-2 py-1">
                                    {roomParty.map((p, i) => (
                                        <span key={i} className="font-bold" style={{ color: PARTY_INK[i] }}>
                                            {i === 0 ? tr("rogueUi.Rogue.m258") : tr("rogueUi.Rogue.m259", { v1: i + 1 })}
                                            <OriginTag origin={p.origin} nick={p.nick} title />
                                        </span>
                                    ))}
                                </p>
                            )}
                            {(() => {
                                const orig = ORIGINS[selectedOrigin];
                                if (!orig) return null;
                                return (
                                    <section aria-live="polite" className="rounded-[4px] border border-[var(--rg-line)] bg-[var(--rg-raised)] p-3">
                                        <div className="mb-1 flex items-center gap-2">
                                            <span className="font-mono text-xl" style={{ color: orig.iconInk }}>{orig.icon}</span>
                                            <h3 className="min-w-0 flex-1 font-bold text-[var(--rg-strong)]">{orig.name} <span className="font-normal text-[var(--rg-faint)]">· {orig.title}</span></h3>
                                            <span className="shrink-0 font-mono text-xs tabular-nums text-[var(--rg-gold)]">Hp {orig.baseHp}</span>
                                        </div>
                                        <p className="text-[11px] text-[var(--rg-faint)]">{trRich("rogueUi.Rogue.m17", { t0: (c) => <span className="font-bold text-[var(--rg-gold)]">{c}</span> })}</p>
                                        <div className="mb-2 flex items-center gap-2">
                                            <OriginStatRadar origin={orig} className="h-auto w-[42%] max-w-[205px] shrink-0" />
                                            <div className="grid w-full grid-cols-3 gap-1 font-mono text-xs tabular-nums">
                                                {ORIGIN_STATS.map((stat) => {
                                                    const value = orig[stat.key];
                                                    return <button key={stat.key} type="button" aria-label={tr("rogueUi.Rogue.m261", { name: stat.name, value, v1: value >= 15 ? tr("rogueUi.Rogue.m260") : "" })} aria-pressed={selectedOriginStat === stat.key} onClick={() => setSelectedOriginStat(stat.key)} className={`flex justify-between gap-1 rounded-[3px] border px-2 py-1 text-left hover:bg-[var(--rg-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--rg-strong)] ${selectedOriginStat === stat.key ? "border-[var(--rg-strong)] bg-[var(--rg-hover)] text-[var(--rg-strong)]" : value >= 15 ? "border-[var(--rg-gold)] bg-[var(--rg-hover)] font-bold text-[var(--rg-gold)]" : "border-[var(--rg-line-soft)] text-[var(--rg-muted)]"}`}><span>{stat.short}</span><span>{value}</span></button>;
                                                })}
                                            </div>
                                        </div>
                                        {selectedOriginStat && (() => {
                                            const stat = ORIGIN_STATS.find((entry) => entry.key === selectedOriginStat);
                                            return stat && <p role="status" className="mb-2 rounded-[3px] border border-[var(--rg-line-soft)] bg-[var(--rg-hover)] px-2 py-1.5 text-[11px] text-[var(--rg-strong)]"><b>{stat.name} ({stat.short})</b> · {stat.description}</p>;
                                        })()}
                                        <p className="mb-2 text-[11px] text-[var(--rg-faint)]">{trRich("rogueUi.Rogue.m18", { v1: ALIGNMENT_NAME[ORIGIN_ALIGNMENT[orig.id]] })}</p>
                                        <p className="mb-2 text-[11.5px] text-[var(--rg-muted)]">{orig.description}</p>
                                        <div className="border-t border-[var(--rg-line-soft)] pt-2 text-[11px]">
                                            <b className="text-[var(--rg-strong)]"><span className="font-mono text-[var(--rg-gold)]">*</span> {orig.traitName}: </b>
                                            <span className="text-[var(--rg-faint)]">{orig.traitDescription}</span>
                                        </div>
                                        <div className="mt-2 border-t border-[var(--rg-line-soft)] pt-2 text-[11px]">
                                            <b className="text-[var(--rg-gold)]">{trRich("rogueUi.Rogue.m19", { ADVANCE_LEVEL: ADVANCE_LEVEL, advancedName: orig.advancedName })}</b>
                                            <p className="mt-0.5 text-[var(--rg-faint)]">★ {orig.advancedSkillName} — {orig.advancedSkillDescription}</p>
                                        </div>
                                        <button type="button" onClick={() => pickOrigin(orig.id)} disabled={originFor.t === "guest" && roomParty.length === 0} className="mt-3 min-h-11 w-full rounded-[3px] border border-[var(--rg-gold)] bg-[var(--rg-hover)] px-3 py-2 font-bold text-[var(--rg-strong)] hover:bg-[var(--rg-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--rg-strong)] disabled:opacity-40">
                                            {originFor.t === "guest" && roomParty.length === 0 ? tr("rogueUi.Rogue.m262") : tr("rogueUi.Rogue.m263", { name: orig.name })}
                                        </button>
                                    </section>
                                );
                            })()}
                        </div>
                    </Panel>
                )
            }

            {
                sheet === "help" && (
                    <Panel {...shared} title={tr("rogueUi.Rogue.m264")} onClose={() => setSheet("none")} footer={tr("rogueUi.Rogue.m265")}>
                        {/* **한 화면 둘이면 그 키를 보여 준다** — 혼자 키를 늘어놓으면 반은 안 먹는 키다. */}
                        {!online && state.heroes.length > 1 ? (
                            <div className="space-y-3">
                                {[
                                    { name: tr("rogueUi.Rogue.m266"), move: "W A X D", diag: "Q E Z C", act: tr("rogueUi.Rogue.m267"), pack: "R · Tab", cancel: "F" },
                                    { name: tr("rogueUi.Rogue.m268"), move: tr("rogueUi.Rogue.m269"), diag: "U O M .", act: tr("rogueUi.Rogue.m270"), pack: "P", cancel: ";" },
                                ].map((k, i) => (
                                    <div key={k.name}>
                                        <p className="mb-1 font-bold" style={{ color: PARTY_INK[i] }}>@ {k.name}</p>
                                        <dl className="grid grid-cols-[7.5em_1fr] gap-y-1">
                                            <dt className="text-[var(--rg-label)]">{k.move}</dt><dd>{tr("rogueUi.Rogue.m271")}</dd>
                                            <dt className="text-[var(--rg-label)]">{k.diag}</dt><dd>{tr("rogueUi.Rogue.m272")}</dd>
                                            <dt className="text-[var(--rg-label)]">{k.act}</dt><dd>{trRich("rogueUi.Rogue.m20", { t0: (c) => <b>{c}</b> })}</dd>
                                            <dt className="text-[var(--rg-label)]">{k.pack}</dt><dd>{trRich("rogueUi.Rogue.m21", { t0: (c) => <b>{c}</b> })}</dd>
                                            <dt className="text-[var(--rg-label)]">{k.cancel}</dt><dd>{trRich("rogueUi.Rogue.m22", { t0: (c) => <b>{c}</b> })}</dd>
                                        </dl>
                                    </div>
                                ))}
                                <dl className="grid grid-cols-[7.5em_1fr] gap-y-1 border-t border-[var(--rg-line-soft)] pt-2">
                                    <dt className="text-[var(--rg-label)]">&lt;</dt><dd>{tr("rogueUi.Rogue.m273")}</dd>
                                    <dt className="text-[var(--rg-label)]">?</dt><dd>{trRich("rogueUi.Rogue.m23", { x0: () => <b>X</b> })}</dd>
                                    <dt className="text-[var(--rg-label)]">Alt+p</dt><dd>{tr("rogueUi.Rogue.m274")}</dd>
                                    <dt className="text-[var(--rg-label)]">{tr("rogueUi.Rogue.m275")}</dt><dd>{tr("rogueUi.Rogue.m276")}</dd>
                                    <dt className="text-[var(--rg-label)]">{tr("rogueUi.Rogue.m277")}</dt><dd>{trRich("rogueUi.Rogue.m24", { t0: (c) => <b>{c}</b> })}</dd>
                                </dl>
                            </div>
                        ) : (
                            <dl className="grid grid-cols-[7.5em_1fr] gap-y-1">
                                <dt className="text-[var(--rg-label)]">h j k l</dt><dd>{tr("rogueUi.Rogue.m278")}</dd>
                                <dt className="text-[var(--rg-label)]">y u b n</dt><dd>{tr("rogueUi.Rogue.m279")}</dd>
                                <dt className="text-[var(--rg-label)]">.</dt><dd>{tr("rogueUi.Rogue.m105")}</dd>
                                <dt className="text-[var(--rg-label)]">{tr("rogueUi.Rogue.m280")}</dt><dd>{tr("rogueUi.Rogue.m281")}</dd>
                                <dt className="text-[var(--rg-label)]">s</dt><dd>{tr("rogueUi.Rogue.m282")}</dd>
                                <dt className="text-[var(--rg-label)]">Alt+p</dt><dd>{tr("rogueUi.Rogue.m274")}</dd>
                                <dt className="text-[var(--rg-label)]">f</dt><dd>{tr("rogueUi.Rogue.m283")}</dd>
                                <dt className="text-[var(--rg-label)]">&gt; &lt;</dt><dd>{tr("rogueUi.Rogue.m284")}</dd>
                                <dt className="text-[var(--rg-label)]">q r e</dt><dd>{tr("rogueUi.Rogue.m285")}</dd>
                                <dt className="text-[var(--rg-label)]">w W</dt><dd><b>{tr("rogueUi.Rogue.m286")}</b></dd>
                                <dt className="text-[var(--rg-label)]">P R</dt><dd>{tr("rogueUi.Rogue.m287")}</dd>
                                <dt className="text-[var(--rg-label)]">z t</dt><dd>{tr("rogueUi.Rogue.m288")}</dd>
                                <dt className="text-[var(--rg-label)]">d</dt><dd>{tr("rogueUi.Rogue.m289")}</dd>
                                <dt className="text-[var(--rg-label)]">x</dt><dd>{trRich("rogueUi.Rogue.m25", { t0: (c) => <b>{c}</b> })}</dd>
                                <dt className="text-[var(--rg-label)]">{tr("rogueUi.Rogue.m290")}</dt><dd>{tr("rogueUi.Rogue.m291")}</dd>
                                <dt className="text-[var(--rg-label)]">i m ?</dt><dd>{trRich("rogueUi.Rogue.m26", { t0: (c) => <b>{c}</b> })}</dd>
                            </dl>
                        )}
                        <div className="mt-3 space-y-1 border-t border-[var(--rg-line-soft)] pt-2 text-[var(--rg-muted)]">
                            <div className="mb-2 rounded-[3px] border border-[var(--rg-line-soft)] bg-[var(--rg-raised)] p-2">
                                <p className="font-bold text-[var(--rg-strong)]">{tr("rogueUi.Rogue.m292")}</p>
                                <p className="text-[var(--rg-faint)]">{trRich("rogueUi.Rogue.m27", { ADVANCE_LEVEL: ADVANCE_LEVEL })}</p>
                            </div>
                            <p className="text-[var(--rg-strong)]">{trRich("rogueUi.Rogue.m28", { t0: (c) => <b>{c}</b>, t1: (c) => <b>{c}</b>, x0: () => <b>W</b> })}</p>
                            <p>{trRich("rogueUi.Rogue.m29", { x0: () => <span className="text-[var(--rg-hero)]">@</span>, x1: () => <span className="text-[var(--rg-hero)]">†</span>, x2: () => <span className="text-[var(--rg-monster)]">A–Z·p</span>, x3: () => <span className="text-[var(--rg-gold)]">$</span>, x4: () => <span className="text-[var(--rg-gem)]">*</span>, x5: () => <span className="text-[var(--rg-amulet)]">✦</span> })}</p>
                            <p>{trRich("rogueUi.Rogue.m30", { x0: () => <span className="text-[var(--rg-potion)]">!</span>, x1: () => <span className="text-[var(--rg-scroll)]">?</span>, x2: () => <span className="text-[var(--rg-weapon)]">)</span>, x3: () => <span className="text-[var(--rg-armor)]">]</span>, x4: () => <span className="text-[var(--rg-ring)]">=</span>, x5: () => <span className="text-[var(--rg-wand)]">/</span>, x6: () => <span className="text-[var(--rg-food)]">%</span> })}</p>
                            <p>{trRich("rogueUi.Rogue.m31", { x0: () => <span className="text-[var(--rg-trap)]">^</span>, x1: () => <span className="text-[var(--rg-stairs)]">&gt;</span>, x2: () => <span className="text-[var(--rg-stairs)]">&lt;</span>, x3: () => <span className="text-[var(--rg-door)]">+</span> })}</p>
                            <p className="pt-1 text-[var(--rg-faint)]">{trRich("rogueUi.Rogue.m32", { t0: (c) => <b className="text-[var(--rg-muted)]">{c}</b>, t1: (c) => <span className="text-[var(--rg-muted)]">{c}</span>, t2: (c) => <span className="text-[var(--rg-muted)]">{c}</span>, t3: (c) => <b>{c}</b>, x0: () => <b>20</b>, t4: (c) => <b>{c}</b>, x1: () => <b>1</b>, t5: (c) => <b>{c}</b>, t6: (c) => <b>{c}</b>, t7: (c) => <b>{c}</b> })}</p>
                            <p className="pt-1 text-[var(--rg-faint)]">{trRich("rogueUi.Rogue.m33", { t0: (c) => <b className="text-[var(--rg-muted)]">{c}</b>, t1: (c) => <b>{c}</b>, x0: () => <b>0</b>, t2: (c) => <b>{c}</b> })}</p>
                            <p className="text-[var(--rg-faint)]">{trRich("rogueUi.Rogue.m34", { t0: (c) => <b className="text-[var(--rg-muted)]">{c}</b>, t1: (c) => <b>{c}</b>, t2: (c) => <b>{c}</b>, t3: (c) => <b>{c}</b>, x0: () => <b>+3</b>, x1: () => <b>+5</b>, t4: (c) => <b className="text-[var(--rg-trap)]">{c}</b>, x2: () => <b>+9</b> })}</p>
                            <p className="text-[var(--rg-faint)]">{trRich("rogueUi.Rogue.m35", { x0: () => <b className="text-[var(--rg-anvil)]">&amp;</b>, t0: (c) => <b className="text-[var(--rg-muted)]">{c}</b>, t1: (c) => <b>{c}</b>, t2: (c) => <b>{c}</b>, t3: (c) => <b>{c}</b>, t4: (c) => <b>{c}</b>, round: Math.round(MELT_RETURN * 100), t5: (c) => <b>{c}</b> })}</p>
                            <p className="text-[var(--rg-faint)]">{trRich("rogueUi.Rogue.m36", { t0: (c) => <b className="text-[var(--rg-muted)]">{c}</b>, t1: (c) => <b>{c}</b>, t2: (c) => <b>{c}</b>, t3: (c) => <b>{c}</b>, CHEST_SLOTS: CHEST_SLOTS, t4: (c) => <b className="text-[var(--rg-muted)]">{c}</b>, t5: (c) => <b>{c}</b>, t6: (c) => <b className="text-[var(--rg-trap)]">{c}</b>, t7: (c) => <b>{c}</b> })}</p>
                            <p className="text-[var(--rg-faint)]">{trRich("rogueUi.Rogue.m37", { x0: () => <b className="text-[var(--rg-altar)]">_</b>, t0: (c) => <b className="text-[var(--rg-muted)]">{c}</b>, t1: (c) => <b>{c}</b>, t2: (c) => <b className="text-[var(--rg-trap)]">{c}</b>, TRANSMUTE_SWALLOW_CHANCE: TRANSMUTE_SWALLOW_CHANCE, t3: (c) => <b>{c}</b>, TRANSMUTE_ALTAR_USES: TRANSMUTE_ALTAR_USES })}</p>
                            <p className="text-[var(--rg-faint)]">{trRich("rogueUi.Rogue.m38", { x0: () => <b className="text-[var(--rg-gold)]">@</b>, t0: (c) => <b className="text-[var(--rg-muted)]">{c}</b>, t1: (c) => <b>{c}</b>, t2: (c) => <b>{c}</b>, t3: (c) => <b>{c}</b>, t4: (c) => <b>{c}</b>, t5: (c) => <b className="text-[var(--rg-trap)]">{c}</b> })}</p>
                            <p className="text-[var(--rg-faint)]">{trRich("rogueUi.Rogue.m39", { t0: (c) => <b>{c}</b> })}</p>
                            <p className="text-[var(--rg-faint)]">{trRich("rogueUi.Rogue.m40", { t0: (c) => <b className="text-[var(--rg-muted)]">{c}</b>, t1: (c) => <b className="text-[var(--rg-muted)]">{c}</b> })}</p>
                            <p className="text-[var(--rg-faint)]">{trRich("rogueUi.Rogue.m41", { t0: (c) => <b className="text-[var(--rg-muted)]">{c}</b> })}</p>
                            <p className="text-[var(--rg-faint)]">{trRich("rogueUi.Rogue.m42", { t0: (c) => <b className="text-[var(--rg-muted)]">{c}</b> })}</p>
                        </div>
                    </Panel>
                )
            }

            {
                sheet === "graves" && (
                    selectedTomb ? (
                        <Panel
                            {...shared}
                            size="wide"
                            title={selectedTomb.won ? tr("rogueUi.Rogue.m293") : tr("rogueUi.Rogue.m294")}
                            onClose={() => setSheet("none")}
                            footer={
                                <div className="sticky bottom-[-1px] flex items-center justify-between gap-3 bg-[var(--rg-panel)]/95 py-1">
                                    <button
                                        type="button"
                                        onClick={() => setSelectedTomb(null)}
                                        className="min-h-10 rounded-[3px] border border-[var(--rg-line)] bg-[var(--rg-raised)] px-3 py-2 text-xs font-bold text-[var(--rg-strong)] hover:bg-[var(--rg-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--rg-strong)]"
                                    >
                                        {tr("rogueUi.Rogue.m295")}
                                    </button>
                                    <span className="text-right text-[11px] text-[var(--rg-faint)]">
                                        {new Date(selectedTomb.at).toLocaleString(dateLocale())}
                                    </span>
                                </div>
                            }
                        >
                            <div className="space-y-3 text-xs leading-relaxed sm:space-y-4">
                                {/* 1. 기본 판 요약 */}
                                <section aria-label={tr("rogueUi.Rogue.m296")} className="rounded-[4px] border border-[var(--rg-line-soft)] bg-[var(--rg-raised)] p-3">
                                    <h3 className="mb-2 text-[11px] font-bold tracking-wide text-[var(--rg-label)]">{tr("rogueUi.Rogue.m296")}</h3>
                                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--rg-line-soft)] pb-2">
                                        <span className={selectedTomb.won ? "font-bold text-[var(--rg-amulet)]" : "font-bold text-[var(--rg-strong)]"}>
                                            {selectedTomb.won ? tr("rogueUi.Rogue.m297") : `† ${selectedTomb.epitaph}`}
                                        </span>
                                        <span className="font-mono text-base font-bold text-[var(--rg-gold)]">{trRich("rogueUi.Rogue.m43", { tombScore: tombScore(selectedTomb) })}</span>
                                    </div>
                                    <div className="grid grid-cols-2 gap-2 pt-2 sm:grid-cols-3 text-[11px]">
                                        <div className="rounded bg-[var(--rg-bg)] p-2"><span className="block text-[var(--rg-faint)]">{tr("rogueUi.Rogue.m298")}</span><b className="text-[var(--rg-strong)]">{trRich("rogueUi.Rogue.m44", { depth: selectedTomb.depth })}</b></div>
                                        <div className="rounded bg-[var(--rg-bg)] p-2"><span className="block text-[var(--rg-faint)]">{tr("rogueUi.Rogue.m299")}</span><b className="text-[var(--rg-strong)]">{trRich("rogueUi.Rogue.m45", { turns: selectedTomb.turns })}</b></div>
                                        <div className="rounded bg-[var(--rg-bg)] p-2"><span className="block text-[var(--rg-faint)]">{tr("rogueUi.Rogue.m300")}</span><b className="text-[var(--rg-gold)]">{selectedTomb.gold} G</b></div>
                                    </div>
                                    <div className="mt-3 grid grid-cols-1 gap-2 border-t border-[var(--rg-line-soft)] pt-3 sm:grid-cols-2">
                                        <button
                                            type="button"
                                            onClick={() => void shareTombSummary(selectedTomb)}
                                            className="min-h-10 rounded-[3px] border border-[var(--rg-line)] bg-[var(--rg-bg)] px-3 py-2 text-left text-xs font-bold text-[var(--rg-strong)] hover:bg-[var(--rg-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--rg-strong)]"
                                        >{trRich("rogueUi.Rogue.m46", { t0: (c) => <span className="mt-0.5 block text-[10px] font-normal text-[var(--rg-muted)]">{c}</span> })}</button>
                                        <button
                                            type="button"
                                            disabled={selectedTomb.seed === undefined}
                                            onClick={() => void shareTombSeed(selectedTomb)}
                                            className="min-h-10 rounded-[3px] border border-[var(--rg-line)] bg-[var(--rg-bg)] px-3 py-2 text-left text-xs font-bold text-[var(--rg-strong)] hover:bg-[var(--rg-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--rg-strong)] disabled:cursor-not-allowed disabled:opacity-45"
                                        >
                                            {selectedTomb.seed === undefined ? tr("rogueUi.Rogue.m301") : tr("rogueUi.Rogue.m302", { seed: selectedTomb.seed })}
                                            <span className="mt-0.5 block text-[10px] font-normal text-[var(--rg-muted)]">{selectedTomb.seed === undefined ? tr("rogueUi.Rogue.m303") : tr("rogueUi.Rogue.m304")}</span>
                                        </button>
                                    </div>
                                </section>

                                <RunGoalList
                                    depth={selectedTomb.depth}
                                    hasAmulet={selectedTomb.amulet ?? selectedTomb.hero?.hasAmulet ?? selectedTomb.won}
                                    won={selectedTomb.won}
                                />

                                {selectedTomb.achievements && selectedTomb.achievements.length > 0 && (
                                    <section className="rounded-[4px] border border-[var(--rg-line-soft)] bg-[var(--rg-raised)] p-3">
                                        <h4 className="mb-2 text-xs font-bold text-[var(--rg-label)]">{tr("rogueUi.Rogue.m305")}</h4>
                                        <ol className="space-y-1.5 text-xs text-[var(--rg-muted)]">
                                            {selectedTomb.achievements.map((achievement) => (
                                                <li key={achievement.id} className="flex items-baseline justify-between gap-3">
                                                    <span><b className="mr-2 text-[var(--rg-amulet)]">★</b>{achievement.title}</span>
                                                    <span className="shrink-0 font-mono text-[var(--rg-faint)]">{trRich("rogueUi.Rogue.m47", { depth: achievement.depth, turn: achievement.turn })}</span>
                                                </li>
                                            ))}
                                        </ol>
                                    </section>
                                )}

                                {/* 2. 영웅 능력치 (Hero Stats) */}
                                {selectedTomb.hero && (
                                    <section className="rounded-[4px] border border-[var(--rg-line-soft)] p-3">
                                        <div className="mb-1 flex items-center justify-between">
                                            <h4 className="text-xs font-bold text-[var(--rg-label)]">{tr("rogueUi.Rogue.m306")}</h4>
                                            {selectedTomb.hero.origin && (
                                                <span className="text-xs font-bold text-[var(--rg-strong)]">
                                                    <OriginTag origin={selectedTomb.hero.origin} nick={selectedTomb.hero.nick} level={selectedTomb.hero.level} title />
                                                </span>
                                            )}
                                        </div>
                                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 rounded-[4px] border border-[var(--rg-line-soft)] bg-[var(--rg-bg)] p-2.5 text-xs text-[var(--rg-muted)]">
                                            <div><span className="block text-xs text-[var(--rg-faint)]">{tr("rogueUi.Rogue.m307")}</span><b className="text-[var(--rg-strong)]">{selectedTomb.hero.str} / {selectedTomb.hero.maxStr}</b></div>
                                            <div><span className="block text-xs text-[var(--rg-faint)]">{tr("rogueUi.Rogue.m308")}</span><b className={selectedTomb.hero.hp <= 0 ? "text-[var(--rg-trap)]" : "text-[var(--rg-hero)]"}>{selectedTomb.hero.hp} / {selectedTomb.hero.maxHp}</b></div>
                                            <div><span className="block text-xs text-[var(--rg-faint)]">{tr("rogueUi.Rogue.m309")}</span><b className="text-[var(--rg-armor)]">{10 - selectedTomb.hero.defense}</b></div>
                                            <div><span className="block text-xs text-[var(--rg-faint)]">{tr("rogueUi.Rogue.m310")}</span><b className="text-[var(--rg-strong)]">{selectedTomb.hero.level} · {selectedTomb.hero.exp}</b></div>
                                        </div>
                                    </section>
                                )}

                                {/* 3. 소지품 배낭 (Inventory) */}
                                {selectedTomb.hero && (
                                    <div>
                                        <div className="mb-1 flex items-center justify-between">
                                            <h4 className="text-xs font-bold text-[var(--rg-label)]">{trRich("rogueUi.Rogue.m48", { length: selectedTomb.hero.pack.length })}</h4>
                                        </div>
                                        {selectedTomb.hero.pack.length === 0 ? (
                                            <p className="text-xs text-[var(--rg-faint)]">{tr("rogueUi.Rogue.m311")}</p>
                                        ) : (
                                            <div className="max-h-48 overflow-y-auto space-y-1 rounded-[4px] border border-[var(--rg-line-soft)] bg-[var(--rg-bg)] p-2">
                                                {selectedTomb.hero.pack.map((it, idx) => {
                                                    const char = itemChar(it.kind);
                                                    return (
                                                        <div
                                                            key={idx}
                                                            className="flex items-center justify-between gap-2 py-0.5 border-b border-[var(--rg-line-soft)] last:border-b-0 text-xs"
                                                        >
                                                            <div className="flex items-center gap-1.5 min-w-0 truncate">
                                                                <span className="font-mono text-[var(--rg-faint)]">{it.letter ? `${it.letter})` : "·"}</span>
                                                                <span className="font-mono font-bold" style={{ color: itemInk(it, {}) }}>
                                                                    {char}
                                                                </span>
                                                                <span className="text-[var(--rg-strong)] truncate">{it.name}</span>
                                                                {it.count > 1 && !it.name.includes(tr("rogueUi.Rogue.m312", { count: it.count })) && (
                                                                    <span className="text-[var(--rg-faint)] font-mono">×{it.count}</span>
                                                                )}
                                                            </div>
                                                            <div className="flex items-center gap-1.5 shrink-0">
                                                                {it.power && (
                                                                    <span className="text-[11px] text-[var(--rg-muted)] bg-[var(--rg-raised)] px-1.5 py-0.5 rounded-[2px]">
                                                                        {it.power}
                                                                    </span>
                                                                )}
                                                                {it.equipped === "weapon" && (
                                                                    <span className="text-[10px] text-[var(--rg-weapon)] bg-[var(--rg-raised)] px-1.5 py-0.5 rounded-[2px] font-bold">
                                                                        {tr("rogueUi.Rogue.m313")}
                                                                    </span>
                                                                )}
                                                                {it.equipped === "armor" && (
                                                                    <span className="text-[10px] text-[var(--rg-armor)] bg-[var(--rg-raised)] px-1.5 py-0.5 rounded-[2px] font-bold">
                                                                        {tr("rogueUi.Rogue.m314")}
                                                                    </span>
                                                                )}
                                                                {it.equipped === "leftRing" && (
                                                                    <span className="text-[10px] text-[var(--rg-ring)] bg-[var(--rg-raised)] px-1.5 py-0.5 rounded-[2px]">
                                                                        {tr("rogueUi.Rogue.m315")}
                                                                    </span>
                                                                )}
                                                                {it.equipped === "rightRing" && (
                                                                    <span className="text-[10px] text-[var(--rg-ring)] bg-[var(--rg-raised)] px-1.5 py-0.5 rounded-[2px]">
                                                                        {tr("rogueUi.Rogue.m316")}
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        )}
                                    </div>
                                )}

                                {/* 4. 이번 판의 전체 기록 */}
                                {selectedTomb.recentLog && selectedTomb.recentLog.length > 0 && (
                                    <div>
                                        <RunHighlights logs={selectedTomb.recentLog} />
                                        <h4 className="mb-1 text-xs font-bold text-[var(--rg-label)]">{tr("rogueUi.Rogue.m317")}</h4>
                                        <div className="max-h-52 overflow-y-auto rounded-[4px] border border-[var(--rg-line-soft)] bg-[var(--rg-bg)] p-2.5 font-mono text-[11px] leading-[1.65] text-[var(--rg-muted)]">
                                            {[...selectedTomb.recentLog].reverse().map((logMsg, lIdx) => (
                                                <div key={lIdx} className="break-words whitespace-normal">
                                                    {logMsg}
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </Panel>
                    ) : (
                        <Panel {...shared} title={tr("rogueUi.Rogue.m318")} onClose={() => setSheet("none")}>
                            {tombs.length === 0 ? (
                                <p className="text-[var(--rg-faint)]">{tr("rogueUi.Rogue.m319")}</p>
                            ) : (
                                <div className="space-y-2">
                                    <p className="text-xs text-[var(--rg-faint)]">{trRich("rogueUi.Rogue.m49", { length: tombs.length })}</p>
                                    <div className="max-h-[60vh] overflow-y-auto space-y-2 pr-1">
                                        {tombs.map((t, i) => (
                                            <button
                                                key={i}
                                                type="button"
                                                onClick={() => setSelectedTomb(t)}
                                                className="w-full text-left rounded-[4px] border border-[var(--rg-line-soft)] bg-[var(--rg-raised)] p-3 transition-colors hover:border-[var(--rg-line)] hover:bg-[var(--rg-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--rg-strong)]"
                                            >
                                                <div className="flex items-center justify-between gap-2">
                                                    <div className="flex min-w-0 flex-1 items-center gap-1.5">
                                                        <span className={t.won ? "text-[var(--rg-amulet)] font-bold text-base" : "text-[var(--rg-muted)] font-bold text-base"}>
                                                            {t.won ? "★" : "†"}
                                                        </span>
                                                        <span className="line-clamp-2 min-w-0 break-words text-sm font-bold leading-snug text-[var(--rg-strong)]">
                                                            {t.epitaph}
                                                        </span>
                                                    </div>
                                                    <span className="shrink-0 font-mono text-sm font-bold text-[var(--rg-gold)]">{trRich("rogueUi.Rogue.m43", { tombScore: tombScore(t) })}</span>
                                                </div>

                                                <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-[var(--rg-muted)]">
                                                    {t.hero?.origin && (
                                                        <>
                                                            <span className="font-semibold text-[var(--rg-strong)]"><OriginTag origin={t.hero.origin} nick={t.hero.nick} level={t.hero.level} /></span>
                                                        </>
                                                    )}
                                                    <span className="rounded bg-[var(--rg-bg)] px-2 py-1">{trRich("rogueUi.Rogue.m44", { depth: t.depth })}</span>
                                                    <span className="rounded bg-[var(--rg-bg)] px-2 py-1">{trRich("rogueUi.Rogue.m50", { turns: t.turns })}</span>
                                                    <span className="rounded bg-[var(--rg-bg)] px-2 py-1 text-[var(--rg-gold)]">{trRich("rogueUi.Rogue.m51", { gold: t.gold })}</span>
                                                </div>

                                                {t.hero && (
                                                    <div className="mt-2 grid grid-cols-2 gap-1.5 text-xs sm:grid-cols-4">
                                                        <span className="rounded bg-[var(--rg-bg)] px-2 py-1">{trRich("rogueUi.Rogue.m52", { x0: () => <b className={t.hero!.hp <= 0 ? "text-[var(--rg-trap)]" : "text-[var(--rg-hero)]"}>{t.hero!.hp}/{t.hero!.maxHp}</b> })}</span>
                                                        <span className="rounded bg-[var(--rg-bg)] px-2 py-1">{trRich("rogueUi.Rogue.m53", { x0: () => <b className="text-[var(--rg-strong)]">{t.hero!.str}/{t.hero!.maxStr}</b> })}</span>
                                                        <span className="rounded bg-[var(--rg-bg)] px-2 py-1">{trRich("rogueUi.Rogue.m54", { x0: () => <b className="text-[var(--rg-armor)]">{10 - t.hero!.defense}</b> })}</span>
                                                        <span className="rounded bg-[var(--rg-bg)] px-2 py-1">{trRich("rogueUi.Rogue.m55", { x0: () => <b className="text-[var(--rg-strong)]">{t.hero!.level}</b> })}</span>
                                                    </div>
                                                )}

                                                {t.hero && (t.hero.weaponName || t.hero.armorName) && (
                                                    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-[var(--rg-muted)]">
                                                        {t.hero.weaponName && (
                                                            <span className="rounded-[2px] bg-[var(--rg-bg)] px-1 py-0.2">
                                                                ⚔️ {t.hero.weaponName}
                                                            </span>
                                                        )}
                                                        {t.hero.armorName && (
                                                            <span className="rounded-[2px] bg-[var(--rg-bg)] px-1 py-0.2">
                                                                🛡️ {t.hero.armorName}
                                                            </span>
                                                        )}
                                                        {t.hero.hasAmulet && (
                                                            <span className="rounded-[2px] bg-[var(--rg-bg)] px-1 py-0.2 text-[var(--rg-amulet)] font-semibold">
                                                                {tr("rogueUi.Rogue.m320")}
                                                            </span>
                                                        )}
                                                    </div>
                                                )}

                                                <div className="mt-2 flex items-center justify-between gap-2 border-t border-[var(--rg-line-soft)] pt-2 text-xs text-[var(--rg-faint)]">
                                                    <span>{new Date(t.at).toLocaleDateString(dateLocale())} {new Date(t.at).toLocaleTimeString(dateLocale() ?? [], { hour: '2-digit', minute: '2-digit' })}</span>
                                                    <span className="shrink-0 text-[var(--rg-label)]">{tr("rogueUi.Rogue.m321")}</span>
                                                </div>
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </Panel>
                    )
                )
            }

            {
                state.phase !== "playing" && sheet === "none" && modes.every((m) => m === "none") && (
                    <Panel
                        title={state.phase === "won" ? tr("rogueUi.Rogue.m322") : tr("rogueUi.Rogue.m323")}
                        footer={
                            <div className="flex flex-wrap items-center gap-2">
                                <button
                                    type="button"
                                    onClick={restart}
                                    className="rounded-[2px] border border-[var(--rg-line)] px-3 py-1 text-[var(--rg-strong)] hover:bg-[var(--rg-raised)] font-bold"
                                >
                                    {tr("rogueUi.Rogue.m324")}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        const list = graves();
                                        setTombs(list);
                                        setSelectedTomb(list[0] || null);
                                        setSheet("graves");
                                    }}
                                    className="rounded-[2px] border border-[var(--rg-line)] bg-[var(--rg-raised)] px-3 py-1 text-[var(--rg-strong)] hover:bg-[var(--rg-hover)]"
                                >
                                    {tr("rogueUi.Rogue.m325")}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setSheet("log")}
                                    className="rounded-[2px] border border-[var(--rg-line-soft)] px-3 py-1 hover:bg-[var(--rg-raised)]"
                                >
                                    {tr("rogueUi.Rogue.m192")}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setTombs(graves());
                                        setSelectedTomb(null);
                                        setSheet("graves");
                                    }}
                                    className="rounded-[2px] border border-[var(--rg-line-soft)] px-3 py-1 hover:bg-[var(--rg-raised)]"
                                >
                                    {tr("rogueUi.Rogue.m318")}
                                </button>
                            </div>
                        }
                    >
                        <p className="mb-3 text-base font-bold leading-relaxed text-[var(--rg-strong)]">{state.epitaph}</p>
                        <RunHighlights logs={state.messages} heroes={state.heroes} />
                        {state.phase === "dead" && (
                            <div className="mb-3 rounded-[3px] border border-[var(--rg-line-soft)] bg-[var(--rg-raised)] px-3 py-2">
                                {/* i18n-ignore — 테스트가 이 원문을 소스에서 찾는다. 화면에는 trText 가 사전 값을 낸다. */}
                                <p className="mb-1 font-bold text-[var(--rg-strong)]">{trText("마지막 순간")}</p>
                                <ul className="space-y-1 text-sm leading-relaxed text-[var(--rg-muted)]">
                                    {[...state.messages.filter((m) => !isDetail(m)).slice(-5)].reverse().map((m, i) => (
                                        <li key={i}>· <Msg text={m} heroes={state.heroes} /></li>
                                    ))}
                                </ul>
                                <p className="mt-2 border-t border-[var(--rg-line-soft)] pt-2 text-xs leading-relaxed text-[var(--rg-muted)]">
                                    {tr("rogueUi.Rogue.m327", { n: hero.pack.filter((it) => it.kind === "potion").reduce((n, it) => n + it.count, 0) })}
                                    {/* i18n-ignore — 테스트가 이 원문을 소스에서 찾는다. 화면에는 trText 가 사전 값을 낸다. */}
                                    {" · "}{trText("미식별 물건 ")}{hero.pack.filter((it) => ["potion", "scroll", "ring", "wand"].includes(it.kind) && !state.known[`${it.kind}:${it.type}`]).length}{tr("rogueUi.Rogue.m330")}
                                    {" · "}{tr("rogueUi.Rogue.m331", { n: hero.pack.filter((it) => it.kind === "food" && !it.corpseOf).reduce((n, it) => n + it.count, 0) })}
                                </p >
                            </div >
                        )
                        }
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded border border-[var(--rg-line-soft)] bg-[var(--rg-raised)] p-3">
                            <div><span className="block text-xs text-[var(--rg-faint)]">{tr("rogueUi.Rogue.m332")}</span><strong className="font-mono text-xl text-[var(--rg-gold)]">{score(state)}</strong></div>
                            <div className="text-right"><span className="block text-xs text-[var(--rg-faint)]">{tr("rogueUi.Rogue.m333")}</span><strong className="text-base text-[var(--rg-strong)]">{trRich("rogueUi.Rogue.m56", { deepest: state.deepest })}</strong></div>
                        </div>
                        <div className="mb-3">
                            <RunGoalList depth={state.deepest} hasAmulet={partyAmulet(state)} won={state.phase === "won"} />
                        </div>
                        {(state.achievements.length > 0 || state.phase === "won") && (
                            <section className="mb-3 rounded-[4px] border border-[var(--rg-line-soft)] bg-[var(--rg-raised)] p-3">
                                <h4 className="mb-2 text-sm font-bold text-[var(--rg-label)]">{tr("rogueUi.Rogue.m305")}</h4>
                                <ol className="space-y-1.5 text-xs text-[var(--rg-muted)]">
                                    {[
                                        ...state.achievements,
                                        ...(state.phase === "won" && !state.achievements.some((a) => a.id === "escape")
                                            ? [{ id: "escape", title: tr("rogueUi.Rogue.m334"), depth: 1, turn: state.turn }]
                                            : []),
                                    ].map((achievement) => (
                                        <li key={achievement.id} className="flex items-baseline justify-between gap-3">
                                            <span><b className="mr-2 text-[var(--rg-amulet)]">★</b>{achievement.title}</span>
                                            <span className="shrink-0 font-mono text-[var(--rg-faint)]">{trRich("rogueUi.Rogue.m47", { depth: achievement.depth, turn: achievement.turn })}</span>
                                        </li>
                                    ))}
                                </ol>
                            </section>
                        )}
                        <div className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[var(--rg-muted)]">
                            <span className="text-xs text-[var(--rg-faint)]">{tr("rogueUi.Rogue.m335")}</span>
                            <span className="font-semibold text-[var(--rg-strong)]"><OriginTag origin={hero.origin} nick={hero.nick} level={hero.level} title /></span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
                            <div className="rounded border border-[var(--rg-line-soft)] bg-[var(--rg-bg)] p-2"><span className="block text-xs text-[var(--rg-faint)]">{tr("rogueUi.Rogue.m310")}</span><b className="text-[var(--rg-strong)]">{hero.level} · {hero.exp}</b></div>
                            <div className="rounded border border-[var(--rg-line-soft)] bg-[var(--rg-bg)] p-2"><span className="block text-xs text-[var(--rg-faint)]">{tr("rogueUi.Rogue.m308")}</span><b className={hero.hp <= 0 ? "text-[var(--rg-trap)]" : "text-[var(--rg-hero)]"}>{hero.hp} / {hero.maxHp}</b></div>
                            <div className="rounded border border-[var(--rg-line-soft)] bg-[var(--rg-bg)] p-2"><span className="block text-xs text-[var(--rg-faint)]">{tr("rogueUi.Rogue.m307")}</span><b className="text-[var(--rg-strong)]">{heroStr(hero)} / {hero.maxStr}</b></div>
                            <div className="rounded border border-[var(--rg-line-soft)] bg-[var(--rg-bg)] p-2"><span className="block text-xs text-[var(--rg-faint)]">{tr("rogueUi.Rogue.m309")}</span><b className="text-[var(--rg-armor)]">{heroArmor(hero)}</b></div>
                            <div className="rounded border border-[var(--rg-line-soft)] bg-[var(--rg-bg)] p-2"><span className="block text-xs text-[var(--rg-faint)]">{tr("rogueUi.Rogue.m336")}</span><b className="text-[var(--rg-gold)]">{hero.gold} G</b></div>
                            <div className="rounded border border-[var(--rg-line-soft)] bg-[var(--rg-bg)] p-2"><span className="block text-xs text-[var(--rg-faint)]">{tr("rogueUi.Rogue.m299")}</span><b className="text-[var(--rg-strong)]">{state.turn}</b></div>
                        </div>
                        <div className="mt-3 rounded border border-[var(--rg-line-soft)] px-3 py-2 text-sm text-[var(--rg-muted)]">
                            <span className="mr-2 text-xs text-[var(--rg-faint)]">{tr("rogueUi.Rogue.m337")}</span>
                            <span>
                                {place.total <= 1 ? (
                                    tr("rogueUi.Rogue.m338")
                                ) : place.place === 1 && !place.shared ? (
                                    <span className="text-[var(--rg-amulet)]">{trRich("rogueUi.Rogue.m57", { total: place.total })}</span>
                                ) : place.place === 1 ? (
                                    <>{trRich("rogueUi.Rogue.m58", { total: place.total })}</>
                                ) : (
                                    <>{trRich("rogueUi.Rogue.m59", { total: place.total, place: place.place, t0: (c) => <span className="text-[var(--rg-faint)]">{c}</span>, best: place.best })}</>
                                )}
                            </span>
                        </div>
                    </Panel >
                )}
        </div >
    );
}
