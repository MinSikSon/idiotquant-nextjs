'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useStrategyText } from '@/i18n/strategy-labels';
import { STRATEGY_SKILL_CHECKS } from '@/lib/constants/strategies';
import { BUILD_POINTS } from '../build';
import { buildWords, type BuildTranslate } from '../buildWords';
import {
    DISCOVERY_PRESETS, DISCOVERY_TREES, discoverySkillsFor, changeCondition, conditionLevel, conditionUnlocked,
    discoveryCode, discoveryPoints, discoverySteps, isDiscoveryStrategy, purchasedPoints, startingConditions, applyDiscoveryLevel, withDiscoveryBuild, withoutApplied, type DiscoveryRecipe, type DiscoveryStrategy,
} from '../discovery';
import { InvestmentBuild, type MarketCount } from './InvestmentBuild';
import type { BuildResets } from './useBuildResets';
import styles from './build.module.css';

const STRATEGY_ICONS = {
    ncav: 'N', low_pbr: 'P/B', low_per: 'P/E', magic_formula: 'ROE', graham_number: 'G',
    quality_value: 'Q', near_ncav: '≈', balanced_value: '±', s_rim: 'S',
};

export function useDiscoveryText(): BuildTranslate {
    const t = useTranslations('discovery') as unknown as BuildTranslate & { has: (key: string) => boolean };
    const fallback = useTranslations('investmentBuild') as unknown as BuildTranslate;
    return useCallback<BuildTranslate>((key, values) => t.has(key) ? t(key, values) : fallback(key, values), [t, fallback]);
}

const STRATEGY_TIP_ID = 'discovery-strategy-tip';
const STRATEGY_PREVIEW_ID = 'discovery-strategy-preview';

