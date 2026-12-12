'use client';

import { useCallback } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { SKILLS, buildDigits, spentPoints, type SkillId } from '@/app/(screener)/screener/build';
import { useBuildText } from '@/app/(screener)/screener/buildText';
import buildStyles from '@/app/(screener)/screener/components/build.module.css';
import { apiRequest } from '@/lib/features/apiRequest';
import { parseMailingPreference, shortScanDate } from '@/lib/mailingPreferences';
import { useClientQuery } from '@/lib/utils/clientQuery';
import type { BuildGap as Gap, GapCheck, PriceRange } from '@/lib/research/buildGap';
import styles from './BuildGap.module.css';

type Country = 'KR' | 'US';

/** 저장한 빌드를 불러와, 있으면 이 종목을 그 빌드로 잰다. 빌드가 없거나 이 시장을 받지 않으면 null. */
async function loadGap(country: Country, ticker: string, signal: AbortSignal) {
    const settings = await apiRequest('/billing/mailing', { signal });
    const saved = settings?.success ? parseMailingPreference(settings.data?.preference) : null;
    if (!saved || !saved.markets.includes(country) || spentPoints(saved.build) === 0) return null;
    const params = new URLSearchParams({ country, ticker, build: buildDigits(saved.build) });
    const response = await fetch(`/api/build-gap?${params}`, { signal });
    const body = response.ok ? await response.json() as { gap: Gap | null } : null;
    return body?.gap ? { build: saved.build, gap: body.gap } : null;
}

/** 축 끝값. 지금 주가가 축 가운데 언저리에 오도록 주가의 두 배를 1·2·2.5·5 단위로 올린다. */
function axisEnd(price: number) {
    const unit = 10 ** Math.floor(Math.log10(price * 2));
    return [1, 2, 2.5, 5, 10].map(step => step * unit).find(value => value >= price * 2)!;
}

const percent = (value: number, end: number) => `${Math.min(100, Math.max(0, value / end * 100))}%`;
const change = (to: number, from: number) => { const n = Math.round((to / from - 1) * 100); return `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)}%`; };

export function BuildGap({ country, ticker }: { country: Country; ticker: string }) {
    const t = useTranslations('analysis.buildGap');
    const locale = useLocale();
    const words = useBuildText(country);
    const load = useCallback((signal: AbortSignal) => loadGap(country, ticker, signal), [country, ticker]);
    const { result } = useClientQuery(load);
    const loaded = result?.data;
    if (!loaded) return null;

    const { build, gap } = loaded;
    const money = (value: number) => country === 'US'
        ? `$${value.toLocaleString('en-US', { maximumFractionDigits: 2 })}`
        : t('won', { value: Math.round(value).toLocaleString('ko-KR') });
    const scanDate = shortScanDate(gap.scanDate);
    const end = axisEnd(gap.price);
    const now = percent(gap.price, end);
    const checks = [...gap.checks].sort((a, b) => Number(a.pass) - Number(b.pass));
    const passed = checks.filter(check => check.pass).length;
    const window = gap.window;
    const allPass = passed === checks.length;
    const valueText = (check: GapCheck) => {
        const v = check.value;
        if (v === null) return check.pass ? t('nowPass') : t('nowFail');
        switch (check.skill as SkillId) {
            case 'pbr': case 'per': return t('nowTimes', { value: v.toFixed(1) });
            case 'ncav': return t('nowValue', { value: v.toFixed(2) });
            case 'roe': case 'w52': return t('nowPercent', { value: Math.round(v) });
            case 'mktcap': return country === 'US' ? t('nowMillions', { value: Math.round(v).toLocaleString('en-US') }) : t('nowBillions', { value: Math.round(locale === 'en' ? v / 10 : v).toLocaleString(locale) });
            default: return t('nowValue', { value: v });
        }
    };
    const note = ({ pass, range }: GapCheck) => {
        if (!range) return pass ? t('noteAlways') : t('noteNever');
        if (range.max !== null) return pass
            ? t('notePassMax', { price: money(range.max), room: change(range.max, gap.price) })
            : t('noteFailMax', { price: money(range.max), change: change(range.max, gap.price) });
        return pass
            ? t('notePassMin', { price: money(range.min!), room: change(range.min!, gap.price) })
            : t('noteFailMin', { price: money(range.min!), change: change(range.min!, gap.price) });
    };
    const headline = allPass ? t('headAll')
        : !window ? t('headNever')
        : window.max !== null && gap.price > window.max ? t('headMax', { price: money(window.max), change: change(window.max, gap.price) })
        : t('headMin', { price: money(window.min!), change: change(window.min!, gap.price) });
    const band = (range: PriceRange) => ({ left: percent(range.min ?? 0, end), right: `calc(100% - ${percent(range.max ?? end, end)})` });
    const bandLabel = window && (window.min !== null && window.max !== null ? t('bandBoth', { min: money(window.min), max: money(window.max) })
        : window.max !== null ? t('bandMax', { price: money(window.max) })
        : window.min !== null ? t('bandMin', { price: money(window.min) }) : t('bandAny'));

    return (
        <section className={`${buildStyles.build} ${styles.card}`} aria-label={t('title')}>
            <div className={buildStyles.head}>
                <h2 className={buildStyles.title}>{t('title')}</h2>
                <span className={styles.name}>{words.buildName(build)}</span>
            </div>
            <p className={styles.lead}><b>{t('count', { passed, total: checks.length })}</b> · {headline}</p>

            <div className={styles.axis} aria-hidden>
                <span style={{ left: 0 }}>0</span>
                <span style={{ left: '50%' }}>{money(end / 2)}</span>
                <span style={{ left: '100%' }}>{money(end)}</span>
            </div>
            <div className={`${styles.axis} ${styles.nowRow}`}>
                <span style={{ left: now }}>{t('now', { price: money(gap.price) })}</span>
            </div>
            {window && bandLabel && (
                <div className={styles.passband}>
                    <i style={band(window)} />
                    <span>{bandLabel}</span>
                </div>
            )}

            <ol className={styles.rows}>
                {checks.map(check => {
                    const skill = SKILLS.find(item => item.id === check.skill)!;
                    const { range } = check;
                    const gapZone = range && !check.pass && (range.max !== null && gap.price > range.max
                        ? { left: percent(range.max, end), right: `calc(100% - ${now})` }
                        : range.min !== null && gap.price < range.min ? { left: now, right: `calc(100% - ${percent(range.min, end)})` } : null);
                    return (
                        <li key={check.skill} data-fail={!check.pass}>
                            <div className={styles.rowHead}>
                                <span className={styles.icon}>{words.icon(check.skill)}</span>
                                <b>{words.levelLabel(skill, check.level - 1)}</b>
                                <span className={styles.value}>{valueText(check)}</span>
                            </div>
                            <div className={styles.track} aria-hidden>
                                {range ? <i className={styles.okZone} style={band(range)} />
                                    : check.pass && <i className={styles.okZone} style={{ left: 0, right: 0 }} />}
                                {gapZone && <i className={styles.gapZone} style={gapZone} />}
                                <i className={styles.now} style={{ left: now }} />
                            </div>
                            <p className={styles.note}>{note(check)}</p>
                        </li>
                    );
                })}
            </ol>
            <p className={styles.legend} aria-hidden>
                <span><i className={styles.lgOk} />{t('legendPass')}</span>
                <span><i className={styles.lgGap} />{t('legendGap')}</span>
                <span><i className={styles.lgNow} />{t('legendNow')}</span>
            </p>
            {scanDate && <p className={styles.source}>{t('source', { date: scanDate })}</p>}
        </section>
    );
}
