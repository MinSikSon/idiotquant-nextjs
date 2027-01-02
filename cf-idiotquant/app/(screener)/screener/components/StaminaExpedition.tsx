'use client';

import { type CSSProperties, useEffect, useState, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { LOCATIONS, STAMINA_RECOVERY_MS, expeditionWinChance, type ExpeditionLocation, type StaminaExpeditionState } from '@/lib/staminaExpedition';
import { foeImage, slashImage, whetstoneImage } from '../land/images';
import { foeWidth } from '../land/foes';
import { BattleTable, type CardReveal } from './BattleTable';
import { Hero, type Traveler } from './ExpeditionRoad';
import { durationText } from './useForge';
import { useDiscoveryText } from './DiscoveryEditor';
import type { useStaminaExpedition } from './useStaminaExpedition';
import land from './land.module.css';
import styles from './battle.module.css';

const locations = Object.keys(LOCATIONS) as ExpeditionLocation[];
const ERRORS = ['stamina', 'gold', 'sword_changed', 'request_conflict', 'busy', 'unavailable'] as const;

export function useExpeditionFailure(error: string | undefined) {
    const t = useTranslations('expedition.stamina');
    const key = ERRORS.find(code => code === error);
    return key ? t(`errors.${key}`) : error;
}

function useRecovery(state: StaminaExpeditionState | undefined) {
    const [clock, setClock] = useState<{ source: number; now: number }>();
    useEffect(() => {
        if (!state?.nextRecoveryAt) return;
        const started = performance.now();
        const timer = window.setInterval(() => {
            setClock({ source: state.now, now: state.now + performance.now() - started });
        }, 1000);
        return () => window.clearInterval(timer);
    }, [state]);
    if (!state) return { hp: 0, wait: 0 };
    const now = clock?.source === state.now ? clock.now : state.now;
    const recovery = state.nextRecoveryAt;
    if (!recovery) return { hp: state.hp, wait: 0 };
    const healed = Math.max(0, Math.floor((now - recovery) / STAMINA_RECOVERY_MS) + 1);
    const hp = Math.min(state.maxHp, state.hp + healed);
    return { hp, wait: hp === state.maxHp ? 0 : recovery + healed * STAMINA_RECOVERY_MS - now };
}

type Expedition = ReturnType<typeof useStaminaExpedition>;

function Whetstones({ count }: { count: number | string }) {
    const words = useDiscoveryText();
    return <span className={styles.stones}><img alt={words('forge.whetstone')} src={whetstoneImage()} />{count}</span>;
}

export function StaminaLeft({ state }: { state: StaminaExpeditionState }) {
    const { hp } = useRecovery(state);
    return <>{hp} / {state.maxHp}</>;
}

export function StaminaExpedition({ state, result, error, loading, pending, dealt, reload, reveal, traveler, winner, location, onLocation, children }: Expedition & {
    reveal: CardReveal;
    traveler: Traveler;
    winner: Traveler;
    location: ExpeditionLocation;
    onLocation: (location: ExpeditionLocation) => void;
    children: ReactNode;
}) {
    const t = useTranslations('expedition.stamina');
    const words = useDiscoveryText();
    const [earlier, setEarlier] = useState(result);
    const { hp, wait } = useRecovery(state);
    const failure = useExpeditionFailure(error);
    if (!state) return <>
        <p role={failure ? 'alert' : 'status'}>{failure ?? t('loading')}</p>
        {!loading && <button type="button" className={land.pixelButton} onClick={reload}>{t('reload')}</button>}
        {children}
    </>;

    const place = LOCATIONS[location], chance = expeditionWinChance(location, state.sword);
    const played = !pending && result !== earlier && result?.kind === 'expedition' && result.location === location ? result : undefined;
    const battling = !!dealt && (pending || !!played);
    const outcome = reveal.revealing ? undefined : played, turn = battling && reveal.revealing ? reveal.cards.length : 0;
    const gold = state.gold - (reveal.revealing && result?.kind === 'expedition' ? result.gold : 0);
    const note = hp < place.cost ? t('lowHp', { cost: place.cost }) : place.logs > 0 ? t('loot', { count: place.logs }) : null;

    return <>
        <div className={styles.vitals}>
            <strong>Lv.{state.level}</strong>
            <div className={styles.hp}><i style={{ width: `${hp / state.maxHp * 100}%` }} /><b>{t('hp', { hp, max: state.maxHp })}</b></div>
            <Whetstones count={gold} />
            <small>{wait > 0 ? t('recovery', { time: durationText(words, wait) }) : t('full')}</small>
            <small>{t('dailyXp', { xp: state.dailyXp, limit: state.dailyXpLimit })}</small>
        </div>
        <div className={styles.field} data-place={location} data-fighting={pending && !turn || undefined} data-turn={turn ? reveal.cards[turn - 1] : undefined} data-result={outcome && (outcome.won === null ? 'safe' : outcome.won ? 'won' : 'lost')} style={{ '--foe': foeWidth(location) } as CSSProperties}>
            <b>{t(`places.${location}`)}</b>
            <div key={`hero${turn}`} className={styles.fighter}><Hero {...traveler} /></div>
            {outcome?.won && <div className={`${styles.fighter} ${styles.winner}`}><Hero {...winner} /></div>}
            <img key={`foe${turn}`} alt="" className={styles.foe} src={foeImage(location)} />
            {(turn > 0 || outcome?.choice === 'fight') && <img key={`slash${turn}`} alt="" className={styles.slash} src={slashImage()} />}
            <b>{t(`foes.${location}`)}</b>
            <div role="status">{outcome && <div className={styles.banner}>
                <strong>{t(outcome.choice === 'safe' ? 'safeResult' : outcome.won ? 'won' : 'lost')}</strong>
                <p><Whetstones count={`+${outcome.gold}`} />
                    {outcome.xp > 0 && <span>{t('gainedXp', { xp: outcome.xp })}</span>}
                    {outcome.logs > 0 && <span>{t('gainedLogs', { count: outcome.logs })}</span>}</p>
                {outcome.levelsGained > 0 && <p>{t('levelUp', { level: state.level })}</p>}
            </div>}</div>
        </div>
        {battling ? <BattleTable chance={chance} reveal={reveal} won={outcome?.won ?? undefined} onLeave={() => setEarlier(result)} /> : <>
        <ul className={styles.places}>{locations.map(id => <li key={id}>
            <button type="button" aria-pressed={id === location} aria-label={t('destinationOption', { place: t(`places.${id}`), cost: LOCATIONS[id].cost })} data-far={hp < LOCATIONS[id].cost || undefined} disabled={pending} onClick={() => onLocation(id)}>
                <img alt="" src={foeImage(id)} /><span>{t(`spots.${id}`)}</span><b>♥ {LOCATIONS[id].cost}</b>
            </button>
        </li>)}</ul>
        <dl className={styles.facts}>
            <div><dt>{t('odds')}</dt><dd data-tone={chance >= 80 ? 'good' : chance >= 50 ? 'mid' : 'bad'}>{chance}%</dd></div>
            <div><dt>{t('onWin')}</dt><dd><Whetstones count={place.winGold} /></dd></div>
            <div><dt>{t('onLoss')}</dt><dd><Whetstones count={place.loseGold} /></dd></div>
            <div><dt>{t('xp')}</dt><dd>+{Math.min(place.xp, state.dailyXpLimit - state.dailyXp)}</dd></div>
        </dl>
        {note && <p className={styles.note}>{note}</p>}
        </>}
        {children}
    </>;
}

export function BattleActions({ state, error, loading, pending, play, reveal, location }: Expedition & { reveal: CardReveal; location: ExpeditionLocation }) {
    const t = useTranslations('expedition.stamina');
    const { hp } = useRecovery(state);
    const failure = useExpeditionFailure(error);
    if (!state) return null;
    const { cost, safeGold } = LOCATIONS[location], stuck = hp < cost || pending || loading || reveal.revealing;
    return <>
        {failure && <p role="alert" className={styles.failure}>{failure}</p>}
        <div className={styles.actions}>
            <button type="button" className={land.pixelButton} disabled={stuck} onClick={() => play(location, 'safe')}>{t('safe')}<Whetstones count={safeGold} /></button>
            <button type="button" className={`${land.pixelButton} ${land.primary}`} disabled={stuck} onClick={() => play(location, 'fight')}>{t('fight')}<span>♥ {cost}</span></button>
        </div>
    </>;
}
