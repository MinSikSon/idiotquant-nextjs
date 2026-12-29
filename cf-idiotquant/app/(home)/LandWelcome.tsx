'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { useBuildText } from '@/app/(screener)/screener/buildText';
import { PROGRESSION_SKILLS } from '@/app/(screener)/screener/discovery';
import { LAND_IDS } from '@/app/(screener)/screener/land/grid';
import { starNode } from '@/app/(screener)/screener/starBuild';
import PlanPicker, { usePlanPicker } from '@/app/(profile)/billing/PlanPicker';
import { useClientQuery } from '@/lib/utils/clientQuery';
import { LANDS_TO_PICK, firstMap, keepFirstMap, loadFirstLandCounts, loadOwnMap, mapCode, type FirstLand } from './firstLands';
import { WelcomeMap, hiddenLands, landKey, ownedLands } from './WelcomeMap';
import styles from './landWelcome.module.css';

const OPEN_AFTER_MS = 2600;
const COUNT_MS = 1300;

function useCountUp(goal: number | undefined) {
    const [shown, setShown] = useState(goal);
    const latest = useRef(goal);
    useEffect(() => {
        const from = latest.current;
        if (from === goal) return;
        const isStill = from === undefined || goal === undefined || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        let started = 0;
        const step = (now: number) => {
            started ||= now;
            const share = isStill ? 1 : Math.min(1, (now - started) / COUNT_MS);
            latest.current = share === 1 ? goal : Math.round(from! + (goal! - from!) * (1 - (1 - share) ** 3));
            setShown(latest.current);
            if (share < 1) frame = requestAnimationFrame(step);
        };
        let frame = requestAnimationFrame(step);
        return () => cancelAnimationFrame(frame);
    }, [goal]);
    return goal === undefined ? undefined : shown;
}

export default function LandWelcome({ accountId, marketIndicators }: { accountId: string | undefined; marketIndicators: ReactNode }) {
    const t = useTranslations('landWelcome'), help = useTranslations('faq'), words = useBuildText('KR');
    const planPicker = usePlanPicker();
    const heading = useRef<HTMLHeadingElement>(null);
    const [lands, setLands] = useState<readonly FirstLand[]>([]);
    const [isFinished, setFinished] = useState(false);
    const { result: own } = useClientQuery(useMemo(() => loadOwnMap(accountId), [accountId]));
    const { result: counts } = useClientQuery(loadFirstLandCounts);
    const returning = own?.data, map = returning ?? firstMap(lands), isOpen = isFinished || !!returning;
    const count = useCountUp(returning ? undefined : counts?.data?.[mapCode(map)]);
    const isComplete = lands.length === LANDS_TO_PICK;

    useEffect(() => {
        if (!isComplete) return;
        const timer = setTimeout(() => setFinished(true), OPEN_AFTER_MS);
        return () => clearTimeout(timer);
    }, [isComplete]);

    const take = (land: FirstLand) => {
        if (isComplete) return;
        const next = [...lands, land];
        setLands(next);
        if (next.length === LANDS_TO_PICK) keepFirstMap(accountId, firstMap(next));
        heading.current?.focus({ preventScroll: true });
    };
    const latest = lands.at(-1), latestNode = latest && starNode(latest);
    const title = returning ? 'back' : isFinished ? 'done' : latest ? 'left' : 'start';
    const tags = { br: () => <br />, n: () => <b>{count?.toLocaleString()}</b> };
    const unopened = LAND_IDS.length - 1 - hiddenLands(map).length - ownedLands(map).length;

    return <div className={styles.page}>
        <section className={styles.stage} data-open={isOpen} data-checking={!!accountId && !own} aria-labelledby="welcome-title">
            {own && <WelcomeMap map={map} isOpen={isOpen} isReady={!returning} onTake={take} />}
            <div className={styles.words}>
                <h1 id="welcome-title" ref={heading} tabIndex={-1}>{t.rich(count === undefined && title !== 'back' ? `${title}Plain` : title, tags)}</h1>
                <p role="status">
                    {isOpen ? t('unopened', { count: unopened }) : latest ? t(`lands.${landKey(latest)}.kept`) : t('hint')}
                    {!isOpen && latestNode && <small>{words.levelLabel(PROGRESSION_SKILLS.find(skill => skill.id === latestNode.condition)!, latestNode.level - 1)}</small>}
                </p>
                {isOpen ? <div className={styles.action}>
                    <Link href="/screener">{t(returning ? 'continue' : 'begin')}</Link>
                    {!accountId && <p>{t('noLogin')}</p>}
                </div> : <div className={styles.steps} role="img" aria-label={t('step', { done: lands.length, total: LANDS_TO_PICK })}>
                    {Array.from({ length: LANDS_TO_PICK }, (_, index) => <i key={index} data-on={index < lands.length} />)}
                </div>}
            </div>
        </section>
        {marketIndicators}
        {planPicker.open && <PlanPicker onClose={planPicker.close} />}
        <footer className={styles.foot}>
            <Link href="/screener?mailing=1">{t('mail')}</Link>
            <button type="button" aria-haspopup="dialog" onClick={planPicker.show}>{t('pricing')}</button>
            <Link href="/help">{help('link')}</Link>
            <Link href="/terms">{t('terms')}</Link>
            <Link href="/privacy">{t('privacy')}</Link>
            <Link href="/refund">{t('refund')}</Link>
        </footer>
    </div>;
}
