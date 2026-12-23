'use client';

import type { BuildTranslate } from '../buildWords';
import { gearImage, heroImage, relicImage, swordImage } from '../land/images';
import type { HeroSkill } from '../land/skills';
import type { FoundRelic, Transform } from '../land/spoils';
import { WoodDialog, woodStyle } from './WoodSheet';
import styles from './land.module.css';

export function RelicFound({ t, relic: { id, bonus }, onKeep }: { t: BuildTranslate; relic: FoundRelic; onKeep: () => void }) {
    const name = t(`relics.${id}.name`);
    return <WoodDialog label={name} onClose={onKeep}>
        <p>{t('hero.found', { name: t(`collectionStrategies.${id}.name`) })}</p>
        <div className={`${styles.itemSlot} ${styles.foundSlot}`}><img alt="" src={relicImage(id)} /></div>
        <h2>{name}</h2>
        <p>{t(`relics.${id}.reason`)}</p>
        {bonus > 0 && <p className={styles.foundBonus}>{t('hero.bonus', { points: bonus })}</p>}
        <button type="button" data-primary className={`${styles.pixelButton} ${styles.primary}`} onClick={onKeep}>{t('hero.keep')}</button>
    </WoodDialog>;
}

export function HeroTransform({ t, transform: { from, form, attack, defence }, onClose }: { t: BuildTranslate; transform: Transform; onClose: () => void }) {
    const name = t(`hero.forms.${form}`);
    return <WoodDialog label={name} onClose={onClose}>
        <p>{t(`hero.transformed.${form}.reason`, { attack, defence })}</p>
        <div className={styles.transform}><img alt="" src={heroImage(from)} /><span aria-hidden="true">▶</span><img alt="" src={heroImage(form)} /></div>
        <h2>{name}</h2>
        <p>{t(`hero.transformed.${form}.result`)}</p>
        <button type="button" data-primary className={`${styles.pixelButton} ${styles.primary}`} onClick={onClose}>{t('hero.ok')}</button>
    </WoodDialog>;
}

function ItemToast({ image, name, text, onEnd }: { image: string; name: string; text: string; onEnd: () => void }) {
    return <div role="status" className={`${styles.wood} ${styles.itemToast}`} style={woodStyle()} onAnimationEnd={event => { if (event.target === event.currentTarget) onEnd(); }}>
        <span className={styles.itemSlot}><img alt="" src={image} /></span>
        <p><strong>{name}</strong>{text}</p>
    </div>;
}

export function SkillToast({ t, skill: { id, tier }, onEnd }: { t: BuildTranslate; skill: HeroSkill; onEnd: () => void }) {
    if (tier === 0) return null;
    return <ItemToast image={gearImage(id, tier)} name={t(`hero.gear.${id}.name`)} text={t(tier === 1 ? 'hero.learned' : 'hero.raised', { tier: t(`hero.tier${tier}`) })} onEnd={onEnd} />;
}

export function SwordToast({ t, level, onEnd }: { t: BuildTranslate; level: number; onEnd: () => void }) {
    return <ItemToast image={swordImage(level)} name={t(`hero.swords.${level}`)} text={t(level === 1 ? 'hero.swordFound' : 'hero.swordRaised')} onEnd={onEnd} />;
}
