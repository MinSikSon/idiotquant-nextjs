'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { LOCATIONS, STAMINA_RECOVERY_MS, expeditionWinChance, type StaminaExpeditionState } from '@/lib/staminaExpedition';
import { Ground, type Traveler } from './ExpeditionRoad';
import { durationText } from './useForge';
import { useDiscoveryText } from './DiscoveryEditor';
import type { useStaminaExpedition } from './useStaminaExpedition';
import land from './land.module.css';
import styles from './expedition.module.css';

const TERRAINS = { forest: 'grass', camp: 'dirt', mine: 'desert', castle: 'town', dragon: 'snow' } as const;
const locations = Object.keys(TERRAINS) as (keyof typeof TERRAINS)[];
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

export function StaminaExpedition({ state, result, error, loading, pending, play, reload, traveler }: ReturnType<typeof useStaminaExpedition> & { traveler: Traveler }) {
    const t = useTranslations('expedition.stamina');
    const words = useDiscoveryText();
    const [location, setLocation] = useState<keyof typeof TERRAINS>('forest');
    const { hp, wait } = useRecovery(state);
    const failure = useExpeditionFailure(error);
    if (!state) return <>
        <p role={failure ? 'alert' : 'status'}>{failure ?? t('loading')}</p>
        {!loading && <button type="button" className={land.pixelButton} onClick={reload}>{t('reload')}</button>}
    </>;

    const place = LOCATIONS[location];
    const canTravel = hp >= place.cost && !pending && !loading;
    const outcome = result?.kind === 'expedition' ? result : undefined;
    const chance = expeditionWinChance(location, state.sword);

    return <>
        <div className={styles.expeditionScene}>
            <Ground terrain={TERRAINS[location]} lit traveler={traveler} />
            <strong className={land.woodSign}>{t('level', { level: state.level })}</strong>
        </div>
        <div className={`${styles.build} ${styles.vitals}`}>
            <p><strong>{t('hp', { hp, max: state.maxHp })}</strong><b>{t('gold', { gold: state.gold })}</b></p>
            <progress value={hp} max={state.maxHp} aria-label={t('hp', { hp, max: state.maxHp })} />
            <small>{wait > 0 ? t('recovery', { time: durationText(words, wait) }) : t('full')}</small>
            <p><span>{t('levelXp')}</span><span>{state.need ? `${state.xp} / ${state.need}` : t('maxLevel')}</span></p>
            {state.need > 0 && <progress data-xp value={state.xp} max={state.need} aria-label={t('levelXp')} />}
            <small>{t('dailyXp', { xp: state.dailyXp, limit: state.dailyXpLimit })}</small>
        </div>
        {outcome && <div className={styles.build} role="status">
            <strong>{t('result', { place: t(`places.${outcome.location}`), outcome: t(outcome.choice === 'safe' ? 'safeResult' : outcome.won ? 'won' : 'lost') })}</strong>
            <p className={styles.gained}>
                <b>{t('gainedGold', { gold: outcome.gold })}</b>
                {outcome.xp > 0 && <b>{t('gainedXp', { xp: outcome.xp })}</b>}
                {outcome.logs > 0 && <b>{t('gainedLogs', { count: outcome.logs })}</b>}
            </p>
            {outcome.levelsGained > 0 && <p>{t('levelUp', { level: state.level })}</p>}
        </div>}
        <div className={`${styles.build} ${styles.expeditionActions}`}>
            <label htmlFor="expedition-destination">{t('destination')}</label>
            <select id="expedition-destination" value={location} disabled={!!pending} onChange={event => setLocation(event.target.value as typeof location)}>
                {locations.map(id => <option key={id} value={id}>{t('destinationOption', { place: t(`places.${id}`), cost: LOCATIONS[id].cost })}</option>)}
            </select>
            <p>{t('runs', { count: Math.floor(hp / place.cost) })}</p>
            {place.logs > 0 && <small>{t('loot', { count: place.logs })}</small>}
            {hp < place.cost && <p>{t('lowHp', { cost: place.cost })}</p>}
            <div className={styles.expeditionChoices}>
                <div>
                    <button type="button" className={land.pixelButton} disabled={!canTravel} onClick={() => void play(location, 'safe')}>{t('safe')}</button>
                    <small>{t('safeReward', { gold: place.safeGold })}</small>
                </div>
                <div>
                    <button type="button" className={`${land.pixelButton} ${land.primary}`} disabled={!canTravel} onClick={() => void play(location, 'fight')}>{t('fight')}</button>
                    <small>{t('odds', { chance })}</small>
                    <small>{t('fightReward', { win: place.winGold, loss: place.loseGold })}</small>
                </div>
            </div>
        </div>
        {failure && <p role="alert">{failure}</p>}
    </>;
}
