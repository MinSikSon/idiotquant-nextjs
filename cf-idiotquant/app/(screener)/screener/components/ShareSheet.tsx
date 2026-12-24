'use client';

import { useState, type ReactNode } from 'react';
import type { BuildTranslate } from '../buildWords';
import { ToolSheet } from './ToolSheet';
import styles from './toolSheet.module.css';

export function ShareSheet({ t, path, title, preview, onClose }: { t: BuildTranslate; path: string; title: string; preview: ReactNode; onClose: () => void }) {
    const [result, setResult] = useState<'copied' | 'failed' | null>(null);
    const url = `${location.origin}${path}`;
    const copy = () => navigator.clipboard.writeText(url).then(() => setResult('copied'), () => setResult('failed'));
    const sends = 'share' in navigator;
    return <ToolSheet title={t('shareTitle')} closeLabel={t('close')} anchor='[data-tool="share"]' onClose={onClose}>
        {preview}
        {result === 'failed' && <p role="alert">{t('copyFailed')}</p>}
        <div className={styles.actions}>
            <button type="button" className={`service-button ${result === 'copied' ? styles.done : sends ? '' : 'bg-brand text-brand-on'}`} onClick={() => void copy()}>
                <span aria-live="polite">{result === 'copied' ? `✓ ${t('copyDone')}` : t('copyLink')}</span>
            </button>
            {sends && <button type="button" className="service-button bg-brand text-brand-on"
                onClick={() => void navigator.share({ title, url }).then(onClose, () => undefined)}>{t('send')}</button>}
        </div>
    </ToolSheet>;
}
