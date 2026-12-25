import { useTranslations } from 'next-intl';
import styles from './expedition.module.css';

export const percent = (change: number) => {
    const shown = Math.round(change * 1000) / 10;
    return `${shown > 0 ? '+' : shown < 0 ? '−' : ''}${Math.abs(shown).toFixed(1)}%`;
};

export function Changes({ rows, widest: shared, against = 0 }: { widest?: number; against?: number; rows: { market: string; ticker: string; name: string; change: number | null; out?: boolean; note?: string; blank?: string }[] }) {
    const t = useTranslations('expedition');
    const widest = shared || Math.max(.01, ...rows.map(row => row.change === null ? 0 : Math.abs(row.change - against)));
    return <ul className={styles.changes}>{rows.map(row => <li key={`${row.market}:${row.ticker}`}>
        <span>{row.name}{row.out && <small>{t('outNow')}</small>}{row.note && <small className={styles.note}>{row.note}</small>}</span>
        <i aria-hidden="true">{row.change !== null && <u data-down={row.change < against || undefined} style={{ width: `${Math.abs(row.change - against) / widest * 50}%` }} />}</i>
        <b>{row.change === null ? row.blank ?? t('noPrice') : percent(row.change)}</b>
    </li>)}</ul>;
}
