'use client';

import { DetailPopoverPortal } from '@/components/detail-popover-portal';
import * as Popover from '@radix-ui/react-popover';
import { useLocale, useTranslations } from 'next-intl';
import { X } from 'lucide-react';
import type { EvidenceRow } from '@/lib/research/verdictEvidence';
import styles from '../analyze.module.css';

const UNITS = { eok: 'unitEok', won: 'unitWon', usd: 'unitUsd', shares: 'unitShares' } as const;

export function VerdictEvidence({ check, value, rows }: { check: string; value: string; rows: EvidenceRow[] }) {
  const t = useTranslations('analysis');
  const locale = useLocale();
  const filing = rows.find(row => row.filing)?.filing;
  const format = (row: EvidenceRow) => row.key === 'result' || !row.unit ? value
    : (row.value < 0 ? '−' : '') + t(UNITS[row.unit], { value: Math.abs(row.value).toLocaleString(locale, { maximumFractionDigits: row.unit === 'usd' && Math.abs(row.value) < 1000 ? 2 : 0 }) });

  return (
    <Popover.Root>
      <Popover.Trigger className={styles.evidenceTrigger} aria-label={t('evidenceOpen', { check, value })}>{value}</Popover.Trigger>
      <DetailPopoverPortal>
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
              {filing.source === 'opendart'
                ? t('evidenceFiling', { date: filing.endDate, scope: t(filing.consolidated ? 'evidenceConsolidated' : 'evidenceSeparate') })
                : t('evidenceFilingSec', { date: filing.endDate, form: filing.form })}
              {filing.source === 'sec' && filing.reportingCurrency && ` · ${t('evidenceCurrency', { currency: filing.reportingCurrency })}`}{' '}
              <a href={filing.url} target="_blank" rel="noreferrer">{t('evidenceOriginal')} ↗</a>
            </p>
          )}
        </Popover.Content>
      </DetailPopoverPortal>
    </Popover.Root>
  );
}
