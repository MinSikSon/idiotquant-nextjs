'use client';

import { useState, type CSSProperties } from 'react';
import { useTranslations } from 'next-intl';
import { ChevronDown, ChevronRight, ChevronUp } from 'lucide-react';
import { buildWords } from '../buildWords';
import { collectionBookImages, collectionSources } from '../collectionSources';
import { discoverySkillsFor, progressionRecords, progressionRewards, recipeNodes, recipePoints, type CollectionStrategy, type DiscoveryRecipe } from '../discovery';
import { HeroPortrait } from '@/components/hero';
import { gearGlowImage, gearImage, gearedImage, relicImage, swordImage } from '../land/images';
import type { LandId } from '../land/grid';
import { LEANING_SHARE, SWORD_POWERS, SWORD_STEPS, TIERS, HERO_SKILLS, heroStance, gearRank, swordRank, type HeroSkill, type HeroSkillId } from '../land/skills';
import { swordSaving } from '../land/forge';
import type { Relics } from '../land/relicEffects';
import { terrainOf } from '../land/biomes';
import { useDiscoveryText } from './DiscoveryEditor';
import { forgeSkillName } from './LandFinds';
import { SwordStage } from './SwordStage';
import { durationText, openForge, useForge } from './useForge';
import { RewardGoals, earnedPoints, type RewardSources } from './RewardGoals';
import { useHydrated } from './useHydrated';
import { useStaminaExpedition } from './useStaminaExpedition';
import { useExpeditionFailure } from './StaminaExpedition';
import upgradeStyles from './expedition.module.css';
import { useWideScreen } from './useWideScreen';
import { WoodSheet, showDetail, showFromRow } from './WoodSheet';
import screenerStyles from '../screener.module.css';
import styles from './land.module.css';

type Selected = { kind: 'relic'; id: CollectionStrategy } | { kind: 'sword' };

const RELICS_PER_ROW = 5;
const rowOf = (index: number) => Math.floor(index / RELICS_PER_ROW);

