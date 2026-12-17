"use client";


import { useCallback, useId, useLayoutEffect, useRef, type ReactNode } from "react";
import { useTranslations } from "next-intl";

export default function Panel({
    title,
    onClose,
    children,
    footer,
    align = "top",
    side,
    accent,
    closeKey,
    size = "default",
    belowLog = false,
}: {
    title: string;
    onClose?: () => void;
    children: ReactNode;
    footer?: ReactNode;
    align?: "top" | "center";
    side?: "left" | "right";
    accent?: string;
    /**
     * 이 판을 닫는 키의 이름. 주면 **Esc 를 안 듣는다** — 한 화면 둘이서 판이 둘 떠 있을 때
     * Esc 하나가 둘 다 닫으면 안 된다. 그 키는 부르는 쪽이 듣는다.
     */
    closeKey?: string;
    size?: "default" | "wide";
    belowLog?: boolean;
}) {
    const t = useTranslations("gameUi");
    const fromBackdrop = useRef(false);
    const panelRef = useRef<HTMLDivElement>(null);
    const titleId = useId();

    useLayoutEffect(() => {
        const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        panelRef.current?.focus();
        return () => {
            if (previous?.isConnected) previous.focus();
        };
    }, []);

    const bindEscape = useCallback((backdrop: HTMLDivElement | null) => {
        if (!backdrop || !onClose || closeKey) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                e.preventDefault();
                e.stopPropagation();
                onClose();
            }
        };
        window.addEventListener("keydown", onKey, true);
        return () => window.removeEventListener("keydown", onKey, true);
    }, [onClose, closeKey]);

    const keepFocusInside = (e: React.KeyboardEvent<HTMLDivElement>) => {
        if (e.key !== "Tab" || side) return;
        const focusable = [...(panelRef.current?.querySelectorAll<HTMLElement>(
            'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
        ) ?? [])].filter((element) => element.getClientRects().length > 0);
        if (!focusable.length) {
            e.preventDefault();
            panelRef.current?.focus();
            return;
        }
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && (document.activeElement === first || document.activeElement === panelRef.current)) {
            e.preventDefault();
            last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first.focus();
        }
    };

    return (
        <div
            ref={bindEscape}
            className={`absolute ${belowLog ? "top-[5rem] bottom-0 md:top-0" : "inset-y-0"} ${side === "left" ? "left-0 w-1/2" : side === "right" ? "right-0 w-1/2" : "inset-x-0"} z-20 flex justify-center overflow-y-auto bg-[var(--rg-scrim)] p-3 ${
                align === "center" ? "items-center" : "items-start pt-6 sm:pt-10"
            }`}
            /* 바깥의 빈 곳을 눌러도 닫는다. 조건이 둘인 데에는 까닭이 있다.
             *
             *   · **누르기 시작한 자리도 빈 곳이어야 한다.** 판 안에서 글자를 끌다가
             *     바깥에서 손을 떼면 `click` 은 둘의 공통 조상인 이 바탕에서 터진다 —
             *     끌었다고 창이 닫히면 안 된다.
             *   · **누르는 순간이 아니라 뗄 때 닫는다.** 누르자마자 지우면 손을 뗄 때
             *     그 클릭이 **아래의 명령 단추로 새어 들어간다.**
             *
             * 닫을 길이 없는 판(끝난 판)은 `onClose` 가 없어서 여기도 안 닫힌다. */
            onPointerDown={(e) => {
                fromBackdrop.current = e.target === e.currentTarget;
            }}
            onClick={(e) => {
                if (onClose && fromBackdrop.current && e.target === e.currentTarget) onClose();
            }}
        >
            <div data-game-panel ref={panelRef} role="dialog" aria-modal={side ? undefined : true} aria-labelledby={titleId} tabIndex={-1} onKeyDown={keepFocusInside} style={accent ? { borderColor: accent } : undefined} className={`max-h-[calc(100%-1rem)] sm:max-h-[calc(100%-3rem)] w-full ${size === "wide" ? "max-w-3xl" : "max-w-[520px]"} overflow-auto border border-[var(--rg-line)] bg-[var(--rg-panel)] ${accent ? "border-2 border-t-[6px]" : ""} font-[family-name:var(--font-plex-mono)] text-[13px] text-[var(--rg-text)] shadow-[0_0_0_1px_var(--rg-shadow)]`}>
                <div className="sticky top-0 z-10 flex items-center justify-between gap-3 bg-[var(--rg-panel)] border-b border-[var(--rg-line-soft)] px-3 py-2 text-[var(--rg-strong)]">
                    <span className="font-bold" id={titleId} style={accent ? { color: accent, fontWeight: 700 } : undefined}>{title}</span>
                    {onClose && (
                        <button
                            type="button"
                            onClick={onClose}
                            className="min-h-10 rounded-[2px] border border-[var(--rg-line)] bg-[var(--rg-raised)] px-3 py-1 text-[12px] font-bold text-[var(--rg-label)] shadow-[0_1px_0_var(--rg-shadow)] transition-colors hover:border-[var(--rg-strong)] hover:bg-[var(--rg-hover)] hover:text-[var(--rg-strong)] active:translate-y-px focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--rg-strong)]"
                            aria-label={t("close")}
                        >
                            {t("closeKey", { key: closeKey ?? "Esc" })}
                        </button>
                    )}
                </div>
                <div className="px-3 py-3">{children}</div>
                {footer && <div className="border-t border-[var(--rg-line-soft)] px-3 py-2 text-[var(--rg-faint)]">{footer}</div>}
            </div>
        </div>
    );
}
