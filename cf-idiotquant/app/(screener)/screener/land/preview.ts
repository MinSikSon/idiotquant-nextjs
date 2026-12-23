import { PROGRESSION_SKILLS, discoverySkillsFor, recipeNodes, type DiscoveryRecipe } from '../discovery';
import { STAR_NODES } from '../starBuild';
import { keystoneLand, landCenter, type LandId } from './grid';
import type { LandScene } from './scene';

const MARGIN = 26;

export function previewScene(country: 'KR' | 'US', recipe: DiscoveryRecipe): LandScene {
    const shown = new Set(discoverySkillsFor(country, recipe.strategy, true).map(skill => skill.id));
    const hidden = new Set(PROGRESSION_SKILLS.filter(skill => !shown.has(skill.id)).map(skill => skill.id));
    return {
        owned: new Set<LandId>([...recipeNodes(recipe), ...(recipe.keystone ? [keystoneLand(recipe.keystone)] : [])]),
        hidden: new Set<LandId>(STAR_NODES.filter(node => hidden.has(node.condition)).map(node => node.id)),
        reachable: new Set(), locked: new Set(), path: new Set(), selected: null, hero: 'root',
    };
}

export function previewArea(owned: LandScene['owned']) {
    const points = ['root' as const, ...owned].map(landCenter), xs = points.map(point => point.x), ys = points.map(point => point.y);
    const x = Math.min(...xs) - MARGIN, y = Math.min(...ys) - MARGIN;
    return { x, y, width: Math.max(...xs) + MARGIN - x, height: Math.max(...ys) + MARGIN - y };
}
