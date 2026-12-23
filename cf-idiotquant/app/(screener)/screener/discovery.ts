import { grahamValuation, STRATEGY_PRESETS_CLIENT, STRATEGY_SKILL_CHECKS } from '@/lib/constants/strategies';
import { scanMarketCap, scanTradingAmount } from '@/lib/utils/scanFinancials';
import { MAX_ATTENDANCE_POINTS } from '@/lib/attendance';
import { BUILD_MAX_POINTS, BUILD_POINTS, EMPTY_BUILD, SKILLS, keptAppliedLevels, maxLevel, withAppliedLevel, scoreByBuild, type AppliedLevels, type Build, type ConditionId, type ReasonWords, type Skill, type SkillId, type TreeId } from './build';
import { allocateStar, buildFromStar, decodeStar, encodeStar, hasRouteStars, sameStarLevels, starFromBuild, starNode, starNodeId, starPath, type StarBuild, type StarNodeId } from './starBuild';
import { STRATEGY_ROUTES } from './starRoutes';
import type { BuildTranslate } from './buildWords';
import { applyFilters, DEFAULT_SORT, safeNum, sortList, type ScreenerFilters } from './filters';

type Country = 'KR' | 'US';

export const DISCOVERY_TREES = ['value', 'quality', 'safety', 'special'] as const;
export const DISCOVERY_BASE_POINTS = 7;

export function discoveryBudget(mailingPoints = BUILD_POINTS) {
    return DISCOVERY_BASE_POINTS + Math.max(0, mailingPoints - BUILD_POINTS);
}

