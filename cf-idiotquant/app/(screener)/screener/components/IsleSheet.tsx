'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { againstIndex, aheadOf, holding, pastCurve, type DailyIndex, type PickSize, type RecordedStop } from '@/lib/pastTrip';
import { useClientQuery } from '@/lib/utils/clientQuery';
import type { Lead } from '../land/isle';
import { percent } from './Changes';
import { PastCurve } from './PastCurve';
import { askPast, loadMonths, loadStops, Sizes } from './PastTrip';
import { WoodSheet } from './WoodSheet';
import land from './land.module.css';
import styles from './expedition.module.css';

const loadIsle = async (code: string, signal: AbortSignal) => {
    const [{ closes }, stops] = await Promise.all([
        askPast<{ closes: DailyIndex[] }>({ index: '1' }, signal),
        loadMonths(signal).then(months => loadStops(months, code, signal)),
    ]);
    return againstIndex(stops, closes);
};

export function IsleSheet({ userId, code, hasLands, isBlocked, onLead, onClose }: {
    userId: string | undefined;
    code: string;
    hasLands: boolean;
    isBlocked: boolean;
    onLead: (lead: Lead) => void;
    onClose: () => void;
}) {
    const t = useTranslations('expedition.isle'), past = useTranslations('expedition.past'), shared = useTranslations('expedition');
    const [size, setSize] = useState<PickSize>(5);
    const load = useCallback((signal: AbortSignal) => loadIsle(code, signal), [code]);
    const { result, retry } = useClientQuery(userId && hasLands && !isBlocked ? load : null), stops = result?.data;
    const endWith = (found: RecordedStop[], count: PickSize) => pastCurve(found.map(stop => holding(stop, count))).at(-1)?.at(-1) ?? null;
    const end = stops && endWith(stops, size), ahead = end ? aheadOf(end.picks, end.everyone) : null;
    const lead: Lead = !ahead ? null : ahead > 0 ? 'mine' : 'index';
    useEffect(() => { if (ahead !== null) onLead(lead); }, [ahead, lead, onLead]);

    const body = () => {
        if (!hasLands) return <p>{t('empty')}</p>;
        if (!userId) return <p>{t('signInFirst')}</p>;
        if (isBlocked) return <p>{t('blocked')}</p>;
        if (result?.error) return <p role="alert">{past('loadFailed')}</p>;
        if (!stops) return <p role="status">{past('loading')}</p>;
        if (!stops.length) return <p>{past('noRecords')}</p>;
        const held = stops.map(stop => holding(stop, size)), skipped = stops.filter(stop => stop.kind === 'skipped').length;
        return <>
            <p className={styles.headline}>{ahead === null ? past('nothingCompared') : ahead === 0 ? t('even')
                : t.rich(ahead > 0 ? 'ahead' : 'behind', { gap: (Math.abs(ahead) * 100).toFixed(1), b: words => <b>{words}</b> })}</p>
            {end && <dl className={styles.versus}>
                <div><dt>{t('mine')}</dt><dd>{percent(end.picks)}</dd></div>
                <div><dt>{t('index')}</dt><dd>{percent(end.everyone)}</dd></div>
            </dl>}
            <Sizes size={size} changeWith={count => endWith(stops, count)?.picks ?? null} onSize={setSize} />
            <PastCurve stops={held} all={held} size={size} names={{ picks: t('mine'), everyone: t('index') }} />
            {skipped > 0 && <p className={styles.quiet}>{past('rank.skipped', { count: skipped })}</p>}
            <p className={styles.quiet}>{t('caution')}</p>
        </>;
    };
    const footer = hasLands && !userId ? <Link className={`${land.pixelButton} ${land.primary} ${styles.link}`} href={`/login?${new URLSearchParams({ callbackUrl: '/screener' })}`}>{t('signIn')}</Link>
        : result?.error ? <button type="button" className={`${land.pixelButton} ${land.primary}`} onClick={retry}>{shared('reload')}</button> : undefined;

    return <WoodSheet label={t('title')} closeLabel={shared('close')} onClose={onClose} footer={footer}>
        <div className={styles.trip} data-view="all">{body()}</div>
    </WoodSheet>;
}
