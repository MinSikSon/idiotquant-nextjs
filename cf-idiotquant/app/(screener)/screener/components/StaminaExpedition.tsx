'use client';

import { type CSSProperties, useEffect, useState, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { BOSS_FLOOR, FLOORS, LOCATIONS, STAMINA_RECOVERY_MS, exploreDungeon, floorWinChance, floorsGold, goldAfterLoss, staminaAt, sum, type ExpeditionLocation, type Floor, type StaminaExpeditionState } from '@/lib/staminaExpedition';
import { doorImage, foeImage, gearImage, mapImage, slashImage, whetstoneImage } from '../land/images';
import type { Plus } from '../land/forge';
import { foeWidth } from '../land/foes';
import { BattleTable, type CardReveal } from './BattleTable';
import { Hero, type Traveler } from './ExpeditionRoad';
import { durationText } from './useForge';
import { useDiscoveryText } from './DiscoveryEditor';
import type { useStaminaExpedition } from './useStaminaExpedition';
import land from './land.module.css';
import styles from './battle.module.css';

const locations = Object.keys(LOCATIONS) as ExpeditionLocation[];
const PLAIN_FLOOR: Floor = 2;
const ERRORS = ['stamina', 'gold', 'sword_changed', 'exploring', 'request_conflict', 'busy', 'unavailable'] as const;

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
    const hp = staminaAt(state, now);
    return { hp, wait: hp === state.maxHp ? 0 : recovery + (hp - state.hp) * STAMINA_RECOVERY_MS - now };
}

type Expedition = ReturnType<typeof useStaminaExpedition>;

function Whetstones({ count }: { count: number | string }) {
    const words = useDiscoveryText();
    return <span className={styles.stones}><img alt={words('forge.whetstone')} src={whetstoneImage()} />{count}</span>;
}

function useDungeon({ state, run, battle }: Expedition, reveal: CardReveal) {
    const { hp, wait } = useRecovery(state);
    const explored = run && state ? exploreDungeon(run, state.sword) : undefined;
    const shownHp = reveal.revealing && battle ? Math.max(0, battle.hp - sum(battle.hits.slice(0, reveal.cards.length))) : explored?.hp ?? hp;
    const cleared = reveal.revealing && battle ? battle.floor : explored?.cleared ?? 0;
    return { hp: shownHp, wait: explored ? 0 : wait, explored, cleared, next: Math.min(cleared, BOSS_FLOOR) as Floor };
}

export function StaminaLeft({ reveal, ...expedition }: Expedition & { reveal: CardReveal }) {
    const { hp } = useDungeon(expedition, reveal);
    return <>{hp} / {expedition.state?.maxHp}</>;
}

