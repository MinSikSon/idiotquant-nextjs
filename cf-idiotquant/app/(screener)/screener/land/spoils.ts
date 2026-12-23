import { progressionRecords, progressionRewards, recipeNodes, strategyDiscoveryReward, type CollectionStrategy, type DiscoveryRecipe } from '../discovery';
import { raisedSkill, type HeroSkill } from './skills';

export type FoundRelic = { id: CollectionStrategy; bonus: number };
export type Spoils = { relics: FoundRelic[]; skill?: HeroSkill };

export function spoilsOf(before: DiscoveryRecipe, after: DiscoveryRecipe): Spoils {
    const known = new Set(progressionRecords(before).filter(record => record.revealed).map(record => record.id));
    const relics = progressionRecords(after).filter(record => record.revealed && !known.has(record.id))
        .map(({ id }) => ({ id, bonus: strategyDiscoveryReward(id) as number }));
    const last = relics.at(-1);
    if (last) last.bonus += progressionRewards(after).earned - progressionRewards(before).earned - relics.reduce((sum, relic) => sum + relic.bonus, 0);
    return { relics, skill: raisedSkill(recipeNodes(before), recipeNodes(after)) };
}
