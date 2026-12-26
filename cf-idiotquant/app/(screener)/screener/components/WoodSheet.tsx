'use client';

import type { ReactNode } from 'react';
import { SheetHead } from './SheetHead';
import styles from './land.module.css';

const openModal = (dialog: HTMLDialogElement | null) => {
    if (!dialog || dialog.open) return;
    dialog.showModal();
    dialog.querySelector<HTMLElement>('h2[tabindex], [data-primary]')?.focus();
};

export const showDetail = (detail: HTMLElement | null) => detail?.scrollIntoView({ block: 'nearest' });
export const showFromRow = (detail: HTMLElement | null) => detail?.previousElementSibling?.scrollIntoView({ block: 'start' });

export function WoodSheet({ label, closeLabel, onClose, tabs, footer, tall, tabsBeside, beside, children }: { label: string; closeLabel: string; onClose: () => void; tall?: boolean; beside?: boolean; tabsBeside?: boolean | 'always'; tabs?: ReactNode; footer?: ReactNode; children: ReactNode }) {
    return <dialog ref={openModal} aria-label={label} className={styles.sheet} data-tall={tall || undefined} data-beside={beside || undefined} data-tabs-beside={tabsBeside || undefined} onClose={onClose}
        onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
        <div className={styles.wood}>
            <SheetHead className={styles.sheetHead} closeLabel={closeLabel} onClose={onClose}><h2 tabIndex={-1}>{label}</h2></SheetHead>
            {tabs}
            <div className={styles.sheetBody}>{children}</div>
            {footer && <div className={styles.sheetFooter}>{footer}</div>}
        </div>
    </dialog>;
}

export function WoodDialog({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
    return <dialog ref={openModal} aria-label={label} className={styles.found} onClose={onClose}>
        <div className={styles.wood}>{children}</div>
    </dialog>;
}
