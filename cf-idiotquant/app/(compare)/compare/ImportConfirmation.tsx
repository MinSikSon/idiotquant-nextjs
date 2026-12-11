'use client';

import { useCallback, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { PAGE_ACTION_CLS, PAGE_PRIMARY_ACTION_CLS } from '@/components/pageHeader';
import styles from './ImportConfirmation.module.css';

export default function ImportConfirmation({ limit, onDecision }: {
  limit: number; onDecision: (replace: boolean) => void;
}) {
  const t = useTranslations('compare.replace');
  const dialog = useRef<HTMLDialogElement | null>(null);
  const decided = useRef(false);
  const [seconds, setSeconds] = useState(5);
  function decide(replace: boolean) {
    if (decided.current) return;
    decided.current = true;
    onDecision(replace);
  }
  const attachDialog = useCallback((element: HTMLDialogElement | null) => {
    if (!element) dialog.current?.close();
    dialog.current = element;
    if (element && !element.open) element.showModal();
  }, []);

  return <dialog ref={attachDialog} aria-labelledby="import-confirm-title" aria-describedby="import-confirm-description"
    onCancel={event => { event.preventDefault(); decide(false); }}
    onClick={event => { if (event.target === dialog.current) decide(false); }}
    className="fixed inset-0 m-auto w-[calc(100%_-_32px)] max-w-md rounded-2xl border border-neutral-200 bg-surface-canvas p-5 text-neutral-900 shadow-xl backdrop:bg-black/50 dark:border-neutral-700 dark:bg-surface-dark-card dark:text-neutral-100">
    <h2 id="import-confirm-title" className="text-base font-semibold">{t('title')}</h2>
    <p id="import-confirm-description" className="mt-2 text-sm leading-6 text-neutral-600 dark:text-neutral-300">
      {t('description', { limit })}
    </p>
    <div className="mt-4">
      {/* 1초짜리 수명이 다섯 번 돈다 — 한 바퀴마다 1초를 빼고, 다 돌면 교체한다. */}
      <p
        className="expire mb-2 text-xs text-neutral-500 dark:text-neutral-400"
        style={{ '--expire-ms': '1000ms', animationIterationCount: 5 } as React.CSSProperties}
        onAnimationIteration={() => setSeconds(value => value - 1)}
        onAnimationEnd={() => { setSeconds(0); decide(true); }}
      >{t('countdown', { seconds })}</p>
      <div role="progressbar" aria-label={t('progress')} aria-valuemin={0} aria-valuemax={5} aria-valuenow={seconds} aria-valuetext={t('remaining', { seconds })}
        className="h-1 overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-700">
        <div className={`${styles.countdown} h-full rounded-full bg-brand dark:bg-[#a15669]`} />
      </div>
    </div>
    <div className="mt-5 flex justify-end gap-2">
      <button type="button" autoFocus onClick={() => decide(false)} className={PAGE_ACTION_CLS}>{t('keep')}</button>
      <button type="button" onClick={() => decide(true)} className={PAGE_PRIMARY_ACTION_CLS}>{t('now')}</button>
    </div>
  </dialog>;
}
