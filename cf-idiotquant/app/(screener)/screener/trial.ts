import { TRIAL_POINTS } from './build';
import { applyDiscovery, canReachProgression, discoveryCode, discoveryPoints, discoverySteps, recipePoints, topDiscovery, TRIAL_PICKS, type DiscoveryRecipe } from './discovery';

type Country = 'KR' | 'US';

export const trialPoints = (signedIn: boolean) => TRIAL_POINTS[signedIn ? 'member' : 'guest'];

export const withinTrialPoints = (recipe: DiscoveryRecipe, signedIn: boolean, bonus = 0) => recipe.progression
    ? canReachProgression(recipe.build, trialPoints(signedIn) + bonus, recipePoints(recipe))
    : discoveryPoints(recipe.build) <= trialPoints(signedIn) + bonus;

export function trialScan<T extends Record<string, unknown>>(rows: T[], country: Country, recipe: DiscoveryRecipe) {
    const { total, ranked } = topDiscovery(rows, country, recipe);
    const counts: Record<string, number> = Object.fromEntries(discoverySteps(recipe).map(step =>
        [discoveryCode(country, step.recipe), applyDiscovery(rows, country, step.recipe).length]));
    counts[discoveryCode(country, recipe)] = total;
    return { total, counts, rows: ranked.slice(0, TRIAL_PICKS).map(entry => entry.row) };
}
