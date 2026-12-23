'use client';

import type { ReactNode } from 'react';
import type { DiscoveryRecipe } from '../discovery';
import { LandSnapshot } from './LandSnapshot';
import { useRecipeText } from './useRecipeText';
import styles from './landSnapshot.module.css';

export function BuildCard({ country, recipe, meta, action, nameless = false }: {
    country: 'KR' | 'US';
    recipe: DiscoveryRecipe;
    meta: ReactNode;
    action?: ReactNode;
    nameless?: boolean;
}) {
    const { name, conditions } = useRecipeText(country, recipe);
    return <div className={styles.card}>
        <LandSnapshot country={country} recipe={recipe} width={92} height={92} />
        <div>
            {!nameless && <p className={styles.cardHead}><strong><mark>{name}</mark></strong>{action}</p>}
            <p className={styles.cardMeta}>{meta}</p>
            {conditions.length > 0 && <p className={styles.cardConditions}>{conditions.join(' · ')}</p>}
        </div>
    </div>;
}
