'use client';

import { useStrategyText } from '@/i18n/strategy-labels';
import { buildWords } from '../buildWords';
import { discoveryRecords, type DiscoveryRecipe } from '../discovery';
import { useDiscoveryText } from './DiscoveryEditor';
import styles from '../screener.module.css';

export function DiscoveryRecords({ country, recipe, points }: {
    country: 'KR' | 'US';
    recipe: DiscoveryRecipe;
    points: number;
}) {
    const t = useDiscoveryText();
    const strategyText = useStrategyText();
    const words = buildWords(t, country);
    const records = discoveryRecords(recipe, points).sort((a, b) => Number(b.revealed) - Number(a.revealed));
    return <section className={styles.discoveryRecords} aria-labelledby="discovery-records-title">
        <h2 id="discovery-records-title">{t('recordsTitle')}</h2>
        <div aria-live="polite">
            {records.length === 0
                ? <div className={styles.discoveryRecord} data-state="sealed">
                    <small>{t('recordSealed')}</small>
                    <strong>{t('recordUnknown')}</strong>
                    <p>{t('recordStart')}</p>
                </div>
                : <ul>{records.map(({ id, requirements, revealed }) => <li key={id}
                    className={styles.discoveryRecord} data-state={revealed ? 'open' : 'clue'}>
                    <small>{t(revealed ? 'recordOpen' : 'recordClue')}</small>
                    <strong>{revealed ? strategyText(id) : t(`recordClues.${id}`)}</strong>
                    <p>{revealed
                        ? requirements.map(skill => t('recordLevel', { name: words.icon(skill.id), level: skill.level })).join(' · ')
                        : t('recordOnePoint')}</p>
                </li>)}</ul>}
        </div>
    </section>;
}
