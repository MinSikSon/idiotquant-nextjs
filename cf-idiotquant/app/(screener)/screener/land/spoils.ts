import { LANE_REWARD, progressionRecords, progressionRewards, recipeNodes, strategyDiscoveryReward, type CollectionStrategy, type DiscoveryRecipe } from '../discovery';
import { heroStance, type HeroStance } from './skills';

export type FoundRelic = { id: CollectionStrategy; bonus: number };
export type Transform = HeroStance & { from: HeroStance['form'] };
export type Spoils = { relics: FoundRelic[]; transform?: Transform };

export function spoilsOf(before: DiscoveryRecipe, after: DiscoveryRecipe): Spoils {
    const known = new Set(progressionRecords(before).filter(record => record.revealed).map(record => record.id));
    const relics = progressionRecords(after).filter(record => record.revealed && !known.has(record.id))
        .map(({ id }) => ({ id, bonus: strategyDiscoveryReward(id) as number }));
    const last = relics.at(-1);
    const now = progressionRewards(after), then = progressionRewards(before), lane = now.isLaneOpen && !then.isLaneOpen ? LANE_REWARD : 0;
    if (last) last.bonus += now.earned - then.earned - lane - relics.reduce((sum, relic) => sum + relic.bonus, 0);
    const { form: from } = heroStance(recipeNodes(before)), stance = heroStance(recipeNodes(after));
    const transform = stance.form !== from && stance.form !== 'rookie' ? { ...stance, from } : undefined;
    return { relics, transform };
}