const LEGACY_STRATEGY_LEVELS = {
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

export type DiscoveryStrategy = keyof typeof LEGACY_STRATEGY_LEVELS;
export const isDiscoveryStrategy = (value: string): value is DiscoveryStrategy => Object.hasOwn(LEGACY_STRATEGY_LEVELS, value);

export const DISCOVERY_SKILLS: readonly Skill<ConditionId>[] = [
    ...SKILLS.map((skill): Skill<ConditionId> => {
        switch (skill.id) {
            case 'clean': return { ...skill, slot: 'left' };
            case 'mktcap': return { ...skill, tier: 1, slot: 'right', requires: undefined };
            case 'liquid': return {
                ...skill, slot: 'right', requires: { id: 'mktcap', level: 1 },
                levels: country => (country === 'KR' ? [3, 10, 30] : [0.1, 0.5, 1]).map(value => ({
                    label: String(value), patch: { minTrAmt: value },
                })),
            };
            case 'w52': return { ...skill, slot: 'right', requires: { id: 'liquid', level: 1 } };
            case 'outlier': return { ...skill, tier: 2, slot: 'left', requires: { id: 'clean', level: 1 } };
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

const levelsBetween = (start: number, end: number, step: number) =>
    Array.from({ length: Math.round((end - start) / step) + 1 }, (_, index) => Number((start + index * step).toFixed(2)));

export const PROGRESSION_SKILLS: readonly Skill<ConditionId>[] = DISCOVERY_SKILLS.map(skill => {
    const numeric = (key: keyof ReturnType<Skill<ConditionId>['levels']>[number]['patch'], values: number[]) =>
        values.map(value => ({ label: String(value), patch: { [key]: value } }));
    switch (skill.id) {
        case 'pbr': return { ...skill, levels: () => numeric('maxPbr', levelsBetween(1, 0.1, -0.1)) };
        case 'per': return { ...skill, levels: () => numeric('maxPer', levelsBetween(15, 5, -1)) };
        case 'ncav': return { ...skill, requires: { id: 'pbr', level: 4 }, levels: () => numeric('minNcav', levelsBetween(0.7, 1.5, 0.1)) };
        case 'roe': return { ...skill, levels: () => numeric('minRoe', levelsBetween(5, 20, 1)) };
        case 'cash': case 'tax': return { ...skill, requires: { id: 'roe', level: 6 } };
        case 'mktcap': return { ...skill, levels: country => numeric('minMarketCap', country === 'US'
            ? levelsBetween(50, 500, 25) : levelsBetween(500, 5000, 250)) };
        case 'liquid': return { ...skill, levels: country => numeric('minTrAmt', country === 'US'
            ? levelsBetween(0.1, 1, 0.1) : levelsBetween(3, 30, 3)) };
        case 'w52': return { ...skill, levels: () => numeric('maxW52Pos', levelsBetween(50, 10, -5)) };
        default: return skill;
    }
});

const US_ONLY_CONDITIONS = new Set<ConditionId>(['adr', 'china']);

const STRATEGY_LEVEL_LIMITS: Partial<Record<DiscoveryStrategy, Partial<Build>>> = {
    near_ncav: { ncav: 1 },
    balanced_value: { per: 2 },
};

function discoveryLevels(skill: Skill<ConditionId>, country: Country, strategy: DiscoveryRecipe['strategy']) {
    const levels = skill.levels(country);
    if (strategy === 'quality_value' && skill.id === 'pbr') {
        return [{ label: 'PBR < 2', patch: {} }, ...levels];
    }
    const limit = strategy ? STRATEGY_LEVEL_LIMITS[strategy]?.[skill.id] : undefined;
    return levels.slice(0, limit ?? levels.length);
}

function discoveryMaxLevel(strategy: DiscoveryRecipe['strategy'], skill: Skill<ConditionId>) {
    return discoveryLevels(skill, 'KR', strategy).length;
}

export function discoverySkillsFor(country: Country, strategy: DiscoveryRecipe['strategy'], progression = false) {
    return (progression ? PROGRESSION_SKILLS : DISCOVERY_SKILLS).filter(skill => country === 'US' || !US_ONLY_CONDITIONS.has(skill.id))
        .map(skill => ({ ...skill, levels: (market: Country) => discoveryLevels(skill, market, strategy) }));
}

export function discoveryRecipeFor(country: Country, recipe: DiscoveryRecipe): DiscoveryRecipe {
    return country === 'US' || recipe.progression ? recipe : withDiscoveryBuild(recipe, { ...recipe.build, adr: 0, china: 0 });
}

const SMALL_CAP_SKILLS: readonly Skill[] = SKILLS.map(skill => skill.id === 'mktcap' ? {
    ...skill, rank: { value: row => typeof row.market_cap === 'number' && Number.isFinite(row.market_cap) ? row.market_cap : null, better: 'low' },
} : skill);

export type KeystoneId = 'contrarian' | 'deepValue' | 'quality' | 'smallCap';
type Keystone = { anchor: StarNodeId; boost: SkillId; locks: readonly ConditionId[]; rankSkills?: readonly Skill[] };
export const KEYSTONES: Readonly<Record<KeystoneId, Keystone>> = {
    contrarian: { anchor: 'w52.3', boost: 'w52', locks: ['profit', 'roe', 'cash', 'tax'] },
    deepValue: { anchor: 'ncav.3', boost: 'ncav', locks: ['mktcap', 'liquid'] },
    quality: { anchor: 'roe.3', boost: 'roe', locks: ['pbr', 'per', 'ncav', 'graham'] },
    smallCap: { anchor: 'clean.1', boost: 'mktcap', locks: ['mktcap'], rankSkills: SMALL_CAP_SKILLS },
};
export const KEYSTONE_IDS = Object.keys(KEYSTONES) as KeystoneId[];
const readKeystone = (value: string | undefined): { keystone?: KeystoneId } | null =>
    value === undefined ? {} : Object.hasOwn(KEYSTONES, value) ? { keystone: value as KeystoneId } : null;
const KEYSTONE_WEIGHT = 2;
export type DiscoveryRecipe = { strategy: DiscoveryStrategy | null; build: Build; applied?: AppliedLevels; progression?: true; keystone?: KeystoneId; nodes?: StarBuild };
export const EMPTY_RECIPE: DiscoveryRecipe = { strategy: null, build: EMPTY_BUILD };
export const PROGRESSION_RECIPE: DiscoveryRecipe = { ...EMPTY_RECIPE, progression: true };
export const conditionLevel = (build: Partial<Build>, id: ConditionId) => build[id] ?? 0;
const skillsById = new Map(DISCOVERY_SKILLS.map(skill => [skill.id, skill]));
const progressionSkillsById = new Map(PROGRESSION_SKILLS.map(skill => [skill.id, skill]));

export function startingConditions(strategy: DiscoveryRecipe['strategy']): Build {
    if (!strategy) return EMPTY_BUILD;
    const build: Build = { ...EMPTY_BUILD, ...LEGACY_STRATEGY_LEVELS[strategy] };
    if (strategy === 'quality_value') build.pbr = 1;
    const allocateRequirement = ({ requires }: Skill<ConditionId>) => {
        if (!requires) return;
        build[requires.id] = Math.max(conditionLevel(build, requires.id), requires.level);
        allocateRequirement(skillsById.get(requires.id)!);
    };
    for (const skill of DISCOVERY_SKILLS) {
        if (conditionLevel(build, skill.id) > 0) allocateRequirement(skill);
    }
    return build;
}

function extendedStar(nodes: StarBuild | undefined, build: Build) {
    if (!nodes) return null;
    let star = nodes;
    for (const skill of PROGRESSION_SKILLS) {
        const target = starNodeId(skill.id, conditionLevel(build, skill.id));
        if (target && !star.has(target)) star = allocateStar(star, target, Infinity);
    }
    return sameStarLevels(star, build) ? star : null;
}

const withApplied = ({ strategy, progression, keystone, nodes }: DiscoveryRecipe, build: Build, applied: AppliedLevels): DiscoveryRecipe => {
    const star = progression ? (nodes && sameStarLevels(nodes, build) ? nodes : extendedStar(nodes, build) ?? starFromBuild(build)) : undefined;
    const recipe = { strategy, build, ...(progression ? { progression } : {}), ...(keystone ? { keystone } : {}), ...(star ? { nodes: star } : {}) };
    return Object.keys(applied).length ? { ...recipe, applied } : recipe;
};

export function withDiscoveryBuild(recipe: DiscoveryRecipe, build: Build): DiscoveryRecipe {
    const { build: previous, applied } = recipe;
    const kept = recipe.progression
        ? Object.fromEntries(Object.entries(applied ?? {}).filter(([id, level]) => level! < conditionLevel(build, id as ConditionId)))
        : keptAppliedLevels(previous, build, applied ?? {});
    return withApplied(recipe, build, kept);
}

export const withStar = (recipe: DiscoveryRecipe, nodes: StarBuild): DiscoveryRecipe =>
    withDiscoveryBuild({ ...recipe, nodes }, buildFromStar(nodes));

export function switchedRecipe(recipe: DiscoveryRecipe): DiscoveryRecipe {
    if (!recipe.progression || !recipe.applied) return recipe;
    const off = Object.entries(recipe.applied).filter(([, level]) => level === 0);
    return { ...recipe, applied: off.length ? Object.fromEntries(off) : undefined };
}

const recipeStar = (recipe: DiscoveryRecipe) =>
    recipe.nodes && sameStarLevels(recipe.nodes, recipe.build) ? recipe.nodes : undefined;

export const recipePoints = (recipe: DiscoveryRecipe) => (recipeStar(recipe)?.size ?? discoveryPoints(recipe.build)) + (recipe.keystone ? 1 : 0);

export const conditionActive = (recipe: DiscoveryRecipe, skill: Skill<ConditionId>) => conditionLevel(recipe.build, skill.id) > 0
    && (recipe.progression && recipeStar(recipe) ? true : conditionUnlocked(recipe.build, skill, recipe.progression));

const countryBlocked = (locks: readonly ConditionId[], country: Country): ReadonlySet<ConditionId> =>
    new Set([...locks, ...(country === 'KR' ? US_ONLY_CONDITIONS : [])]);

export const starBlocked = (recipe: DiscoveryRecipe, country: Country) =>
    countryBlocked(recipe.keystone ? KEYSTONES[recipe.keystone].locks : [], country);

export const recipeNodes = (recipe: DiscoveryRecipe) => recipeStar(recipe) ?? starFromBuild(recipe.build);

export const starCost = (recipe: DiscoveryRecipe, target: StarNodeId, country: Country) =>
    starPath(recipeNodes(recipe), target, starBlocked(recipe, country))?.length ?? null;

export function takeStar(recipe: DiscoveryRecipe, target: StarNodeId, budget: number, country: Country) {
    const nodes = recipeNodes(recipe);
    const path = starPath(nodes, target, starBlocked(recipe, country));
    return !path?.length || recipePoints(recipe) + path.length > budget ? recipe : withStar(recipe, new Set([...nodes, ...path]));
}

export const keystonePath = (nodes: StarBuild, id: KeystoneId, country: Country) =>
    starPath(nodes, KEYSTONES[id].anchor, countryBlocked(KEYSTONES[id].locks, country));

const hasLockedStar = (nodes: StarBuild, id: KeystoneId) => [...nodes].some(node => KEYSTONES[id].locks.includes(starNode(node).condition));

export function keystoneCost(recipe: DiscoveryRecipe, id: KeystoneId, country: Country) {
    const nodes = recipeNodes(recipe);
    if (!recipe.progression || recipe.keystone || hasLockedStar(nodes, id)) return null;
    const path = keystonePath(nodes, id, country);
    return path ? path.length + 1 : null;
}

export type KeystoneState = 'taken' | 'other' | 'locked' | 'unreachable' | 'points' | 'ready';

export function keystoneState(recipe: DiscoveryRecipe, id: KeystoneId, budget: number, country: Country): KeystoneState {
    if (recipe.keystone === id) return 'taken';
    if (recipe.keystone) return 'other';
    if (hasLockedStar(recipeNodes(recipe), id)) return 'locked';
    const cost = keystoneCost(recipe, id, country);
    if (cost === null) return 'unreachable';
    return recipePoints(recipe) + cost > budget ? 'points' : 'ready';
}

export function takeKeystone(recipe: DiscoveryRecipe, id: KeystoneId, budget: number, country: Country) {
    if (keystoneState(recipe, id, budget, country) !== 'ready') return recipe;
    const nodes = recipeNodes(recipe);
    return withStar({ ...recipe, keystone: id }, new Set([...nodes, ...keystonePath(nodes, id, country)!]));
}

function anchoredKeystone(recipe: DiscoveryRecipe, country: Country) {
    if (!recipe.keystone) return recipe;
    const nodes = recipeNodes(recipe);
    const path = hasLockedStar(nodes, recipe.keystone) ? null : keystonePath(nodes, recipe.keystone, country);
    return !path ? null : path.length ? withStar(recipe, new Set([...nodes, ...path])) : recipe;
}

export const withoutApplied = (recipe: DiscoveryRecipe, full?: ConditionId): DiscoveryRecipe =>
    full ? applyDiscoveryLevel(recipe, full, conditionLevel(recipe.build, full)) : recipe;

export function applyDiscoveryLevel(recipe: DiscoveryRecipe, id: ConditionId, level: number): DiscoveryRecipe {
    const { build, applied } = recipe;
    const bounded = Math.max(0, Math.min(conditionLevel(build, id), Math.trunc(level)));
    return withApplied(recipe, build, withAppliedLevel(build, applied ?? {}, id, bounded));
}

export const keystoneLocks = (recipe: DiscoveryRecipe, skill: Skill<ConditionId>) =>
    !!recipe.keystone && KEYSTONES[recipe.keystone].locks.includes(skill.id);

export function discoveryTitle(build: Build, strategy: string | null, treeLabel: (tree: TreeId) => string, unnamed: string) {
    const groups = DISCOVERY_TREES.filter(tree => discoveryPoints(build, tree)).map(treeLabel);
    return (strategy ? [strategy, ...groups] : groups).join(' · ') || unnamed;
}

export const recipeTitle = (recipe: DiscoveryRecipe, t: BuildTranslate, strategyLabel: (id: DiscoveryStrategy) => string) =>
    discoveryTitle(recipe.build, recipe.keystone ? t(`keystones.${recipe.keystone}.name`) : recipe.strategy && strategyLabel(recipe.strategy),
        tree => t(`trees.${tree}.label`), t('unnamed'));

export function recipeConditions(country: Country, recipe: DiscoveryRecipe) {
    return discoverySkillsFor(country, recipe.strategy, recipe.progression).flatMap(skill => {
        const invested = conditionLevel(recipe.build, skill.id);
        const level = conditionActive(recipe, skill) ? Math.min(invested, recipe.applied?.[skill.id] ?? invested) : 0;
        return level > 0 ? [{ skill, level }] : [];
    });
}

export function purchasedPoints(build: Build, floor: Build, tree?: TreeId) {
    return DISCOVERY_SKILLS.reduce((points, skill) => tree && skill.tree !== tree ? points
        : points + Math.max(0, conditionLevel(build, skill.id) - conditionLevel(floor, skill.id)), 0);
}

export function discoveryPoints(build: Build, tree?: TreeId) {
    return purchasedPoints(build, EMPTY_BUILD, tree);
}

export function conditionUnlocked(build: Build, { requires }: Skill<ConditionId>, progression = false): boolean {
    return !requires || (conditionLevel(build, requires.id) >= requires.level
        && conditionUnlocked(build, (progression ? progressionSkillsById : skillsById).get(requires.id)!, progression));
}

function activeLevel(recipe: DiscoveryRecipe, skill: Skill<ConditionId>) {
    const level = conditionLevel(recipe.build, skill.id);
    return conditionActive(recipe, skill) ? Math.min(level, recipe.applied?.[skill.id] ?? level) : 0;
}

export function changeCondition(build: Build, floor: Build, skill: Skill<ConditionId>, nextLevel: number, progression = false): Build {
    if (progression && nextLevel < conditionLevel(build, skill.id)) return build;
    if (nextLevel > conditionLevel(build, skill.id) && !conditionUnlocked(build, skill, progression)) return build;
    const next = { ...build, [skill.id]: Math.max(conditionLevel(floor, skill.id), Math.min(nextLevel, maxLevel(skill))) };
    for (let changed = true; changed;) {
        changed = false;
        for (const entry of progression ? PROGRESSION_SKILLS : DISCOVERY_SKILLS) {
            if (conditionLevel(next, entry.id) > 0 && !conditionUnlocked(next, entry, progression)) {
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
        if (conditionLevel(build, skill.id) && !conditionUnlocked(build, skill)) {
            build = changeCondition(build, floor, skill, 0);
        }
    }
    return withDiscoveryBuild({ ...recipe, strategy }, build);
}

const EMPTY_FILTERS: ScreenerFilters = {
    strategies: new Set(), markets: new Set(), sectors: new Set(), q: '',
    excludeHoldings: false, excludeDeficit: false, excludePreferred: false, excludeAdr: false,
    excludeLowLiquidity: false, excludeCashBurn: false, excludeOutliers: false,
    excludeHalted: false, excludeManaged: false, excludeDelisting: false,
    maxW52Pos: 0, minTrAmt: 0, minMarketCap: 0, maxPbr: 0, maxPer: 0, minRoe: 0, minNcav: 0,
};

export function applyDiscovery<T extends Record<string, unknown>>(rows: T[], country: Country, recipe: DiscoveryRecipe): T[] {
    const { strategy } = recipe;
    const floor = startingConditions(strategy);
    const presetChecks: Partial<Record<ConditionId, (row: T) => boolean>> = strategy ? STRATEGY_SKILL_CHECKS[strategy] : {};
    const profitDisabled = recipe.applied?.profit === 0;
    const checks: ((row: T) => boolean)[] = [];
    const filters = discoverySkillsFor(country, strategy, recipe.progression).reduce<ScreenerFilters>((filters, skill) => {
        const level = activeLevel(recipe, skill);
        if (level === 0) return filters;
        const presetCheck = presetChecks[skill.id];
        if (presetCheck) checks.push(presetCheck);
        else if (skill.id === 'graham') {
            checks.push(grahamValuation);
            if (!profitDisabled) checks.push(STRATEGY_SKILL_CHECKS.graham_number.profit);
        }
        if (presetCheck && level <= conditionLevel(floor, skill.id)) return filters;
        const { maxPer, ...patch } = skill.levels(country)[level - 1].patch;
        if (maxPer && profitDisabled) checks.push(row => safeNum(row.per) > 0 && safeNum(row.per) <= maxPer);
        return { ...filters, ...patch, maxPer: maxPer && !profitDisabled ? maxPer : filters.maxPer };
    }, { ...EMPTY_FILTERS, country });

    const matched = applyFilters(rows, filters) as T[];
    return matched.filter(row => checks.every(check => check(row))
        && (filters.minTrAmt === 0 || scanTradingAmount(row, country) !== null));
}

export function droppedByDiscovery<T extends Record<string, unknown>>(rows: T[], country: Country, from: DiscoveryRecipe, to: DiscoveryRecipe, size: number) {
    const kept = new Set(applyDiscovery(rows, country, to));
    const dropped = applyDiscovery(rows, country, from).filter(row => !kept.has(row));
    return { count: dropped.length, top: dropped.sort((a, b) => scanMarketCap(b, country) - scanMarketCap(a, country)).slice(0, size) };
}

export function rankDiscovery<T extends Record<string, unknown>>(rows: T[], recipe: DiscoveryRecipe, words?: ReasonWords) {
    const ranking = { ...recipe.build };
    for (const skill of recipe.progression ? PROGRESSION_SKILLS : DISCOVERY_SKILLS) ranking[skill.id] = activeLevel(recipe, skill);
    if (recipe.strategy === 'quality_value') ranking.pbr = Math.max(0, ranking.pbr - 1);
    const keystone = recipe.keystone && KEYSTONES[recipe.keystone];
    if (keystone) ranking[keystone.boost] = Math.max(1, ranking[keystone.boost]) * KEYSTONE_WEIGHT;
    return scoreByBuild(rows, ranking, words, keystone ? keystone.rankSkills : undefined);
}

export const TRIAL_PICKS = 5;

export type RankStep = { label: string; stocks: { ticker: string; name: string }[] };

export function rankSteps<T extends Record<string, unknown>>(rows: T[], country: Country, steps: { label: string; recipe: DiscoveryRecipe }[], size: number, nameOf: (row: T) => string = row => String(row.name)): RankStep[] {
    return steps.map(({ label, recipe }) => ({
        label,
        stocks: topDiscovery(rows, country, recipe).ranked.slice(0, size).map(({ row }) => ({ ticker: String(row.ticker), name: nameOf(row) })),
    }));
}

export function topDiscovery<T extends Record<string, unknown>>(rows: T[], country: Country, recipe: DiscoveryRecipe, words?: ReasonWords) {
    const matching = sortList([...applyDiscovery(rows, country, recipe)], DEFAULT_SORT, 'desc') as T[];
    const ranked = rankDiscovery(matching, recipe, words) ?? matching.map(row => ({ row, score: null, reasons: [] }));
    return { total: matching.length, ranked };
}

export function discoverySteps(recipe: DiscoveryRecipe) {
    const { strategy, build } = recipe;
    const floor = startingConditions(strategy);
    const steps: { recipe: DiscoveryRecipe; tree?: TreeId }[] = [{ recipe: recipe.progression ? PROGRESSION_RECIPE : EMPTY_RECIPE }];
    if (strategy) steps.push({ recipe: withDiscoveryBuild(recipe, floor) });
    let partial = { ...floor };
    for (const tree of DISCOVERY_TREES) {
        if (!purchasedPoints(build, floor, tree)) continue;
        partial = { ...partial };
        for (const skill of DISCOVERY_SKILLS) {
            if (skill.tree === tree) partial[skill.id] = conditionLevel(build, skill.id);
        }
        steps.push({ recipe: withDiscoveryBuild(recipe, partial), tree });
    }
    return steps;
}

export function discoveryCode(country: Country, recipe: DiscoveryRecipe) {
    const { strategy, build, applied, progression, keystone } = recipe;
    if (progression) {
        const nodes = recipeStar(recipe) ?? starFromBuild(build);
        const branched = hasRouteStars(nodes);
        const digits = encodeStar(nodes, !branched);
        const flags = PROGRESSION_SKILLS.map(skill => {
            const level = applied?.[skill.id];
            return level === undefined || level >= conditionLevel(build, skill.id) ? '0' : (level + 1).toString(36);
        }).join('');
        return `${branched ? 5 : 4}.${country === 'US' ? 'u' : 'k'}.${digits}.${flags}${keystone ? `.${keystone}` : ''}`;
    }
    const digits = DISCOVERY_SKILLS.map(skill => conditionLevel(build, skill.id)).join('');
    const flags = DISCOVERY_SKILLS.map(skill => {
        const level = applied?.[skill.id];
        return level === undefined || level >= conditionLevel(build, skill.id) ? '0' : String(level + 1);
    }).join('');
    return `2.${country === 'US' ? 'u' : 'k'}.${strategy ?? 'direct'}.${digits}.${flags}`;
}

const readAppliedFlags = (build: Build, flags: string) => {
    if (flags.length !== PROGRESSION_SKILLS.length) return null;
    const applied: AppliedLevels = {};
    for (const [index, skill] of PROGRESSION_SKILLS.entries()) {
        const flag = parseInt(flags[index], 36);
        if (Number.isNaN(flag) || flag > conditionLevel(build, skill.id)) return null;
        if (flag) applied[skill.id] = flag - 1;
    }
    return applied;
};

const PROGRESSION_BUDGET = discoveryBudget(BUILD_MAX_POINTS) + MAX_ATTENDANCE_POINTS;

export function readDiscoveryCode(code: string | null) {
    const star = /^(4|5)\.([ku])\.([0-9a-v]+)\.([0-9a-z]+)(?:\.([a-zA-Z]+))?$/.exec(code ?? '');
    if (star) {
        const [, version, market, digits, flags, keystoneCode] = star;
        const nodes = decodeStar(digits, undefined, version === '4');
        const keystone = readKeystone(keystoneCode);
        if (!nodes || !keystone) return null;
        const build = buildFromStar(nodes);
        const applied = readAppliedFlags(build, flags);
        if (!applied || !canReachRecipe({ ...PROGRESSION_RECIPE, nodes, build, ...keystone }, PROGRESSION_BUDGET)) return null;
        const country = market === 'u' ? 'US' as const : 'KR' as const;
        const recipe = anchoredKeystone(withApplied({ ...PROGRESSION_RECIPE, nodes, ...keystone }, build, applied), country);
        return recipe && { country, recipe };
    }
    const progress = /^3\.([ku])\.direct\.([0-9a-z]+)\.([0-9a-z]+)(?:\.([a-zA-Z]+))?$/.exec(code ?? '');
    if (progress) {
        const [, market, digits, flags, keystoneCode] = progress;
        const keystone = readKeystone(keystoneCode);
        if (!keystone) return null;
        if (digits.length !== PROGRESSION_SKILLS.length || flags.length !== PROGRESSION_SKILLS.length) return null;
        const build = { ...EMPTY_BUILD };
        const applied: AppliedLevels = {};
        for (const [index, skill] of PROGRESSION_SKILLS.entries()) {
            build[skill.id] = parseInt(digits[index], 36);
            const flag = parseInt(flags[index], 36);
            if (build[skill.id]! > maxLevel(skill) || flag > build[skill.id]!) return null;
            if (flag) applied[skill.id] = flag - 1;
        }
        if (PROGRESSION_SKILLS.some(skill => conditionLevel(build, skill.id) > 0 && !conditionUnlocked(build, skill, true))
            || !canReachProgression(build, PROGRESSION_BUDGET)) return null;
        const country = market === 'u' ? 'US' as const : 'KR' as const;
        const recipe = anchoredKeystone(withApplied({ ...PROGRESSION_RECIPE, ...keystone }, build, applied), country);
        return recipe && { country, recipe };
    }
    const match = /^(1|2)\.([ku])\.([a-z_]+)\.(\d+)(?:\.([0-3]+))?$/.exec(code ?? '');
    if (!match) return null;
    const [, version, market, preset, digits, flags] = match;
    const legacy = version === '1';
    if (digits.length !== DISCOVERY_SKILLS.length || (legacy ? flags !== undefined : flags?.length !== DISCOVERY_SKILLS.length)
        || (preset !== 'direct' && !isDiscoveryStrategy(preset))) return null;
    const strategy = isDiscoveryStrategy(preset) ? preset : null;
    const country: Country = market === 'u' ? 'US' : 'KR';
    const floor = startingConditions(strategy);
    const linkFloor: Build = legacy && strategy ? { ...EMPTY_BUILD, ...LEGACY_STRATEGY_LEVELS[strategy] } : floor;
    const build = { ...EMPTY_BUILD };
    DISCOVERY_SKILLS.forEach((skill, index) => { build[skill.id] = Number(digits[index]); });
    const valid = DISCOVERY_SKILLS.every((skill, index) => {
        const level = conditionLevel(build, skill.id);
        const flag = Number(flags?.[index] ?? 0);
        if (country === 'KR' && US_ONLY_CONDITIONS.has(skill.id)) return level === 0 && !flag;
        const max = legacy && strategy === 'quality_value' && skill.id === 'pbr' ? maxLevel(skill) : discoveryMaxLevel(strategy, skill);
        if (level < conditionLevel(linkFloor, skill.id) || level > max) return false;
        if (flag && flag - 1 >= level) return false;
        if (level === 0) return true;
        if (!legacy) return conditionUnlocked(build, skill);
        const { requires } = skill;
        return conditionLevel(linkFloor, skill.id) > 0 || !requires || conditionLevel(build, requires.id) >= requires.level;
    });
    if (!valid || purchasedPoints(build, linkFloor) > BUILD_MAX_POINTS) return null;
    const applied: AppliedLevels = Object.fromEntries(DISCOVERY_SKILLS.flatMap((skill, index) =>
        flags && flags[index] !== '0' ? [[skill.id, Number(flags[index]) - 1]] : []));
    if (legacy && strategy) {
        const checks = STRATEGY_SKILL_CHECKS[strategy];
        for (const { id } of DISCOVERY_SKILLS) {
            const level = conditionLevel(build, id);
            const base = conditionLevel(floor, id);
            build[id] = strategy === 'quality_value' && id === 'pbr' ? level + base : Math.max(level, base);
            if (base > 0 && level <= conditionLevel(linkFloor, id) && !Object.hasOwn(checks, id)) applied[id] = 0;
        }
    }
    return { country, recipe: withDiscoveryBuild({ strategy, build, applied }, build) };
}

export const DISCOVERY_PRESETS = STRATEGY_PRESETS_CLIENT.filter(preset => isDiscoveryStrategy(preset.id));

const LEGACY_PROGRESSION_REQUIREMENTS: Record<DiscoveryStrategy, Partial<Build>> = {
    near_ncav: { pbr: 4, ncav: 1 },
    ncav: { pbr: 4, ncav: 4 },
    low_pbr: { pbr: 6 },
    low_per: { pbr: 1, per: 6, profit: 1 },
    s_rim: { pbr: 1, profit: 1, roe: 1 },
    graham_number: { pbr: 1, graham: 1, profit: 1 },
    magic_formula: { pbr: 1, per: 1, profit: 1, roe: 6 },
    quality_value: { profit: 1, roe: 11 },
    balanced_value: { pbr: 1, per: 1, profit: 1 },
};

const NEW_PROGRESSION_REQUIREMENTS = {
    graham_net_net: { pbr: 4, ncav: 9 },
    extreme_value: { per: 11, pbr: 6 },
    contrarian_value: { mktcap: 1, liquid: 1, w52: 5, pbr: 1 },
    profitable_bottom: { mktcap: 1, liquid: 1, w52: 7, profit: 1 },
    cash_quality: { profit: 1, roe: 6, cash: 1 },
    high_return_value: { profit: 1, roe: 11, per: 6 },
    asset_quality: { pbr: 4, profit: 1, roe: 6 },
    defensive_value: { clean: 1, outlier: 1, per: 4, pbr: 1 },
    margin_of_safety: { pbr: 4, graham: 1, ncav: 4, profit: 1 },
    profitable_value: { profit: 1, roe: 6, per: 6 },
} satisfies Record<string, Partial<Build>>;

const PROGRESSION_REQUIREMENTS = { ...LEGACY_PROGRESSION_REQUIREMENTS, ...NEW_PROGRESSION_REQUIREMENTS };
export type CollectionStrategy = keyof typeof PROGRESSION_REQUIREMENTS;

export const strategyDiscoveryReward = (id: CollectionStrategy) => Object.hasOwn(LEGACY_PROGRESSION_REQUIREMENTS, id) ? 2 : 1;

const hasRequirements = (build: Build, required: Partial<Build>) =>
    Object.entries(required).every(([id, level]) => conditionLevel(build, id as ConditionId) >= level!);

export type CollectionRequirement = { id: ConditionId; level: number; node?: StarNodeId };

const canonicalTerminal: Partial<Record<CollectionStrategy, StarNodeId>> = {
    ncav: 'ncav.4', graham_net_net: 'ncav.9', low_per: 'per.6',
};

export function progressionRecords(recipe: DiscoveryRecipe) {
    const ids = recipe.progression ? Object.keys(PROGRESSION_REQUIREMENTS) : Object.keys(LEGACY_PROGRESSION_REQUIREMENTS);
    const nodes = recipe.progression ? recipeNodes(recipe) : undefined;
    return (ids as CollectionStrategy[]).map(id => {
        const required = recipe.progression ? PROGRESSION_REQUIREMENTS[id] : startingConditions(id as DiscoveryStrategy);
        const requirements: CollectionRequirement[] = DISCOVERY_SKILLS.flatMap(skill => {
            const level = conditionLevel(required, skill.id);
            return level > 0 ? [{ id: skill.id, level }] : [];
        });
        const terminal = recipe.progression ? canonicalTerminal[id] : undefined;
        if (terminal) {
            const requirement = requirements.find(entry => entry.id === starNode(terminal).condition);
            if (requirement) requirement.node = terminal;
        }
        const missing = requirements.reduce((sum, entry) => sum + (entry.node && nodes
            ? (nodes.has(entry.node) ? 0 : Math.max(1, entry.level - conditionLevel(recipe.build, entry.id)))
            : Math.max(0, entry.level - conditionLevel(recipe.build, entry.id))), 0);
        const route = recipe.progression && STRATEGY_ROUTES[id as keyof typeof STRATEGY_ROUTES];
        if (route && nodes) {
            const routeRequirements = route.map(node => ({ id: starNode(node).condition, level: starNode(node).level, node }));
            let preview = nodes;
            for (const node of route) preview = allocateStar(preview, node, Infinity, starBlocked(recipe, 'US'));
            const routeMissing = route.every(node => preview.has(node)) ? preview.size - nodes.size : Infinity;
            if (id === 'profitable_value' || routeMissing < missing || routeMissing === 0) {
                return { id, requirements: routeRequirements, revealed: routeMissing === 0, missing: routeMissing };
            }
        }
        return { id, requirements, revealed: missing === 0, missing };
    });
}

export function progressionRewards(recipe: DiscoveryRecipe) {
    const revealed = progressionRecords(recipe).filter(record => record.revealed);
    const discovered = revealed.length;
    const discoveryPoints = revealed.reduce((sum, record) => sum + strategyDiscoveryReward(record.id), 0);
    const skilled = DISCOVERY_SKILLS.filter(skill => conditionLevel(recipe.build, skill.id) > 0).length;
    return { discovered, skilled, earned: discoveryPoints + (skilled >= 3 ? 1 : 0) + (discovered >= 3 ? 2 : 0) + (discovered >= 6 ? 4 : 0) };
}

export function canReachProgression(target: Build, base: number, targetPoints = discoveryPoints(target)) {
    const pointsFor = (build: Build) => base + progressionRewards({ ...PROGRESSION_RECIPE, build }).earned;
    if (targetPoints > pointsFor(target)) return false;
    const goals = Object.entries(PROGRESSION_REQUIREMENTS).filter(([id, required]) => id !== 'profitable_value' && hasRequirements(target, required)).map(([, required]) => required);
    const trained = PROGRESSION_SKILLS.filter(skill => conditionLevel(target, skill.id) > 0);
    const prerequisiteBuild = (skill: Skill<ConditionId>) => {
        const required: Partial<Build> = { [skill.id]: 1 };
        for (let current = skill; current.requires;) {
            required[current.requires.id] = current.requires.level;
            current = progressionSkillsById.get(current.requires.id)!;
        }
        return required;
    };
    const merge = (build: Build, required: Partial<Build>) => ({
        ...build, ...Object.fromEntries(Object.entries(required).map(([id, level]) =>
            [id, Math.max(conditionLevel(build, id as ConditionId), level!)])),
    });
    const diversity = trained.map(prerequisiteBuild);
    const seen = new Set<string>();
    const search = (build: Build): boolean => {
        const budget = pointsFor(build);
        if (targetPoints <= budget) return true;
        const key = PROGRESSION_SKILLS.map(skill => conditionLevel(build, skill.id).toString(36)).join('');
        if (seen.has(key)) return false;
        seen.add(key);
        const next = goals.filter(goal => !hasRequirements(build, goal)).map(goal => merge(build, goal));
        const count = trained.filter(skill => conditionLevel(build, skill.id) > 0).length;
        if (count < 3) next.push(...diversity.filter(goal => !hasRequirements(build, goal)).map(goal => merge(build, goal)));
        return next.some(candidate => discoveryPoints(candidate) <= budget && search(candidate));
    };
    return search(EMPTY_BUILD);
}

export function canReachRecipe(recipe: DiscoveryRecipe, base: number) {
    const target = recipeNodes(recipe);
    if (!hasRouteStars(target)) return canReachProgression(recipe.build, base, recipePoints(recipe));
    const cost = recipePoints(recipe);
    if (cost > base + progressionRewards(recipe).earned) return false;
    const records = progressionRecords(recipe).filter(record => record.revealed);
    const goals: CollectionRequirement[][] = records.map(record => record.requirements);
    for (const { id } of records) {
        const terminal = canonicalTerminal[id];
        const required = PROGRESSION_REQUIREMENTS[id];
        if (terminal && target.has(terminal) && hasRequirements(recipe.build, required)) {
            goals.push(DISCOVERY_SKILLS.flatMap(skill => {
                const level = conditionLevel(required, skill.id);
                return level ? [{ id: skill.id, level, ...(skill.id === starNode(terminal).condition ? { node: terminal } : {}) }] : [];
            }));
        }
    }
    const reachable = (current: StarBuild, requirements: CollectionRequirement[]) => {
        let next = current;
        for (const requirement of requirements) {
            const candidates = requirement.node ? [requirement.node] : [...target].filter(id => {
                const node = starNode(id);
                return node.condition === requirement.id && node.level >= requirement.level;
            });
            const path = candidates.map(id => starPath(next, id, undefined, target))
                .filter((path): path is StarNodeId[] => path !== null).sort((a, b) => a.length - b.length)[0];
            if (!path) return null;
            next = new Set([...next, ...path]);
        }
        return next;
    };
    const seen = new Set<string>();
    const search = (nodes: StarBuild): boolean => {
        const current = withStar(PROGRESSION_RECIPE, nodes);
        const budget = base + progressionRewards(current).earned;
        if (cost <= budget) return true;
        const key = encodeStar(nodes);
        if (seen.has(key)) return false;
        seen.add(key);
        const candidates = [...goals];
        if (progressionRewards(current).skilled < 3) {
            for (const id of target) if (!conditionLevel(current.build, starNode(id).condition)) {
                candidates.push([{ id: starNode(id).condition, level: starNode(id).level, node: id }]);
            }
        }
        return candidates.some(requirements => {
            const next = reachable(nodes, requirements);
            return next && next.size > nodes.size && next.size <= budget && search(next);
        });
    };
    return search(new Set());
}

export function discoveryRecords(recipe: DiscoveryRecipe, points: number) {
    if (recipe.progression) return progressionRecords(recipe).filter(record => record.revealed || (record.missing === 1 && discoveryPoints(recipe.build) < points));

    const build = recipe.strategy === 'quality_value'
        ? { ...recipe.build, pbr: Math.max(0, recipe.build.pbr - 1) }
        : recipe.build;
    const canFollowClue = discoveryPoints(recipe.build) < points;
    return (Object.keys(LEGACY_STRATEGY_LEVELS) as DiscoveryStrategy[]).flatMap(id => {
        const original = id === recipe.strategy;
        const required = startingConditions(id);
        const requirements = DISCOVERY_SKILLS.flatMap(skill => {
            const level = conditionLevel(required, skill.id);
            return level > 0 ? [{ id: skill.id, level }] : [];
        });
        const remaining = purchasedPoints(required, original ? recipe.build : build);
        if (remaining === 0) return [{ id, requirements, revealed: true }];
        if (remaining === 1 && canFollowClue) {
            const reachable = requirements.every(({ id, level }) =>
                level <= (recipe.strategy ? STRATEGY_LEVEL_LIMITS[recipe.strategy]?.[id] ?? Infinity : Infinity));
            if (reachable) return [{ id, requirements, revealed: false }];
        }
        return [];
    });
}
