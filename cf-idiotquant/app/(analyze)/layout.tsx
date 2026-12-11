import { publicPageMetadata } from '@/lib/seo';
import { getTranslations } from 'next-intl/server';
import PageAnswers from '@/components/pageAnswers';

export async function generateMetadata() {
  const t = await getTranslations('analysis.meta');
  return publicPageMetadata('/analyze', t('title'), t('description'));
}

export default async function AnalyzeLayout({ children }: { children: React.ReactNode }) {
  const t = await getTranslations("faq");
  const items = ([0, 1, 2, 3] as const).map(index => ({ q: t(`q${index}`), a: t(`a${index}`) }));
  const meta = await getTranslations('analysis.meta');
  const jsonLdBreadcrumb = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: meta('home'), item: 'https://idiotquant.com' },
      { '@type': 'ListItem', position: 2, name: meta('breadcrumb'), item: 'https://idiotquant.com/analyze' },
    ],
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdBreadcrumb) }} />
      {children}
      <PageAnswers title={t("analyze")} path="/analyze" items={items} related={false} />
    </>
  );
}
