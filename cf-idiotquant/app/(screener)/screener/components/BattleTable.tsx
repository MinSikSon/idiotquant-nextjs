'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { CARDS_DEALT, LOCATIONS, type BattleCard, type ExpeditionLocation } from '@/lib/staminaExpedition';
import { cardImage } from '../land/images';
import styles from './battle.module.css';

const FIRST_TURN_MS = 400;
const TURN_MS = 1000;
const NO_CARDS: readonly BattleCard[] = [];

export type CardReveal = { cards: readonly BattleCard[]; hidden: readonly BattleCard[]; revealing: boolean; finish: () => void };

export function useCardReveal(dealt: readonly BattleCard[] = NO_CARDS, saved: boolean): CardReveal {
    const [turned, setTurned] = useState({ dealt, count: 0 });
    const due = turned.dealt === dealt ? turned.count : 0, waiting = due < dealt.length;
    const count = saved ? due : Math.min(due, dealt.length - 1);
    useEffect(() => {
        if (!waiting) return;
        const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const timer = window.setTimeout(() => setTurned({ dealt, count: still ? dealt.length : due + 1 }), still ? 0 : due ? TURN_MS : FIRST_TURN_MS);
        return () => window.clearTimeout(timer);
    }, [dealt, due, waiting]);
    return { cards: dealt.slice(0, Math.max(0, count)), hidden: dealt.slice(Math.max(0, count)), revealing: count < dealt.length, finish: () => setTurned({ dealt, count: dealt.length }) };
}

export function BattleTable({ location, chance, reveal: { cards, revealing, finish }, won, onLeave }: {
    location: ExpeditionLocation;
    chance: number;
    reveal: CardReveal;
    won: boolean | undefined;
    onLeave: () => void;
}) {
    const t = useTranslations('expedition.stamina');
    return <div className={styles.table} data-won={won || undefined}>
        <div className={styles.felt}>
            <p><strong>{t('odds')} {chance}%</strong>{won === undefined ? <span>{t('cards.hit', { hp: LOCATIONS[location].hit })}</span> : <button type="button" onClick={onLeave}>{t('cards.leave')}</button>}</p>
            <ol>{Array.from({ length: CARDS_DEALT }, (_, index) => {
                const card = cards[index];
                return <li key={index} data-card={card}>
                    <img alt={card ? '' : t('cards.back')} src={cardImage('back')} />
                    {card && <img alt={t(`cards.${card}`)} src={cardImage(card)} />}
                </li>;
            })}</ol>
        </div>
        {revealing && <button type="button" className={styles.skip} aria-label={t('cards.skip')} onClick={finish} />}
    </div>;
}