export function HeroPanel({ userId, country, recipe, points, count, land, ...sources }: {
    userId: string | undefined;
    country: 'KR' | 'US';
    recipe: DiscoveryRecipe;
    points: number;
    count: string | null;
    land: LandId;
} & RewardSources) {
    const t = useDiscoveryText();
    const upgradeText = useTranslations('expedition.stamina');
    const wide = useWideScreen(), hydrated = useHydrated();
    const [open, setOpen] = useState(false);
    const [selected, setSelected] = useState<Selected | null>(null);
    const { forge } = useForge(userId);
    const swordOpen = selected?.kind === 'sword';
    const expedition = useStaminaExpedition(userId, open && swordOpen);
    const records = progressionRecords(recipe, country);
    const rewards = progressionRewards(recipe);
    const found = records.filter(record => record.revealed);
    const missing = records.filter(record => !record.revealed).map(record => record.missing).sort((a, b) => a - b);
    const skills = HERO_SKILLS;
    const { form, attack, defence } = heroStance(recipeNodes(recipe));
    const lands = recipePoints(recipe), accountLevel = expedition.state?.level ?? sources.attendance?.level ?? 1, sword = expedition.state?.sword ?? forge?.sword ?? 1;
    const record = selected?.kind === 'relic' && found.find(entry => entry.id === selected.id);
    const swordName = `${t(`hero.swords.${sword}`)} · ${upgradeText('swordStage', { stage: sword })}`;
    const goal = rewards.discovered < 3 ? { need: 3, points: 2 } : rewards.discovered < 6 ? { need: 6, points: 4 } : null;
    const earned = earnedPoints(rewards.earned, sources);
    const close = () => { setOpen(false); setSelected(null); };
    const toForge = (gear: HeroSkillId) => { close(); openForge({ gear }); };
    const toggle = (item: Selected, opened: boolean) => setSelected(opened ? null : item);
    const slots = (side: HeroSkill['side']) => <ul data-side={side}>{skills.filter(skill => skill.side === side).map(({ id }) => {
        const plus = forge?.gear[id];
        return <li key={id}>{plus !== undefined
            ? <><button type="button" className={`${styles.swordSlot} ${styles.gearSlot}`} data-rank={gearRank(plus).rank} style={{ '--tier': gearRank(plus).color } as CSSProperties} aria-label={`${t(`hero.gear.${id}.name`)} +${plus}`} onClick={() => toForge(id)}><img alt="" src={gearGlowImage(id, plus)} /><b>+{plus}</b></button><strong>{t(`hero.gear.${id}.name`)}</strong></>
            : <><button type="button" className={styles.slot} aria-label={`${t(`hero.gear.${id}.name`)} ${t('hero.unmade')}`} onClick={() => toForge(id)}><img alt="" src={gearImage(id, 0)} /></button>{forgeSkillName(t, id)} {t('hero.unmade')}</>}
        </li>;
    })}</ul>;

    const inventory = () => <>
        <div className={styles.doll}>
            <div className={styles.stage}>
                <strong>{t(`hero.forms.${form}`)} · Lv.{accountLevel}</strong>
                <div className={styles.figure} data-terrain={terrainOf(land)} data-tier={swordRank(sword).id}>
                    <img alt="" src={gearedImage(form, forge?.gear ?? {})} />
                    <SwordStage key={sword} userId={userId} level={sword} />
                </div>
                <dl>
                    <dt className="sr-only">{t('hero.lands')}</dt><dd>{t('hero.landCount', { count: lands })}</dd>
                    <dt className="sr-only">{t('hero.left')}</dt><dd>{Math.max(0, points - lands)}P</dd>
                    {count && <><dt className="sr-only">{t('hero.stocks')}</dt><dd>{count}</dd></>}
                </dl>
            </div>
            {slots('attack')}{slots('defence')}
        </div>
        <div className={styles.stance}>
            <span data-side="attack">{t('hero.attack', { count: attack })}</span>
            <div aria-hidden="true">
                <i style={{ flexGrow: attack }} /><i style={{ flexGrow: defence }} />
                {[1 - LEANING_SHARE, LEANING_SHARE].map(share => <b key={share} style={{ left: `${share * 100}%` }} />)}
            </div>
            <span data-side="defence">{t('hero.defence', { count: defence })}</span>
        </div>
        {form === 'rookie' && <p className={styles.formHint}>{t('hero.formHint')}</p>}
        <button type="button" className={styles.swordRow} aria-label={`${swordName}, ${t('hero.swordPower')} ${SWORD_POWERS[sword - 1]}`} aria-expanded={swordOpen} onClick={() => toggle({ kind: 'sword' }, swordOpen)}>
            <SwordSlot level={sword} />
            <span><strong>{swordName}</strong><small><b>{t('hero.swordPower')} {SWORD_POWERS[sword - 1]}</b>{sword > 1 && <> · <b data-up>{t('hero.swordTrip', { time: durationText(t, swordSaving(sword, forge?.relics)) })}</b></>}</small></span>
            {swordOpen ? <ChevronUp size={20} aria-hidden="true" /> : <ChevronDown size={20} aria-hidden="true" />}
        </button>
        {swordOpen && <SwordDetail key={sword} held={sword} relics={forge?.relics} expedition={expedition} signedIn={!!userId} />}
        <h3>{t('hero.relics')}<span>{found.length} / {records.length}</span></h3>
        <ul className={styles.relics}>
            {found.map(({ id }, index) => <li key={id} style={{ order: rowOf(index) }}><button type="button" className={styles.itemSlot} aria-label={t(`relics.${id}.name`)} aria-expanded={!!record && record.id === id} onClick={() => toggle({ kind: 'relic', id }, !!record && record.id === id)}><img alt="" src={relicImage(id)} /></button></li>)}
            {missing.map((need, index) => <li key={index} style={{ order: rowOf(found.length + index) }}><span className={styles.slot} role="img" aria-label={Number.isFinite(need) ? t('hero.missing', { points: need }) : t('hero.unknown')}>{Number.isFinite(need) && `${need}P`}</span></li>)}
            {record && <li className={styles.relicDetail} style={{ order: rowOf(found.indexOf(record)) }}><RelicDetail key={record.id} country={country} record={record} isWaiting={!!forge && !forge.relics.includes(record.id)} /></li>}
        </ul>
        {missing.length > 0 && <p className={styles.hint}>{t('hero.hint')} {goal && t('hero.next', { count: goal.need - rewards.discovered, points: goal.points })}</p>}
        <details className={styles.goals} open={sources.signup && !sources.signup.done}>
            <summary>{t('rewardsTitle')}<strong>+{earned} P</strong></summary>
            <RewardGoals rewards={rewards} {...sources} />
        </details>
    </>;

    const face = (className: string) => <HeroPortrait framed look={{ form, gear: forge?.gear ?? {} }} className={className} />;
    const gear = skills.map(({ id }) => <span key={id} data-worn={forge?.gear[id] !== undefined || undefined}>{hydrated && <img alt="" src={gearImage(id, forge?.gear[id] ?? 0)} />}</span>);

    return <>
        {wide ? <button type="button" className={`${styles.heroCard} ${screenerStyles.heroDock}`} aria-label={t('hero.open', { count: found.length })} aria-haspopup="dialog" onClick={() => setOpen(true)}>
            {face(styles.heroFace)}
            <span className={styles.heroText}><strong>{t(`hero.forms.${form}`)}</strong><span>{t('hero.title')}<ChevronRight size={16} aria-hidden="true" /></span></span>
            <span className={styles.heroGear}>{gear}</span>
        </button> : <button type="button" className={screenerStyles.heroToggle} aria-label={t('hero.open', { count: found.length })} aria-haspopup="dialog" onClick={() => setOpen(true)}>
            {face(screenerStyles.toggleFace)}<span className={screenerStyles.toggleGear}>{gear}</span>
        </button>}
        <section className={screenerStyles.discoveryRewards} aria-labelledby="discovery-rewards-title">
            <h2 id="discovery-rewards-title">{t('rewardsTitle')}<strong>+{earned} P</strong></h2>
            <RewardGoals rewards={rewards} {...sources} />
        </section>
        {open && <WoodSheet label={t('hero.title')} closeLabel={t('close')} onClose={close}>
            {inventory()}
        </WoodSheet>}
    </>;
}

