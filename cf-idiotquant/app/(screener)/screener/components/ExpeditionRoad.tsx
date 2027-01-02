import type { ReactNode } from 'react';
import land from './land.module.css';
import styles from './expedition.module.css';

export type Traveler = { portrait: string; sword: string };
const LANDS = ['grass', 'dirt', 'desert', 'beach', 'snow'] as const;

export function Hero({ portrait, sword }: Traveler) {
    return <div className={land.figure}><img alt="" src={portrait} /><img alt="" className={land.sword} src={sword} /></div>;
}

export function Ground({ terrain, lit, traveler }: { terrain: typeof LANDS[number] | 'town'; lit: boolean; traveler?: Traveler }) {
    return <span className={styles.ground} data-land={terrain} data-lit={lit || undefined} aria-hidden="true">{traveler && <Hero {...traveler} />}</span>;
}

export function Road({ day, traveler, cell }: { day: number; traveler?: Traveler; cell?: (day: number, ground: ReactNode) => ReactNode }) {
    const standing = Math.max(day, 1);
    return <div className={styles.road} data-labeled={!!cell || undefined}>{LANDS.map((terrain, index) => {
        const at = index + 1, ground = <Ground key={terrain} terrain={terrain} lit={at <= day} traveler={at === standing ? traveler : undefined} />;
        return cell ? cell(at, ground) : ground;
    })}</div>;
}
