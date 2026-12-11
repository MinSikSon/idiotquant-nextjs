import { getTranslations } from 'next-intl/server';
import { publicPageMetadata } from '@/lib/seo';
import PageAnswers from '@/components/pageAnswers';

export async function generateMetadata() {
  const t = await getTranslations('compare.meta');
  return publicPageMetadata('/compare', t('title'), t('description'));
}

export default async function CompareLayout({ children }: { children: React.ReactNode }) {
  const t = await getTranslations('compare');
  const jsonLdBreadcrumb = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: t('meta.home'), item: 'https://idiotquant.com' },
      { '@type': 'ListItem', position: 2, name: t('title'), item: 'https://idiotquant.com/compare' },
    ],
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdBreadcrumb) }} />
      {children}
      <PageAnswers title={t('title')} path="/compare" faq="compare" />
    </>
  );
}