function SwordSlot({ level }: { level: number }) {
    const { color, rank } = swordRank(level);
    return <span className={styles.swordSlot} data-rank={rank} style={{ '--tier': color } as CSSProperties}><img alt="" src={swordImage(level)} /></span>;
}

function SwordDetail({ held, relics, expedition, signedIn }: { held: number; relics: Relics | undefined; expedition: ReturnType<typeof useStaminaExpedition>; signedIn: boolean }) {
    const t = useDiscoveryText();
    const upgradeText = useTranslations('expedition.stamina');
    const { state, result, pending, error, loading, upgrade, reload } = expedition;
    const failure = useExpeditionFailure(error);
    const hasNext = held < SWORD_POWERS.length;
    const cost = state?.nextSwordCost;
    const gold = state?.gold ?? 0;
    const [shown, setShown] = useState(held);
    const rank = swordRank(shown), saved = (level: number) => level > 1 ? `−${durationText(t, swordSaving(level, relics))}` : t('forge.seconds', { seconds: 0 });
    const power = SWORD_POWERS[shown - 1], compared = shown === held ? held - 1 : held;
    const gap = compared > 0 && power - SWORD_POWERS[compared - 1];
    return <div ref={showFromRow} className={styles.detail}>
        <div className={styles.swordCard} aria-live="polite">
            <SwordSlot level={shown} />
            <div>
                <span className={styles.tier} style={{ background: rank.color }}>{t('hero.swordStep', { tier: t(`hero.tiers.${rank.id}`), step: rank.step })}</span>
                <strong>{t(`hero.swords.${shown}`)}</strong>
                <p>{t('hero.swordPower')}<b>{power}</b>{gap !== false && <span data-up={gap > 0 || undefined}><span className="sr-only">{t(shown === held ? 'hero.swordFromLast' : 'hero.swordFromHeld')} </span>{gap > 0 ? '▲' : '▼'}{Math.abs(gap)}</span>}</p>
                {shown > 1 && <small>{t('hero.swordWait')} <b data-up>{saved(shown)}</b></small>}
            </div>
        </div>
        {result?.kind === 'upgrade' && result.sword === held && <p className={styles.hint} role="status">{upgradeText('upgraded', { sword: t(`hero.swords.${held}`) })}</p>}
        {!hasNext ? <p className={styles.hint}>{t('hero.swordDone')}</p> : <>
            <div className={styles.nextSword}>
                <span className={styles.lockedSlot}><img alt="" src={swordImage(held + 1)} /></span>
                <div><p>{t('hero.swordNextTitle')}<strong>{t(`hero.swords.${held + 1}`)}</strong></p>
                    <p>{t('hero.swordPower')}<b>{SWORD_POWERS[held - 1]} → {SWORD_POWERS[held]}</b></p>
                    <p>{t('hero.swordWait')}<b>{saved(held)} → {saved(held + 1)}</b></p>
                </div>
            </div>
            <div className={upgradeStyles.swordUpgrade}>
                {state && cost != null ? <>
                    <strong>{upgradeText('gold', { gold })}</strong>
                    <button type="button" className={`${styles.pixelButton} ${styles.primary}`} disabled={pending || loading || gold < cost} onClick={() => void upgrade(held)}>{upgradeText('upgrade', { cost })}</button>
                    {gold < cost && <small>{upgradeText('needGold', { gold: cost - gold })}</small>}
                </> : signedIn ? failure ? <button type="button" className={styles.pixelButton} onClick={reload}>{upgradeText('reload')}</button>
                    : loading && <p role="status">{upgradeText('loading')}</p>
                    : <p>{upgradeText('guestUpgrade')}</p>}
                {failure && <p role="alert">{failure}</p>}
            </div>
        </>}
        <h3>{t('hero.swordOwned')}<span>{held} / {SWORD_POWERS.length}</span></h3>
        <div className={styles.armory}>{TIERS.slice(0, swordRank(held).rank + 1).map(({ id, color }, tier) => <section key={id} style={{ '--tier': color } as CSSProperties}>
            <h4>{t(`hero.tiers.${id}`)}</h4>
            {SWORD_POWERS.slice(tier * SWORD_STEPS, Math.min(held, (tier + 1) * SWORD_STEPS)).map((power, index) => {
                const level = tier * SWORD_STEPS + index + 1;
                return <button key={level} type="button" aria-label={`${t(`hero.swords.${level}`)}, ${level === held ? t('hero.swordHeld') : upgradeText('swordStage', { stage: level })}, ${t('hero.swordPower')} ${power}`} aria-pressed={level === shown} onClick={() => setShown(level)}>
                    <SwordSlot level={level} />{upgradeText('swordStage', { stage: level })}
                </button>;
            })}
        </section>)}</div>
    </div>;
}

