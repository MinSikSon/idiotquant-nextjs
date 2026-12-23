import type { ConditionId, Skill } from '../build';
import { recipeConditions, recipeNodes, withStar, type DiscoveryRecipe } from '../discovery';
import { starNode, type StarNodeId } from '../starBuild';

export type CastleBuilding = { land: StarNodeId; skill: Skill<ConditionId>; level: number; without: DiscoveryRecipe };

export function castleBuildings(country: 'KR' | 'US', recipe: DiscoveryRecipe): CastleBuilding[] {
    const nodes = [...recipeNodes(recipe)];
    return recipeConditions(country, recipe).map(({ skill, level }) => ({
        land: nodes.filter(id => starNode(id).condition === skill.id).reduce((best, id) => starNode(id).level > starNode(best).level ? id : best),
        skill, level,
        without: withStar(recipe, new Set(nodes.filter(id => starNode(id).condition !== skill.id))),
    }));
}
