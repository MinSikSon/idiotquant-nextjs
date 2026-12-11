import { STRATEGY_PRESETS_CLIENT } from '@/lib/constants/strategies';
import { scanTradingAmount } from '@/lib/utils/scanFinancials';
import { BUILD_MAX_POINTS, EMPTY_BUILD, SKILLS, maxLevel, scoreByBuild, type Build, type ConditionId, type Skill, type TreeId } from './build';
import { applyFilters, type ScreenerFilters } from './filters';

type Country = 'KR' | 'US';

export const DISCOVERY_TREES = ['value', 'quality', 'trade', 'safety', 'special'] as const;
export const STRATEGY_UNLOCKS = {
    ncav: { pbr: 2, ncav: 2 },
    low_pbr: { pbr: 3 },
    low_per: { per: 2, profit: 1 },
    s_rim: { pbr: 1, roe: 1 },
    graham_number: { graham: 1, profit: 1 },
    magic_formula: { per: 1, profit: 1, roe: 2 },
    quality_value: { profit: 1, roe: 3 },
    near_ncav: { pbr: 2, ncav: 1 },
    balanced_value: { per: 1, pbr: 1, profit: 1 },
} satisfies Record<string, Partial<Build>>;

export type DiscoveryStrategy = keyof typeof STRATEGY_UNLOCKS;
export const isDiscoveryStrategy = (value: string): value is DiscoveryStrategy => Object.hasOwn(STRATEGY_UNLOCKS, value);

export const DISCOVERY_SKILLS: readonly Skill<ConditionId>[] = [
    ...SKILLS.map((skill): Skill<ConditionId> => {
        switch (skill.id) {
            case 'mktcap': return { ...skill, tree: 'trade', tier: 1, slot: 'center', requires: undefined };
            case 'liquid': return {
                ...skill, tree: 'trade', slot: 'center', requires: { id: 'mktcap', level: 1 },
                levels: country => (country === 'KR' ? [3, 10, 30] : [0.1, 0.5, 1]).map(value => ({
                    label: String(value), patch: { minTrAmt: value },
                })),
            };
            case 'w52': return { ...skill, tree: 'trade', slot: 'center', requires: { id: 'liquid', level: 1 } };
            case 'outlier': return { ...skill, tier: 2, slot: 'center', requires: { id: 'clean', level: 1 } };
            case 'cash': return { ...skill, slot: 'left' };
            default: return skill;
        }
    }),
    { id: 'graham', tree: 'value', tier: 2, slot: 'right', icon: 'G', name: '그레이엄 기준',
        desc: '그레이엄 기준을 충족하는 종목', requires: { id: 'pbr', level: 1 },
        levels: () => [{ label: 'PER × PBR < 22.5', patch: {} }] },
    { id: 'tax', tree: 'quality', tier: 3, slot: 'right', icon: '세금', name: '법인세',
        desc: '법인세 비용이 양수인 기업', requires: { id: 'roe', level: 2 },
        levels: () => [{ label: '법인세 > 0', patch: { minIncomeTax: Number.MIN_VALUE } }] },
];

const US_ONLY_CONDITIONS = new Set<ConditionId>(['adr', 'china']);

const STRATEGY_LEVEL_LIMITS: Partial<Record<DiscoveryStrategy, Partial<Build>>> = {
    near_ncav: { ncav: 1 },
    balanced_value: { per: 2 },
};

function discoveryMaxLevel(strategy: DiscoveryRecipe['strategy'], skill: Skill<ConditionId>) {
    return (strategy ? STRATEGY_LEVEL_LIMITS[strategy]?.[skill.id] : undefined) ?? maxLevel(skill);
}

export function discoverySkillsFor(country: Country, strategy: DiscoveryRecipe['strategy']) {
    return DISCOVERY_SKILLS.filter(skill => country === 'US' || !US_ONLY_CONDITIONS.has(skill.id))
        .map(skill => ({ ...skill, levels: (market: Country) => skill.levels(market).slice(0, discoveryMaxLevel(strategy, skill)) }));
}

