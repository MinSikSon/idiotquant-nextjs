'use client';

import { type CSSProperties, useEffect, useState, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { BOSS_FLOOR, FLOORS, LOCATIONS, REVIVED_HP, STAMINA_RECOVERY_MS, exploreDungeon, floorsGold, foeStamina, staminaAt, swordDamage, type ExpeditionLocation, type Floor, type StaminaExpeditionState } from '@/lib/staminaExpedition';
import { doorImage, foeImage, gearImage, mapImage, slashImage, whetstoneImage } from '../land/images';
import type { Plus } from '../land/forge';
import { foeWidth } from '../land/foes';
import { BattleTable, type TurnReveal } from './BattleTable';
import { Hero, type Traveler } from './ExpeditionRoad';
import { durationText } from './useForge';
import { useDiscoveryText } from './DiscoveryEditor';
import type { useStaminaExpedition } from './useStaminaExpedition';
import land from './land.module.css';
import styles from './battle.module.css';

const locations = Object.keys(LOCATIONS) as ExpeditionLocation[];
const PLAIN_FLOOR: Floor = 2;
const EASY_STRIKES = 2;
const HARD_STRIKES = 5;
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

function useDungeon({ state, run }: Expedition) {
    const { hp, wait } = useRecovery(state);
    const explored = run && state ? exploreDungeon(run, state.sword) : undefined;
    return { hp: explored?.hp ?? hp, wait: explored ? 0 : wait, explored };
}

export function StaminaLeft(expedition: Expedition) {
    const { hp } = useDungeon(expedition);
    return <>{hp} / {expedition.state?.maxHp}</>;
}

export function StaminaExpedition({ reveal, traveler, winner, location, onLocation, children, ...expedition }: Expedition & {
    reveal: TurnReveal;
    traveler: Traveler;
    winner: Traveler;
    location: ExpeditionLocation;
    onLocation: (location: ExpeditionLocation) => void;
    children: ReactNode;
}) {
    const t = useTranslations('expedition.stamina');
    const words = useDiscoveryText();
    const { state, result, error, loading, pending, run, facing, turn: latest, pick, reload, settle } = expedition;
    const { hp: left, wait, explored } = useDungeon(expedition), hp = reveal.revealing && latest?.fallen ? 0 : left;
    const failure = useExpeditionFailure(error);
    useEffect(() => settle, [settle]);
    if (!state) return <>
        <p role={failure ? 'alert' : 'status'}>{failure ?? t('loading')}</p>
        {!loading && <button type="button" className={land.pixelButton} onClick={reload}>{t('reload')}</button>}
        {children}
    </>;

    const place = LOCATIONS[location], [least, most] = swordDamage(state.sword);
    const played = !pending && result?.kind === 'expedition' && result.location === location ? result : undefined;
    const turn = run || played ? latest && (reveal.revealing || !facing) ? latest : undefined : undefined;
    const outcome = reveal.revealing ? undefined : played, beaten = run && !explored?.over && turn?.beaten ? turn : undefined;
    const floor = turn?.floor ?? explored?.floor ?? 0, foeHp = turn?.foeHp ?? explored?.foeHp ?? foeStamina(location, floor);
    const cleared = turn ? turn.floor + Number(turn.beaten) : explored?.cleared ?? 0, next = Math.min(cleared, BOSS_FLOOR) as Floor;
    const gold = state.gold - (reveal.revealing && result?.kind === 'expedition' ? result.gold : 0);
    const title = outcome && t(outcome.choice === 'safe' ? 'safeResult' : outcome.cleared === FLOORS.length ? 'bossWon' : outcome.fallen ? 'fallen' : outcome.won ? 'left' : 'fled');
    const ending = turn?.beaten ? 'won' : turn?.fallen ? 'fallen' : outcome && 'safe';
    const lostGold = outcome?.fallen ? floorsGold(location, outcome.cleared) : 0;

    return <>
        <div className={styles.vitals}>
            <strong>Lv.{state.level}</strong>
            <div className={styles.hp}><i style={{ width: `${hp / state.maxHp * 100}%` }} /><b>{t('hp', { hp, max: state.maxHp })}</b></div>
            <Whetstones count={gold} />
            <small>{wait > 0 ? t('recovery', { time: durationText(words, wait) }) : t(hp < state.maxHp ? 'recoverLater' : 'full')}</small>
            <small>{t('dailyXp', { xp: state.dailyXp, limit: state.dailyXpLimit })}</small>
        </div>
        <div className={styles.field} data-place={location} data-fighting={pending && !turn || undefined} data-turn={ending ? undefined : turn?.card} data-result={ending} style={{ '--foe': foeWidth(location) } as CSSProperties}>
            <b>{run || turn ? t('placeFloor', { place: t(`spots.${location}`), floor: t(`floors.${floor}`) }) : t(`places.${location}`)}</b>
            <div key={`hero${turn?.count}`} className={styles.fighter}><Hero {...traveler} /></div>
            {ending === 'won' && <div className={`${styles.fighter} ${styles.winner}`}><Hero {...winner} /></div>}
            <img key={`foe${turn?.count}`} alt="" className={styles.foe} src={foeImage(location, floor)} />
            {turn && <img key={`slash${turn.count}`} alt="" className={styles.slash} src={slashImage()} />}
            {turn && <em key={`hit${turn.count}`} className={styles.hit} data-card={turn.card}>−{turn.damage}</em>}
            <b>{t(`foes.${location}.${floor}`)}</b>
            <div className={styles.foeHp}><i style={{ width: `${foeHp / foeStamina(location, floor) * 100}%` }} /><b>{t('foeHp', { hp: foeHp, max: foeStamina(location, floor) })}</b></div>
            <div role="status">{beaten && <div className={styles.banner}>
                <strong>{t(beaten.hurt ? 'won' : 'unhurt')}</strong><p>{beaten.hurt ? t('hurt', { hp: beaten.hurt }) : t('sameHp')}</p>
            </div>}{outcome && <div className={styles.banner} data-fallen={outcome.fallen || undefined}>
                <strong>{title}</strong>
                {outcome.fallen && !outcome.levelsGained && <p>{t('revived', { hp: REVIVED_HP })}</p>}
                {lostGold > 0 && <p>{t('lostGold', { count: lostGold })}</p>}
                <p>{outcome.gold > 0 && <Whetstones count={`+${outcome.gold}`} />}
                    {outcome.xp > 0 && <span>{t('gainedXp', { xp: outcome.xp })}</span>}
                    {outcome.logs > 0 && <span>{t('gainedLogs', { count: outcome.logs })}</span>}</p>
                {outcome.gearLoss && <p className={styles.gearLoss}><img alt="" src={gearImage(outcome.gearLoss.gear, outcome.gearLoss.plus as Plus)} />{words(`hero.gear.${outcome.gearLoss.gear}.name`)} <span>+{outcome.gearLoss.plus + 1} → <b>+{outcome.gearLoss.plus}</b></span></p>}
                {outcome.levelsGained > 0 && <p>{t('levelUp', { level: state.level })}</p>}
            </div>}</div>
        </div>
        {!run && !turn && <ul className={styles.places}>{locations.map(id => <li key={id}>
            <button type="button" aria-pressed={id === location} aria-label={t(`places.${id}`)} disabled={pending} onClick={() => onLocation(id)}>
                <img alt="" src={foeImage(id, PLAIN_FLOOR)} /><span>{t(`spots.${id}`)}</span>
            </button>
        </li>)}</ul>}
        <ol className={styles.floors}>{FLOORS.map(id => {
            const stamina = foeStamina(location, id), strikes = Math.ceil(stamina / least);
            return <li key={id} data-done={id < cleared || undefined} aria-current={run && id === next ? 'step' : undefined}>
                <span>{t(`floors.${id}`)}</span>
                {id < cleared ? <b>{t('cleared')}</b> : <><Whetstones count={`+${place.floorGold[id]}`} /><small data-tone={strikes <= EASY_STRIKES ? 'good' : strikes <= HARD_STRIKES ? 'mid' : 'bad'}>♥ {stamina}</small></>}
            </li>;
        })}</ol>
        {run && explored?.over && !pending && !turn ? <p className={styles.note}>{t('notSaved')}</p>
            : turn || facing ? <BattleTable turn={turn} deal={run?.picks.length ?? 0} reveal={reveal} onPick={pick} />
            : <p className={styles.note}>{t('rule', { least, most })}{place.logs > 0 && ` ${t('loot', { count: place.logs })}`}</p>}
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

export function BattleActions({ reveal: { revealing }, location, ...expedition }: Expedition & { reveal: TurnReveal; location: ExpeditionLocation }) {
    const t = useTranslations('expedition.stamina');
    const { state, run, facing, turn, result, error, loading, pending, unsaved, scout, enter, advance, leave, settle } = expedition;
    const { hp, explored } = useDungeon(expedition);
    const failure = useExpeditionFailure(error);
    if (!state) return null;
    const { cost, safeGold } = LOCATIONS[location], busy = pending || loading || revealing;
    const buttons = () => {
        if (explored && !busy && (unsaved || explored.over)) return <button type="button" className={`${land.pixelButton} ${land.primary} ${styles.whole}`} onClick={leave}>{t('saveAgain')}</button>;
        if (explored) {
            const { floor, fled, gold } = explored;
            return <>
                <ActionButton image={doorImage()} title={t(fled ? 'flee' : 'leave')} disabled={busy} onClick={leave}>{gold > 0 ? <><Whetstones count="" />{t('keepGold', { count: gold })}</> : t('keepNothing')}</ActionButton>
                {facing || busy ? <p className={styles.tip}>{t(busy ? 'fighting' : 'pickCard')}</p>
                    : <ActionButton primary image={foeImage(location, floor)} title={floor === BOSS_FLOOR ? t('fightBoss') : t('fightFloor', { floor: t(`floors.${floor}`) })} disabled={false} onClick={advance}>{t('foeStamina', { hp: foeStamina(location, floor) })}</ActionButton>}
            </>;
        }
        const over = !!turn && result?.kind === 'expedition';
        return <>
            {over ? <ActionButton image={mapImage()} title={t('elsewhere')} disabled={busy} onClick={settle}>{t('choosePlace')}</ActionButton>
                : <ActionButton image={whetstoneImage()} title={t('safe')} disabled={busy || hp < cost} onClick={() => scout(location)}>{hp < cost ? t('needHp', { hp: cost }) : <><Whetstones count={`+${safeGold}`} /> <em>♥−{cost}</em></>}</ActionButton>}
            <ActionButton primary image={foeImage(location, 0)} title={over ? t('fightAgain') : t('fightFloor', { floor: t('floors.0') })} disabled={busy || hp < 1} onClick={() => enter(location)}>{hp < 1 ? t('noHp') : over ? t('fromFirstFloor') : t('foeStamina', { hp: foeStamina(location, 0) })}</ActionButton>
        </>;
    };
    return <>
        {failure && <p role="alert" className={styles.failure}>{failure}</p>}
        <div className={styles.actions}>{buttons()}</div>
    </>;
}
