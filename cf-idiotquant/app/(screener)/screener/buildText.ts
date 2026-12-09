'use client';

import { useTranslations } from 'next-intl';
import { buildWords, type BuildTranslate } from './buildWords';

/** 화면은 고른 언어(쿠키)로 빌드 문구를 읽는다. */
export function useBuildText(country: 'KR' | 'US') {
    return buildWords(useTranslations('investmentBuild') as unknown as BuildTranslate, country);
}
