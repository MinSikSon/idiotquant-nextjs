'use client';

import type { BuildTranslate } from '../buildWords';
import { heroImage, relicImage } from '../land/images';
import type { FoundRelic, Transform } from '../land/spoils';
import { WoodDialog } from './WoodSheet';
import styles from './land.module.css';

export function RelicFound({ t, relic: { id, bonus }, onKeep }: { t: BuildTranslate; relic: FoundRelic; onKeep: () => void }) {
    const name = t(`relics.${id}.name`);
    return <WoodDialog label={name} onClose={onKeep}>
        <p>{t('hero.found', { name: t(`collectionStrategies.${id}.name`) })}</p>
        <div className={`${styles.itemSlot} ${styles.foundSlot}`}><img alt="" src={relicImage(id)} /></div>
        <h2>{name}</h2>
        <p>{t(`relics.${id}.reason`)}</p>
        <p><strong>{t(`relics.${id}.effect`)}</strong></p>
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
