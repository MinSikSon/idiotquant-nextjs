'use client';

import { useCallback, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { worldcupCode, worldcupFilters, worldcupRounds, type WorldcupAnswer, type WorldcupFilters, type WorldcupTranslate } from '../worldcup';

import styles from './worldcup.module.css';
import screenStyles from '../screener.module.css';

export function FilterWorldcup({ initialAnswers = [], country, loading, previewCount, onApply, onSharePathChange }: {
    initialAnswers?: WorldcupAnswer[];
    country: 'KR' | 'US';
    loading: boolean;
    previewCount: (filters: WorldcupFilters) => number;
    onApply: (filters: WorldcupFilters, answers: WorldcupAnswer[]) => void;
    onSharePathChange: (path?: string) => void;
}) {
    const t = useTranslations('screener.worldcup');
    const rounds = worldcupRounds(country, t as unknown as WorldcupTranslate);
    const [answers, setAnswers] = useState<WorldcupAnswer[]>(initialAnswers);
    const [step, setStep] = useState(initialAnswers.length === rounds.length ? initialAnswers.length : 0);
    const previousStep = useRef(step);
    const done = step === rounds.length;
    const round = rounds[step];
    const proposed = worldcupFilters(answers, country);
    const shareCode = done ? worldcupCode(country, answers) : null;
    const bindSharePath = useCallback((section: HTMLElement | null) => {
        if (!section) return;
        onSharePathChange(shareCode ? `/screener?w=${shareCode}` : undefined);
        return () => onSharePathChange(undefined);
    }, [onSharePathChange, shareCode]);
    const unknownCount = rounds.filter((_, index) => !['a', 'b'].includes(answers[index])).length;
    const focusStepHeading = useCallback((heading: HTMLHeadingElement | null) => {
        if (!heading || previousStep.current === step) return;
        previousStep.current = step;
        heading.focus({ preventScroll: true });
    }, [step]);
    const choose = (answer: WorldcupAnswer) => {
        setAnswers(previous => { const result = [...previous]; result[step] = answer; return result; });
        setStep(step + 1);
    };

    return <section ref={bindSharePath} aria-label={t('aria')} className={styles.worldcup}>
        <div className={styles.header}>
            <p>{t('title')}</p>
            <span className="tabular-nums text-neutral-500 dark:text-neutral-400">{t(country === 'US' ? 'us' : 'kr')} · {done ? t('done') : `${step + 1} / ${rounds.length}`}</span>
        </div>
        <nav aria-label={t('stepsAria')} className={styles.steps}>
            {rounds.map((item, index) => <button key={item.label} type="button" disabled={index > answers.length}
                aria-current={!done && index === step ? 'step' : undefined} onClick={() => setStep(index)}
                className={styles.step} data-complete={index < answers.length}>
                <span className="sr-only">{item.label} · {index < answers.length ? t('stepDone') : t('stepN', { step: index + 1 })}</span>
            </button>)}
        </nav>
        {!done ? <>
            <div className={styles.stage}>
                <h2 ref={focusStepHeading} tabIndex={-1} className={styles.question}>{round.question}</h2>
                <div className={styles.choices} key={step}>
                    {(['a', 'b'] as const).map(choice => <button key={`${step}-${choice}`} type="button"
                        aria-label={t('choiceAria', { choice: choice.toUpperCase(), title: round[choice].title })}
                        aria-pressed={answers[step] === choice}
                        onClick={() => choose(choice)}
                        className={styles.choice}>
                        <span className={styles.choiceArt} aria-hidden="true" style={{ backgroundPosition: `${((step % 2) * 2 + (choice === 'b' ? 1 : 0)) * 100 / 3}% ${step < 2 ? 0 : 100}%` }} />
                        <span className={styles.choiceCaption}>
                            <span className={styles.choiceTitle}>{round[choice].title}</span>
                            {answers[step] === choice && <span className={styles.choiceIndicator} aria-hidden="true">✓</span>}
                        </span>
                    </button>)}
                </div>
            </div>
            <div className={styles.controls}>
                <button type="button" className={styles.back} disabled={step === 0} onClick={() => setStep(step - 1)}><span aria-hidden="true">↶</span><span className="sr-only">{t('back')}</span></button>
                <button type="button" className={screenStyles.actionQuiet} onClick={() => choose('unknown')}>{t('skip')}</button>
            </div>
            <details key={step} className="mt-3 border-t border-neutral-200 dark:border-surface-dark-border">
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-xs text-neutral-500 focus-visible:outline-brand-ink dark:text-neutral-400">{t('details')} <span aria-hidden="true">＋</span></summary>
                <p className="pb-3 text-sm leading-relaxed text-neutral-500 dark:text-neutral-400">{round.context}</p>
            </details>
        </> : <>
            <h2 ref={focusStepHeading} tabIndex={-1} className={styles.question}>{t('applyHeading')}</h2>
            <dl className="divide-y divide-neutral-200 border-y border-neutral-200 dark:divide-surface-dark-border dark:border-surface-dark-border">
                {rounds.map((item, index) => {
                    const answer = answers[index];
                    return <div key={item.label} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 py-3">
                        <dt className="text-xs text-neutral-500 dark:text-neutral-400">{item.label}</dt>
                        <dd className="col-start-1 mt-1 text-sm font-semibold">{answer === 'a' || answer === 'b' ? item[answer].value : answer === 'neither' ? t('notApplied') : t('undecided')}</dd>
                        <dd className="col-start-2 row-start-1 row-end-3"><button type="button" className={screenStyles.actionQuiet} aria-label={t('rechooseAria', { label: item.label })} onClick={() => setStep(index)}>{t('change')}</button></dd>
                    </div>;
                })}
            </dl>
            <p className="mt-4 text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">{unknownCount > 0 ? t('unknownNote', { count: unknownCount }) : t('allApplied')} {t('restKept')}</p>
            <div className={`${screenStyles.panelSurface} my-4 p-4`} aria-live="polite">
                <p className="text-xs text-neutral-500 dark:text-neutral-400">{t('previewIntro')}</p>
                <p className="mt-1 text-2xl font-bold tracking-tight text-brand-ink">{loading ? t('checking') : t('previewCount', { count: String(previewCount(proposed)) })}</p>
            </div>
            <button type="button" disabled={loading} onClick={() => onApply(proposed, answers)} className={`${screenStyles.actionPrimary} w-full disabled:opacity-40`}>{t('apply')}</button>
            <div className="mt-2">
                <button type="button" className={screenStyles.actionQuiet} onClick={() => { setAnswers([]); setStep(0); }}>{t('restart')}</button>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">{t('editLater')}</p>
        </>}
    </section>;
}
