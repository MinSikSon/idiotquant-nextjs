import { publicPageMetadata } from '@/lib/seo';
import { PageHelpFooter } from '@/components/pageHelpLink';
import { getTranslations } from 'next-intl/server';
import { RouteMessages } from '@/i18n/RouteMessages';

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
      <RouteMessages route="calculator">{children}</RouteMessages>
      <PageHelpFooter topic="calculator" />
    </>
  );
}
