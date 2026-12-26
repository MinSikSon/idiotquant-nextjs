'use client';

import { useState, useSyncExternalStore, type ReactNode } from 'react';
import Link from 'next/link';
import { buildWords, type BuildTranslate } from '../buildWords';
import { PROGRESSION_SKILLS } from '../discovery';
import { craftable, enhanceCost, GEARS, gearTier, LAND_MATERIALS, LOG, losesLevel, MATERIALS, MAX_PLUS, RECIPE, successRate, tripCooldown, tripReadyAt, type Enhanced, type Material } from '../land/forge';
import type { LandId } from '../land/grid';
import { gearImage, landImage, materialImage } from '../land/images';
import { landSkill, type HeroSkillId } from '../land/skills';
import { starNode, type StarNodeId } from '../starBuild';
import { landName, useDiscoveryText } from './DiscoveryEditor';
import { useForge, type Forge } from './useForge';
import styles from './forge.module.css';
import land from './land.module.css';

export type ForgeTab = 'gather' | 'craft' | 'enhance';
type Page = { body: ReactNode; footer?: ReactNode };
type Enhancing = { gear: HeroSkillId; from: number; result: Enhanced };

const TICK = 30_000;
const HOUR = 3_600_000;

export const forgeSkillName = (t: BuildTranslate, id: HeroSkillId) => id === 'clean' ? t('hero.exclude') : buildWords(t, 'KR').icon(id);

const clock = { now: 0, timer: undefined as ReturnType<typeof setInterval> | undefined, listeners: new Set<() => void>() };

function watchClock(listener: () => void) {
    clock.listeners.add(listener);
    if (!clock.timer) {
        clock.now = Date.now();
        clock.timer = setInterval(() => {
            clock.now = Date.now();
            for (const each of clock.listeners) each();
        }, TICK);
    }
    return () => {
        clock.listeners.delete(listener);
        if (clock.listeners.size || !clock.timer) return;
        clearInterval(clock.timer);
        clock.timer = undefined;
    };
}

const useNow = (offset: number) => useSyncExternalStore(watchClock, () => clock.now, () => 0) + offset;

function Part({ material, have, need }: { material: Material; have?: number; need?: number }) {
    const t = useDiscoveryText(), short = need !== undefined && (have ?? 0) < need;
    return <span className={styles.part} data-short={short || undefined}>
        <span><img alt="" src={materialImage(material)} data-gray={short && !have || undefined} /></span>
        {need !== undefined && <em>{have} / {need}</em>}
        <small>{t(`forge.materials.${material}`)}</small>
    </span>;
}

