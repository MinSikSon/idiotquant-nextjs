'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { buildWords, type BuildTranslate } from '../buildWords';
import { gearCooldown, gearLands, gearMain, GEARS, LAND_MATERIALS, mainRange } from '../land/forge';
import type { LandId, Point } from '../land/grid';
import { materialImage } from '../land/images';
import { moreMain } from '../land/relicEffects';
import { landSkill, type HeroSkillId } from '../land/skills';
import { starNode, type StarBuild, type StarNodeId } from '../starBuild';
import { useDiscoveryText } from './DiscoveryEditor';
import { TimeBar } from './TimeBar';
import { gearShare, useForge, useGearWait, waitText } from './useForge';
import styles from './forge.module.css';
import land from './land.module.css';

const FLY_MS = 380;
const HOUR = 3_600_000;
const READY_SCALE = .9;
const WAIT_SCALE = .66;
const WAIT_SHRINK = .8;

export const forgeSkillName = (t: BuildTranslate, id: HeroSkillId) => id === 'clean' ? t('hero.exclude') : buildWords(t, 'KR').icon(id);

export function flyFinds(gears: readonly HeroSkillId[]) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const sheet = document.querySelector('dialog[open]');
    for (const id of gears) {
        const from = document.querySelector(`[data-find="${id}"] img`), to = sheet?.querySelector(`[data-gear="${id}"]`) ?? document.querySelector('[data-forge]');
        if (!from || !to) continue;
        const start = from.getBoundingClientRect(), end = to.getBoundingClientRect(), flying = from.cloneNode() as HTMLElement;
        flying.className = styles.flying;
        flying.style.left = `${start.left}px`;
        flying.style.top = `${start.top}px`;
        (sheet ?? document.body).append(flying);
        flying.animate([{ transform: 'none' }, { transform: `translate(${end.left + end.width / 2 - start.left - start.width / 2}px, ${end.top + end.height / 2 - start.top - start.height / 2}px) scale(.5)` }],
            { duration: FLY_MS, easing: 'cubic-bezier(.4, 0, .8, .6)' }).onfinish = () => flying.remove();
    }
}

const nearest = (lands: readonly StarNodeId[]) => lands.reduce((near, land) => starNode(land).level < starNode(near).level ? land : near);

export function LandFinds({ userId, owned, ghosts, focus, place, size, press }: {
    userId: string | undefined;
    owned: ReadonlySet<LandId>;
    ghosts: readonly StarNodeId[];
    focus: HeroSkillId | undefined;
    place: (land: LandId) => Point | null;
    size: number;
    press: (action: () => void) => () => void;
}) {
    const t = useDiscoveryText();
    const { forge, error, pick } = useForge(userId);
    const waitOf = useGearWait(forge);
    const [asked, setAsked] = useState<HeroSkillId | null>(null);
    useEffect(() => {
        if (!asked) return;
        const close = (event: PointerEvent) => { if (!(event.target as Element).closest(`[data-find="${asked}"]`)) setAsked(null); };
        document.addEventListener('pointerdown', close);
        return () => document.removeEventListener('pointerdown', close);
    }, [asked]);
    const lands = forge?.lands.filter(id => owned.has(id)) ?? [];
    const gears = GEARS.filter(gear => gearLands(lands, gear).length > 0), ready = gears.filter(gear => !waitOf(gear));
    const collect = (picked: HeroSkillId[]) => { flyFinds(picked); pick(picked); };
    const at = (id: LandId) => { const point = place(id); return point && { left: point.x, top: point.y }; };
    return <>
        <div className={styles.finds}>
            {ghosts.map(id => at(id) && <span key={id} className={styles.ghost} style={{ ...at(id)!, scale: size }}><img alt="" src={materialImage(LAND_MATERIALS[landSkill(id)!])} /></span>)}
            {forge && gears.filter(gear => !focus || gear === focus).map(gear => {
                const spot = at(nearest(gearLands(lands, gear)));
                if (!spot) return null;
                const material = LAND_MATERIALS[gear], name = t(`forge.materials.${material}`), image = materialImage(material);
                const wait = waitOf(gear), count = gearMain(forge.trips, forge.lands, gear, forge.relics), isAsked = wait > 0 && asked === gear;
                const after = t('forge.yield.after', { time: waitText(t, wait) });
                const scale = !wait || isAsked ? Math.max(READY_SCALE, size) : Math.max(WAIT_SCALE, size * WAIT_SHRINK);
                return <button key={gear} type="button" data-find={gear} data-wait={wait > 0 || undefined} className={styles.find} style={{ ...spot, scale }} aria-expanded={wait > 0 ? isAsked : undefined}
                    aria-label={wait ? `${name} ${t('forge.count', { count })}, ${after}` : t('forge.pickFrom', { land: forgeSkillName(t, gear), material: name, count })}
                    onClick={press(() => wait ? setAsked(isAsked ? null : gear) : collect([gear]))}>
                    <img alt="" src={image} />
                    {wait > 0 ? <img alt="" src={image} style={{ clipPath: `inset(${(1 - gearShare(forge, gear, wait)) * 100}% 0 0)` }} /> : <b>{count}</b>}
                    {isAsked && <span role="status">{name} {t('forge.count', { count })}<br />{after}</span>}
                </button>;
            })}
        </div>
        {!focus && <div className={styles.pickAll}>
            {ready.length > 1 && <button type="button" className={`${land.pixelButton} ${land.woodKey}`} onClick={() => collect(ready)}>{t('forge.pickAll', { count: ready.length })}</button>}
            {error && <p role="status">{error === true ? t('forge.failed') : error}</p>}
        </div>}
    </>;
}