export function StaminaExpedition({ reveal, traveler, winner, location, onLocation, children, ...expedition }: Expedition & {
    reveal: CardReveal;
    traveler: Traveler;
    winner: Traveler;
    location: ExpeditionLocation;
    onLocation: (location: ExpeditionLocation) => void;
    children: ReactNode;
}) {
    const t = useTranslations('expedition.stamina');
    const words = useDiscoveryText();
    const { state, result, error, loading, pending, run, battle, reload, settle } = expedition;
    const { hp, wait, explored, cleared, next } = useDungeon(expedition, reveal);
    const failure = useExpeditionFailure(error);
    useEffect(() => settle, [settle]);
    if (!state) return <>
        <p role={failure ? 'alert' : 'status'}>{failure ?? t('loading')}</p>
        {!loading && <button type="button" className={land.pixelButton} onClick={reload}>{t('reload')}</button>}
        {children}
    </>;

    const place = LOCATIONS[location];
    const played = !pending && result?.kind === 'expedition' && result.location === location ? result : undefined;
    const fought = battle && (run || played) ? battle : undefined;
    const outcome = reveal.revealing ? undefined : played, turn = fought && reveal.revealing ? reveal.cards.length : 0;
    const beaten = fought && run && !reveal.revealing ? fought : undefined;
    const floor = fought?.floor ?? next, passed = outcome && fought ? outcome.cleared : cleared;
    const gold = state.gold - (reveal.revealing && result?.kind === 'expedition' ? result.gold : 0);
    const isBoss = outcome?.cleared === FLOORS.length;
    const title = outcome && t(outcome.choice === 'safe' ? 'safeResult' : isBoss ? 'bossWon' : outcome.fallen ? 'fallen' : outcome.won ? 'left' : 'lost');
    const ending = beaten || outcome?.won && fought ? 'won' : outcome && (outcome.fallen ? 'fallen' : outcome.won === false ? 'lost' : 'safe');
    const beatenBack = ending === 'lost' || ending === 'fallen', hit = turn > 0 || beatenBack ? fought?.hits[reveal.cards.length - 1] : 0;
    const lostGold = outcome?.fallen ? floorsGold(location, outcome.cleared) : 0;
    const damage = beaten ? sum(beaten.hits) : 0;

    return <>
        <div className={styles.vitals}>
            <strong>Lv.{state.level}</strong>
            <div className={styles.hp}><i style={{ width: `${hp / state.maxHp * 100}%` }} /><b>{t('hp', { hp, max: state.maxHp })}</b></div>
            <Whetstones count={gold} />
            <small>{wait > 0 ? t('recovery', { time: durationText(words, wait) }) : t(hp < state.maxHp ? 'recoverLater' : 'full')}</small>
            <small>{t('dailyXp', { xp: state.dailyXp, limit: state.dailyXpLimit })}</small>
        </div>
        <div className={styles.field} data-place={location} data-fighting={pending && !turn || undefined} data-turn={turn ? reveal.cards[turn - 1] : undefined} data-result={ending} style={{ '--foe': foeWidth(location) } as CSSProperties}>
            <b>{run || fought ? t('placeFloor', { place: t(`spots.${location}`), floor: t(`floors.${floor}`) }) : t(`places.${location}`)}</b>
            <div key={`hero${turn}`} className={styles.fighter}><Hero {...traveler} /></div>
            {ending === 'won' && <div className={`${styles.fighter} ${styles.winner}`}><Hero {...winner} /></div>}
            <img key={`foe${turn}`} alt="" className={styles.foe} src={foeImage(location, floor)} />
            {(turn > 0 || ending === 'won' || beatenBack) && <img key={`slash${turn}`} alt="" className={styles.slash} src={slashImage()} />}
            {!!hit && <em key={`hit${turn}`} className={styles.hit}>−{hit}</em>}
            <b>{t(`foes.${location}.${floor}`)}</b>
            <div role="status">{beaten && <div className={styles.banner}>
                <strong>{t(damage ? 'won' : 'unhurt')}</strong><p>{damage ? t('hurt', { hp: damage }) : t('sameHp')}</p>
            </div>}{outcome && <div className={styles.banner}>
                <strong>{title}</strong>
                {lostGold > 0 && <p>{t('lostGold', { count: lostGold })}</p>}
                <p>{outcome.gold > 0 && <Whetstones count={`+${outcome.gold}`} />}
                    {outcome.xp > 0 && <span>{t('gainedXp', { xp: outcome.xp })}</span>}
                    {outcome.logs > 0 && <span>{t('gainedLogs', { count: outcome.logs })}</span>}</p>
                {outcome.gearLoss && <p className={styles.gearLoss}><img alt="" src={gearImage(outcome.gearLoss.gear, outcome.gearLoss.plus as Plus)} />{words(`hero.gear.${outcome.gearLoss.gear}.name`)} <span>+{outcome.gearLoss.plus + 1} → <b>+{outcome.gearLoss.plus}</b></span></p>}
                {outcome.levelsGained > 0 && <p>{t('levelUp', { level: state.level })}</p>}
            </div>}</div>
        </div>
        {!run && !fought && <ul className={styles.places}>{locations.map(id => <li key={id}>
            <button type="button" aria-pressed={id === location} aria-label={t(`places.${id}`)} disabled={pending} onClick={() => onLocation(id)}>
                <img alt="" src={foeImage(id, PLAIN_FLOOR)} /><span>{t(`spots.${id}`)}</span>
            </button>
        </li>)}</ul>}
        <ol className={styles.floors}>{FLOORS.map(id => {
            const chance = floorWinChance(location, id, state.sword);
            return <li key={id} data-done={id < passed || undefined} aria-current={run && !outcome && id === next ? 'step' : undefined}>
                <span>{t(`floors.${id}`)}</span>
                {id < passed ? <b>{t('cleared')}</b> : <><Whetstones count={`+${place.floorGold[id]}`} /><small data-tone={chance >= 80 ? 'good' : chance >= 50 ? 'mid' : 'bad'}>{chance}%</small></>}
            </li>;
        })}</ol>
        {fought && !beaten ? <BattleTable chance={floorWinChance(location, fought.floor, state.sword)} reveal={reveal} won={outcome?.won ?? undefined} />
            : explored ? <p className={styles.bag}><span>{t(explored.over ? 'notSaved' : 'keepAfterLoss', { count: goldAfterLoss(explored.gold) })}</span>{!explored.over && <b>{t('bag')} <Whetstones count={explored.gold} /></b>}</p>
            : <p className={styles.note}>{t('rule')}{place.logs > 0 && ` ${t('loot', { count: place.logs })}`}</p>}
        {children}
    </>;
}

