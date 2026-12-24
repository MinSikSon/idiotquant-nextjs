'use client';

import { useState } from 'react';
import { ChevronDown, ChevronRight, ChevronUp } from 'lucide-react';
import { buildWords, type BuildTranslate } from '../buildWords';
import { collectionBookImages, collectionSources } from '../collectionSources';
import { discoverySkillsFor, progressionRecords, progressionRewards, recipeNodes, recipePoints, starCost, type CollectionStrategy, type DiscoveryRecipe } from '../discovery';
import { bagImage, gearImage, gearedImage, relicImage, swordImage } from '../land/images';
import type { LandId } from '../land/grid';
import { LEANING_SHARE, SWORD_LEVELS, SWORD_POWERS, heroGear, heroSkills, heroStance, heroSword, skillLands, type HeroSkill, type HeroSkillId } from '../land/skills';
import { terrainOf } from '../land/terrain';
import type { StarNodeId } from '../starBuild';
import { useDiscoveryText } from './DiscoveryEditor';
import { RewardGoals, earnedPoints, type RewardSources } from './RewardGoals';
import { useWideScreen } from './useWideScreen';
import { WoodSheet } from './WoodSheet';
import screenerStyles from '../screener.module.css';
import styles from './land.module.css';

type Selected = { kind: 'relic'; id: CollectionStrategy } | { kind: 'gear'; id: HeroSkillId } | { kind: 'sword' };

const RELICS_PER_ROW = 5;
const rowOf = (index: number) => Math.floor(index / RELICS_PER_ROW);
const showDetail = (detail: HTMLElement | null) => detail?.scrollIntoView({ block: 'nearest' });
const showFromRow = (detail: HTMLElement | null) => detail?.previousElementSibling?.scrollIntoView({ block: 'start' });

const skillName = (t: BuildTranslate, id: HeroSkillId) => id === 'clean' ? t('hero.exclude') : buildWords(t, 'KR').icon(id);

