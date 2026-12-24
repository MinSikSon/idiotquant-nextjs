'use client';

import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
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
    const show = (item: Selected) => { setSelected(item); setOpen(true); };
    const showLand = (id: HeroSkillId) => {
        const known = recipeNodes(recipe), owned = skillLands(id).filter(land => known.has(land));
        const [nearest] = skillLands(id).filter(land => !known.has(land)).map(land => ({ land, cost: starCost(recipe, land, country) ?? Infinity }))
            .filter(({ cost }) => cost < Infinity).sort((a, b) => a.cost - b.cost);
        close();
        onLand(nearest?.land ?? owned.at(-1)!);
    };
    const slots = (side: HeroSkill['side']) => <ul data-side={side}>{skills.filter(skill => skill.side === side).map(({ id, lands: owned, tier }) => <li key={id}>
        {tier !== 0
            ? <><button type="button" className={styles.itemSlot} aria-label={`${t(`hero.gear.${id}.name`)} +${owned}`} onClick={() => show({ kind: 'gear', id })}><img alt="" src={gearImage(id, tier)} /><b>+{owned}</b></button><strong>{t(`hero.gear.${id}.name`)}</strong></>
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
        <div className={styles.stance}>
            <span data-side="attack">{t('hero.attack', { count: attack })}</span>
            <div aria-hidden="true">
                <i style={{ flexGrow: attack }} /><i style={{ flexGrow: defence }} />
                {[1 - LEANING_SHARE, LEANING_SHARE].map(share => <b key={share} style={{ left: `${share * 100}%` }} />)}
            </div>
            <span data-side="defence">{t('hero.defence', { count: defence })}</span>
        </div>
        {form === 'rookie' && <p className={styles.formHint}>{t('hero.formHint')}</p>}
        <button type="button" className={styles.swordRow} aria-label={`${swordName}, ${t('hero.swordPower')} ${SWORD_POWERS[sword.level - 1]}`} onClick={() => show({ kind: 'sword' })}>
            <span className={styles.itemSlot}><img alt="" src={swordImage(sword.level)} /></span>
            <span><strong>{swordName}</strong><small><b>{t('hero.swordPower')} {SWORD_POWERS[sword.level - 1]}</b> · {sword.next === null ? t('hero.swordDone') : t('hero.swordNext', { level: sword.next })}</small><NextSword accountLevel={accountLevel} /></span>
            <ChevronRight size={20} aria-hidden="true" />
        </button>
        <h3>{t('hero.relics')}<span>{found.length} / {records.length}</span></h3>
        <ul className={styles.relics}>
            {found.map(({ id }) => <li key={id}><button type="button" className={styles.itemSlot} aria-label={t(`relics.${id}.name`)} onClick={() => show({ kind: 'relic', id })}><img alt="" src={relicImage(id)} /></button></li>)}
            {missing.map((need, index) => <li key={index}><span className={styles.slot} role="img" aria-label={Number.isFinite(need) ? t('hero.missing', { points: need }) : t('hero.unknown')}>{Number.isFinite(need) && `${need}P`}</span></li>)}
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
        {open && <WoodSheet label={record ? t(`relics.${record.id}.name`) : gear ? `${t(`hero.gear.${gear.id}.name`)} +${gear.lands}` : selected?.kind === 'sword' ? t('hero.swordTitle') : t('hero.title')} closeLabel={t('close')} onClose={close}
            back={selected?.kind === 'sword' ? { label: t('hero.title'), onClick: () => setSelected(null) } : undefined}>
            {record ? <RelicDetail country={country} record={record} onBack={() => setSelected(null)} />
                : gear ? <GearDetail gear={gear} onBack={() => setSelected(null)} onLand={() => showLand(gear.id)} />
                : selected?.kind === 'sword' ? <SwordDetail accountLevel={accountLevel} />
                : inventory}
        </WoodSheet>}
    </>;
}

function HeroBag() {
    const [bag, setBag] = useState<string>();
    return <span className={screenerStyles.heroBag} ref={node => { if (node && !bag) setBag(bagImage()); }}>{bag && <img alt="" src={bag} />}</span>;
}

function BackToHero({ onBack }: { onBack: () => void }) {
    const t = useDiscoveryText();
    return <button type="button" className={styles.back} onClick={onBack}><ChevronLeft size={20} aria-hidden="true" />{t('hero.title')}</button>;
}

function NextSword({ accountLevel }: { accountLevel: number }) {
    const { level, next } = heroSword(accountLevel), from = SWORD_LEVELS[level - 1];
    return next !== null && <div className={styles.growth} aria-hidden="true"><i style={{ width: `${(accountLevel - from) / (next - from) * 100}%` }} /></div>;
}

function GearDetail({ gear: { id, lands, steps, tier }, onBack, onLand }: { gear: HeroSkill; onBack: () => void; onLand: () => void }) {
    const t = useDiscoveryText();
    const name = skillName(t, id);
    return <div className={styles.relic}>
        <BackToHero onBack={onBack} />
        <div className={`${styles.itemSlot} ${styles.foundSlot}`}>{tier !== 0 && <img alt="" src={gearImage(id, tier)} />}</div>
        <p>{t(`hero.gear.${id}.reason`)}</p>
        <h3>{t('hero.gearLands', { name })}<span>{t('hero.landCount', { count: lands })}</span></h3>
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
    return <>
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
    </>;
}

function RelicDetail({ country, record: { id, requirements }, onBack }: { country: 'KR' | 'US'; record: ReturnType<typeof progressionRecords>[number]; onBack: () => void }) {
    const t = useDiscoveryText();
    const words = buildWords(t, country);
    const skills = discoverySkillsFor(country, null, true);
    const source = collectionSources[id], cover = collectionBookImages[id];
    return <div className={styles.relic}>
        <BackToHero onBack={onBack} />
        <div className={`${styles.itemSlot} ${styles.foundSlot}`}><img alt="" src={relicImage(id)} /></div>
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
