'use client';

import { useState } from 'react';
import { ChevronLeft } from 'lucide-react';
import { buildWords, type BuildTranslate } from '../buildWords';
import { collectionBookImages, collectionSources } from '../collectionSources';
import { discoverySkillsFor, progressionRecords, progressionRewards, recipeNodes, recipePoints, type CollectionStrategy, type DiscoveryRecipe } from '../discovery';
import { bagImage, heroImage, landImage, relicImage } from '../land/images';
import { LEANING_SHARE, heroSkills, heroStance, type HeroSkillId } from '../land/skills';
import { useDiscoveryText } from './DiscoveryEditor';
import { RewardGoals, earnedPoints, type RewardSources } from './RewardGoals';
import { useWideScreen } from './useWideScreen';
import { WoodSheet, woodStyle } from './WoodSheet';
import screenerStyles from '../screener.module.css';
import styles from './land.module.css';

export const skillName = (t: BuildTranslate, id: HeroSkillId) => id === 'clean' ? t('hero.exclude') : buildWords(t, 'KR').icon(id);

export function HeroPanel({ country, recipe, points, count, ...sources }: {
    country: 'KR' | 'US';
    recipe: DiscoveryRecipe;
    points: number;
    count: string | null;
} & RewardSources) {
    const t = useDiscoveryText();
    const wide = useWideScreen();
    const [open, setOpen] = useState(false);
    const [selected, setSelected] = useState<CollectionStrategy | null>(null);
    const records = progressionRecords(recipe);
    const rewards = progressionRewards(recipe);
    const found = records.filter(record => record.revealed);
    const missing = records.filter(record => !record.revealed).map(record => record.missing).sort((a, b) => a - b);
    const skills = heroSkills(recipeNodes(recipe));
    const { form, attack, defence } = heroStance(recipeNodes(recipe));
    const record = found.find(entry => entry.id === selected);
    const goal = rewards.discovered < 3 ? { need: 3, points: 2 } : rewards.discovered < 6 ? { need: 6, points: 4 } : null;
    const earned = earnedPoints(rewards.earned, sources);
    const close = () => { setOpen(false); setSelected(null); };

    const inventory = <>
        <div className={styles.stage}>
            <strong>{t(`hero.forms.${form}`)}</strong>
            <img alt="" src={heroImage(form)} />
            <dl>
                <dt className="sr-only">{t('hero.lands')}</dt><dd>{t('hero.landCount', { count: recipePoints(recipe) })}</dd>
                <dt className="sr-only">{t('hero.left')}</dt><dd>{Math.max(0, points - recipePoints(recipe))}P</dd>
                {count && <><dt className="sr-only">{t('hero.stocks')}</dt><dd>{count}</dd></>}
            </dl>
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
        <h3>{t('hero.skills')}<span>{skills.filter(skill => skill.tier > 0).length} / {skills.length}</span></h3>
        <ul className={styles.skills}>{skills.map(({ id, land, tier }) => <li key={id} data-tier={tier}>
            <span className={styles.slot}>{tier > 0 && <img alt="" src={landImage(land)} />}</span>
            <strong>{skillName(t, id)}</strong>{t(`hero.tier${tier}`)}
        </li>)}</ul>
        <h3>{t('hero.relics')}<span>{found.length} / {records.length}</span></h3>
        <ul className={styles.relics}>
            {found.map(({ id }) => <li key={id}><button type="button" className={styles.slot} aria-label={t(`relics.${id}.name`)} onClick={() => { setSelected(id); setOpen(true); }}><img alt="" src={relicImage(id)} /></button></li>)}
            {missing.map((need, index) => <li key={index}><span className={styles.slot} role="img" aria-label={Number.isFinite(need) ? t('hero.missing', { points: need }) : t('hero.unknown')}>{Number.isFinite(need) && `${need}P`}</span></li>)}
        </ul>
        {missing.length > 0 && <p className={styles.hint}>{t('hero.hint')} {goal && t('hero.next', { count: goal.need - rewards.discovered, points: goal.points })}</p>}
        <details className={styles.goals} open={sources.signup && !sources.signup.done}>
            <summary>{t('rewardsTitle')}<strong>+{earned} P</strong></summary>
            <RewardGoals rewards={rewards} {...sources} />
        </details>
    </>;

    return <>
        {wide && <section className={`${styles.wood} ${styles.dock} ${screenerStyles.heroDock}`} style={woodStyle()} aria-label={t('hero.title')}>
            <div className={styles.sheetBody}>{inventory}</div>
        </section>}
        <section className={screenerStyles.discoveryRewards} aria-labelledby="discovery-rewards-title">
            <h2 id="discovery-rewards-title">{t('rewardsTitle')}<strong>+{earned} P</strong></h2>
            <RewardGoals rewards={rewards} {...sources} />
        </section>
        <button type="button" className={screenerStyles.heroToggle} aria-label={t('hero.open', { count: found.length })} aria-haspopup="dialog" onClick={() => setOpen(true)}>
            <HeroBag /><span className={screenerStyles.heroToggleLabel}>{t('hero.title')}</span>{found.length > 0 && <em aria-hidden="true">{found.length}</em>}
        </button>
        {open && <WoodSheet label={record ? t(`relics.${record.id}.name`) : t('hero.title')} closeLabel={t('close')} onClose={close}>
            {record ? <RelicDetail country={country} record={record} onBack={() => setSelected(null)} /> : inventory}
        </WoodSheet>}
    </>;
}

function HeroBag() {
    const [bag, setBag] = useState<string>();
    return <span className={screenerStyles.heroBag} ref={node => { if (node && !bag) setBag(bagImage()); }}>{bag && <img alt="" src={bag} />}</span>;
}

function RelicDetail({ country, record: { id, requirements }, onBack }: { country: 'KR' | 'US'; record: ReturnType<typeof progressionRecords>[number]; onBack: () => void }) {
    const t = useDiscoveryText();
    const words = buildWords(t, country);
    const skills = discoverySkillsFor(country, null, true);
    const source = collectionSources[id], cover = collectionBookImages[id];
    return <div className={styles.relic}>
        <button type="button" className={styles.back} onClick={onBack}><ChevronLeft size={20} aria-hidden="true" />{t('hero.title')}</button>
        <div className={styles.foundSlot}><img alt="" src={relicImage(id)} /></div>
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
