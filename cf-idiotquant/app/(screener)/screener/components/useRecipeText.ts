'use client';

import { useStrategyText } from '@/i18n/strategy-labels';
import { buildWords } from '../buildWords';
import { recipeConditions, recipeTitle, type DiscoveryRecipe } from '../discovery';
import { useDiscoveryText } from './DiscoveryEditor';

export function useRecipeText(country: 'KR' | 'US', recipe: DiscoveryRecipe) {
    const t = useDiscoveryText();
    const strategyText = useStrategyText();
    const words = buildWords(t, country);
    return {
        name: recipeTitle(recipe, t, strategyText),
        conditions: recipeConditions(country, recipe).map(({ skill, level }) => words.levelLabel(skill, level - 1)),
    };
}
