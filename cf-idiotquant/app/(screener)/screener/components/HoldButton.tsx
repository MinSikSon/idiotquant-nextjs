'use client';

import { Pointer } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState, type PointerEvent } from 'react';
import land from './land.module.css';

const HOLD_MS = 1000, CLICK_AFTER_RELEASE_MS = 100;

export function HoldButton({ label, className, onHeld }: { label: string; className: string; onHeld: () => void }) {
    const t = useTranslations('expedition.past');
    const [phase, setPhase] = useState<'idle' | 'filling' | 'full' | 'early' | 'held'>('idle');
    useEffect(() => {
        if (phase !== 'filling') return;
        const filled = setTimeout(() => setPhase('full'), HOLD_MS);
        return () => clearTimeout(filled);
    }, [phase]);
    const press = (event: PointerEvent<HTMLButtonElement>) => {
        if (event.button !== 0 || phase === 'held') return;
        if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
        setPhase('filling');
    };
    const cancel = () => { if (phase === 'filling' || phase === 'full') setPhase('early'); };
    const release = () => {
        if (phase !== 'full') return cancel();
        setPhase('held');
        setTimeout(onHeld, CLICK_AFTER_RELEASE_MS);
    };
    return <button type="button" className={`${land.pixelButton} ${land.primary} ${land.withIcon} ${land.hold} ${className}`} data-phase={phase}
        onPointerDown={press} onPointerUp={release} onPointerLeave={cancel} onPointerCancel={cancel} onContextMenu={event => event.preventDefault()}
        onClick={event => { if (event.detail === 0) onHeld(); }}>
        <i aria-hidden="true" /><Pointer size={20} strokeWidth={2.5} aria-hidden="true" />{phase === 'full' || phase === 'held' ? t('letGo') : t('hold', { action: label })}
    </button>;
}
