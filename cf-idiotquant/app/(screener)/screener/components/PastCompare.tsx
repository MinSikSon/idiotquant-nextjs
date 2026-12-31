'use client';

import { useCallback, type ReactNode } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { comparedTogether, holding, isCompared, pastCurve, type PastStop, type PickSize } from '@/lib/pastTrip';
import { useClientQuery } from '@/lib/utils/clientQuery';
import type { LandComparison } from './DiscoveryEditor';
import { percent } from './Changes';
import { BuildCurves, dateOf } from './PastCurve';
import { loadMonths, loadStops } from './pastRecords';
import { WoodSheet } from './WoodSheet';
import land from './land.module.css';
import styles from './expedition.module.css';

const SIZE: PickSize = 5;
const wayOf = (change: number) => change ? change < 0 ? 'down' : 'up' : undefined;

export function PastCompare({ now, after, lands, name, counts, take, onClose }: LandComparison) {
    const t = useTranslations('expedition.past'), shared = useTranslations('expedition'), format = useFormatter();
    const load = useCallback(async (signal: AbortSignal) => {
        const months = await loadMonths(signal);
        const [before, taken] = await Promise.all([now, after].map(code => loadStops(months, code, signal)));
        return { before: before.map(stop => holding(stop, SIZE)), taken: taken.map(stop => holding(stop, SIZE)) };
    }, [now, after]);
    const { result, retry } = useClientQuery(load), found = result?.data;
    const stocks = (count: number | undefined) => count === undefined ? null : t('compare.stocks', { count });

    const body = (): ReactNode => {
        if (result?.error) return <p role="alert">{t('loadFailed')}</p>;
        if (!found) return <p role="status">{t('loading')}</p>;
        const { before, taken } = found;
        if (!before.length) return <p>{t('noRecords')}</p>;
        const [left, right] = comparedTogether(before, taken), nowRuns = pastCurve(left), afterRuns = pastCurve(right);
        const missing = [...new Set([...before, ...taken].flatMap(stop => stop.kind === 'skipped' ? stop.missing : []))];
        const missed = missing.length > 0 && <p className={styles.quiet}>{t('missing', { conditions: missing.join(' · ') })}</p>;
        const nowEnd = nowRuns.at(-1)?.at(-1), afterEnd = afterRuns.at(-1)?.at(-1);
        if (!nowEnd || !afterEnd) return <><p>{t('nothingCompared')}</p>{missed}</>;
        return <>
            <p>{t('compare.how', { months: left.filter(isCompared).length, count: SIZE })}</p>
            <dl className={styles.ends}>
                <div data-build="now"><dt>{t('compare.now')}</dt><dd><b>{percent(nowEnd.picks)}</b><small>{stocks(counts?.before)}</small></dd></div>
                <div data-build="after"><dt>{t('compare.after')}</dt><dd><b>{percent(afterEnd.picks)}</b><small>{stocks(counts?.after)}</small></dd></div>
                <div data-build="everyone"><dt>{t('everyone')}</dt><dd><b>{percent(nowEnd.everyone)}</b><small>{t('base')}</small></dd></div>
            </dl>
            <BuildCurves now={nowRuns} after={afterRuns} all={before} />
            <p className={styles.quiet}>{t('caution')}</p>
            {missed}
            <table className={`${styles.months} ${styles.pairs}`}>
                <thead><tr><th scope="col">{t('month')}</th><th scope="col">{t('compare.now')}</th><th scope="col">{t('compare.after')}</th></tr></thead>
                <tbody>{left.map((stop, index) => <tr key={stop.month}>
                    <th scope="row">{format.dateTime(dateOf(stop.from), { month: 'short', timeZone: 'UTC' })}</th>
                    <Pair now={stop} after={right[index]} />
                </tr>)}</tbody>
            </table>
        </>;
    };

    return <WoodSheet tall label={lands > 1 ? t('compare.lands', { count: lands }) : t('compare.land', { name })} closeLabel={shared('close')} onClose={onClose}
        footer={result?.error ? <button type="button" className={`${land.pixelButton} ${land.primary}`} onClick={retry}>{shared('reload')}</button>
            : <button type="button" className={`${land.pixelButton} ${land.primary}`} disabled={take.isDisabled} onClick={take.run}>{take.label}</button>}>
        <div className={styles.page}>{body()}</div>
    </WoodSheet>;
}

function Pair({ now, after }: { now: PastStop; after: PastStop }) {
    const t = useTranslations('expedition.past');
    if (!isCompared(now) || !isCompared(after)) return <td colSpan={2}>{t(now.kind === 'skipped' || after.kind === 'skipped' ? 'passedBy' : 'nothingToCompare')}</td>;
    const shown = [now, after].map(({ average }) => ({ average, text: percent(average) }));
    const same = shown[0].text === shown[1].text;
    return shown.map(({ average, text }, index) => <td key={index} data-way={wayOf(average)} data-better={(!same && average > shown[1 - index].average) || undefined}><b>{text}</b></td>);
}