export function discoveryRecipeFor(country: Country, recipe: DiscoveryRecipe): DiscoveryRecipe {
    return country === 'US' ? recipe : { ...recipe, build: { ...recipe.build, adr: 0, china: 0 } };
}

export type DiscoveryRecipe = { strategy: DiscoveryStrategy | null; build: Build };
export const EMPTY_RECIPE: DiscoveryRecipe = { strategy: null, build: EMPTY_BUILD };
export const conditionLevel = (build: Partial<Build>, id: ConditionId) => build[id] ?? 0;

export function startingConditions(strategy: DiscoveryRecipe['strategy']): Build {
    return strategy ? { ...EMPTY_BUILD, ...STRATEGY_UNLOCKS[strategy] } : EMPTY_BUILD;
}

export function purchasedPoints(build: Build, floor: Build, tree?: TreeId) {
    return DISCOVERY_SKILLS.reduce((points, skill) => tree && skill.tree !== tree ? points
        : points + Math.max(0, conditionLevel(build, skill.id) - conditionLevel(floor, skill.id)), 0);
}

export function discoveryPoints(build: Build, tree?: TreeId) {
    return purchasedPoints(build, EMPTY_BUILD, tree);
}

export function conditionUnlocked(build: Build, floor: Build, { id, requires }: Skill<ConditionId>) {
    return conditionLevel(floor, id) > 0 || !requires || conditionLevel(build, requires.id) >= requires.level;
}

export function changeCondition(build: Build, floor: Build, skill: Skill<ConditionId>, nextLevel: number): Build {
    const next = { ...build, [skill.id]: Math.max(conditionLevel(floor, skill.id), Math.min(nextLevel, maxLevel(skill))) };
    for (let changed = true; changed;) {
        changed = false;
        for (const entry of DISCOVERY_SKILLS) {
            if (conditionLevel(next, entry.id) > 0 && !conditionUnlocked(next, floor, entry)) {
                next[entry.id] = 0;
                changed = true;
            }
        }
    }
    return next;
}

export function switchStrategy(recipe: DiscoveryRecipe, strategy: DiscoveryRecipe['strategy']): DiscoveryRecipe {
    const floor = startingConditions(strategy);
    const previous = startingConditions(recipe.strategy);
    let build = { ...floor };
    for (const skill of DISCOVERY_SKILLS) {
        const paid = conditionLevel(recipe.build, skill.id) - conditionLevel(previous, skill.id);
        build[skill.id] = Math.min(discoveryMaxLevel(strategy, skill), conditionLevel(floor, skill.id) + paid);
    }
    for (const skill of DISCOVERY_SKILLS) {
        if (conditionLevel(build, skill.id) && !conditionUnlocked(build, floor, skill)) {
            build = changeCondition(build, floor, skill, 0);
        }
    }
    return { strategy, build };
}

const EMPTY_FILTERS: ScreenerFilters = {
    strategies: new Set(), markets: new Set(), sectors: new Set(), q: '',
    excludeHoldings: false, excludeDeficit: false, excludePreferred: false, excludeAdr: false,
    excludeLowLiquidity: false, excludeCashBurn: false, excludeOutliers: false,
    excludeHalted: false, excludeManaged: false, excludeDelisting: false,
    maxW52Pos: 0, minTrAmt: 0, minMarketCap: 0, maxPbr: 0, maxPer: 0, minRoe: 0, minNcav: 0,
};

