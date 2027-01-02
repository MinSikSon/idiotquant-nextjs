'use client';

import type { CSSProperties } from 'react';
import Link from 'next/link';
import { BONUS_POINTS, daysToNextLevel, type AttendanceLevel } from '@/lib/attendance';
import { LANE_REWARD, VEIN_REWARD, type progressionRewards } from '../discovery';
import { VEINS } from '../land/realm';
import { useDiscoveryText } from './DiscoveryEditor';
import styles from '../screener.module.css';

export type RewardSources = { signup?: { bonus: number; done: boolean }; attendance: AttendanceLevel | null };

export const earnedPoints = (earned: number, { signup, attendance }: RewardSources) => earned + (signup?.done ? signup.bonus : 0) + (attendance?.points ?? 0);

export function RewardGoals({ rewards, signup, attendance }: { rewards: ReturnType<typeof progressionRewards> } & RewardSources) {
    const t = useDiscoveryText();
    return <>
        {signup && !signup.done && <Link className={styles.rewardSignup} href={`/login?${new URLSearchParams({ callbackUrl: '/screener' })}`}>
            <span>{t('rewardSignup')}<small>{t('rewardSignupHint')}</small></span>
            <b>{t('rewardSignupAction', { points: signup.bonus })}</b>
        </Link>}
        <ul>
            {signup?.done && <RewardGoal label={t('rewardSignup')} points={signup.bonus} have={1} need={1} />}
            {attendance && <AttendanceReward level={attendance} />}
            <li><span>{t('rewardDiscover')}<small>{t('rewardDiscovered', { count: rewards.discovered })}</small><small>{t('collectionSource.rewardSplit')}</small></span></li>
            <RewardGoal label={t('rewardSkills')} points={1} have={rewards.skilled} need={3} />
            <RewardGoal label={t('rewardCollection')} points={2} have={rewards.discovered} need={3} />
            <RewardGoal label={t('rewardCollectionSix')} points={4} have={rewards.discovered} need={6} />
            <RewardGoal label={t('rewardLane')} points={LANE_REWARD} have={rewards.isLaneOpen ? 1 : 0} need={1} />
            <li><span>{t('rewardVeins')}<small>{t('rewardVeinsFound', { count: rewards.veins.length, total: Object.keys(VEINS).length })}</small><small>{t('rewardVeinsHow')}</small></span><b>+{VEIN_REWARD} P</b></li>
        </ul>
    </>;
}

function RewardGoal({ label, points, have, need }: { label: string; points: number; have: number; need: number }) {
    const t = useDiscoveryText();
    const reached = Math.min(have, need);
    const done = reached === need;
    return <li data-done={done}>
        <span>{label}<small>{need > 1 && `${reached} / ${need} · `}{done ? t('rewardDone') : t('rewardRemaining', { count: need - reached })}</small></span>
        <b>{done && '✓ '}+{points} P</b>
        <i className={styles.rewardBar} style={{ '--progress': `${reached / need * 100}%` } as CSSProperties} aria-hidden="true" />
    </li>;
}

function AttendanceReward({ level }: { level: AttendanceLevel }) {
    const t = useDiscoveryText();
    const progress = level.need ? level.xp / level.need * 100 : 100;
    return <li data-done={!level.need}>
        <span>{t('rewardAttendance', { level: level.level })}<small>{level.need
            ? level.nextBonus
                ? t('rewardAttendanceNext', { days: daysToNextLevel(level), level: level.nextBonus, points: BONUS_POINTS })
                : t('rewardAttendanceDays', { days: daysToNextLevel(level) })
            : t('rewardAttendanceMax')}</small></span>
        <b>{!level.need && '✓ '}+{level.points} P</b>
        <i className={styles.rewardBar} style={{ '--progress': `${progress}%` } as CSSProperties} aria-hidden="true" />
    </li>;
}
