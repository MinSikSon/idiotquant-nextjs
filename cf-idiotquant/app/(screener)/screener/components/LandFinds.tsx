'use client';

import { buildWords, type BuildTranslate } from '../buildWords';
import { gearLands, gearMain, GEARS, LAND_MATERIALS, MAIN_RANGE } from '../land/forge';
import type { LandId, Point } from '../land/grid';
import { materialImage } from '../land/images';
import { landSkill, type HeroSkillId } from '../land/skills';
import { starNode, type StarBuild, type StarNodeId } from '../starBuild';
import { useDiscoveryText } from './DiscoveryEditor';
import { TimeBar } from './TimeBar';
import { gearShare, useForge, useGearWait, waitText } from './useForge';
import styles from './forge.module.css';
import land from './land.module.css';

const FLY_MS = 380;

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
    const lands = forge?.lands.filter(id => owned.has(id)) ?? [];
    const gears = GEARS.filter(gear => gearLands(lands, gear).length > 0), ready = gears.filter(gear => !waitOf(gear));
    const collect = (picked: HeroSkillId[]) => { flyFinds(picked); pick(picked); };
    const at = (id: LandId) => { const point = place(id); return point && { left: point.x, top: point.y, scale: size }; };
    return <>
        <div className={styles.finds}>
            {ghosts.map(id => at(id) && <span key={id} className={styles.ghost} style={at(id)!}><img alt="" src={materialImage(LAND_MATERIALS[landSkill(id)!])} /></span>)}
            {forge && gears.filter(gear => !focus || gear === focus).map(gear => {
                const style = at(nearest(gearLands(lands, gear))), material = LAND_MATERIALS[gear], wait = waitOf(gear), count = gearMain(forge.trips, forge.lands, gear);
                if (!style) return null;
                if (wait) return <span key={gear} className={styles.wait} style={style}><img alt="" src={materialImage(material)} /><TimeBar share={gearShare(forge, gear, wait)} />{waitText(t, wait)}</span>;
                return <button key={gear} type="button" data-find={gear} className={styles.find} style={style} aria-label={t('forge.pickFrom', { land: forgeSkillName(t, gear), material: t(`forge.materials.${material}`), count })} onClick={press(() => collect([gear]))}>
                    <span><img alt="" src={materialImage(material)} /><b>{count}</b></span>
                </button>;
            })}
        </div>
        {!focus && <div className={styles.pickAll}>
            {ready.length > 1 && <button type="button" className={`${land.pixelButton} ${land.primary}`} onClick={() => collect(ready)}>{t('forge.pickAll', { count: ready.length })}</button>}
            {error && <p role="status">{error === true ? t('forge.failed') : error}</p>}
        </div>}
    </>;
}

export function LandYield({ userId, land: id, nodes, taking }: { userId: string | undefined; land: StarNodeId; nodes: StarBuild; taking: readonly StarNodeId[] }) {
    const t = useDiscoveryText();
    const { forge } = useForge(userId);
    const waitOf = useGearWait(forge), gear = landSkill(id);
    if (!gear) return null;
    const lands = gearLands([...nodes], gear), count = gearMain(forge?.trips ?? {}, lands, gear), more = gearLands(taking, gear).length;
    const owned = nodes.has(id), wait = owned && forge ? waitOf(gear) : 0, name = forgeSkillName(t, gear);
    return <><p className={styles.yield}>
        <img alt="" src={materialImage(LAND_MATERIALS[gear])} />{t(`forge.materials.${LAND_MATERIALS[gear]}`)} {t('forge.count', { count })}
        {more > 0 && <><span aria-hidden="true">→</span><b>{t('forge.yield.range', { from: count + more * MAIN_RANGE[0], to: count + more * MAIN_RANGE[1] })}</b></>}
        <small>{more > 0 ? t('forge.yield.more', { land: name, from: lands.length, to: lands.length + more })
            : owned && forge && !forge.lands.includes(id) ? t('forge.yield.save') : t('forge.yield.lands', { land: name, count: lands.length })}</small>
    </p>
    {forge && wait > 0 && <p className={styles.again}>{t('forge.yield.again')}<TimeBar share={gearShare(forge, gear, wait)} /><b>{waitText(t, wait)}</b></p>}</>;
}
