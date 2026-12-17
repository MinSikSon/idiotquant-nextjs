'use client';

import { useTranslations } from 'next-intl';
import { buildWords, type BuildTranslate } from './buildWords';

export function useBuildText(country: 'KR' | 'US') {
    return buildWords(useTranslations('investmentBuild') as unknown as BuildTranslate, country);
}
