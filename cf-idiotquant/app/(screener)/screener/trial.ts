import { TRIAL_POINTS } from './build';
import { applyDiscovery, discoveryCode, discoveryPoints, discoverySteps, topDiscovery, TRIAL_PICKS, type DiscoveryRecipe } from './discovery';

type Country = 'KR' | 'US';

/** 체험 모드에서 쓸 수 있는 포인트. 로그인하면 조금 더 준다. 화면과 체험 API가 같은 값을 쓴다. */
export const trialPoints = (signedIn: boolean) => TRIAL_POINTS[signedIn ? 'member' : 'guest'];

export const withinTrialPoints = (recipe: DiscoveryRecipe, signedIn: boolean) => discoveryPoints(recipe.build) <= trialPoints(signedIn);

/** 체험 모드가 받는 결과. 종목 수는 빌드와 단계별 빌드마다 다 세고, 종목은 상위 몇 줄만 싣는다. */
export function trialScan<T extends Record<string, unknown>>(rows: T[], country: Country, recipe: DiscoveryRecipe) {
    const { total, ranked } = topDiscovery(rows, country, recipe);
    const counts: Record<string, number> = Object.fromEntries(discoverySteps(recipe).map(step =>
        [discoveryCode(country, step.recipe), applyDiscovery(rows, country, step.recipe).length]));
    counts[discoveryCode(country, recipe)] = total;
    return { total, counts, rows: ranked.slice(0, TRIAL_PICKS).map(entry => entry.row) };
}
