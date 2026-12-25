'use client';

import { useEffect, useRef } from 'react';
import type { Pixels } from '../land/seasons';
import { CALENDAR_HEIGHT, CLOCK_HEIGHT, drawCalendar, drawTravel, SCENE_WIDTH, type CalendarPage, type Traveler } from '../land/timeTravel';
import styles from './expedition.module.css';

const FRAME = 1 / 24;
const pictureOf = (src: string) => Object.assign(new Image(), { src });
export const prefersStill = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function TimeScene({ height, label, hero, sword, className, paint, onSwipe }: { height: number; label: string; hero: string; sword: string; className?: string; paint: (pixels: Pixels, traveler: Traveler, now: number) => void; onSwipe?: (step: 1 | -1) => void }) {
    const canvas = useRef<HTMLCanvasElement>(null), touched = useRef<number | null>(null), latest = useRef(paint);
    useEffect(() => { latest.current = paint; });
    useEffect(() => {
        const pixels = canvas.current!.getContext('2d', { willReadFrequently: true })!, traveler = { hero: pictureOf(hero), sword: pictureOf(sword) };
        let frame = 0, last = 0;
        const loop = () => {
            const now = performance.now() / 1000;
            if (now - last >= FRAME) { last = now; latest.current(pixels, traveler, now); }
            frame = requestAnimationFrame(loop);
        };
        frame = requestAnimationFrame(loop);
        return () => cancelAnimationFrame(frame);
    }, [hero, sword]);
    return <canvas ref={canvas} role="img" aria-label={label} className={`${styles.scene} ${className ?? ''}`} width={SCENE_WIDTH} height={height}
        onPointerDown={event => { touched.current = event.clientX; }}
        onPointerUp={event => {
            const moved = event.clientX - (touched.current ?? event.clientX);
            touched.current = null;
            if (Math.abs(moved) > 36) onSwipe?.(moved < 0 ? 1 : -1);
        }} />;
}

export function ClockTravel({ first, ready, onArrive, ...look }: { first: string | undefined; ready: boolean; onArrive: () => void; label: string; hero: string; sword: string }) {
    const clock = useRef<{ start: number | null; readyAt: number | null; arrived: boolean }>({ start: null, readyAt: null, arrived: false });
    const today = Number(new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Seoul' }).slice(5, 7));
    const back = first ? (today - Number(first.slice(5)) + 12) % 12 || 12 : 0;
    return <TimeScene {...look} height={CLOCK_HEIGHT} paint={(pixels, traveler, now) => {
        const time = clock.current;
        if (first) time.start ??= now;
        const elapsed = time.start === null ? 0 : now - time.start;
        if (ready) time.readyAt ??= elapsed;
        if (drawTravel(pixels, traveler, { today, back, elapsed, readyAt: time.readyAt }) && !time.arrived) {
            time.arrived = true;
            onArrive();
        }
    }} />;
}

export function SeasonCalendar({ page, tabbed, onSwipe, ...look }: { page: CalendarPage; tabbed: boolean; onSwipe: (step: 1 | -1) => void; label: string; hero: string; sword: string }) {
    const turn = useRef<{ from: CalendarPage; page: CalendarPage; start: number | null }>({ from: page, page, start: null });
    return <TimeScene {...look} className={styles.calendar} height={CALENDAR_HEIGHT} onSwipe={onSwipe} paint={(pixels, traveler, now) => {
        const { canvas } = pixels, wide = Math.round(CALENDAR_HEIGHT * canvas.clientWidth / canvas.clientHeight);
        if (wide > 0 && canvas.width !== wide) canvas.width = wide;
        if (turn.current.page.month !== page.month) turn.current = { from: turn.current.page, page, start: now };
        turn.current.start ??= now;
        const still = prefersStill();
        drawCalendar(pixels, traveler, { page, tabbed, from: still ? page : turn.current.from, elapsed: still ? 1 : now - turn.current.start });
    }} />;
}
