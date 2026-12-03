'use client';

import { useEffect, useState } from 'react';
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
const dateTime = new Intl.DateTimeFormat('ko-KR', {
    dateStyle: 'medium', timeStyle: 'medium', hour12: false, timeZone: 'Asia/Seoul',
});
const market = { KR: '국내', US: '미국' };

export default function AdminOrderReviews({ refresh }: { refresh: number }) {
    const [rows, setRows] = useState<OrderReview[] | null>(null);
    const [request, setRequest] = useState(0);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [actionError, setActionError] = useState('');
    const [notice, setNotice] = useState('');
    const [confirmed, setConfirmed] = useState<string | null>(null);
    const [releasing, setReleasing] = useState<string | null>(null);

    useEffect(() => {
        const controller = new AbortController();
        async function load() {
            setLoading(true);
            setLoadError('');
            setConfirmed(null);
            try {
                const response = await fetch(endpoint, { cache: 'no-store', signal: controller.signal });
                const payload = await response.json().catch(() => null);
                if (!response.ok || payload?.success !== true || !Array.isArray(payload.data)) {
                    throw new Error(payload?.error || '주문 잠금 목록을 불러오지 못했습니다.');
                }
                if (!controller.signal.aborted) setRows(payload.data);
            } catch (error) {
                if (!controller.signal.aborted) {
                    setLoadError(error instanceof Error ? error.message : '주문 잠금 목록을 불러오지 못했습니다.');
                }
            } finally {
                if (!controller.signal.aborted) setLoading(false);
            }
        }
        void load();
        return () => controller.abort();
    }, [refresh, request]);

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
                throw new Error(payload?.error || '잠금 해제 결과를 확인하지 못했습니다.');
            }
            setNotice(`${row.account_label} 계좌의 주문 잠금을 해제했습니다.`);
        } catch (error) {
            setActionError(error instanceof Error ? error.message : '잠금 해제 결과를 확인하지 못했습니다.');
        } finally {
            setConfirmed(null);
            setLoading(true);
            setReleasing(null);
            setRequest(value => value + 1);
        }
    }

    return <section className={cn(styles.panel, styles.orderReviews)} aria-labelledby="admin-order-reviews">
        <div className={styles.panelHead}>
            <div>
                <h2 id="admin-order-reviews"><ClipboardCheck size={17} aria-hidden="true" /> 주문 확인 필요</h2>
                {rows && rows.length > 0 && <p>한국투자증권 주문 내역에서 계좌와 접수 여부를 확인한 뒤 해당 잠금을 해제해 주세요.</p>}
            </div>
        </div>
        {loadError && <p className={styles.reviewError} role="alert">{loadError} 상단의 새로고침을 눌러 다시 시도해 주세요.</p>}
        {actionError && <p className={styles.reviewError} role="alert">{actionError}</p>}
        {notice && <p className={styles.reviewStatus} role="status">{notice}</p>}
        {!rows && loading && <p className={styles.reviewStatus} role="status">주문 잠금 확인 중</p>}
        {rows?.length === 0 && !loadError && <p className={styles.reviewStatus}>확인이 필요한 주문 잠금이 없습니다.</p>}
        {rows && rows.length > 0 && <ul className={styles.reviewList}>
            {rows.map((row, index) => {
                const key = `${row.owner}:${row.created_at}:${index}`;
                const disabled = loading || !!loadError || releasing !== null;
                const order = [
                    row.country && market[row.country], row.ticker,
                    row.side === 'buy' ? '매수' : row.side === 'sell' ? '매도' : null,
                    row.quantity !== null && `${row.quantity.toLocaleString('ko-KR')}주`,
                ].filter(Boolean).join(' · ');
                return <li key={key} className={styles.reviewRow}>
                    <div className={styles.reviewDetails}>
                        <strong>{row.account_label ? `계좌 ${row.account_label}` : '계좌를 식별할 수 없음'}</strong>
                        {row.registrations.length > 0 && <p>{row.registrations.map(({ country, user_id }) => `${user_id} (${market[country]})`).join(' · ')}</p>}
                        <p>{order || '저장된 주문 상세 없음'}</p>
                        <time dateTime={new Date(row.created_at).toISOString()}>{dateTime.format(row.created_at)} KST</time>
                        {!row.can_resume && <code>{row.owner}</code>}
                    </div>
                    {row.can_resume ? <div className={styles.reviewActions}>
                        <label>
                            <input type="checkbox" disabled={disabled} checked={confirmed === key}
                                onChange={event => setConfirmed(event.target.checked ? key : null)} />
                            증권사 주문 내역을 확인했습니다
                        </label>
                        <button className={cn(styles.button, styles.reviewRelease)} type="button" disabled={disabled || confirmed !== key}
                            onClick={() => void release(row, key)}>
                            {releasing === key ? '해제 중' : '확인 완료, 잠금 해제'}
                        </button>
                    </div> : <p className={styles.reviewStatus}>이 잠금은 운영 로그에서 추가 확인이 필요합니다.</p>}
                </li>;
            })}
        </ul>}
    </section>;
}
