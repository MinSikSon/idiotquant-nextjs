"use client";

import { useCallback, useRef, useState } from "react";

/**
 * 내역 줄을 끌어 옮기기.
 *
 * 줄 전체가 이미 "누르면 수정" 이라, 끌기와 탭이 같은 손짓을 나눠 쓴다.
 * 그래서 꾹 눌러야(LONG_PRESS_MS) 들리고, 그 전에 손가락이 움직이면 스크롤로 본다.
 * 라이브러리를 들이지 않은 이유도 같다 — 이 규칙이 이 화면에만 있는 규칙이라서다.
 */

const LONG_PRESS_MS = 320;
const CANCEL_SLOP_PX = 8;
const EDGE_PX = 90;
const EDGE_SPEED_PX = 14;

export interface DropTarget {
    date: string;
    index: number;
}

interface Day {
    date: string;
    items: { id: number }[];
}

interface Options {
    days: Day[];
    /** 놓았을 때 — 도착한 날과 그 날의 새 순서. 같은 자리면 부르지 않는다. */
    onDrop: (date: string, ids: number[]) => void;
}

export function useEntryDrag({ days, onDrop }: Options) {
    const [dragId, setDragId] = useState<number | null>(null);
    const [dropTarget, setDropTarget] = useState<DropTarget | null>(null);

    const daysRef = useRef(days);
    daysRef.current = days;
    const onDropRef = useRef(onDrop);
    onDropRef.current = onDrop;

    const dragIdRef = useRef<number | null>(null);
    const targetRef = useRef<DropTarget | null>(null);
    const pressRef = useRef<{ id: number; x: number; y: number; raf: number } | null>(null);
    const pointerYRef = useRef(0);
    const releaseDrag = useRef<(() => void) | null>(null);
    const draggedRef = useRef(false);

    const clearPress = useCallback(() => {
        if (pressRef.current) cancelAnimationFrame(pressRef.current.raf);
        pressRef.current = null;
    }, []);

    const releaseGesture = useCallback(() => {
        clearPress();
        releaseDrag.current?.();
        releaseDrag.current = null;
    }, [clearPress]);

    const stop = useCallback(() => {
        releaseGesture();
        dragIdRef.current = null;
        targetRef.current = null;
        setDragId(null);
        setDropTarget(null);
    }, [releaseGesture]);

    const bindDragSurface = useCallback((surface: HTMLDivElement | null) => {
        if (surface) return stop;
    }, [stop]);

    const hitTest = (x: number, y: number): DropTarget | null => {
        const el = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-drop]");
        if (!el) return null;

        const date = el.dataset.date;
        if (!date) return null;

        if (el.dataset.drop === "day") return { date, index: 0 };

        const items = daysRef.current.find(d => d.date === date)?.items ?? [];
        const at = items.findIndex(i => i.id === Number(el.dataset.entryId));
        if (at === -1) return { date, index: items.length };

        const box = el.getBoundingClientRect();
        return { date, index: y < box.top + box.height / 2 ? at : at + 1 };
    };

    function startDrag() {
        // 이 시점엔 스크롤이 시작되지 않았다(움직였으면 들리지도 않았다).
        // touch-action 은 손짓이 시작된 뒤에 바꿔봐야 늦어서, 여기서 직접 막는다.
        const block = (e: TouchEvent) => e.preventDefault();
        document.addEventListener("touchmove", block, { passive: false });

        const onMove = (e: PointerEvent) => {
            pointerYRef.current = e.clientY;
            const next = hitTest(e.clientX, e.clientY);
            targetRef.current = next;
            setDropTarget(next);
        };

        const onUp = () => {
            const id = dragIdRef.current;
            const target = targetRef.current;
            if (id !== null && target) {
                const base = daysRef.current.find(d => d.date === target.date)?.items.map(i => i.id) ?? [];
                const from = base.indexOf(id);
                const insertAt = from !== -1 && from < target.index ? target.index - 1 : target.index;

                const ids = base.filter(x => x !== id);
                ids.splice(insertAt, 0, id);

                const sameDay = from !== -1;
                const moved = !sameDay || from !== insertAt;
                if (moved) onDropRef.current(target.date, ids);
            }
            stop();
        };

        const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") stop(); };

        window.addEventListener("pointermove", onMove);
        window.addEventListener("pointerup", onUp);
        window.addEventListener("pointercancel", stop);
        window.addEventListener("keydown", onKey);

        let frame = requestAnimationFrame(function tick() {
            const y = pointerYRef.current;
            const dy = y < EDGE_PX ? -EDGE_SPEED_PX : y > window.innerHeight - EDGE_PX ? EDGE_SPEED_PX : 0;
            if (dy) window.scrollBy(0, dy);
            frame = requestAnimationFrame(tick);
        });

        releaseDrag.current = () => {
            document.removeEventListener("touchmove", block);
            window.removeEventListener("pointermove", onMove);
            window.removeEventListener("pointerup", onUp);
            window.removeEventListener("pointercancel", stop);
            window.removeEventListener("keydown", onKey);
            cancelAnimationFrame(frame);
        };
    }

    const rowProps = (id: number, date: string) => ({
        "data-drop": "entry",
        "data-entry-id": id,
        "data-date": date,
        draggable: false,
        onPointerDown: (e: React.PointerEvent) => {
            if (e.button !== 0 || dragIdRef.current !== null) return;
            // 지난 손짓이 click 없이 끝났을 수 있다. 여기서 털지 않으면 그 찌꺼기가
            // 다음 탭 하나를 조용히 삼킨다.
            draggedRef.current = false;
            pointerYRef.current = e.clientY;
            clearPress();
            const start = performance.now();
            const press = { id, x: e.clientX, y: e.clientY, raf: 0 };
            press.raf = requestAnimationFrame(function wait(now) {
                if (now - start < LONG_PRESS_MS) {
                    press.raf = requestAnimationFrame(wait);
                    return;
                }
                pressRef.current = null;
                draggedRef.current = true;
                dragIdRef.current = id;
                setDragId(id);
                startDrag();
                navigator.vibrate?.(15);
            });
            pressRef.current = press;
        },
        onPointerMove: (e: React.PointerEvent) => {
            const press = pressRef.current;
            if (!press) return;
            if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > CANCEL_SLOP_PX) clearPress();
        },
        onPointerUp: clearPress,
        onPointerCancel: clearPress,
        onContextMenu: (e: React.MouseEvent) => { if (dragIdRef.current !== null) e.preventDefault(); },
    });

    const consumeDragClick = () => {
        if (!draggedRef.current) return false;
        draggedRef.current = false;
        return true;
    };

    const dayProps = (date: string) => ({ "data-drop": "day", "data-date": date });

    return { dragId, dropTarget, rowProps, dayProps, consumeDragClick, bindDragSurface };
}
