'use client';

import type { ReactNode } from 'react';
import { woodImage } from '../land/images';
import { SheetHead } from './SheetHead';
import styles from './land.module.css';

const openModal = (dialog: HTMLDialogElement | null) => {
    if (!dialog || dialog.open) return;
    dialog.showModal();
    dialog.querySelector<HTMLElement>('h2[tabindex], [data-primary]')?.focus();
};

export const woodStyle = () => ({ backgroundImage: `url(${woodImage()})` });

export function WoodSheet({ label, closeLabel, onClose, children }: { label: string; closeLabel: string; onClose: () => void; children: ReactNode }) {
    return <dialog ref={openModal} aria-label={label} className={styles.sheet} onClose={onClose}
        onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
        <div className={styles.wood} style={woodStyle()}>
            <SheetHead className={styles.sheetHead} closeLabel={closeLabel} onClose={onClose}><h2 tabIndex={-1}>{label}</h2></SheetHead>
            <div className={styles.sheetBody}>{children}</div>
        </div>
    </dialog>;
}

export function WoodDialog({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
    return <dialog ref={openModal} aria-label={label} className={styles.found} onClose={onClose}>
        <div className={styles.wood} style={woodStyle()}>{children}</div>
    </dialog>;
}
