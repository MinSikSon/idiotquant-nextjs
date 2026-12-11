'use client';

import { useLocale } from 'next-intl';
import type { BuildTranslate } from '../buildWords';
import styles from '../screener.module.css';

export type PreviewStock = { ticker: string; name: string; score: number | null; reasons: { label: string; text: string }[] };

/** 넓은 데스크톱에서 투자 빌드 옆에 두는 상위 종목. total 이 null 이면 아직 불러오는 중이다. */
export function BuildPreview({ t, stocks, total, onOpen, onShowAll, disabled }: {
    t: BuildTranslate;
    stocks: PreviewStock[];
    total: number | null;
    onOpen: (stock: PreviewStock) => void;
    onShowAll: () => void;
    disabled: boolean;
}) {
    const locale = useLocale();
    return <aside aria-labelledby="build-preview-title" className={styles.discoveryPreview}>
        <h2 id="build-preview-title">{t('previewTitle')}<small>{t('previewHint')}</small></h2>
        <div className={styles.previewCard} aria-live="polite">
            <p className={styles.previewCount}>{t('count')}<b className="tabular-nums">{total === null ? '—' : total.toLocaleString(locale)}</b></p>
            {total === 0 && <p className={styles.previewEmpty}>{t('previewEmpty')}</p>}
            {stocks.length > 0 && <ol className={styles.previewList}>
                {stocks.map((stock, index) => <li key={stock.ticker}>
                    <button type="button" onClick={() => onOpen(stock)}>
                        <b className="tabular-nums">{index + 1}</b>
                        <strong>{stock.name}</strong>
                        {stock.score !== null && <em className="tabular-nums">{t('previewScore', { score: stock.score })}</em>}
                        {stock.reasons.length > 0 && <small>{stock.reasons.map(reason => `${reason.label} ${reason.text}`).join(' · ')}</small>}
                    </button>
                </li>)}
            </ol>}
            {!!total && <button type="button" className="service-button mt-3 min-h-11 w-full px-4 text-sm font-semibold" disabled={disabled} onClick={onShowAll}>
                {t('previewAll', { count: total.toLocaleString(locale) })}
            </button>}
        </div>
    </aside>;
}
