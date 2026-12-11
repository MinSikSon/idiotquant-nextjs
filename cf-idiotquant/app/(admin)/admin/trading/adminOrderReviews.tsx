'use client';

import { useClientQuery } from "@/lib/utils/clientQuery";
import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { ClipboardCheck } from 'lucide-react';
import { cn } from '@/lib/utils';
import styles from './tradingOperations.module.css';

type OrderReview = {
    owner: string;
    created_at: number;
    account_label: string | null;
    registrations: { user_id: string; country: 'KR' | 'US' }[];
    country: 'KR' | 'US' | null;
    ticker: string | null;
    quantity: number | null;
    side: 'buy' | 'sell' | null;
    can_resume: boolean;
};

const endpoint = '/api/proxy/admin/trading/order-reviews';
const dateTimeFormat = (locale: string) => new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium', timeStyle: 'medium', hour12: false, timeZone: 'Asia/Seoul',
});

async function loadReviews(signal: AbortSignal): Promise<OrderReview[]> {
    const response = await fetch(endpoint, { cache: 'no-store', signal });
    const payload = await response.json().catch(() => null);
    if (!response.ok || payload?.success !== true || !Array.isArray(payload.data)) {
        throw new Error(payload?.error || '');
    }
    return payload.data;
}

export default function AdminOrderReviews({ refresh }: { refresh: number }) {
    const t = useTranslations('admin.trading.orderReviews');
    const locale = useLocale();
    const dateTime = dateTimeFormat(locale);
    const market = { KR: t('marketKr'), US: t('marketUs') };
    const [releaseRevision, setReleaseRevision] = useState(0);
    const { result } = useClientQuery(loadReviews, `${refresh}:${releaseRevision}`);
    const [lastRows, setLastRows] = useState<OrderReview[] | null>(null);
    if (result?.data && result.data !== lastRows) setLastRows(result.data);
    const rows = result?.data ?? lastRows;
    const loading = !result;
    const loadError = result?.error instanceof Error ? result.error.message || t('loadFailed')
        : result?.error ? t('loadFailed') : '';
    const [actionError, setActionError] = useState('');
    const [notice, setNotice] = useState('');
    const [confirmation, setConfirmation] = useState<{ key: string; rows: OrderReview[] | null } | null>(null);
    const confirmed = result?.data && confirmation?.rows === result.data ? confirmation.key : null;
    const [releasing, setReleasing] = useState<string | null>(null);

    async function release(row: OrderReview, key: string) {
        if (confirmed !== key || !row.can_resume || releasing || loading || loadError) return;
        setReleasing(key);
        setNotice('');
        setActionError('');
        try {
            const response = await fetch(endpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ owner: row.owner, created_at: row.created_at, confirmed: true }),
            });
            const payload = await response.json().catch(() => null);
            if (!response.ok || payload?.data?.released !== true) {
                throw new Error(payload?.error || t('releaseUnknown'));
            }
            setNotice(t('released', { account: row.account_label ?? '' }));
        } catch (error) {
            setActionError(error instanceof Error ? error.message : t('releaseUnknown'));
        } finally {
            setConfirmation(null);
            setReleasing(null);
            setReleaseRevision(value => value + 1);
        }
    }

    return <section className={cn(styles.panel, styles.orderReviews)} aria-labelledby="admin-order-reviews">
        <div className={styles.panelHead}>
            <div>
                <h2 id="admin-order-reviews"><ClipboardCheck size={17} aria-hidden="true" /> {t('title')}</h2>
                {rows && rows.length > 0 && <p>{t('intro')}</p>}
            </div>
        </div>
        {loadError && <p className={styles.reviewError} role="alert">{loadError} {t('retryHint')}</p>}
        {actionError && <p className={styles.reviewError} role="alert">{actionError}</p>}
        {notice && <p className={styles.reviewStatus} role="status">{notice}</p>}
        {!rows && loading && <p className={styles.reviewStatus} role="status">{t('checking')}</p>}
        {rows?.length === 0 && !loadError && <p className={styles.reviewStatus}>{t('none')}</p>}
        {rows && rows.length > 0 && <ul className={styles.reviewList}>
            {rows.map((row, index) => {
                const key = `${row.owner}:${row.created_at}:${index}`;
                const disabled = loading || !!loadError || releasing !== null;
                const order = [
                    row.country && market[row.country], row.ticker,
                    row.side === 'buy' ? t('buy') : row.side === 'sell' ? t('sell') : null,
                    row.quantity !== null && t('shares', { count: row.quantity.toLocaleString(locale) }),
                ].filter(Boolean).join(' · ');
                return <li key={key} className={styles.reviewRow}>
                    <div className={styles.reviewDetails}>
                        <strong>{row.account_label ? t('account', { label: row.account_label }) : t('accountUnknown')}</strong>
                        {row.registrations.length > 0 && <p>{row.registrations.map(({ country, user_id }) => `${user_id} (${market[country]})`).join(' · ')}</p>}
                        <p>{order || t('noDetail')}</p>
                        <time dateTime={new Date(row.created_at).toISOString()}>{dateTime.format(row.created_at)} KST</time>
                        {!row.can_resume && <code>{row.owner}</code>}
                    </div>
                    {row.can_resume ? <div className={styles.reviewActions}>
                        <label>
                            <input type="checkbox" disabled={disabled} checked={confirmed === key}
                                onChange={event => setConfirmation(event.target.checked ? { key, rows } : null)} />
                            {t('confirmed')}
                        </label>
                        <button className={cn(styles.button, styles.reviewRelease)} type="button" disabled={disabled || confirmed !== key}
                            onClick={() => void release(row, key)}>
                            {releasing === key ? t('releasing') : t('release')}
                        </button>
                    </div> : <p className={styles.reviewStatus}>{t('needsLog')}</p>}
                </li>;
            })}
        </ul>}
    </section>;
}
