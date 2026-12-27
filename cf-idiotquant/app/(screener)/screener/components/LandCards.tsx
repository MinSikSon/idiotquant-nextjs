'use client';

import type { LandId } from '../land/grid';
import { landImage } from '../land/images';
import { useHydrated } from './useHydrated';
import styles from './toolSheet.module.css';

export type LandCard = { land: LandId; name: string };

export function LandCards({ lands, lost, small }: { lands: LandCard[]; lost?: boolean; small?: boolean }) {
    const hydrated = useHydrated();
    return <ul className={styles.lands} data-lost={lost || undefined} data-small={small || undefined}>{lands.map(({ land, name }) => <li key={land}><img alt="" src={hydrated ? landImage(land) : undefined} />{name}</li>)}</ul>;
}