function ActionButton({ image, title, primary, disabled, onClick, children }: {
    image: string;
    title: string;
    primary?: boolean;
    disabled: boolean;
    onClick: () => void;
    children: ReactNode;
}) {
    return <button type="button" className={primary ? `${land.pixelButton} ${land.primary}` : land.pixelButton} disabled={disabled} onClick={onClick}>
        <img alt="" src={image} /><span><b>{title}</b><small>{children}</small></span>
    </button>;
}

export function BattleActions({ reveal, location, ...expedition }: Expedition & { reveal: CardReveal; location: ExpeditionLocation }) {
    const t = useTranslations('expedition.stamina');
    const { state, run, battle, result, error, loading, pending, unsaved, scout, fight, leave, settle } = expedition;
    const { hp, explored, cleared, next } = useDungeon(expedition, reveal);
    const failure = useExpeditionFailure(error);
    if (!state) return null;
    const { cost, safeGold } = LOCATIONS[location], { revealing } = reveal, busy = pending || loading || revealing;
    const exploring = !!run || revealing, over = !exploring && !!battle && result?.kind === 'expedition';
    const floor = exploring ? next : 0;
    if (run && !busy && (unsaved || explored?.over)) return <>
        {failure && <p role="alert" className={styles.failure}>{failure}</p>}
        <button type="button" className={`${land.pixelButton} ${land.primary}`} onClick={leave}>{t('saveAgain')}</button>
    </>;
    const fightTitle = revealing ? t('fighting') : over ? t('fightAgain') : floor === BOSS_FLOOR ? t('fightBoss') : t('fightFloor', { floor: t(`floors.${floor}`) });
    const fightDetail = revealing ? t('turningCards') : hp < 1 ? t('noHp') : over ? t('fromFirstFloor') : t('winChance', { chance: floorWinChance(location, floor, state.sword) });
    return <>
        {failure && <p role="alert" className={styles.failure}>{failure}</p>}
        <div className={styles.actions}>
            {exploring ? <ActionButton image={doorImage()} title={t('leave')} disabled={busy} onClick={leave}>{revealing ? t('fighting') : <><Whetstones count="" />{t('keepGold', { count: floorsGold(location, cleared) })}</>}</ActionButton>
                : over ? <ActionButton image={mapImage()} title={t('elsewhere')} disabled={busy} onClick={settle}>{t('choosePlace')}</ActionButton>
                : <ActionButton image={whetstoneImage()} title={t('safe')} disabled={busy || hp < cost} onClick={() => scout(location)}>{hp < cost ? t('needHp', { hp: cost }) : <><Whetstones count={`+${safeGold}`} /> <em>♥−{cost}</em></>}</ActionButton>}
            <ActionButton primary image={foeImage(location, floor)} title={fightTitle} disabled={busy || hp < 1} onClick={() => fight(location)}>{fightDetail}</ActionButton>
        </div>
    </>;
}
