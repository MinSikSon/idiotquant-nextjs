'use client';

import { useEffect, useRef, useState } from 'react';
import { swordRank } from '../land/skills';
import { drawSword, FLASH_FRAMES, SWORD_STAGE } from '../land/swords';
import { useDiscoveryText } from './DiscoveryEditor';
import { prefersStill } from './TimeScene';
import styles from './land.module.css';

const FRAME_MS = 110;
const seenKey = (userId: string | undefined) => `screener:sword:${userId ?? 'guest'}`;

function lastSeen(userId: string | undefined, level: number) {
    try { return Number(localStorage.getItem(seenKey(userId))) || level; } catch { return level; }
}

function remember(userId: string | undefined, level: number) {
    try { localStorage.setItem(seenKey(userId), String(level)); } catch { return; }
}

export function SwordStage({ userId, level }: { userId: string | undefined; level: number }) {
    const t = useDiscoveryText();
    const canvas = useRef<HTMLCanvasElement>(null);
    const [before] = useState(() => lastSeen(userId, level));
    const { rank, id, color } = swordRank(level), promoted = level > before && rank > swordRank(before).rank;

    useEffect(() => {
        const pixels = canvas.current!.getContext('2d')!, still = prefersStill();
        let time = 0, flash = !still && level > before ? FLASH_FRAMES : 0;
        remember(userId, level);
        drawSword(pixels, { level, time, flash });
        if (still) return;
        const timer = setInterval(() => {
            flash = Math.max(0, flash - 1);
            drawSword(pixels, { level, time: ++time, flash });
        }, FRAME_MS);
        return () => clearInterval(timer);
    }, [userId, level, before]);

    return <>
        <canvas ref={canvas} width={SWORD_STAGE} height={SWORD_STAGE} className={styles.swordStage} aria-hidden="true" />
        {promoted && <p role="status" className={styles.promoted} style={{ background: color }}>{t('hero.promoted', { tier: t(`hero.tiers.${id}`) })}</p>}
    </>;
}
