'use client';

import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import styles from './build.module.css';

export type Achievement = { id: string; at: number };

const ORDER = ['mail', 'watchlist', 'worldcup', 'share', 'weeks4', 'weeks8'] as const;
const WEEK = 7 * 86400;

/** 포인트 시트의 업적 목록. 받은 것은 채우고, 남은 것은 어떻게 받는지 적는다. 구독 기간은 받을 날짜를 알려 준다. */
export function BuildAchievements({ achievements, subscribed }: { achievements: Achievement[]; subscribed: boolean }) {
    const t = useTranslations('investmentBuild.achievements');
    const locale = useLocale();
    const earned = new Map(achievements.map(item => [item.id, item.at]));
    const mailAt = earned.get('mail');
    const day = new Intl.DateTimeFormat(locale, { month: 'long', day: 'numeric' });
    const hint = (id: typeof ORDER[number], on: boolean) => {
        if (!on && (id === 'weeks4' || id === 'weeks8') && subscribed && mailAt) {
            return t('weeksOn', { date: day.format((mailAt + Number(id.slice(5)) * WEEK) * 1000) });
        }
        if (!on && id === 'worldcup') return <>{t('worldcup.how')} · <Link href="/screener?method=worldcup">{t('worldcup.go')}</Link></>;
        return t(`${id}.how`);
    };
    return <ol className={`${styles.levels} ${styles.achievements}`}>
        {ORDER.map((id, index) => {
            const on = earned.has(id);
            const weeks = id.startsWith('weeks');
            return <li key={id} data-on={on}>
                <i aria-hidden="true">{on ? '✓' : weeks ? '⏳' : index + 1}</i>
                <span><b>{t(`${id}.title`)}</b><small>{hint(id, on)}</small></span>
                <em aria-label={t('plusOne')}>+1</em>
            </li>;
        })}
    </ol>;
}
