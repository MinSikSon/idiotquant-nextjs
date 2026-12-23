'use client';

import type { BuildTranslate } from '../buildWords';
import { landImage, relicImage } from '../land/images';
import type { HeroSkill } from '../land/skills';
import type { FoundRelic } from '../land/spoils';
import { WoodDialog, woodStyle } from './WoodSheet';
import { skillName } from './HeroPanel';
import styles from './land.module.css';

export function RelicFound({ t, relic: { id, bonus }, onKeep }: { t: BuildTranslate; relic: FoundRelic; onKeep: () => void }) {
    const name = t(`relics.${id}.name`);
    return <WoodDialog label={name} onClose={onKeep}>
        <p>{t('hero.found', { name: t(`collectionStrategies.${id}.name`) })}</p>
        <div className={styles.foundSlot}><img alt="" src={relicImage(id)} /></div>
        <h2>{name}</h2>
        <p>{t(`relics.${id}.reason`)}</p>
        {bonus > 0 && <p className={styles.foundBonus}>{t('hero.bonus', { points: bonus })}</p>}
        <button type="button" data-primary className={`${styles.pixelButton} ${styles.primary}`} onClick={onKeep}>{t('hero.keep')}</button>
    </WoodDialog>;
}

export function SkillToast({ t, skill, onEnd }: { t: BuildTranslate; skill: HeroSkill; onEnd: () => void }) {
    return <div role="status" className={`${styles.wood} ${styles.skillToast}`} style={woodStyle()} onAnimationEnd={event => { if (event.target === event.currentTarget) onEnd(); }}>
        <img alt="" src={landImage(skill.land)} />
        <p><strong>{t(`hero.tier${skill.tier}`)} {skillName(t, skill.id)}</strong>{t(skill.tier === 1 ? 'hero.learned' : 'hero.raised')}</p>
    </div>;
}
