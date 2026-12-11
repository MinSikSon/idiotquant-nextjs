import { faqFromMessages, faqSchema } from '@/lib/seo-content';
import { serverMessages } from '@/lib/server/requestLocale';
import type { Locale } from '@/i18n/locales';
import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';

// "퀀트" 로 검색해서 들어오는 사람이 닿는 자리. 서비스 소개가 아니라 **설명**이 먼저다 —
// 무엇을 파는지부터 말하면 검색한 사람이 찾던 답이 아니라 광고를 읽게 된다.
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('quant.meta');
  return {
    title: { absolute: t('title') },
    description: t('description'),
    // 검색어는 한국어 검색 유입용이라 언어와 관계없이 그대로 둔다.
    keywords: [
      '퀀트', 'quant', '퀀트 투자', '퀀트 주식', '퀀트 전략', '퀀트 투자란', // i18n-ignore 한국어 검색어
      '퀀트 스크리너', '퀀트 프로그램', '퀀트 종목 발굴', // i18n-ignore 한국어 검색어
      'NCAV', '저PBR', '저PER', 'S-RIM', '마법공식', '가치투자', '계량투자', // i18n-ignore 한국어 검색어
    ],
    alternates: { canonical: 'https://idiotquant.com/quant' },
    openGraph: {
      title: t('ogTitle'),
      description: t('ogDescription'),
      url: 'https://idiotquant.com/quant',
      type: 'article',
      images: [{ url: 'https://idiotquant.com/icon-512.png', width: 512, height: 512, alt: 'IdiotQuant' }],
    },
    twitter: {
      card: 'summary',
      images: ['https://idiotquant.com/icon-512.png'],
      title: t('twitterTitle'),
      description: t('twitterDescription'),
    },
  };
}


export default async function QuantLayout({ children }: { children: React.ReactNode }) {
  const t = await getTranslations('quant.meta');
  const locale = await getLocale() as Locale;
  const jsonLdFaq = faqSchema(faqFromMessages(serverMessages(locale), 'quant'), '/quant', locale);
  const jsonLdBreadcrumb = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: t('home'), item: 'https://idiotquant.com' },
      { '@type': 'ListItem', position: 2, name: t('breadcrumb'), item: 'https://idiotquant.com/quant' },
    ],
  };
  // 이 글이 무엇을 설명하는 글인지 검색엔진에 그대로 알린다.
  const jsonLdArticle = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: t('ogTitle'),
    description: t('articleDescription'),
    inLanguage: locale,
    author: { '@type': 'Organization', name: 'IdiotQuant', url: 'https://idiotquant.com' },
    publisher: {
      '@type': 'Organization',
      name: 'IdiotQuant',
      logo: { '@type': 'ImageObject', url: 'https://idiotquant.com/icon-512.png' },
    },
    mainEntityOfPage: { '@type': 'WebPage', '@id': 'https://idiotquant.com/quant' },
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdBreadcrumb) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdArticle) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdFaq).replace(/</g, '\\u003c') }} />
      {children}
    </>
  );
}
