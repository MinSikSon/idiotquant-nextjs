"use client";


import { useTranslations } from "next-intl";
import Panel from "./Panel";

const CELLS: ({ dx: number; dy: number; label: string } | null)[] = [
    { dx: -1, dy: -1, label: "↖" },
    { dx: 0, dy: -1, label: "↑" },
    { dx: 1, dy: -1, label: "↗" },
    { dx: -1, dy: 0, label: "←" },
    null,
    { dx: 1, dy: 0, label: "→" },
    { dx: -1, dy: 1, label: "↙" },
    { dx: 0, dy: 1, label: "↓" },
    { dx: 1, dy: 1, label: "↘" },
];

export default function Aim({
    title,
    what,
    onPick,
    onCancel,
    side,
    accent,
    closeKey,
}: {
    title: string;
    what: string;
    onPick: (dx: number, dy: number) => void;
    onCancel: () => void;
    side?: "left" | "right";
    accent?: string;
    closeKey?: string;
}) {
    const t = useTranslations("gameUi");
    return (
        <Panel side={side} accent={accent} closeKey={closeKey} title={title} onClose={onCancel} footer={t("aimFooter")}>
            <p className="mb-3 text-[var(--rg-muted)]">{what}</p>
            <div className="mx-auto grid w-[168px] grid-cols-3 gap-1">
                {CELLS.map((c, i) =>
                    c ? (
                        <button
                            key={i}
                            type="button"
                            onClick={() => onPick(c.dx, c.dy)}
                            className="h-12 rounded-[3px] border border-[var(--rg-line)] bg-[var(--rg-hover)] text-[var(--rg-strong)] active:translate-y-px active:bg-[var(--rg-press)]"
                        >
                            {c.label}
                        </button>
                    ) : (
                        <div key={i} aria-hidden className="h-12" />
                    ),
                )}
            </div>
        </Panel>
    );
}
