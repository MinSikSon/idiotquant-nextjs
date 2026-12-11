'use client';

import * as Popover from '@radix-ui/react-popover';
import { HelpCircle, X } from 'lucide-react';
import { useTranslations } from 'next-intl';

// 구간 문구는 analysis.gradeHelp.range.<등급>
const GRADES = ['SSS', 'SS', 'S', 'A', 'B', 'F'] as const;

export function GradeHelp({ grade, upside }: { grade: string; upside: number }) {
  const t = useTranslations('analysis.gradeHelp');
  const knownGrade = GRADES.some(label => label === grade);

  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button
          type="button"
          aria-label={t('triggerAria', { grade })}
          className="inline-flex min-h-11 items-center gap-1 rounded border border-neutral-200 px-1.5 py-0.5 font-medium text-neutral-600 hover:bg-neutral-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 dark:border-surface-dark-border dark:text-neutral-300 dark:hover:bg-surface-dark-muted"
        >
          {t('trigger', { grade: knownGrade ? grade : t('unrated') })}
          <HelpCircle size={12} aria-hidden="true" />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          aria-label={t('title')}
          align="start"
          sideOffset={8}
          collisionPadding={12}
          className="z-[100] w-80 max-w-[calc(100vw-24px)] max-h-[min(32rem,80dvh)] overflow-y-auto rounded-xl border border-neutral-200 bg-surface-card p-4 text-[13px] leading-relaxed text-neutral-600 shadow-xl dark:border-border-subtle-dark dark:bg-surface-dark-card dark:text-neutral-300"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-semibold text-neutral-900 dark:text-white">{t('title')}</h3>
            <Popover.Close aria-label={t('close')} className="inline-flex h-[44px] w-[44px] items-center justify-center rounded hover:bg-neutral-100 dark:hover:bg-surface-dark-muted">
              <X size={14} aria-hidden="true" />
            </Popover.Close>
          </div>
          <p className="mt-2">{t('intro')}</p>
          <p className="mt-2 rounded-lg bg-neutral-50 p-2 dark:bg-surface-dark-muted">
            {t('formulaPerShare')}<br />
            {t('formulaUpside')}
          </p>
          <p className="mt-2">
            {knownGrade && Number.isFinite(upside)
              ? t('yours', { upside: `${upside >= 0 ? '+' : ''}${upside.toFixed(2)}`, grade })
              : t('noData')}
          </p>
          <table className="mt-3 w-full text-left">
            <caption className="sr-only">{t('caption')}</caption>
            <thead><tr><th scope="col" className="pb-1">{t('colGrade')}</th><th scope="col" className="pb-1">{t('colUpside')}</th></tr></thead>
            <tbody>
              {GRADES.map(label => (
                <tr key={label} aria-current={label === grade ? 'true' : undefined} className={label === grade ? 'bg-neutral-100 font-semibold text-neutral-900 dark:bg-surface-dark-muted dark:text-white' : ''}>
                  <th scope="row" className="px-2 py-1 font-mono">{label}</th>
                  <td className="px-2 py-1">{t(`range.${label}`)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-neutral-500 dark:text-neutral-400">{t('footnote')}</p>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