function RelicDetail({ country, record: { id, requirements }, isWaiting }: { country: 'KR' | 'US'; record: ReturnType<typeof progressionRecords>[number]; isWaiting: boolean }) {
    const t = useDiscoveryText();
    const words = buildWords(t, country);
    const skills = discoverySkillsFor(country, null, true);
    const source = collectionSources[id], cover = collectionBookImages[id];
    return <div ref={showDetail} className={styles.detail}>
        <h3>{t(`relics.${id}.name`)}</h3>
        <p>{t(`relics.${id}.reason`)}</p>
        <ul>
            <li><strong>{t(`relics.${id}.effect`)}</strong><small>{t(isWaiting ? 'hero.effectSave' : 'hero.effect')}</small></li>
            <li><strong>{t(`collectionStrategies.${id}.name`)}</strong><small>{t('hero.strategy')}</small></li>
            {requirements.map(({ id: condition, level }) => {
                const skill = skills.find(item => item.id === condition);
                return <li key={condition}>{skill ? words.levelLabel(skill, level - 1) : t('recordLevel', { name: words.icon(condition), level })}</li>;
            })}
        </ul>
        <p className={styles.hint}>{t(`collectionStrategies.${id}.description`)}</p>
        <details className={styles.goals}>
            <summary>{t('collectionSource.sourceHeading')}</summary>
            <p>{t(`collectionStrategies.${id}.source`)}</p>
            <p>{t(`collectionStrategies.${id}.detail`)}</p>
            {source.url && <a href={source.url} target="_blank" rel="noreferrer">{t('collectionSource.reference')} ↗</a>}
            {cover && <a href={cover.source} target="_blank" rel="noreferrer">{t('collectionSource.book')} ↗</a>}
        </details>
    </div>;
}
