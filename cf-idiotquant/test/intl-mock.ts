import { readFileSync } from 'node:fs';
import { createTranslator } from 'next-intl';

const messages = JSON.parse(readFileSync(new URL('../messages/ko.json', import.meta.url), 'utf8'));

// These tests transpile components in a VM without mounting React providers.
export const koreanIntl = {
    useLocale: () => 'ko',
    useTranslations: (namespace: string) => createTranslator({ locale: 'ko', messages, namespace }),
};

// lib/features 를 VM 에 올리는 테스트가 '@/lib/features/featureText' 자리에 넘긴다. 한국어 사전을 그대로 읽는다.
const features = createTranslator({ locale: 'ko', messages, namespace: 'features' }) as unknown as (key: string, values?: Record<string, string | number>) => string;
export const koreanFeatureText = {
    featureText: async (key: string, values?: Record<string, string | number>) => features(key, values),
    featureTextSync: (key: string, values?: Record<string, string | number>) => features(key, values),
};
