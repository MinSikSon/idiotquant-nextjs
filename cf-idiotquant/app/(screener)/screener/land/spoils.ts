import { progressionRecords, progressionRewards, recipeNodes, recipePoints, strategyDiscoveryReward, type CollectionStrategy, type DiscoveryRecipe } from '../discovery';
import { heroStance, heroSword, raisedSkill, type HeroSkill, type HeroStance } from './skills';

export type FoundRelic = { id: CollectionStrategy; bonus: number };
export type Transform = HeroStance & { from: HeroStance['form'] };
export type Spoils = { relics: FoundRelic[]; skill?: HeroSkill; sword?: number; transform?: Transform };

export function spoilsOf(before: DiscoveryRecipe, after: DiscoveryRecipe): Spoils {
    const known = new Set(progressionRecords(before).filter(record => record.revealed).map(record => record.id));
    const relics = progressionRecords(after).filter(record => record.revealed && !known.has(record.id))
        .map(({ id }) => ({ id, bonus: strategyDiscoveryReward(id) as number }));
    const last = relics.at(-1);
    if (last) last.bonus += progressionRewards(after).earned - progressionRewards(before).earned - relics.reduce((sum, relic) => sum + relic.bonus, 0);
    const { form: from } = heroStance(recipeNodes(before)), stance = heroStance(recipeNodes(after));
    const transform = stance.form !== from && stance.form !== 'rookie' ? { ...stance, from } : undefined;
    const { level } = heroSword(recipePoints(after));
    const sword = level > heroSword(recipePoints(before)).level ? level : undefined;
    return { relics, skill: raisedSkill(recipeNodes(before), recipeNodes(after)), sword, transform };
}
