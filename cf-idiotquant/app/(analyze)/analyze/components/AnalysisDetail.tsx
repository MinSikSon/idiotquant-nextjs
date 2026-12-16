'use client';

import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { DetailPortalContainer } from '@/components/detail-popover-portal';
import { CHAPTERS, type Pane } from './ChapterWidgets';
import styles from '../analyze.module.css';

const PANES = ['cover', 'build', ...CHAPTERS] as const;
type Content = { summary: ReactNode; details: ReactNode };

export function AnalysisDetail({ pane, stock, panes, onOpen, onClose }: {
  pane: Pane | null;
  stock: string;
  panes: Record<Pane, Content>;
  onOpen: (pane: Pane) => void;
  onClose: () => void;
}) {
  const t = useTranslations('analysis');
  const [dialog, setDialog] = useState<HTMLDialogElement | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const active = pane !== null;
  const label = (item: Pane) => t(item === 'cover' ? 'conclusion.eyebrow' : item === 'build' ? 'buildGap.title' : item);

  useLayoutEffect(() => {
    const element = dialog;
    if (!active || !element) return;
    element.showModal();
    return () => element.close();
  }, [active, dialog]);

  useLayoutEffect(() => {
    if (!pane || !dialog) return;
    dialog.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, [dialog, pane]);

  const index = pane ? PANES.indexOf(pane) : 0;
  const previous = PANES[(index + PANES.length - 1) % PANES.length];
  const next = PANES[(index + 1) % PANES.length];
  const touchStart = useRef<number | null>(null);

  return (
    <dialog ref={setDialog} className={styles.a1Dialog} aria-labelledby="analysis-detail-title"
      onCancel={event => { event.preventDefault(); onClose(); }}
      onClick={event => {
        if (event.target !== event.currentTarget) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) onClose();
      }}
      onKeyDown={event => {
        if (event.target !== heading.current && !(event.target instanceof HTMLElement && event.target.closest('footer'))) return;
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        event.preventDefault();
        onOpen(event.key === 'ArrowLeft' ? previous : next);
      }}>
      <header className={styles.a1DialogHeader}
        onTouchStart={event => { touchStart.current = event.touches[0].clientY; }}
        onTouchCancel={() => { touchStart.current = null; }}
        onTouchEnd={event => {
          if (touchStart.current !== null && event.changedTouches[0].clientY - touchStart.current > 75) onClose();
          touchStart.current = null;
        }}>
        <h2 ref={heading} tabIndex={-1} id="analysis-detail-title">{pane && <span>{label(pane)}</span>}</h2>
        <small>{stock}</small>
        <button type="button" className={styles.a1Close} aria-label={t('closeChapter')} onClick={onClose}><X size={20} /></button>
      </header>
      <DetailPortalContainer.Provider value={dialog}>
        {PANES.map(item => (
          <div key={item} hidden={item !== pane} className={styles.a1Detail}>
            {panes[item].summary && <div className={styles.a1Lead}>{panes[item].summary}</div>}
            <div className={styles.a1Evidence}>{panes[item].details}</div>
          </div>
        ))}
      </DetailPortalContainer.Provider>
      <footer className={styles.a1DialogFooter}>
        <button type="button" className="service-button-quiet" onClick={() => onOpen(previous)}><ArrowLeft size={16} />{label(previous)}</button>
        <span aria-hidden="true">{index + 1} / {PANES.length}</span>
        <button type="button" className="service-button bg-brand" onClick={() => onOpen(next)}>{label(next)}<ArrowRight size={16} /></button>
      </footer>
    </dialog>
  );
}
