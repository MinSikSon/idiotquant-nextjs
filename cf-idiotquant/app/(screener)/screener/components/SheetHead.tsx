'use client';

import { useRef, type PointerEvent, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { X } from 'lucide-react';
import styles from './sheetHead.module.css';

const DRAG_START_PX = 6;
const CLOSE_PX = 120;
const CLOSE_RATIO = 0.35;
const FLICK_PX = 24;
const FLICK_SPEED = 0.5;
const FLICK_REST_MS = 80;
const SLIDE_MS = 200;

type Drag = { startY: number; lastY: number; lastAt: number; speed: number; offset: number };

export function SheetHead({ className, closeLabel, onClose, below, children }: {
    className?: string;
    closeLabel: string;
    onClose: () => void;
    below?: ReactNode;
    children: ReactNode;
}) {
    const head = useRef<HTMLElement>(null);
    const drag = useRef<Drag | null>(null);
    const dragged = useRef(false);

    const place = (offset: number) => {
        const sheet = head.current!.parentElement!;
        sheet.style.transform = offset ? `translateY(${offset}px)` : '';
        sheet.parentElement!.style.setProperty('--sheet-open', String(1 - offset / sheet.offsetHeight));
    };
    const slide = (closing: boolean) => {
        const sheet = head.current!.parentElement!;
        const container = sheet.parentElement!;
        container.style.setProperty('--sheet-open', closing ? '0' : '1');
        const motion = sheet.animate(
            [{ transform: sheet.style.transform || 'none' }, { transform: closing ? 'translateY(100%)' : 'none' }],
            { duration: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : SLIDE_MS, easing: 'ease-out', fill: 'forwards' },
        );
        motion.onfinish = () => {
            if (closing) flushSync(onClose);
            sheet.style.transform = '';
            container.style.removeProperty('--sheet-open');
            motion.cancel();
        };
    };
    const closeDistance = () => Math.min(CLOSE_PX, head.current!.parentElement!.offsetHeight * CLOSE_RATIO);

    const start = (event: PointerEvent) => {
        dragged.current = false;
        if (!event.isPrimary || event.button || !window.matchMedia('(max-width: 767px)').matches) return;
        drag.current = { startY: event.clientY, lastY: event.clientY, lastAt: event.timeStamp, speed: 0, offset: 0 };
    };
    const move = (event: PointerEvent) => {
        const current = drag.current;
        if (!current) return;
        const distance = event.clientY - current.startY;
        if (!dragged.current) {
            if (Math.abs(distance) < DRAG_START_PX) return;
            dragged.current = true;
            head.current!.setPointerCapture(event.pointerId);
        }
        const elapsed = event.timeStamp - current.lastAt;
        if (elapsed > 0) current.speed = (event.clientY - current.lastY) / elapsed;
        current.lastY = event.clientY;
        current.lastAt = event.timeStamp;
        current.offset = Math.max(0, distance);
        place(current.offset);
        head.current!.toggleAttribute('data-ready', current.offset > closeDistance());
    };
    const end = (event: PointerEvent) => {
        const current = drag.current;
        drag.current = null;
        if (!current || !dragged.current) return;
        head.current!.removeAttribute('data-ready');
        const flicked = current.speed > FLICK_SPEED && current.offset > FLICK_PX && event.timeStamp - current.lastAt < FLICK_REST_MS;
        slide(event.type === 'pointerup' && (current.offset > closeDistance() || flicked));
    };

    return <header ref={head} className={styles.head} onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end}>
        <button type="button" aria-label={closeLabel} className={styles.grip} onClick={() => { if (!dragged.current) slide(true); }} />
        <div className={className}>
            {children}
            <button type="button" aria-label={closeLabel} className={styles.close} onClick={onClose}><X size={20} aria-hidden="true" /></button>
        </div>
        {below}
    </header>;
}
