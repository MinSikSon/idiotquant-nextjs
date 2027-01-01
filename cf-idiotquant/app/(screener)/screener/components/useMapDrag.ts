import { useRef, type PointerEvent } from 'react';
import type { Point } from '../land/grid';
import { PIXEL, held, type View } from '../land/view';

const TAP_SLOP = 6;

export function useMapDrag(view: View | null, move: (view: View) => void) {
    const pointers = useRef(new Map<number, Point>());
    const dragged = useRef(false);
    const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
        pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
        dragged.current = pointers.current.size > 1;
    };
    const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
        const previous = pointers.current.get(event.pointerId);
        if (!previous || !view) return;
        const next = { x: event.clientX, y: event.clientY };
        const other = [...pointers.current].find(([id]) => id !== event.pointerId)?.[1];
        if (other) {
            const stretch = Math.hypot(next.x - other.x, next.y - other.y) / Math.max(1, Math.hypot(previous.x - other.x, previous.y - other.y));
            move(held({ ...view, zoom: view.zoom * stretch }));
        } else {
            if (!dragged.current && Math.hypot(next.x - previous.x, next.y - previous.y) < TAP_SLOP) return;
            if (!dragged.current) event.currentTarget.setPointerCapture(event.pointerId);
            dragged.current = true;
            move(held({ ...view, x: view.x - (next.x - previous.x) / view.zoom / PIXEL, y: view.y - (next.y - previous.y) / view.zoom / PIXEL }));
        }
        pointers.current.set(event.pointerId, next);
    };
    const onPointerEnd = (event: PointerEvent<HTMLDivElement>) => {
        pointers.current.delete(event.pointerId);
        setTimeout(() => { if (!pointers.current.size) dragged.current = false; });
    };
    return { dragged, handlers: { onPointerDown, onPointerMove, onPointerUp: onPointerEnd, onPointerCancel: onPointerEnd } };
}
