import { getTranslations } from 'next-intl/server';
import { publicPageMetadata } from '@/lib/seo';

export async function generateMetadata() {
  const t = await getTranslations('screener.meta');
  return publicPageMetadata('/screener', t('title'), t('description'));
}

export default async function ScreenerLayout({ children }: { children: React.ReactNode }) {
  const t = await getTranslations('screener');
  const jsonLdBreadcrumb = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: t('meta.home'), item: 'https://idiotquant.com' },
      { '@type': 'ListItem', position: 2, name: t('meta.breadcrumb'), item: 'https://idiotquant.com/screener' },
    ],
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdBreadcrumb) }} />
      {children}
    </>
  );
}
