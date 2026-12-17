import ko from '../messages/ko.json' with { type: 'json' };

export type FaqItem = { q: string; a: string };
type FaqKind = keyof typeof ko.seo.faq;
type Messages = { seo: { faq: Record<string, Record<string, FaqItem>> } };

/** 사전의 FAQ 묶음을 순서대로 꺼낸다. 어느 언어의 사전이든 넘길 수 있다. */
export function faqFromMessages(messages: Messages, kind: FaqKind): FaqItem[] {
  return Object.values(messages.seo.faq[kind]).map(({ q, a }) => ({ q, a }));
}

export const HOME_FAQ: FaqItem[] = faqFromMessages(ko, 'home');
export const CALCULATOR_FAQ: FaqItem[] = faqFromMessages(ko, 'calculator');

const schemaLanguage = { ko: 'ko-KR', en: 'en-US', ja: 'ja-JP' } as const;

export function faqSchema(items: readonly FaqItem[], path: string, locale: keyof typeof schemaLanguage = 'ko') {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    '@id': `https://idiotquant.com${path}#faq`,
    inLanguage: schemaLanguage[locale],
    mainEntity: items.map(({ q, a }) => ({
      '@type': 'Question', name: q,
      acceptedAnswer: { '@type': 'Answer', text: a },
    })),
  };
}
