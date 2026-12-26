'use client';

import { useEffect, useRef } from 'react';
import { FLASH_FRAMES, STAGE, type Moment } from '../land/glow';
import type { Pixels } from '../land/seasons';
import { prefersStill } from './TimeScene';

const FRAME_MS = 110;

export function ItemStage({ paint, flashes, className }: { paint: (pixels: Pixels, moment: Moment) => void; flashes: boolean; className: string }) {
    const canvas = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        const pixels = canvas.current!.getContext('2d')!, still = prefersStill();
        let time = 0, flash = !still && flashes ? FLASH_FRAMES : 0;
        paint(pixels, { time, flash });
        if (still) return;
        const timer = setInterval(() => {
            flash = Math.max(0, flash - 1);
            paint(pixels, { time: ++time, flash });
        }, FRAME_MS);
        return () => clearInterval(timer);
    }, [paint, flashes]);

    return <canvas ref={canvas} width={STAGE} height={STAGE} className={className} aria-hidden="true" />;
}
