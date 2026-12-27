'use client';

import { useLocale } from 'next-intl';
import type { BuildTranslate } from '../buildWords';
import { StockTable, type PreviewMarket, type PreviewStock } from './StockTable';
import land from './land.module.css';
import styles from '../screener.module.css';

export function BuildPreview({ t, markets, onOpen, onShowAll, disabled }: {
    t: BuildTranslate;
    markets: PreviewMarket[];
    onOpen: (country: PreviewMarket['country'], stock: PreviewStock) => void;
    onShowAll: (country: PreviewMarket['country']) => void;
    disabled: boolean;
}) {
    const locale = useLocale();
    const shown = (total: number | null) => total === null ? '—' : total.toLocaleString(locale);
    const single = markets.length === 1, pending = markets.some(market => market.replacing);
    return <aside aria-labelledby="build-preview-title" className={styles.discoveryPreview}>
        <div className={`${styles.previewCard} ${land.panel}`}>
            <h2 id="build-preview-title">{t(pending ? 'previewAfter' : 'previewTitle')}{single && !pending && <b className="tabular-nums" aria-live="polite">{shown(markets[0].total)}</b>}</h2>
            {markets.map(market => <section key={market.country} className={styles.previewMarket}>
                {!single && <h3>{market.label}{!pending && <span className="tabular-nums">{t('previewMarketTotal', { count: shown(market.total) })}</span>}</h3>}
                {(market.replacing ? !market.stocks.length : market.total === 0) && <p className={styles.previewEmpty}>{t('previewEmpty')}</p>}
                {market.stocks.length > 0 && <StockTable t={t} market={market} onOpen={onOpen} />}
            </section>)}
            <div className={styles.previewActions}>
                {markets.map(market => <button key={market.country} type="button" data-guide-result className="service-button min-h-11 px-3 text-sm font-semibold"
                    disabled={disabled || !market.total} onClick={() => onShowAll(market.country)}>
                    {single ? t('previewAll', { count: shown(market.total) }) : t('previewMarketAll', { market: market.label })}
                </button>)}
            </div>
        </div>
    </aside>;
}
