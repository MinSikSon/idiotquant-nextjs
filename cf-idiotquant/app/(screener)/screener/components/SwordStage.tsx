'use client';

import { useCallback, useEffect, useState } from 'react';
import type { Moment } from '../land/glow';
import type { Pixels } from '../land/seasons';
import { swordRank } from '../land/skills';
import { drawSword } from '../land/swords';
import { useDiscoveryText } from './DiscoveryEditor';
import { ItemStage } from './ItemStage';
import styles from './land.module.css';

const seenKey = (userId: string | undefined) => `screener:sword:${userId ?? 'guest'}`;

function lastSeen(userId: string | undefined, level: number) {
    try { return Number(localStorage.getItem(seenKey(userId))) || level; } catch { return level; }
}

function remember(userId: string | undefined, level: number) {
    try { localStorage.setItem(seenKey(userId), String(level)); } catch { return; }
}

export function SwordStage({ userId, level }: { userId: string | undefined; level: number }) {
    const t = useDiscoveryText();
    const [before] = useState(() => lastSeen(userId, level));
    const { rank, id, color } = swordRank(level), promoted = level > before && rank > swordRank(before).rank;
    const paint = useCallback((pixels: Pixels, moment: Moment) => drawSword(pixels, level, moment), [level]);
    useEffect(() => remember(userId, level), [userId, level]);

    return <>
        <ItemStage paint={paint} flashes={level > before} className={styles.swordStage} />
        {promoted && <p role="status" className={styles.promoted} style={{ background: color }}>{t('hero.promoted', { tier: t(`hero.tiers.${id}`) })}</p>}
    </>;
}
