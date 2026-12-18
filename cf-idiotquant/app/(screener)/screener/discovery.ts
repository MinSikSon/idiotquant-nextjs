import { grahamValuation, STRATEGY_PRESETS_CLIENT, STRATEGY_SKILL_CHECKS } from '@/lib/constants/strategies';
import { scanTradingAmount } from '@/lib/utils/scanFinancials';
import { BUILD_MAX_POINTS, BUILD_POINTS, EMPTY_BUILD, SKILLS, keptAppliedLevels, maxLevel, withAppliedLevel, scoreByBuild, type AppliedLevels, type Build, type ConditionId, type ReasonWords, type Skill, type TreeId } from './build';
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

export type DiscoveryRecipe = { strategy: DiscoveryStrategy | null; build: Build; applied?: AppliedLevels; progression?: true; migration?: { source: string; floor: Build; legacyBuild: Build } };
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

const withApplied = ({ strategy, progression, migration }: DiscoveryRecipe, build: Build, applied: AppliedLevels): DiscoveryRecipe => {
    const recipe = { strategy, build, ...(progression ? { progression } : {}), ...(migration ? { migration } : {}) };
    return Object.keys(applied).length ? { ...recipe, applied } : recipe;
};

export function withDiscoveryBuild(recipe: DiscoveryRecipe, build: Build): DiscoveryRecipe {
    const { build: previous, applied } = recipe;
    const kept = recipe.progression
        ? Object.fromEntries(Object.entries(applied ?? {}).filter(([id, level]) => level! < conditionLevel(build, id as ConditionId)))
        : keptAppliedLevels(previous, build, applied ?? {});
    return withApplied(recipe, build, kept);
}

export const withoutApplied = (recipe: DiscoveryRecipe, full?: ConditionId): DiscoveryRecipe =>
    full ? applyDiscoveryLevel(recipe, full, conditionLevel(recipe.build, full)) : recipe;

export function applyDiscoveryLevel(recipe: DiscoveryRecipe, id: ConditionId, level: number): DiscoveryRecipe {
    const { build, applied } = recipe;
    const bounded = Math.max(0, Math.min(conditionLevel(build, id), Math.trunc(level)));
    return withApplied(recipe, build, withAppliedLevel(build, applied ?? {}, id, bounded));
}

export function purchasedPoints(build: Build, floor: Build, tree?: TreeId) {
    return DISCOVERY_SKILLS.reduce((points, skill) => tree && skill.tree !== tree ? points
        : points + Math.max(0, conditionLevel(build, skill.id) - conditionLevel(floor, skill.id)), 0);
}

export function discoveryPoints(build: Build, tree?: TreeId) {
    return purchasedPoints(build, EMPTY_BUILD, tree);
}

export function recipePoints(recipe: DiscoveryRecipe, tree?: TreeId) {
    const { migration } = recipe;
    return migration
        ? discoveryPoints(migration.legacyBuild, tree) + purchasedPoints(recipe.build, migration.floor, tree)
        : discoveryPoints(recipe.build, tree);
}

function migrateLevel(skill: Skill<ConditionId>, level: number) {
    if (level === 0) return 0;
    const nextSkill = progressionSkillsById.get(skill.id)!;
    const matches = (country: Country, index: number) =>
        JSON.stringify(skill.levels(country)[level - 1]?.patch) === JSON.stringify(nextSkill.levels(country)[index].patch);
    const index = nextSkill.levels('KR').findIndex((_, index) => matches('KR', index) && matches('US', index));
    return index < 0 ? null : index + 1;
}

function migratedRecipe(source: string, recipe: DiscoveryRecipe): DiscoveryRecipe | null {
    if (recipe.progression || recipe.strategy) return null;
    const build = { ...EMPTY_BUILD };
    const applied: AppliedLevels = {};
    for (const skill of DISCOVERY_SKILLS) {
        const level = conditionLevel(recipe.build, skill.id);
        const floor = migrateLevel(skill, level);
        const selected = migrateLevel(skill, recipe.applied?.[skill.id] ?? level);
        if (floor === null || selected === null) return null;
        build[skill.id] = floor;
        if (selected < floor) applied[skill.id] = selected;
    }
    if (PROGRESSION_SKILLS.some(skill => conditionLevel(build, skill.id) > 0 && !conditionUnlocked(build, skill, true))) return null;
    return withApplied({ ...PROGRESSION_RECIPE, migration: { source, floor: build, legacyBuild: recipe.build } }, build, applied);
}