export function HeroPanel({ country, recipe, points, count, land, onLand, ...sources }: {
    country: 'KR' | 'US';
    recipe: DiscoveryRecipe;
    points: number;
    count: string | null;
    land: LandId;
    onLand: (land: StarNodeId) => void;
} & RewardSources) {
    const t = useDiscoveryText();
    const wide = useWideScreen();
    const [open, setOpen] = useState(false);
    const [selected, setSelected] = useState<Selected | null>(null);
    const swordOpen = selected?.kind === 'sword';
    const records = progressionRecords(recipe);
    const rewards = progressionRewards(recipe);
    const found = records.filter(record => record.revealed);
    const missing = records.filter(record => !record.revealed).map(record => record.missing).sort((a, b) => a - b);
    const skills = heroSkills(recipeNodes(recipe));
    const { form, attack, defence } = heroStance(recipeNodes(recipe));
    const lands = recipePoints(recipe), accountLevel = sources.attendance?.level ?? 1, sword = heroSword(accountLevel);
    const record = selected?.kind === 'relic' && found.find(entry => entry.id === selected.id);
    const gear = selected?.kind === 'gear' && skills.find(skill => skill.id === selected.id && skill.tier > 0);
    const swordName = `${t(`hero.swords.${sword.level}`)} · Lv.${accountLevel}`;
    const goal = rewards.discovered < 3 ? { need: 3, points: 2 } : rewards.discovered < 6 ? { need: 6, points: 4 } : null;
    const earned = earnedPoints(rewards.earned, sources);
    const close = () => { setOpen(false); setSelected(null); };
    const toggle = (item: Selected, opened: boolean) => setSelected(opened ? null : item);
    const showLand = (id: HeroSkillId) => {
        const known = recipeNodes(recipe), owned = skillLands(id).filter(land => known.has(land));
        const [nearest] = skillLands(id).filter(land => !known.has(land)).map(land => ({ land, cost: starCost(recipe, land, country) ?? Infinity }))
            .filter(({ cost }) => cost < Infinity).sort((a, b) => a.cost - b.cost);
        close();
        onLand(nearest?.land ?? owned.at(-1)!);
    };
    const slots = (side: HeroSkill['side']) => <ul data-side={side}>{skills.filter(skill => skill.side === side).map(({ id, lands: owned, tier }) => <li key={id}>
        {tier !== 0
            ? <><button type="button" className={styles.itemSlot} aria-label={`${t(`hero.gear.${id}.name`)} +${owned}`} aria-expanded={!!gear && gear.id === id} onClick={() => toggle({ kind: 'gear', id }, !!gear && gear.id === id)}><img alt="" src={gearImage(id, tier)} /><b>+{owned}</b></button><strong>{t(`hero.gear.${id}.name`)}</strong></>
            : <><span className={styles.slot}><img alt="" src={gearImage(id, 2)} /></span>{skillName(t, id)} {t('hero.landCount', { count: 0 })}</>}
    </li>)}</ul>;

    const inventory = <>
        <div className={styles.doll}>
            <div className={styles.stage}>
                <strong>{t(`hero.forms.${form}`)}</strong>
                <div className={styles.figure} data-terrain={terrainOf(land)}>
                    <img alt="" src={gearedImage(form, heroGear(skills))} />
                    <img alt="" className={styles.sword} src={swordImage(sword.level)} />
                </div>
                <dl>
                    <dt className="sr-only">{t('hero.lands')}</dt><dd>{t('hero.landCount', { count: lands })}</dd>
                    <dt className="sr-only">{t('hero.left')}</dt><dd>{Math.max(0, points - lands)}P</dd>
                    {count && <><dt className="sr-only">{t('hero.stocks')}</dt><dd>{count}</dd></>}
                </dl>
            </div>
            {slots('attack')}{slots('defence')}
        </div>
        {gear && <GearDetail key={gear.id} gear={gear} onLand={() => showLand(gear.id)} />}
        <div className={styles.stance}>
            <span data-side="attack">{t('hero.attack', { count: attack })}</span>
            <div aria-hidden="true">
                <i style={{ flexGrow: attack }} /><i style={{ flexGrow: defence }} />
                {[1 - LEANING_SHARE, LEANING_SHARE].map(share => <b key={share} style={{ left: `${share * 100}%` }} />)}
            </div>
            <span data-side="defence">{t('hero.defence', { count: defence })}</span>
        </div>
        {form === 'rookie' && <p className={styles.formHint}>{t('hero.formHint')}</p>}
        <button type="button" className={styles.swordRow} aria-label={`${swordName}, ${t('hero.swordPower')} ${SWORD_POWERS[sword.level - 1]}`} aria-expanded={swordOpen} onClick={() => toggle({ kind: 'sword' }, swordOpen)}>
            <span className={styles.itemSlot}><img alt="" src={swordImage(sword.level)} /></span>
            <span><strong>{swordName}</strong><small><b>{t('hero.swordPower')} {SWORD_POWERS[sword.level - 1]}</b> · {sword.next === null ? t('hero.swordDone') : t('hero.swordNext', { level: sword.next })}</small><NextSword accountLevel={accountLevel} /></span>
            {swordOpen ? <ChevronUp size={20} aria-hidden="true" /> : <ChevronDown size={20} aria-hidden="true" />}
        </button>
        {swordOpen && <SwordDetail accountLevel={accountLevel} />}
        <h3>{t('hero.relics')}<span>{found.length} / {records.length}</span></h3>
        <ul className={styles.relics}>
            {found.map(({ id }, index) => <li key={id} style={{ order: rowOf(index) }}><button type="button" className={styles.itemSlot} aria-label={t(`relics.${id}.name`)} aria-expanded={!!record && record.id === id} onClick={() => toggle({ kind: 'relic', id }, !!record && record.id === id)}><img alt="" src={relicImage(id)} /></button></li>)}
            {missing.map((need, index) => <li key={index} style={{ order: rowOf(found.length + index) }}><span className={styles.slot} role="img" aria-label={Number.isFinite(need) ? t('hero.missing', { points: need }) : t('hero.unknown')}>{Number.isFinite(need) && `${need}P`}</span></li>)}
            {record && <li className={styles.relicDetail} style={{ order: rowOf(found.indexOf(record)) }}><RelicDetail key={record.id} country={country} record={record} /></li>}
        </ul>
        {missing.length > 0 && <p className={styles.hint}>{t('hero.hint')} {goal && t('hero.next', { count: goal.need - rewards.discovered, points: goal.points })}</p>}
        <details className={styles.goals} open={sources.signup && !sources.signup.done}>
            <summary>{t('rewardsTitle')}<strong>+{earned} P</strong></summary>
            <RewardGoals rewards={rewards} {...sources} />
        </details>
    </>;

    return <>
        {wide && <button type="button" className={`${styles.heroCard} ${screenerStyles.heroDock}`} aria-label={t('hero.open', { count: found.length })} aria-haspopup="dialog" onClick={() => setOpen(true)}>
            <span className={styles.heroFace}><img alt="" src={gearedImage(form, heroGear(skills))} /></span>
            <span className={styles.heroText}><strong>{t(`hero.forms.${form}`)}</strong><span>{t('hero.title')}<ChevronRight size={16} aria-hidden="true" /></span></span>
            <span className={styles.heroGear}>{skills.map(({ id, tier }) => <span key={id} data-worn={tier > 0 || undefined}><img alt="" src={gearImage(id, tier || 2)} /></span>)}</span>
        </button>}
        <section className={screenerStyles.discoveryRewards} aria-labelledby="discovery-rewards-title">
            <h2 id="discovery-rewards-title">{t('rewardsTitle')}<strong>+{earned} P</strong></h2>
            <RewardGoals rewards={rewards} {...sources} />
        </section>
        <button type="button" className={screenerStyles.heroToggle} aria-label={t('hero.open', { count: found.length })} aria-haspopup="dialog" onClick={() => setOpen(true)}>
            <HeroBag /><span className={screenerStyles.heroToggleLabel}>{t('hero.short')}</span>{found.length > 0 && <em aria-hidden="true">{found.length}</em>}
        </button>
        {open && <WoodSheet label={t('hero.title')} closeLabel={t('close')} onClose={close}>{inventory}</WoodSheet>}
    </>;
}

