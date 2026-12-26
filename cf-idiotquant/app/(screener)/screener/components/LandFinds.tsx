'use client';

import { buildWords, type BuildTranslate } from '../buildWords';
import { LAND_MATERIALS, tripMain } from '../land/forge';
import type { LandId, Point } from '../land/grid';
import { gearImage, materialImage } from '../land/images';
import { landSkill, type HeroSkillId } from '../land/skills';
import type { StarNodeId } from '../starBuild';
import { useDiscoveryText } from './DiscoveryEditor';
import { TimeBar } from './TimeBar';
import { landShare, useForge, useLandWait, waitText } from './useForge';
import styles from './forge.module.css';
import land from './land.module.css';

const FLY_MS = 380;

export const forgeSkillName = (t: BuildTranslate, id: HeroSkillId) => id === 'clean' ? t('hero.exclude') : buildWords(t, 'KR').icon(id);

export function flyFinds(lands: readonly StarNodeId[]) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const sheet = document.querySelector('dialog[open]');
    for (const id of lands) {
        const from = document.querySelector(`[data-find="${id}"] img`), to = sheet?.querySelector(`[data-gear="${landSkill(id)}"]`) ?? document.querySelector('[data-forge]');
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

export function LandFinds({ userId, owned, ghosts, focus, place, size, nameOf, press }: {
    userId: string | undefined;
    owned: ReadonlySet<LandId>;
    ghosts: readonly StarNodeId[];
    focus: HeroSkillId | undefined;
    place: (land: LandId) => Point | null;
    size: number;
    nameOf: (land: StarNodeId) => string;
    press: (action: () => void) => () => void;
}) {
    const t = useDiscoveryText();
    const { forge, error, pick } = useForge(userId);
    const waitOf = useLandWait(forge);
    const lands = forge?.lands.filter(id => owned.has(id)) ?? [], ready = lands.filter(id => !waitOf(id));
    const collect = (picked: StarNodeId[]) => { flyFinds(picked); pick(picked); };
    const at = (id: LandId) => { const point = place(id); return point && { left: point.x, top: point.y, scale: size }; };
    return <>
        <div className={styles.finds}>
            {ghosts.map(id => at(id) && <span key={id} className={styles.ghost} style={at(id)!}><img alt="" src={materialImage(LAND_MATERIALS[landSkill(id)!])} /></span>)}
            {forge && lands.filter(id => !focus || landSkill(id) === focus).map(id => {
                const style = at(id), material = LAND_MATERIALS[landSkill(id)!], wait = waitOf(id), count = tripMain(id, forge.trips[id] ?? 0);
                if (!style) return null;
                if (wait) return <span key={id} className={styles.wait} style={style}><img alt="" src={materialImage(material)} /><TimeBar share={landShare(forge, id, wait)} />{waitText(t, wait)}</span>;
                return <button key={id} type="button" data-find={id} className={styles.find} style={style} aria-label={t('forge.pickFrom', { land: nameOf(id), material: t(`forge.materials.${material}`), count })} onClick={press(() => collect([id]))}>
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

export function LandYield({ userId, land: id, owned }: { userId: string | undefined; land: StarNodeId; owned: boolean }) {
    const t = useDiscoveryText();
    const { forge } = useForge(userId);
    const wait = useLandWait(forge)(id), gear = landSkill(id);
    if (!gear) return null;
    const material = LAND_MATERIALS[gear];
    const state = !owned ? t('forge.yield.take') : !forge ? null : !forge.lands.includes(id) ? t('forge.yield.save')
        : wait ? null : t('forge.yield.ready', { count: tripMain(id, forge.trips[id] ?? 0) });
    return <><p className={styles.yield}>
        <img alt="" src={materialImage(material)} />{t(`forge.materials.${material}`)}<span aria-hidden="true">→</span><img alt="" src={gearImage(gear, forge?.gear[gear] ?? 0)} />{t(`hero.gear.${gear}.name`)}
        {state && <small>{state}</small>}
    </p>
    {owned && forge && wait > 0 && <p className={styles.again}>{t('forge.yield.again')}<TimeBar share={landShare(forge, id, wait)} /><b>{waitText(t, wait)}</b></p>}</>;
}
