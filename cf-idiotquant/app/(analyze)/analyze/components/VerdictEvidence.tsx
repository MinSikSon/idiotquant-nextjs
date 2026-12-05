'use client';

import * as Popover from '@radix-ui/react-popover';
import { useLocale, useTranslations } from 'next-intl';
import { X } from 'lucide-react';
import { dartFilingUrl, type EvidenceRow } from '@/lib/research/verdictEvidence';
import styles from '../analyze.module.css';

const UNITS = {
  currentAssets: 'unitEok', totalLiabilities: 'unitEok', listedShares: 'unitShares',
  ncavPerShare: 'unitWon', price: 'unitWon', eps: 'unitWon', bps: 'unitWon',
} as const;

export function VerdictEvidence({ check, value, rows }: { check: string; value: string; rows: EvidenceRow[] }) {
  const t = useTranslations('analysis');
  const locale = useLocale();
  const filing = rows.find(row => row.filing)?.filing;
  const format = (row: EvidenceRow) => row.key === 'result' ? value
    : t(UNITS[row.key], { value: row.value.toLocaleString(locale, { maximumFractionDigits: 0 }) });

  return (
    <Popover.Root>
      <Popover.Trigger className={styles.evidenceTrigger} aria-label={t('evidenceOpen', { check, value })}>{value}</Popover.Trigger>
      <Popover.Portal>
        <Popover.Content side="bottom" align="start" sideOffset={8} collisionPadding={12} className={styles.evidence}
          aria-label={t('evidenceTitle', { check })}>
          <div className={styles.evidenceHead}>
            <strong>{t('evidenceTitle', { check })}</strong>
            <Popover.Close className={styles.evidenceClose} aria-label={t('evidenceClose')}><X size={16} aria-hidden="true" /></Popover.Close>
          </div>
          <dl className={styles.evidenceRows}>
            {rows.map(row => (
              <div key={row.key} data-total={row.total || undefined}>
                <dt>{row.op && <span aria-hidden="true">{row.op} </span>}{row.key === 'result' ? check : t(`evidence.${row.key}`)}</dt>
                <dd>{format(row)}</dd>
              </div>
            ))}
          </dl>
          {filing && (
            <p className={styles.evidenceSource}>
              {t('evidenceFiling', { date: filing.endDate, scope: t(filing.consolidated ? 'evidenceConsolidated' : 'evidenceSeparate') })}{' '}
              <a href={dartFilingUrl(filing.receipt)} target="_blank" rel="noreferrer">{t('evidenceOriginal')} ↗</a>
            </p>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