function HeroBag() {
    const [bag, setBag] = useState<string>();
    return <span className={screenerStyles.heroBag} ref={node => { if (node && !bag) setBag(bagImage()); }}>{bag && <img alt="" src={bag} />}</span>;
}

function NextSword({ accountLevel }: { accountLevel: number }) {
    const { level, next } = heroSword(accountLevel), from = SWORD_LEVELS[level - 1];
    return next !== null && <div className={styles.growth} aria-hidden="true"><i style={{ width: `${(accountLevel - from) / (next - from) * 100}%` }} /></div>;
}

function GearDetail({ gear: { id, lands, steps, tier }, onLand }: { gear: HeroSkill; onLand: () => void }) {
    const t = useDiscoveryText();
    const name = skillName(t, id);
    return <div ref={showDetail} className={styles.detail}>
        <h3>{t(`hero.gear.${id}.name`)}<span>{t('hero.gearLands', { name })} {t('hero.landCount', { count: lands })}</span></h3>
        <p>{t(`hero.gear.${id}.reason`)}</p>
        <ol className={styles.ladder}>{([1, 2, 3] as const).map(step => <li key={step} aria-current={step === tier ? 'step' : undefined}>
            <span className={step <= tier ? styles.itemSlot : styles.lockedSlot}><img alt="" src={gearImage(id, step)} /></span>
            <strong>{t(`hero.tier${step}`)}</strong>{t('hero.landCount', { count: steps[step - 1] })}
        </li>)}</ol>
        <button type="button" className={`${styles.pixelButton} ${styles.primary}`} onClick={onLand}>{t('hero.showLand', { name })}</button>
    </div>;
}

function SwordDetail({ accountLevel }: { accountLevel: number }) {
    const t = useDiscoveryText();
    const { level: held, next } = heroSword(accountLevel);
    const [shown, setShown] = useState(held);
    const power = SWORD_POWERS[shown - 1], compared = shown === held ? held - 1 : held;
    const gap = compared > 0 && power - SWORD_POWERS[compared - 1];
    return <div ref={showFromRow} className={styles.detail}>
        <div className={styles.swordCard} aria-live="polite">
            <div className={styles.itemSlot}><img alt="" src={swordImage(shown)} /></div>
            <div>
                <strong>{t(`hero.swords.${shown}`)}</strong>
                <p>{t('hero.swordPower')}<b>{power}</b></p>
                {gap !== false && <small>{t(shown === held ? 'hero.swordFromLast' : 'hero.swordFromHeld')} <b data-up={gap > 0 || undefined}>{gap > 0 ? '▲' : '▼'}{Math.abs(gap)}</b></small>}
            </div>
        </div>
        {next === null ? <p className={styles.hint}>{t('hero.swordDone')}</p> : <div className={styles.nextSword}>
            <span className={styles.lockedSlot}><img alt="" src={swordImage(held + 1)} /></span>
            <div><p>{t('hero.swordNextTitle')}<span>Lv.{accountLevel} → Lv.{next}</span></p><NextSword accountLevel={accountLevel} /></div>
        </div>}
        <h3>{t('hero.swordOwned')}<span>{held} / {SWORD_LEVELS.length}</span></h3>
        <ol className={styles.swordList}>{SWORD_LEVELS.slice(0, held).map((step, index) => ({ step, level: index + 1, power: SWORD_POWERS[index] })).reverse().map(({ step, level, power }) => <li key={level}>
            <button type="button" aria-pressed={level === shown} onClick={() => setShown(level)}>
                <img alt="" src={swordImage(level)} />
                <span><strong>{t(`hero.swords.${level}`)}</strong><small>{level === held ? t('hero.swordHeld') : t('hero.swordGot', { level: step })}</small></span>
                <span className={styles.growth} aria-hidden="true"><i style={{ width: `${power / SWORD_POWERS[held - 1] * 100}%` }} /></span>
                <b><span className="sr-only">{t('hero.swordPower')} </span>{power}</b>
            </button>
        </li>)}</ol>
        {next !== null && <p className={styles.hint}>{t('hero.swordHint')}</p>}
    </div>;
}

function RelicDetail({ country, record: { id, requirements } }: { country: 'KR' | 'US'; record: ReturnType<typeof progressionRecords>[number] }) {
    const t = useDiscoveryText();
    const words = buildWords(t, country);
    const skills = discoverySkillsFor(country, null, true);
    const source = collectionSources[id], cover = collectionBookImages[id];
    return <div ref={showDetail} className={styles.detail}>
        <h3>{t(`relics.${id}.name`)}</h3>
        <p>{t(`relics.${id}.reason`)}</p>
        <ul>
            <li><strong>{t(`collectionStrategies.${id}.name`)}</strong><small>{t('hero.strategy')}</small></li>
            {requirements.map(({ id: condition, level, node }) => {
                const skill = skills.find(item => item.id === condition);
                return <li key={node ?? condition}>{skill ? words.levelLabel(skill, level - 1) : t('recordLevel', { name: words.icon(condition), level })}</li>;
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
