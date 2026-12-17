"use client";


import { useCallback, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";

export const HOLD_DELAY = 400;
export const HOLD_STEP = 120;

export function repeatWhileHeld(fire: () => void): () => void {
    const start = performance.now();
    let fired = 0;
    let raf = requestAnimationFrame(function step(now) {
        const due = Math.floor((now - start - HOLD_DELAY) / HOLD_STEP);
        if (due > fired) {
            fired = due;
            fire();
        }
        raf = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(raf);
}

export interface PadAction {
    label: string;
    detail?: string;
    mobileMark?: string;
    hint?: string;
    keys?: string;
    on: () => void;
    off?: string;
    hot?: boolean;
}

function Key({
    children,
    onPress,
    disabled,
    onBlocked,
    title,
    wide,
    hot,
    warn,
    hold,
}: {
    children: ReactNode;
    onPress?: () => void;
    disabled?: boolean;
    onBlocked?: () => void;
    title?: string;
    wide?: boolean;
    hot?: boolean;
    warn?: boolean;
    hold?: boolean;
}) {
    const fire = useRef(onPress);
    fire.current = onPress;

    const repeat = useRef<(() => void) | null>(null);

    const stop = useCallback(() => {
        repeat.current?.();
        repeat.current = null;
    }, []);

    const attachHold = useCallback((node: HTMLButtonElement | null) => {
        if (node) return stop;
    }, [stop]);

    return (
        <button
            ref={hold ? attachHold : undefined}
            type="button"
            title={title}
            aria-label={title}
            aria-disabled={disabled || undefined}
            onPointerDown={
                hold
                    ? (e) => {
                          e.currentTarget.setPointerCapture(e.pointerId);
                          fire.current?.();
                          stop();
                          repeat.current = repeatWhileHeld(() => fire.current?.());
                          e.currentTarget.blur();
                      }
                    : undefined
            }
            onPointerUp={
                hold
                    ? (e) => {
                          stop();
                          e.currentTarget.blur();
                      }
                    : undefined
            }
            onPointerCancel={
                hold
                    ? (e) => {
                          stop();
                          e.currentTarget.blur();
                      }
                    : undefined
            }
            onContextMenu={hold ? (e) => e.preventDefault() : undefined}
            onClick={(e) => {
                if (disabled) {
                    onBlocked?.();
                    e.currentTarget.blur();
                    return;
                }
                if (hold && e.detail !== 0) return;
                onPress?.();
                e.currentTarget.blur();
            }}
            className={[
                "grid touch-none select-none place-items-center rounded-[3px] border border-[var(--rg-key-line)] bg-[var(--rg-hover)]",
                "font-[family-name:var(--font-plex-mono)] leading-none text-[var(--rg-text)]",
                "active:translate-y-px active:bg-[var(--rg-press)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rg-gold)]",
                hot ? "border-[var(--rg-gold)] bg-[var(--rg-raised)] font-bold text-[var(--rg-strong)]" : "",
                warn ? "border-[var(--rg-trap)] bg-[var(--rg-raised)] font-bold text-[var(--rg-trap)]" : "",
                disabled ? "border-[var(--rg-off-line)] bg-[var(--rg-off-bg)] text-[var(--rg-off-ink)]" : "",
                wide ? "h-8 w-full overflow-hidden whitespace-nowrap px-1 text-[10px] lg:h-9 lg:text-[11px]" : "h-12 w-12 text-[13px]",
            ].join(" ")}
        >
            {children}
        </button>
    );
}

export interface PadKeys {
    ink?: string;
    keys: string[];
}

type DirKey = "upLeft" | "up" | "upRight" | "left" | "rest" | "right" | "downLeft" | "down" | "downRight";

const DIRS: [number, number, string, DirKey][] = [
    [-1, -1, "↖", "upLeft"], [0, -1, "↑", "up"], [1, -1, "↗", "upRight"],
    [-1, 0, "←", "left"], [0, 0, "·", "rest"], [1, 0, "→", "right"],
    [-1, 1, "↙", "downLeft"], [0, 1, "↓", "down"], [1, 1, "↘", "downRight"],
];

export default function TouchPad({
    onMove,
    onOptions,
    onAutoPickup,
    autoPickup,
    actions,
    dirKeys = [],
    hold = true,
    centerLabel = "·",
    centerMark,
    centerHint,
    centerHot = false,
    centerWarn = false,
}: {
    onMove: (dx: number, dy: number) => void;
    onOptions: () => void;
    onAutoPickup: () => void;
    autoPickup: boolean;
    actions: PadAction[];
    dirKeys?: PadKeys[];
    hold?: boolean;
    centerLabel?: string;
    centerMark?: string;
    centerHint?: string;
    centerHot?: boolean;
    centerWarn?: boolean;
}) {
    const t = useTranslations("gameUi");
    const step = (dx: number, dy: number) => () => onMove(dx, dy);
    const [blockedReason, setBlockedReason] = useState("");
    return (
        <div className="relative mx-auto flex max-w-[640px] items-start gap-3 px-2 py-2 md:max-lg:fixed md:max-lg:inset-x-0 md:max-lg:bottom-2 md:max-lg:z-40 md:max-lg:pointer-events-none md:max-lg:max-w-none md:max-lg:justify-between md:max-lg:gap-0 md:max-lg:px-3 md:max-lg:py-0">
            {blockedReason && (
                <div key={blockedReason} role="status" onAnimationEnd={() => setBlockedReason("")} className="expire [--expire-ms:3000ms] pointer-events-none absolute inset-x-2 bottom-full z-10 rounded-[3px] border border-[var(--rg-line)] bg-[var(--rg-panel)] px-2 py-1 text-center text-xs text-[var(--rg-strong)] shadow-md">
                    {blockedReason}
                </div>
            )}
            <div className="pointer-events-auto flex shrink-0 flex-col items-end gap-1">
                <div className="grid grid-cols-3 gap-1">
                    {DIRS.map(([dx, dy, arrow, title], i) => (
                        <Key key={i} hold={hold} onPress={step(dx, dy)} title={i === 4 ? centerHint ?? t("dir.rest") : t(`dir.${title}`)} hot={i === 4 && centerHot} warn={i === 4 && centerWarn}>
                            <span className="flex flex-col items-center gap-0.5">
                                {i === 4 ? <span className="flex max-w-[40px] flex-col items-center gap-0.5 whitespace-pre-line text-center text-[9px] font-bold leading-tight">{centerLabel}{centerMark && <span className="text-[11px] text-[var(--rg-gold)] md:hidden">{centerMark}</span>}</span> : arrow}
                                {dirKeys.some((p) => p.keys[i]) && (
                                    <span className="hidden gap-1 text-[9px] leading-none md:flex">
                                        {dirKeys.map((p, j) =>
                                            p.keys[i] ? (
                                                <span key={j} style={{ color: p.ink ?? "var(--rg-faint)" }}>
                                                    {p.keys[i]}
                                                </span>
                                            ) : null,
                                        )}
                                    </span>
                                )}
                            </span>
                        </Key>
                    ))}
                </div>
            </div>

            <div className="pointer-events-auto flex min-w-0 flex-1 flex-col gap-1 md:max-lg:w-[min(42vw,360px)] md:max-lg:flex-none">
                <div className="grid min-w-0 grid-cols-3 content-start gap-1">
                    {actions.map((a) => (
                        <Key key={a.label} wide hot={a.hot && !a.off} onPress={a.on} disabled={!!a.off} onBlocked={() => setBlockedReason(a.off ?? "")} title={`${a.label} — ${a.off ?? a.hint ?? a.detail ?? ""}`}>
                            <span className="flex min-w-0 flex-col items-center justify-center gap-0.5 leading-tight">
                                <span className="flex max-w-full items-center gap-1">
                                    <span className="truncate">{a.label}</span>
                                    {a.mobileMark && <span className="shrink-0 text-[11px] font-bold text-[var(--rg-gold)] md:hidden">{a.mobileMark}</span>}
                                    {a.keys && <span className="hidden shrink-0 text-[9px] font-normal text-[var(--rg-faint)] md:inline">{a.keys}</span>}
                                </span>
                                {a.detail && <span className="hidden max-w-full truncate text-[9px] font-normal text-[var(--rg-faint)] md:block">{a.detail}</span>}
                            </span>
                        </Key>
                    ))}
                </div>
                <div className="flex justify-end gap-1">
                    <button
                        type="button"
                        aria-pressed={autoPickup}
                        aria-label={t("autoPickup", { state: autoPickup ? t("on") : t("off") })}
                        title={t("autoPickup", { state: autoPickup ? t("on") : t("off") })}
                        onClick={(event) => {
                            onAutoPickup();
                            event.currentTarget.blur();
                        }}
                        className={`rounded-[3px] border bg-[var(--rg-hover)] px-2 py-1 font-[family-name:var(--font-plex-mono)] text-[10px] leading-none text-[var(--rg-strong)] hover:bg-[var(--rg-raised)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--rg-strong)] ${autoPickup ? "border-[var(--rg-gold)]" : "border-[var(--rg-key-line)]"}`}
                    >
                        {t("autoPickupShort")} <span className={`font-bold ${autoPickup ? "text-[var(--rg-gold)]" : "text-[var(--rg-trap)]"}`}>{autoPickup ? "ON" : "OFF"}</span>
                    </button>
                    <button
                        type="button"
                        onClick={(event) => {
                            onOptions();
                            event.currentTarget.blur();
                        }}
                        className="rounded-[3px] border border-[var(--rg-key-line)] bg-[var(--rg-hover)] px-2 py-1 font-[family-name:var(--font-plex-mono)] text-[10px] leading-none text-[var(--rg-faint)] hover:bg-[var(--rg-raised)] hover:text-[var(--rg-strong)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--rg-strong)]"
                    >
                        {t("options")}
                    </button>
                </div>
            </div>
        </div>
    );
}
