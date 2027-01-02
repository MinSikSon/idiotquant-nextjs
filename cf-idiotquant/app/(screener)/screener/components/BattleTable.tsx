'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { CARDS_DEALT, type BattleCard, type StaminaResult } from '@/lib/staminaExpedition';
import { cardImage } from '../land/images';
import styles from './battle.module.css';

const TURN_MS = 1000;
const NO_CARDS: readonly BattleCard[] = [];

export type CardReveal = { cards: readonly BattleCard[]; revealing: boolean; finish: () => void };

export function useCardReveal(result: StaminaResult | undefined): CardReveal {
    const dealt = result?.kind === 'expedition' && result.cards || NO_CARDS;
    const [turned, setTurned] = useState({ dealt, count: 0 });
    const count = Math.min(dealt.length, turned.dealt === dealt ? turned.count : 1), revealing = count < dealt.length;
    useEffect(() => {
        if (!revealing) return;
        const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const timer = window.setTimeout(() => setTurned({ dealt, count: still ? dealt.length : count + 1 }), still ? 0 : TURN_MS);
        return () => window.clearTimeout(timer);
    }, [dealt, count, revealing]);
    return { cards: dealt.slice(0, count), revealing, finish: () => setTurned({ dealt, count: dealt.length }) };
}

export function BattleTable({ chance, reveal: { cards, revealing, finish }, won, onLeave }: {
    chance: number;
    reveal: CardReveal;
    won: boolean | undefined;
    onLeave: () => void;
}) {
    const t = useTranslations('expedition.stamina');
    return <div className={styles.table} data-won={won || undefined}>
        <div className={styles.felt}>
            <p><strong>{t('odds')} {chance}%</strong>{won === undefined ? <span>{t('cards.rule')}</span> : <button type="button" onClick={onLeave}>{t('cards.leave')}</button>}</p>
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
