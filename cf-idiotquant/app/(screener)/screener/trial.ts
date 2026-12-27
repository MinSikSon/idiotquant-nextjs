import { TRIAL_POINTS } from './build';
import { applyDiscovery, canReachRecipe, discoveryCode, discoveryPoints, discoverySteps, recipeNodes, starBlocked, topDiscovery, TRIAL_PICKS, withStar, type DiscoveryRecipe } from './discovery';
import { starFrontier } from './starBuild';

type Country = 'KR' | 'US';

export const trialPoints = (signedIn: boolean) => TRIAL_POINTS[signedIn ? 'member' : 'guest'];

export const withinTrialPoints = (recipe: DiscoveryRecipe, signedIn: boolean, bonus = 0) => recipe.progression
    ? canReachRecipe(recipe, trialPoints(signedIn) + bonus)
    : discoveryPoints(recipe.build) <= trialPoints(signedIn) + bonus;

function neighborRecipes(recipe: DiscoveryRecipe, country: Country) {
    if (!recipe.progression) return [];
    const nodes = recipeNodes(recipe);
    return [...starFrontier(nodes, starBlocked(recipe, country))].map(land => withStar(recipe, new Set([...nodes, land])));
}

export function trialScan<T extends Record<string, unknown>>(rows: T[], country: Country, recipe: DiscoveryRecipe) {
    const { total, ranked } = topDiscovery(rows, country, recipe);
    const counts: Record<string, number> = Object.fromEntries([...discoverySteps(recipe).map(step => step.recipe), ...neighborRecipes(recipe, country)].map(counted =>
        [discoveryCode(country, counted), applyDiscovery(rows, country, counted).length]));
    counts[discoveryCode(country, recipe)] = total;
    return { total, counts, rows: ranked.slice(0, TRIAL_PICKS).map(entry => entry.row) };
}
