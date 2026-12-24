'use client';

import type { LandId } from '../land/grid';
import { landImage } from '../land/images';
import styles from './toolSheet.module.css';

export type LandCard = { land: LandId; name: string };

export const LandCards = ({ lands, lost }: { lands: LandCard[]; lost?: boolean }) =>
    <ul className={styles.lands} data-lost={lost || undefined}>{lands.map(({ land, name }) => <li key={land}><img alt="" src={landImage(land)} />{name}</li>)}</ul>;