export function LandYield({ userId, land: id, nodes, taking, isShort }: { userId: string | undefined; land: StarNodeId; nodes: StarBuild; taking: readonly StarNodeId[]; isShort?: boolean }) {
    const t = useDiscoveryText();
    const { forge } = useForge(userId);
    const waitOf = useGearWait(forge), gear = landSkill(id);
    if (!gear) return null;
    const lands = gearLands([...nodes], gear), count = gearMain(forge?.trips ?? {}, lands, gear, forge?.relics), more = gearLands(taking, gear).length;
    const grown = count + moreMain(forge?.relics, gear, lands.length + more) - moreMain(forge?.relics, gear, lands.length), [least, most] = mainRange(forge?.relics).map(each => grown + more * each);
    const saved = !!forge?.lands.includes(id) && nodes.has(id), wait = saved ? waitOf(gear) : 0, hours = gearCooldown(forge ?? { gear: {} }, gear) / HOUR;
    const material = LAND_MATERIALS[gear], every = t('forge.yield.every', { hours }), next = wait ? t('forge.yield.after', { time: waitText(t, wait) }) : t('forge.yield.now');
    if (isShort) return <>
        <span><img alt={t(`forge.materials.${material}`)} src={materialImage(material)} />{t('forge.count', { count: least })}</span>
        <span>{saved ? next : every}</span>
        {forge && !saved && <p>{t('forge.yield.save')}</p>}
    </>;
    return <div className={styles.yield}>
        <YieldStep label={t('forge.yield.land', { land: forgeSkillName(t, gear) })}>{more > 0 && <>{lands.length}<Arrow /></>}<b data-more={more > 0 || undefined}>{t('forge.yield.places', { count: lands.length + more })}</b></YieldStep>
        <Arrow />
        <YieldStep label={t(`forge.materials.${material}`)}><img alt="" src={materialImage(material)} />{more > 0 && <>{count}<Arrow /></>}
            <b data-more={more > 0 || undefined}>{more > 0 && least < most ? t('forge.yield.range', { from: least, to: most }) : t('forge.count', { count: least })}</b></YieldStep>
        <Arrow />
        {saved ? <YieldStep label={every}><b>{next}</b></YieldStep>
            : <YieldStep label={t('forge.yield.interval')}><b>{t('forge.hours', { hours })}</b></YieldStep>}
        {forge && wait > 0 && <TimeBar share={gearShare(forge, gear, wait)} />}
        {forge && nodes.has(id) && !saved && <p>{t('forge.yield.save')}</p>}
    </div>;
}

const Arrow = () => <i aria-hidden="true">→</i>;

const YieldStep = ({ label, children }: { label: string; children: ReactNode }) => <div><small>{label}</small><span>{children}</span></div>;
