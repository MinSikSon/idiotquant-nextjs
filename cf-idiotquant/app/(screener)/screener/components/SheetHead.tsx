'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { X } from 'lucide-react';
import styles from './sheetHead.module.css';

const INTENT_PX = 4;
const CLOSE_PX = 120;
const CLOSE_RATIO = 0.35;
const FLICK_PX = 24;
const FLICK_SPEED = 0.5;
const FLICK_REST_MS = 80;
const SLIDE_MS = 200;

type Intent = 'undecided' | 'drag' | 'scroll' | 'block';
type Drag = { intent: Intent; startX: number; startY: number; lastY: number; lastAt: number; speed: number; offset: number };

function canScroll(target: Element, sheet: Element, down: boolean) {
    for (let element: Element | null = target; element && sheet.contains(element); element = element.parentElement) {
        const room = down ? element.scrollTop : element.scrollHeight - element.clientHeight - element.scrollTop;
        if (room >= 1 && /auto|scroll/.test(getComputedStyle(element).overflowY)) return true;
    }
    return false;
}

function dragIntent(target: Element, head: Element, sheet: Element, x: number, y: number): Intent {
    if (Math.max(Math.abs(x), Math.abs(y)) < INTENT_PX) return 'undecided';
    if (head.contains(target)) return 'drag';
    if (Math.abs(x) > Math.abs(y) || canScroll(target, sheet, y > 0)) return 'scroll';
    return y > 0 ? 'drag' : 'block';
}

export function SheetHead({ className, closeLabel, onClose, canClose, below, children }: {
    className?: string;
    closeLabel: string;
    onClose: () => void;
    canClose?: () => boolean;
    below?: ReactNode;
    children?: ReactNode;
}) {
    const head = useRef<HTMLElement>(null);
    const drag = useRef<Drag | null>(null);

    const place = (offset: number) => {
        const sheet = head.current!.parentElement!;
        sheet.style.transform = offset ? `translateY(${offset}px)` : '';
        sheet.parentElement!.style.setProperty('--sheet-open', String(1 - offset / sheet.offsetHeight));
    };
    const slide = (requested: boolean) => {
        const closing = requested && (canClose?.() ?? true);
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

    useEffect(() => {
        const header = head.current!;
        const sheet = header.parentElement!;
        const start = (event: TouchEvent) => {
            if (event.touches.length > 1 || !window.matchMedia('(max-width: 767px)').matches) return;
            if ((event.target as Element).matches('input[type="range"]')) return;
            const { clientX, clientY } = event.touches[0];
            drag.current = { intent: 'undecided', startX: clientX, startY: clientY, lastY: clientY, lastAt: event.timeStamp, speed: 0, offset: 0 };
        };
        const move = (event: TouchEvent) => {
            const current = drag.current;
            if (!current) return;
            const { clientX, clientY } = event.touches[0];
            const distance = clientY - current.startY;
            if (current.intent === 'undecided') current.intent = dragIntent(event.target as Element, header, sheet, clientX - current.startX, distance);
            if (current.intent === 'undecided' || current.intent === 'scroll') return;
            if (event.cancelable) event.preventDefault();
            if (current.intent === 'block') return;
            const elapsed = event.timeStamp - current.lastAt;
            if (elapsed > 0) current.speed = (clientY - current.lastY) / elapsed;
            current.lastY = clientY;
            current.lastAt = event.timeStamp;
            current.offset = Math.max(0, distance);
            place(current.offset);
            header.toggleAttribute('data-ready', current.offset > closeDistance());
        };
        const end = (event: TouchEvent) => {
            const current = drag.current;
            drag.current = null;
            if (current?.intent !== 'drag') return;
            header.removeAttribute('data-ready');
            const flicked = current.speed > FLICK_SPEED && current.offset > FLICK_PX && event.timeStamp - current.lastAt < FLICK_REST_MS;
            slide(event.type === 'touchend' && (current.offset > closeDistance() || flicked));
        };
        sheet.addEventListener('touchstart', start, { passive: true });
        sheet.addEventListener('touchmove', move, { passive: false });
        sheet.addEventListener('touchend', end);
        sheet.addEventListener('touchcancel', end);
        return () => {
            sheet.removeEventListener('touchstart', start);
            sheet.removeEventListener('touchmove', move);
            sheet.removeEventListener('touchend', end);
            sheet.removeEventListener('touchcancel', end);
        };
    });

    return <header ref={head} className={styles.head}>
        <button type="button" aria-label={closeLabel} className={styles.grip} onClick={() => slide(true)} />
        {children && <div className={className}>
            {children}
            <button type="button" aria-label={closeLabel} className={styles.close} onClick={onClose}><X size={20} aria-hidden="true" /></button>
        </div>}
        {below}
    </header>;
}
