import type { ConditionId, Skill } from '../build';
import { conditionActive, conditionLevel, discoverySkillsFor, recipeNodes, type DiscoveryRecipe } from '../discovery';
import { starNode, type StarNodeId } from '../starBuild';

export type CastleBuilding = { land: StarNodeId; skill: Skill<ConditionId>; level: number; on: boolean };

export function castleBuildings(country: 'KR' | 'US', recipe: DiscoveryRecipe): CastleBuilding[] {
    const nodes = [...recipeNodes(recipe)];
    return discoverySkillsFor(country, recipe.strategy, recipe.progression).filter(skill => conditionActive(recipe, skill)).map(skill => ({
        land: nodes.filter(id => starNode(id).condition === skill.id).reduce((best, id) => starNode(id).level > starNode(best).level ? id : best),
        skill, level: conditionLevel(recipe.build, skill.id), on: recipe.applied?.[skill.id] !== 0,
    }));
}