export function DiscoveryEditor({ country, recipe, onChange, countFor, marketCountFor, onApply, applyLabel, guideRequest, points = BUILD_POINTS, resets }: {
    country: 'KR' | 'US';
    recipe: DiscoveryRecipe;
    onChange: (recipe: DiscoveryRecipe) => void;
    countFor: (recipe: DiscoveryRecipe) => number | null;
    /** 국내·미국을 함께 볼 때 시장별 종목 수. 하단 바와 스킬 시트의 레벨별 수에 쓴다. */
    marketCountFor?: (recipe: DiscoveryRecipe) => MarketCount[];
    onApply: () => void;
    applyLabel?: string;
    guideRequest: number;
    points?: number;
    resets: BuildResets;
}) {
    const t = useDiscoveryText();
    const strategyText = useStrategyText();
    const words = buildWords(t, country);
    // 다른 기본 전략을 누르면 바로 바꾸지 않고, 그 전략의 기본 조건만 찍힌 트리를 미리 보인다.
    // 적용하면 직접 찍은 스킬이 초기화되므로 초기화 버튼과 같은 횟수를 쓴다.
    const [preview, setPreview] = useState<DiscoveryRecipe | null>(null);
    const [switching, setSwitching] = useState<'busy' | 'failed' | null>(null);
    const shown = preview ?? recipe;
    const strategy = DISCOVERY_PRESETS.find(preset => preset.id === shown.strategy);
    const floor = startingConditions(shown.strategy);
    const presetChecks = shown.strategy ? STRATEGY_SKILL_CHECKS[shown.strategy] : {};
    const refund = discoveryPoints(recipe.build) - discoveryPoints(startingConditions(recipe.strategy));
    // 더 찍은 게 없거나 포인트 한도를 넘은 공유 빌드는 초기화 버튼처럼 횟수를 쓰지 않는다.
    const free = refund <= 0 || discoveryPoints(recipe.build) > points;
    const outOfResets = !free && resets.left === 0;
    const revealStrategy = useCallback((button: HTMLButtonElement | null) => {
        const rail = button?.parentElement;
        if (!button || !rail || rail.scrollWidth <= rail.clientWidth) return;
        const railBounds = rail.getBoundingClientRect();
        const card = button.getBoundingClientRect();
        if (card.left < railBounds.left || card.right > railBounds.right) {
            rail.scrollLeft += card.left - railBounds.left + (card.width - railBounds.width) / 2;
        }
    }, []);

    const title = (build: DiscoveryRecipe['build']) => {
        const groups = DISCOVERY_TREES.filter(tree => purchasedPoints(build, floor, tree)).map(tree => words.tree(tree).label);
        return [strategy ? strategyText(strategy.id) : t('direct'), ...groups].join(' · ');
    };
    const strategies = [
        { id: null, name: t('direct'), formula: t('directHint'), hint: null },
        ...DISCOVERY_PRESETS.filter(preset => isDiscoveryStrategy(preset.id)).map(preset => ({
            id: preset.id as DiscoveryStrategy, name: strategyText(preset.id),
            formula: strategyText(preset.id, 'formula', preset.formula), hint: strategyText(preset.id, 'hint', preset.hint),
        })),
    ];
    const chosen = strategies.find(item => item.id === recipe.strategy) ?? strategies[0];
    const previewed = preview && (strategies.find(item => item.id === preview.strategy) ?? strategies[0]);
    const pickStrategy = (id: DiscoveryStrategy | null) => {
        setSwitching(null);
        if (id === recipe.strategy) { setPreview(null); setTipOpen(true); return; }
        setTipOpen(false);
        setPreview({ strategy: id, build: startingConditions(id) });
    };
    const applyPreview = async () => {
        if (!preview) return;
        if (!free) {
            setSwitching('busy');
            if (!await resets.consume()) { setSwitching('failed'); return; }
        }
        setSwitching(null);
        setPreview(null);
        onChange(preview);
    };
    const icon = (id: DiscoveryStrategy | null) =>
        <span className={styles.strategyIcon} aria-hidden="true">{id ? STRATEGY_ICONS[id] : <Plus size={13} />}</span>;
    const cost = (id: DiscoveryStrategy | null) => t('treePoints', { points: discoveryPoints(startingConditions(id)) });

    // 전략을 누르면 고르면서 설명을 띄운다. 닫기·Esc·바깥을 누르면 닫는다.
    const picker = useRef<HTMLFieldSetElement>(null);
    const [tipOpen, setTipOpen] = useState(false);
    useEffect(() => {
        if (!tipOpen) return;
        const closeOutside = (event: PointerEvent) => { if (!picker.current?.contains(event.target as Node)) setTipOpen(false); };
        const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') setTipOpen(false); };
        document.addEventListener('pointerdown', closeOutside);
        document.addEventListener('keydown', closeOnEscape);
        return () => {
            document.removeEventListener('pointerdown', closeOutside);
            document.removeEventListener('keydown', closeOnEscape);
        };
    }, [tipOpen]);

    // 메일 화면처럼 ‘1 기본 전략 → 2 투자 빌드’ 번호 단계로 나눈다.
    return <div className={styles.discoverySteps}>
        <fieldset ref={picker} className={styles.strategyPicker}>
            <legend className="sr-only">{t('strategy')}</legend>
            <p aria-hidden="true" className={styles.step}><i>1</i>{t('strategy')}<small>{t('strategyStepHint')}</small></p>
            <div className={styles.strategyCards}>
                {strategies.map(({ id, name }) =>
                    <button type="button" key={id ?? 'direct'} aria-pressed={recipe.strategy === id}
                        aria-controls={tipOpen ? STRATEGY_TIP_ID : preview ? STRATEGY_PREVIEW_ID : undefined}
                        data-preview={(preview && preview.strategy === id) || undefined}
                        ref={recipe.strategy === id ? revealStrategy : undefined} disabled={discoveryPoints(startingConditions(id)) > points}
                        onClick={() => pickStrategy(id)}>
                        {icon(id)}<strong>{name}</strong><small>{cost(id)}</small>
                    </button>)}
            </div>
            {tipOpen && <div id={STRATEGY_TIP_ID} role="region" aria-live="polite" aria-label={chosen.name} className={styles.strategyTip}>
                <strong>{icon(chosen.id)}{chosen.name}<b>{cost(chosen.id)}</b></strong>
                <p>{chosen.formula}</p>
                {chosen.hint && <span>{chosen.hint}</span>}
                <button type="button" aria-label={t('close')} onClick={() => setTipOpen(false)}><X size={16} aria-hidden="true" /></button>
            </div>}
        </fieldset>
        <h2 className={styles.step}><i>2</i>{t('buildStep')}<small>{t('buildStepHint')}</small></h2>
        {previewed && <div id={STRATEGY_PREVIEW_ID} role="region" aria-live="polite" aria-label={t('switchTitle', { name: previewed.name })} className={styles.strategyPreview}>
            <div>
                <strong>{icon(previewed.id)}{t('switchTitle', { name: previewed.name })}</strong>
                <p>{previewed.formula}</p>
                <p>{refund > 0 ? t('switchRefund', { points: refund }) : t('switchNoRefund')}</p>
                {refund > 0 && free && <p>{t('resetFree')}</p>}
                {!free && (outOfResets
                    ? <p><b>{t('switchNoResets')}</b></p>
                    : resets.left !== null && <p><b>{t('resetUses', { left: resets.left, next: Math.max(0, resets.left - 1) })}</b></p>)}
                {switching === 'failed' && <p role="alert">{t('resetFailed')}</p>}
            </div>
            <button type="button" className="service-button min-h-11 px-4 text-sm font-semibold bg-brand text-brand-on"
                disabled={outOfResets || switching === 'busy'} onClick={() => void applyPreview()}>{t('switchApply', { name: previewed.name })}</button>
            <button type="button" className="service-button min-h-11 px-4 text-sm font-semibold"
                onClick={() => { setPreview(null); setSwitching(null); }}>{t('cancel')}</button>
        </div>}
        <InvestmentBuild
            country={country} initialBuild={shown.build} guideRequest={guideRequest} points={points}
            countFor={(build, full) => countFor(withoutApplied({ ...shown, build }, full))}
            onBuildChange={build => onChange(withDiscoveryBuild(recipe, build))}
            onApply={onApply}
            applyLabel={applyLabel}
            marketCountFor={marketCountFor && ((build, full) => marketCountFor(withoutApplied({ ...shown, build }, full)))}
            activation={{
                appliedLevel: id => shown.applied?.[id] ?? conditionLevel(shown.build, id),
                apply: (id, level) => onChange(applyDiscoveryLevel(recipe, id, level)),
            }}
            editor={{
                build: shown.build,
                preview: !!preview,
                translate: t,
                trees: DISCOVERY_TREES,
                skills: discoverySkillsFor(country, shown.strategy),
                floor: id => conditionLevel(floor, id),
                usesStandardPresetLevels: id => !Object.hasOwn(presetChecks, id) || (shown.strategy === 'ncav' && id === 'ncav'),
                unlocked: conditionUnlocked,
                changeLevel: (build, skill, level) => changeCondition(build, floor, skill, level),
                pointsSpent: discoveryPoints,
                title,
                sharePath: build => `/screener?r=${discoveryCode(country, { ...shown, build })}`,
                startBuild: floor,
                resets,
                funnel: build => discoverySteps({ ...shown, build }).map((step, index) => ({
                    label: step.tree ? t('funnelTree', { tree: words.tree(step.tree).label }) : index ? t('funnelStrategy') : t('funnelAll'),
                    count: countFor(step.recipe),
                })),
            }}
        />
    </div>;
}
