'use client';

import { useLayoutEffect, useState } from 'react';
import styles from './build.module.css';

const SPOT_GAP = 6;
const SPOT_TARGETS = ['[data-name="profit.1"]', '[data-name][data-state="near"]', '[data-guide-result]'];

type Spot = { left: number; top: number; width: number; height: number };

const landOf = (name: Element) => document.querySelector(`[data-land="${name.getAttribute('data-name')}"]`)!;

function targetsOf(step: number): Element[] {
    const shown = [...document.querySelectorAll(SPOT_TARGETS[step])].filter(node => node.getBoundingClientRect().width > 1);
    if (step < 2) return shown.flatMap(name => [landOf(name), name]);
    return shown.slice(-1).map(node => node.closest('button') ?? node.parentElement!);
}

function spotOf(targets: Element[], step: number): Spot | null {
    if (!targets.length) return null;
    const boxes = targets.map(node => node.getBoundingClientRect());
    const left = Math.max(2, Math.min(...boxes.map(box => box.left)) - SPOT_GAP);
    const top = Math.min(...boxes.map(box => box.top)) + (step === 0 ? SPOT_GAP : -SPOT_GAP);
    const right = Math.min(document.documentElement.clientWidth - 2, Math.max(...boxes.map(box => box.right)) + SPOT_GAP);
    return { left, top, width: right - left, height: Math.max(...boxes.map(box => box.bottom)) + SPOT_GAP - top };
}

export function GuideSpot({ step }: { step: number }) {
    const [spot, setSpot] = useState<Spot | null>(null);
    useLayoutEffect(() => {
        const targets = targetsOf(step), last = targets.at(-1)?.getBoundingClientRect();
        if (last && last.bottom > window.innerHeight) targets.at(-1)!.scrollIntoView({ block: 'center', behavior: 'instant' });
        const measure = () => setSpot(spotOf(targetsOf(step), step));
        measure();
        window.addEventListener('resize', measure);
        window.addEventListener('scroll', measure, true);
        return () => {
            window.removeEventListener('resize', measure);
            window.removeEventListener('scroll', measure, true);
        };
    }, [step]);
    return <div className={styles.guideDim} data-spot={!!spot || undefined} aria-hidden="true">{spot && <i style={spot} />}</div>;
}
