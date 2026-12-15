import { publicPageMetadata } from '@/lib/seo';
import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import PageAnswers from '@/components/pageAnswers';
import { cn } from '@/lib/utils';
import styles from './analyze/analyze.module.css';

export async function generateMetadata() {
  const t = await getTranslations('analysis.meta');
  return publicPageMetadata('/analyze', t('title'), t('description'));
}

export default async function AnalyzeLayout({ children }: { children: React.ReactNode }) {
  const t = await getTranslations("faq");
  const items = ([0, 1, 2, 3] as const).map(index => ({ q: t(`q${index}`), a: t(`a${index}`) }));
  const meta = await getTranslations('analysis.meta');
  const analysis = await getTranslations('analysis');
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
      <div id="analyze-help" className={styles.pageHelp}>
        <PageAnswers title={t("analyze")} path="/analyze" items={items} related={false} />
      </div>
      {/* 면책과 데이터 출처는 자주 묻는 질문 아래, 페이지 맨 끝에 둔다. 출처 상세는 출처 페이지에서 본다. */}
      <footer className={cn(styles.layoutFooter, "mx-auto flex max-w-5xl flex-col items-start gap-1.5 px-4 pb-8 text-[0.8125rem] leading-relaxed text-neutral-500 [word-break:keep-all] sm:px-6 lg:max-w-none dark:text-neutral-400")}>
        <p>{analysis("disclaimer")}</p>
        <Link href="/analyze#analyze-help" className={styles.desktopHelpLink}>{t("help", { title: t("analyze") })}</Link>
        <Link href="/data-sources" className="inline-flex min-h-8 items-center font-bold underline underline-offset-4">{analysis("sources")} ›</Link>
      </footer>
    </>
  );
}
