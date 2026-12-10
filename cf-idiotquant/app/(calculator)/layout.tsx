import { publicPageMetadata } from '@/lib/seo';
import { CALCULATOR_FAQ } from '@/lib/seo-content';
import PageAnswers from '@/components/pageAnswers';
import { getTranslations } from 'next-intl/server';

export async function generateMetadata() {
  const t = await getTranslations('calculator.meta');
  return publicPageMetadata('/calculator', t('title'), t('description'));
}

export default async function CalculatorLayout({ children }: { children: React.ReactNode }) {
  const t = await getTranslations('calculator');
  const jsonLdBreadcrumb = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: t('crumbHome'), item: 'https://idiotquant.com' },
      { '@type': 'ListItem', position: 2, name: t('mobileTitle'), item: 'https://idiotquant.com/calculator' },
    ],
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdBreadcrumb) }} />
      {children}
      <PageAnswers title={t('mobileTitle')} path="/calculator" items={CALCULATOR_FAQ} />
    </>
  );
}
