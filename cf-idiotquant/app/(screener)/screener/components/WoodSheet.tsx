'use client';

import type { ReactNode } from 'react';
import { ChevronLeft } from 'lucide-react';
import { SheetHead } from './SheetHead';
import styles from './land.module.css';

const openModal = (dialog: HTMLDialogElement | null) => {
    if (!dialog || dialog.open) return;
    dialog.showModal();
    dialog.querySelector<HTMLElement>('h2[tabindex], [data-primary]')?.focus();
};

export function WoodSheet({ label, closeLabel, onClose, back, footer, children }: { label: string; closeLabel: string; onClose: () => void; back?: { label: string; onClick: () => void }; footer?: ReactNode; children: ReactNode }) {
    return <dialog ref={openModal} aria-label={label} className={styles.sheet} onClose={onClose}
        onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
        <div className={styles.wood}>
            <SheetHead className={styles.sheetHead} closeLabel={closeLabel} onClose={onClose}>
                {back && <button type="button" className={styles.headBack} aria-label={back.label} onClick={back.onClick}><ChevronLeft size={24} aria-hidden="true" /></button>}
                <h2 tabIndex={-1}>{label}</h2>
            </SheetHead>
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