export function useForgePage({ userId, country, tab, onTab }: { userId: string | undefined; country: 'KR' | 'US'; tab: ForgeTab; onTab: (tab: ForgeTab) => void }): Page {
    const t = useDiscoveryText();
    const { forge, failed, retry, act } = useForge(userId);
    const [busy, setBusy] = useState(false);
    const [notice, setNotice] = useState<string | null>(null);
    const [hauled, setHauled] = useState<Partial<Record<StarNodeId, number>>>({});
    const [picked, setPicked] = useState<HeroSkillId>();
    const [chosen, setChosen] = useState<HeroSkillId>();
    const [enhancing, setEnhancing] = useState<Enhancing>();
    const [made, setMade] = useState<HeroSkillId>();
    const [ratesOpen, setRatesOpen] = useState(false);
    const now = useNow(forge?.offset ?? 0);
    const [shownTab, setShownTab] = useState(tab);
    if (shownTab !== tab) { setShownTab(tab); setNotice(null); setHauled({}); setEnhancing(undefined); setMade(undefined); }

    if (!userId) return { body: <div className={styles.empty}><p>{t('forge.signIn')}</p>
        <Link className={`${land.pixelButton} ${land.primary}`} href={`/login?${new URLSearchParams({ callbackUrl: '/screener' })}`}>{t('forge.signInAction')}</Link></div> };
    if (!forge) return { body: <div className={styles.empty}>{failed
        ? <><p>{t('forge.loadFailed')}</p><button type="button" className={land.pixelButton} onClick={retry}>{t('forge.retry')}</button></>
        : <p>{t('forge.loading')}</p>}</div> };

    const words = buildWords(t, country);
    const nameOf = (id: StarNodeId) => {
        const node = starNode(id), skill = PROGRESSION_SKILLS.find(entry => entry.id === node.condition)!;
        return landName(t, words.levelLabel(skill, node.level - 1), node.condition);
    };
    const gearName = (id: HeroSkillId) => t(`hero.gear.${id}.name`);
    const owns = (gear: HeroSkillId) => forge.lands.some(id => landSkill(id) === gear);
    const run = async (body: Parameters<typeof act>[0], done: (answer: Awaited<ReturnType<typeof act>>) => void) => {
        setBusy(true);
        setNotice(null);
        const answer = await act(body);
        setBusy(false);
        if (!answer.state) { setNotice(answer.error ?? t('forge.failed')); return; }
        done(answer);
    };

    const pages: Record<ForgeTab, () => Page> = {
        gather: () => gatherPage(),
        craft: () => craftPage(),
        enhance: () => enhancePage(),
    };
    const status = notice && <p role="status" className={styles.notice}>{notice}</p>;

    function gatherPage(): Page {
        const readyAt = (id: StarNodeId) => tripReadyAt(forge!, id, landSkill(id)!);
        const ready = forge!.lands.filter(id => readyAt(id) <= now && !hauled[id]);
        const locked = GEARS.filter(gear => !owns(gear));
        const send = (target: StarNodeId | 'all') => run({ action: 'trip', land: target }, ({ hauls = [] }) => {
            const mains = hauls.filter(haul => haul.material !== LOG);
            setHauled(Object.fromEntries(mains.map(haul => [haul.land, haul.count])));
            setNotice(mains.length === 1 ? t('forge.hauled', { material: t(`forge.materials.${mains[0].material}`), count: mains[0].count }) : t('forge.hauledMany', { count: mains.length }));
        });
        if (forge!.lands.length === 0) return { body: <div className={styles.empty}><p>{t('forge.noLands')}</p></div> };
        return {
            body: <>
                <h3 className={styles.title}>{t('forge.gatherTitle')}<span>{ready.length ? t('forge.readyCount', { count: ready.length }) : t('forge.allResting')}</span></h3>
                <ul className={styles.lands}>{forge!.lands.map(id => {
                    const gear = landSkill(id)!, at = readyAt(id), wait = at - now, gain = hauled[id], go = wait <= 0 && !gain;
                    const left = wait < HOUR ? t('forge.minutesLeft', { minutes: Math.max(1, Math.ceil(wait / 60_000)) }) : t('forge.hoursLeft', { hours: Math.ceil(wait / HOUR) });
                    const state = gain ? t('forge.back') : go ? t('forge.ready') : left;
                    const name = nameOf(id);
                    return <li key={id}><button type="button" className={styles.tile} data-ready={go || undefined} disabled={!go || busy} aria-label={`${name} ${state}`} onClick={() => send(id)}>
                        <span className={styles.ground} data-wait={!go && !gain || undefined}>
                            <img alt="" className={styles.landArt} src={landImage(id as LandId)} />
                            <img alt="" className={styles.drop} src={materialImage(LAND_MATERIALS[gear])} />
                            {gain && <b className={styles.gain}>+{gain}</b>}
                            {!go && !gain && <i className={styles.clock}><i style={{ width: `${Math.max(0, 1 - wait / tripCooldown(forge!.gear[gear])) * 100}%` }} /></i>}
                        </span>
                        <span className={styles.label}>{name}<small>{state}</small></span>
                    </button></li>;
                })}</ul>
                {locked.length > 0 && <p className={styles.locked}>{locked.map(gear => <img key={gear} alt="" src={materialImage(LAND_MATERIALS[gear])} />)}
                    <span>{t('forge.locked', { lands: locked.map(gear => forgeSkillName(t, gear)).join('·') })}</span></p>}
            </>,
            footer: <>{status}<button type="button" className={`${land.pixelButton} ${land.primary}`} disabled={!ready.length || busy} onClick={() => send('all')}>
                {ready.length ? t('forge.sendAll', { count: ready.length }) : t('forge.waiting')}</button></>,
        };
    }

    function craftPage(): Page {
        const shownGear = picked ?? GEARS.find(gear => craftable(forge!, gear) && owns(gear)) ?? GEARS.find(owns) ?? GEARS[0];
        const material = LAND_MATERIALS[shownGear], done = shownGear in forge!.gear, has = owns(shownGear);
        const can = has && craftable(forge!, shownGear);
        const make = () => run({ action: 'craft', gear: shownGear }, () => { setMade(shownGear); setNotice(t('forge.made', { name: gearName(shownGear) })); });
        const shortOf = forge!.materials[material] < RECIPE.main ? { material, count: RECIPE.main - forge!.materials[material] } : { material: LOG, count: RECIPE.log - forge!.materials[LOG] };
        const button = done ? <button type="button" className={`${land.pixelButton} ${styles.wide}`} onClick={() => { setChosen(shownGear); onTab('enhance'); }}>{t('forge.toEnhance')}</button>
            : !has ? <button type="button" className={`${land.pixelButton} ${land.primary}`} disabled>{t('forge.needLandButton', { land: forgeSkillName(t, shownGear) })}</button>
            : can ? <button type="button" className={`${land.pixelButton} ${land.primary}`} disabled={busy} onClick={make}>{t('forge.make', { name: gearName(shownGear) })}</button>
            : <button type="button" className={`${land.pixelButton} ${land.primary}`} disabled>{t('forge.short', { material: t(`forge.materials.${shortOf.material}`), count: shortOf.count })}</button>;
        return {
            body: <>
                <h3 className={styles.title}>{t('forge.craftTitle')}<span>{t('forge.craftHint')}</span></h3>
                <ul className={styles.gears}>{GEARS.map(gear => {
                    const plus = forge!.gear[gear], own = plus !== undefined;
                    return <li key={gear}><button type="button" className={styles.gear} data-off={!own || undefined} data-can={owns(gear) && craftable(forge!, gear) || undefined}
                        aria-pressed={gear === shownGear} aria-label={own ? `${gearName(gear)} +${plus}` : gearName(gear)} onClick={() => { setPicked(gear); setNotice(null); setMade(undefined); }}>
                        <img alt="" src={gearImage(gear, gearTier(plus ?? 0))} data-gray={!own || undefined} data-pop={made === gear || undefined} />
                        {own && <b>+{plus}</b>}
                    </button></li>;
                })}</ul>
                <div className={styles.panel}>
                    <h4>{done ? `${gearName(shownGear)} +${forge!.gear[shownGear]}` : gearName(shownGear)}</h4>
                    {done ? <p>{t('forge.crafted')}</p>
                        : !has ? <p>{t('forge.needLand', { land: forgeSkillName(t, shownGear) })}</p>
                        : <div className={styles.formula}>
                            <Part material={material} have={forge!.materials[material]} need={RECIPE.main} />
                            <span aria-hidden="true">+</span>
                            <Part material={LOG} have={forge!.materials[LOG]} need={RECIPE.log} />
                            <span aria-hidden="true">=</span>
                            <span className={styles.part}><span><img alt="" src={gearImage(shownGear, 1)} data-gray={!can || undefined} /></span><em>&nbsp;</em><small>{gearName(shownGear)}</small></span>
                        </div>}
                </div>
                <Bag materials={forge!.materials} />
            </>,
            footer: <>{status}{button}</>,
        };
    }

    function enhancePage(): Page {
        const crafted = GEARS.filter(gear => gear in forge!.gear);
        if (crafted.length === 0) return {
            body: <div className={styles.empty}><p>{t('forge.noGear')}</p></div>,
            footer: <button type="button" className={`${land.pixelButton} ${styles.wide}`} onClick={() => onTab('craft')}>{t('forge.toCraft')}</button>,
        };
        const gear = chosen && crafted.includes(chosen) ? chosen : crafted[0];
        const plus = forge!.gear[gear]!, target = plus + 1, material = LAND_MATERIALS[gear], have = forge!.materials[material];
        const maxed = plus >= MAX_PLUS, cost = enhanceCost(target), shown = enhancing?.gear === gear ? enhancing : undefined;
        const rate = maxed ? 0 : successRate(target);
        const cooldownHours = (plus: number) => tripCooldown(plus as Parameters<typeof tripCooldown>[0]) / HOUR;
        const enhance = () => run({ action: 'enhance', gear }, ({ result }) => { if (result) setEnhancing({ gear, from: plus, result }); });
        const caption = shown && (shown.result.kind === 'success' ? `+${shown.result.plus} ${gearName(gear)}`
            : shown.result.kind === 'dropped' ? t('forge.dropped', { from: shown.from, to: shown.result.plus }) : t('forge.kept'));
        const button = shown ? <button type="button" className={`${land.pixelButton} ${styles.wide}`} onClick={() => setEnhancing(undefined)}>{t('forge.ok')}</button>
            : maxed ? <button type="button" className={`${land.pixelButton} ${land.primary}`} disabled>{t('forge.maxedButton')}</button>
            : have < cost ? <button type="button" className={`${land.pixelButton} ${land.primary} ${styles.twoLine}`} disabled>{t('forge.short', { material: t(`forge.materials.${material}`), count: cost - have })}<small>{t('forge.gatherMore')}</small></button>
            : <button type="button" className={`${land.pixelButton} ${land.primary} ${styles.twoLine}`} disabled={busy} onClick={enhance}>{t('forge.enhance')}<small>{t('forge.spend', { material: t(`forge.materials.${material}`), count: cost, have })}</small></button>;
        return {
            body: <>
                <ul className={styles.picker}>{crafted.map(id => <li key={id}><button type="button" className={styles.gear} aria-pressed={id === gear} aria-label={`${gearName(id)} +${forge!.gear[id]}`}
                    onClick={() => { setChosen(id); setEnhancing(undefined); setNotice(null); }}><img alt="" src={gearImage(id, gearTier(forge!.gear[id]!))} /><b>+{forge!.gear[id]}</b></button></li>)}</ul>
                <div className={styles.anvil} data-result={shown?.result.kind} aria-live="polite">
                    <strong>{shown ? t(shown.result.kind === 'success' ? 'forge.success' : 'forge.fail') : maxed ? t('forge.maxed', { plus }) : t('forge.next', { from: plus, to: target })}</strong>
                    <img alt="" key={`${gear}${plus}${shown?.result.kind ?? ''}`} src={gearImage(gear, gearTier(plus))} />
                    {caption ? <p>{caption}</p> : <i aria-hidden="true" />}
                </div>
                {!maxed && <dl className={styles.stats}>
                    <div><dt>{t('forge.rate')}</dt><dd data-tone={rate >= 80 ? 'good' : rate >= 50 ? 'mid' : 'bad'}>{rate}%</dd></div>
                    <div><dt>{losesLevel(target) ? t('forge.riskHint') : t('forge.safeHint')}</dt><dd data-tone={losesLevel(target) ? 'bad' : undefined}>{losesLevel(target) ? t('forge.risk') : t('forge.safe')}</dd></div>
                    <div><dt>{t('forge.cooldownHint', { land: forgeSkillName(t, gear) })}</dt><dd>{t('forge.hours', { hours: cooldownHours(target) })}</dd></div>
                </dl>}
                <button type="button" className={styles.link} aria-expanded={ratesOpen} onClick={() => setRatesOpen(!ratesOpen)}>{t(ratesOpen ? 'forge.hideRates' : 'forge.showRates')}</button>
                {ratesOpen && <table className={styles.rates}>
                    <thead><tr>{(['try', 'rate', 'cost', 'fail', 'cooldown'] as const).map(key => <th key={key} scope="col">{t(`forge.rateHead.${key}`)}</th>)}</tr></thead>
                    <tbody>{Array.from({ length: MAX_PLUS }, (_, index) => index + 1).map(step => <tr key={step} aria-current={step === target || undefined}>
                        <td>+{step}</td><td>{successRate(step)}%</td><td>{t('forge.count', { count: enhanceCost(step) })}</td>
                        <td data-tone={losesLevel(step) ? 'bad' : undefined}>{losesLevel(step) ? t('forge.risk') : t('forge.keep')}</td><td>{t('forge.hours', { hours: cooldownHours(step) })}</td>
                    </tr>)}</tbody>
                </table>}
            </>,
            footer: <>{status}{button}</>,
        };
    }

    return pages[tab]();
}

function Bag({ materials }: { materials: Forge['materials'] }) {
    const t = useDiscoveryText();
    const held = MATERIALS.filter(material => materials[material] > 0);
    return held.length > 0 && <p className={styles.bag}><span className="sr-only">{t('forge.bag')}</span>{held.map(material => <span key={material} title={t(`forge.materials.${material}`)}>
        <img alt={t(`forge.materials.${material}`)} src={materialImage(material)} />{materials[material]}</span>)}</p>;
}
