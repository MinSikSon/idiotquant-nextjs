'use client';

import { useId, useLayoutEffect, useRef, type FormEvent, type ReactNode } from 'react';
import { SheetHead } from './SheetHead';
import styles from './toolSheet.module.css';

const GAP = 18;
const EDGE = 12;
const TAIL_INSET = 22;
const FRAME = 6;

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));

function placeBeside(dialog: HTMLDialogElement, anchor: Element | null) {
    if (!anchor || window.matchMedia('(max-width: 767px)').matches) {
        dialog.removeAttribute('data-side');
        dialog.style.cssText = '';
        return;
    }
    const box = anchor.getBoundingClientRect(), width = dialog.offsetWidth, height = dialog.firstElementChild!.scrollHeight + FRAME;
    const middle = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    const beside = box.right + GAP + width <= window.innerWidth - EDGE;
    const below = window.innerHeight - box.bottom - GAP - EDGE, above = box.top - GAP - EDGE;
    const up = below < height && above > below;
    const room = beside ? window.innerHeight - EDGE * 2 : up ? above : below;
    const shown = Math.min(height, room);
    const left = beside ? box.right + GAP : clamp(middle.x - width / 2, EDGE, window.innerWidth - EDGE - width);
    const top = beside ? clamp(box.top, EDGE, window.innerHeight - EDGE - shown) : up ? box.top - GAP - shown : box.bottom + GAP;
    dialog.dataset.side = beside ? 'right' : up ? 'above' : 'below';
    dialog.style.left = `${left}px`;
    dialog.style.top = `${top}px`;
    dialog.style.setProperty('--room', `${room}px`);
    dialog.style.setProperty('--tail', `${beside ? clamp(middle.y - top, TAIL_INSET, shown - TAIL_INSET) : clamp(middle.x - left, TAIL_INSET, width - TAIL_INSET)}px`);
}

export function ToolSheet({ title, closeLabel, anchor, onClose, onSubmit, children }: {
    title: string;
    closeLabel: string;
    anchor: string;
    onClose: () => void;
    onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
    children: ReactNode;
}) {
    const dialog = useRef<HTMLDialogElement>(null);
    const titleId = useId();
    useLayoutEffect(() => {
        const element = dialog.current!;
        const opener = () => document.querySelector<HTMLElement>(anchor);
        if (!element.open) element.showModal();
        element.querySelector<HTMLElement>('h2')!.focus({ preventScroll: true });
        let frame = 0;
        const follow = () => {
            placeBeside(element, opener());
            frame = requestAnimationFrame(follow);
        };
        follow();
        return () => {
            cancelAnimationFrame(frame);
            opener()?.focus({ preventScroll: true });
        };
    }, [anchor]);
    const Panel = onSubmit ? 'form' : 'div';
    return <dialog ref={dialog} aria-labelledby={titleId} className={styles.sheet} onClose={onClose}
        onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
        <Panel className={styles.panel} onSubmit={onSubmit as undefined}>
            <SheetHead className={styles.head} closeLabel={closeLabel} onClose={onClose}><h2 id={titleId} tabIndex={-1}>{title}</h2></SheetHead>
            <div className={styles.body}>{children}</div>
        </Panel>
    </dialog>;
}