export function discoveryFilters(country: Country, { strategy, build }: DiscoveryRecipe): ScreenerFilters {
    const floor = startingConditions(strategy);
    const strategies = new Set<string>(strategy ? [strategy] : []);
    if (conditionLevel(build, 'graham') > conditionLevel(floor, 'graham')) strategies.add('graham_number');

    return DISCOVERY_SKILLS.reduce<ScreenerFilters>((filters, skill) => {
        const level = conditionLevel(build, skill.id);
        return level > conditionLevel(floor, skill.id) ? { ...filters, ...skill.levels(country)[level - 1].patch } : filters;
    }, { ...EMPTY_FILTERS, country, strategies });
}

// 새 발굴 조건에서 거래대금 하한을 고른 경우 값을 확인할 수 있는 종목만 남깁니다.
export function applyDiscovery<T extends Record<string, unknown>>(rows: T[], country: Country, recipe: DiscoveryRecipe): T[] {
    const filters = discoveryFilters(country, recipe);
    const matched = applyFilters(rows, filters) as T[];
    return filters.minTrAmt > 0 ? matched.filter(row => scanTradingAmount(row, country) !== null) : matched;
}

export function rankDiscovery<T extends Record<string, unknown>>(rows: T[], { strategy, build }: DiscoveryRecipe) {
    // NCAV가 열어 주는 PBR 단계는 NCAV 전략의 평가 지표가 아닙니다.
    const ranking = (strategy === 'ncav' || strategy === 'near_ncav') && build.pbr === startingConditions(strategy).pbr
        ? { ...build, pbr: 0 } : build;
    return scoreByBuild(rows, ranking);
}

export function discoverySteps({ strategy, build }: DiscoveryRecipe) {
    const floor = startingConditions(strategy);
    const steps: { recipe: DiscoveryRecipe; tree?: TreeId }[] = [{ recipe: EMPTY_RECIPE }];
    if (strategy) steps.push({ recipe: { strategy, build: floor } });
    let partial = { ...floor };
    for (const tree of DISCOVERY_TREES) {
        if (!purchasedPoints(build, floor, tree)) continue;
        partial = { ...partial };
        for (const skill of DISCOVERY_SKILLS) {
            if (skill.tree === tree) partial[skill.id] = conditionLevel(build, skill.id);
        }
        steps.push({ recipe: { strategy, build: partial }, tree });
    }
    return steps;
}

export function discoveryCode(country: Country, { strategy, build }: DiscoveryRecipe) {
    const digits = DISCOVERY_SKILLS.map(skill => conditionLevel(build, skill.id)).join('');
    return `1.${country === 'US' ? 'u' : 'k'}.${strategy ?? 'direct'}.${digits}`;
}

export function readDiscoveryCode(code: string | null) {
    const match = /^1\.([ku])\.([a-z_]+)\.(\d+)$/.exec(code ?? '');
    if (!match) return null;
    const [, market, preset, digits] = match;
    if (digits.length !== DISCOVERY_SKILLS.length || (preset !== 'direct' && !isDiscoveryStrategy(preset))) return null;
    const strategy = isDiscoveryStrategy(preset) ? preset : null;
    const country: Country = market === 'u' ? 'US' : 'KR';
    const floor = startingConditions(strategy);
    const build = { ...EMPTY_BUILD };
    DISCOVERY_SKILLS.forEach((skill, index) => { build[skill.id] = Number(digits[index]); });
    const valid = DISCOVERY_SKILLS.every(skill => {
        const level = conditionLevel(build, skill.id);
        if (country === 'KR' && US_ONLY_CONDITIONS.has(skill.id)) return level === 0;
        return level >= conditionLevel(floor, skill.id) && level <= discoveryMaxLevel(strategy, skill)
            && (level === 0 || conditionUnlocked(build, floor, skill));
    });
    // Version 1 links allowed a full budget on top of preset levels. The editor enforces the account's current total.
    if (!valid || purchasedPoints(build, floor) > BUILD_MAX_POINTS) return null;
    return { country, recipe: { strategy, build } };
}

export const DISCOVERY_PRESETS = STRATEGY_PRESETS_CLIENT.filter(preset => isDiscoveryStrategy(preset.id));
