"use client";

import { useCallback, useRef, useState, type PointerEvent, type ReactNode } from "react";
import * as Popover from "@radix-ui/react-popover";
import { Info, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { CONTROL_FOCUS_CLS } from "@/lib/ui-controls";

type Point = readonly [number, number];
const cross = (a: Point, b: Point, p: Point) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
/** `p` 가 `from` 과 상자를 함께 감싸는 볼록 껍질 안에 있는가 — 단추를 떠난 자리에서 설명 쪽으로 가는 중인가. */
function headingTo(from: Point, box: DOMRect, p: Point) {
    const corners: Point[] = [[box.left, box.top], [box.right, box.top], [box.right, box.bottom], [box.left, box.bottom]];
    return corners.some((a, i) => {
        const d = [cross(from, a, p), cross(a, corners[(i + 1) % 4], p), cross(corners[(i + 1) % 4], from, p)];
        return d.every(v => v >= 0) || d.every(v => v <= 0);
    });
}

/** 마우스로 읽거나 클릭으로 고정하는 설명. Portal로 카드 경계 밖에서도 표시한다. */
export function DetailHelp({ label, children }: { label: string; children: ReactNode }) {
    const t = useTranslations("balance");
    const [open, setOpen] = useState(false);
    const pinned = useRef(false);
    const trigger = useRef<HTMLButtonElement>(null);
    const content = useRef<HTMLDivElement | null>(null);
    const leftAt = useRef<Point | null>(null);
    const inside = useCallback((target: EventTarget | null) => target instanceof Node && Boolean(trigger.current?.contains(target) || content.current?.contains(target)), []);
    const closeOnLeave = (event: PointerEvent) => {
        if (!pinned.current && !inside(event.relatedTarget)) setOpen(false);
    };
    // 단추를 떠나도 설명 쪽으로 가는 동안은 열어 둔다. 비스듬히 가면 둘 사이 빈 곳을 지나기 때문이다.
    const leaveTrigger = (event: PointerEvent) => {
        if (!pinned.current && !inside(event.relatedTarget)) leftAt.current = [event.clientX, event.clientY];
    };
    const attachContent = useCallback((element: HTMLDivElement | null) => {
        if (!element) return;
        content.current = element;
        const move = (event: globalThis.PointerEvent) => {
            const from = leftAt.current;
            if (!from) return;
            if (inside(event.target)) leftAt.current = null;
            else if (!headingTo(from, element.getBoundingClientRect(), [event.clientX, event.clientY])) {
                leftAt.current = null;
                setOpen(false);
            }
        };
        document.addEventListener("pointermove", move);
        return () => {
            document.removeEventListener("pointermove", move);
            content.current = null;
        };
    }, [inside]);
    return <Popover.Root open={open} onOpenChange={value => { setOpen(value); if (!value) pinned.current = false; }}>
        <Popover.Trigger asChild>
            <button ref={trigger} type="button" aria-label={t("helpFor", { label })} onPointerEnter={event => { if (event.pointerType === "mouse") setOpen(true); }} onPointerLeave={leaveTrigger} onClick={event => { event.preventDefault(); leftAt.current = null; pinned.current = !pinned.current; setOpen(pinned.current); }} className={cn("inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 hover:text-neutral-900 dark:hover:text-neutral-100 dark:hover:bg-surface-dark-muted", CONTROL_FOCUS_CLS)}>
                <Info size={14} aria-hidden="true" />
            </button>
        </Popover.Trigger>
        <Popover.Portal>
            <Popover.Content aria-label={t("helpFor", { label })} sideOffset={6} collisionPadding={12} ref={attachContent} onOpenAutoFocus={event => event.preventDefault()} onPointerLeave={closeOnLeave} className="z-[100] w-80 max-w-[calc(100vw-24px)] rounded-2xl border border-neutral-200 bg-surface-card p-4 text-xs leading-relaxed text-neutral-600 shadow-none dark:border-border-subtle-dark dark:bg-surface-dark-card dark:text-neutral-300">
                <div className="mb-2 flex items-center justify-between gap-3"><span className="font-bold text-neutral-900 dark:text-neutral-100">{label}</span><Popover.Close aria-label={t("closeHelp")} className={cn("-m-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg hover:bg-neutral-100 dark:hover:bg-surface-dark-muted", CONTROL_FOCUS_CLS)}><X size={15} /></Popover.Close></div>
                {children}
            </Popover.Content>
        </Popover.Portal>
    </Popover.Root>;
}
