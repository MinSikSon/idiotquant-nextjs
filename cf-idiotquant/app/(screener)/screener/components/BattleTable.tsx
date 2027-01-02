'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { CARDS_DEALT, type BattleTurn } from '@/lib/staminaExpedition';
import { cardImage } from '../land/images';
import styles from './battle.module.css';

const TURN_MS = 1500;

export type TurnReveal = { revealing: boolean; finish: () => void };

export function useTurnReveal(turn: BattleTurn | undefined): TurnReveal {
    const [seen, setSeen] = useState(turn);
    const revealing = !!turn && seen !== turn;
    useEffect(() => {
        if (!revealing) return;
        const timer = window.setTimeout(() => setSeen(turn), TURN_MS);
        return () => window.clearTimeout(timer);
    }, [revealing, turn]);
    return { revealing, finish: () => setSeen(turn) };
}

export function BattleTable({ turn, deal, reveal: { revealing, finish }, onPick }: {
    turn: BattleTurn | undefined;
    deal: number;
    reveal: TurnReveal;
    onPick: (card: number) => void;
}) {
    const t = useTranslations('expedition.stamina');
    return <div className={styles.table}>
        <div className={styles.felt}>
            <p><strong>{t(turn ? `cards.drew.${turn.card}` : 'cards.pick')}</strong><span>{t('cards.deck')}</span></p>
            <ol key={turn ? `turn${turn.count}` : `deal${deal}`} data-dealt={!turn || undefined}>{Array.from({ length: CARDS_DEALT }, (_, index) => <li key={index} data-card={turn?.cards[index]} data-picked={turn?.pick === index || undefined}>
                {turn ? <>
                    <img alt="" src={cardImage('back')} />
                    <img alt={t(`cards.${turn.cards[index]}`)} src={cardImage(turn.cards[index])} />
                    {turn.pick === index && <b>{t('cards.yours')}</b>}
                </> : <button type="button" aria-label={t('cards.option', { number: index + 1 })} onClick={() => onPick(index)}><img alt="" src={cardImage('back')} /></button>}
            </li>)}</ol>
        </div>
        {revealing && <button type="button" className={styles.skip} aria-label={t('cards.skip')} onClick={finish} />}
    </div>;
}