export function migrateDiscoveryRecipe(country: Country, recipe: DiscoveryRecipe, base: number): DiscoveryRecipe | null {
    if (!discoveryPoints(recipe.build) && !recipe.strategy) return PROGRESSION_RECIPE;
    const source = discoveryCode(country, recipe);
    const legacy = readDiscoveryCode(source);
    const migrated = legacy && migratedRecipe(source, legacy.recipe);
    return migrated && canReachRecipe(migrated, base) ? migrated : null;
}

export function conditionUnlocked(build: Build, { requires }: Skill<ConditionId>, progression = false): boolean {
    return !requires || (conditionLevel(build, requires.id) >= requires.level
        && conditionUnlocked(build, (progression ? progressionSkillsById : skillsById).get(requires.id)!, progression));
}

function activeLevel(recipe: DiscoveryRecipe, skill: Skill<ConditionId>) {
    const level = conditionLevel(recipe.build, skill.id);
    return conditionUnlocked(recipe.build, skill, recipe.progression) ? Math.min(level, recipe.applied?.[skill.id] ?? level) : 0;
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

export function rankDiscovery<T extends Record<string, unknown>>(rows: T[], recipe: DiscoveryRecipe, words?: ReasonWords) {
    const ranking = { ...recipe.build };
    for (const skill of recipe.progression ? PROGRESSION_SKILLS : DISCOVERY_SKILLS) ranking[skill.id] = activeLevel(recipe, skill);
    if (recipe.strategy === 'quality_value') ranking.pbr = Math.max(0, ranking.pbr - 1);
    return scoreByBuild(rows, ranking, words);
}

export const TRIAL_PICKS = 5;

export function topDiscovery<T extends Record<string, unknown>>(rows: T[], country: Country, recipe: DiscoveryRecipe, words?: ReasonWords) {
    const matching = sortList([...applyDiscovery(rows, country, recipe)], DEFAULT_SORT, 'desc') as T[];
    const ranked = rankDiscovery(matching, recipe, words) ?? matching.map(row => ({ row, score: null, reasons: [] }));
    return { total: matching.length, ranked };
}

export function discoverySteps(recipe: DiscoveryRecipe) {
    const { strategy, build } = recipe;
    const floor = startingConditions(strategy);
    const previewRecipe = recipe.migration ? { ...recipe, migration: undefined } : recipe;
    const steps: { recipe: DiscoveryRecipe; tree?: TreeId }[] = [{ recipe: recipe.progression ? PROGRESSION_RECIPE : EMPTY_RECIPE }];
    if (strategy) steps.push({ recipe: withDiscoveryBuild(recipe, floor) });
    let partial = { ...floor };
    for (const tree of DISCOVERY_TREES) {
        if (!purchasedPoints(build, floor, tree)) continue;
        partial = { ...partial };
        for (const skill of DISCOVERY_SKILLS) {
            if (skill.tree === tree) partial[skill.id] = conditionLevel(build, skill.id);
        }
        steps.push({ recipe: withDiscoveryBuild(previewRecipe, partial), tree });
    }
    return steps;
}

export function discoveryCode(country: Country, { strategy, build, applied, progression, migration }: DiscoveryRecipe) {
    if (progression) {
        const digits = PROGRESSION_SKILLS.map(skill => conditionLevel(build, skill.id).toString(36)).join('');
        const flags = PROGRESSION_SKILLS.map(skill => {
            const level = applied?.[skill.id];
            return level === undefined || level >= conditionLevel(build, skill.id) ? '0' : (level + 1).toString(36);
        }).join('');
        return migration
            ? `4.${country === 'US' ? 'u' : 'k'}.direct.${digits}.${flags}.${migration.source}`
            : `3.${country === 'US' ? 'u' : 'k'}.direct.${digits}.${flags}`;
    }
    const digits = DISCOVERY_SKILLS.map(skill => conditionLevel(build, skill.id)).join('');
    const flags = DISCOVERY_SKILLS.map(skill => {
        const level = applied?.[skill.id];
        return level === undefined || level >= conditionLevel(build, skill.id) ? '0' : String(level + 1);
    }).join('');
    return `2.${country === 'US' ? 'u' : 'k'}.${strategy ?? 'direct'}.${digits}.${flags}`;
}

export function readDiscoveryCode(code: string | null) {
    const progress = /^(3|4)\.([ku])\.direct\.([0-9a-z]+)\.([0-9a-z]+)(?:\.((?:1|2)\.[ku]\.direct\.\d+(?:\.[0-3]+)?))?$/.exec(code ?? '');
    if (progress) {
        const [, version, market, digits, flags, source] = progress;
        if ((version === '4') !== !!source) return null;
        const legacy = source ? readDiscoveryCode(source) : null;
        const migrated = legacy && migratedRecipe(source, legacy.recipe);
        if (source && !migrated) return null;
        if (digits.length !== PROGRESSION_SKILLS.length || flags.length !== PROGRESSION_SKILLS.length) return null;
        const build = { ...EMPTY_BUILD };
        const applied: AppliedLevels = {};
        for (const [index, skill] of PROGRESSION_SKILLS.entries()) {
            build[skill.id] = parseInt(digits[index], 36);
            const flag = parseInt(flags[index], 36);
            if (build[skill.id]! > maxLevel(skill) || flag > build[skill.id]!) return null;
            if (flag) applied[skill.id] = flag - 1;
        }
        const recipe = withApplied(migrated ?? PROGRESSION_RECIPE, build, applied);
        if (PROGRESSION_SKILLS.some(skill => conditionLevel(build, skill.id) > 0 && !conditionUnlocked(build, skill, true))
            || !canReachRecipe(recipe, discoveryBudget(BUILD_MAX_POINTS))) return null;
        return { country: market === 'u' ? 'US' as const : 'KR' as const, recipe };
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

const PROGRESSION_REQUIREMENTS: Record<DiscoveryStrategy, Partial<Build>> = {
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

const hasRequirements = (build: Build, required: Partial<Build>) =>
    Object.entries(required).every(([id, level]) => conditionLevel(build, id as ConditionId) >= level!);

export function progressionRecords(recipe: DiscoveryRecipe) {
    return (Object.keys(PROGRESSION_REQUIREMENTS) as DiscoveryStrategy[]).map(id => {
        const required = recipe.progression ? PROGRESSION_REQUIREMENTS[id] : startingConditions(id);
        const requirements = DISCOVERY_SKILLS.flatMap(skill => {
            const level = conditionLevel(required, skill.id);
            return level > 0 ? [{ id: skill.id, level }] : [];
        });
        const missing = requirements.reduce((sum, entry) => sum + Math.max(0, entry.level - conditionLevel(recipe.build, entry.id)), 0);
        return { id, requirements, revealed: missing === 0, missing };
    });
}

export function progressionRewards(recipe: DiscoveryRecipe) {
    const discovered = progressionRecords(recipe).filter(record => record.revealed).length;
    const skilled = DISCOVERY_SKILLS.filter(skill => conditionLevel(recipe.build, skill.id) > 0).length;
    return { discovered, skilled, earned: 2 * discovered + (skilled >= 3 ? 1 : 0) + (discovered >= 3 ? 2 : 0) + (discovered >= 6 ? 4 : 0) };
}

export function canReachProgression(target: Build, base: number) {
    return canReachRecipe({ ...PROGRESSION_RECIPE, build: target }, base);
}

export function canReachRecipe(recipe: DiscoveryRecipe, base: number) {
    const target = recipe.build;
    const floor = recipe.migration?.floor ?? EMPTY_BUILD;
    if (recipe.migration && (discoveryPoints(recipe.migration.legacyBuild) > base
        || DISCOVERY_SKILLS.some(skill => conditionLevel(target, skill.id) < conditionLevel(floor, skill.id)))) return false;
    const spent = (build: Build) => recipePoints({ ...recipe, build });
    const targetPoints = spent(target);
    const pointsFor = (build: Build) => base + progressionRewards({ ...PROGRESSION_RECIPE, build }).earned;
    if (targetPoints > pointsFor(target)) return false;
    const goals = Object.values(PROGRESSION_REQUIREMENTS).filter(required => hasRequirements(target, required));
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
        return next.some(candidate => spent(candidate) <= budget && search(candidate));
    };
    return search(floor);
}

export function discoveryRecords(recipe: DiscoveryRecipe, points: number) {
    if (recipe.progression) return progressionRecords(recipe).filter(record => record.revealed || (record.missing === 1 && recipePoints(recipe) < points));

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
