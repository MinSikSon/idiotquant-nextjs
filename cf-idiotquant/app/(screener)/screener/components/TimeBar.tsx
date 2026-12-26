import type { CSSProperties } from 'react';
import styles from './forge.module.css';

export const TimeBar = ({ share }: { share: number }) => <i className={styles.timeBar} aria-hidden="true"><i style={{ width: `${share * 100}%` }} /></i>;

export const filling = (share: number) => ({ className: styles.filling, style: { '--filled': `${share * 100}%` } as CSSProperties });
