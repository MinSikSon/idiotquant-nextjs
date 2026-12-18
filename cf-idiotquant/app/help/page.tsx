import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { auth } from '@/auth';
import type { Locale } from '@/i18n/locales';
import { helpTopics, type HelpTopic } from '@/lib/help';
import { publicPageMetadata } from '@/lib/seo';
import { faqFromMessages, faqSchema, type FaqItem } from '@/lib/seo-content';
import { serverMessages } from '@/lib/server/requestLocale';

const topics = Object.keys(helpTopics) as HelpTopic[];
const relatedTools = ['quant', 'screener', 'analyze', 'calculator'] as const;

function questionsByTopic(messages: ReturnType<typeof serverMessages>): Record<HelpTopic, FaqItem[]> {
  const { faq, discovery } = messages;
  const screener = ([0, 1, 2, 3] as const).map(index => ({
    q: faq[`screenerQ${index}`],
    a: faq[`screenerA${index}`],
  }));
  return {
    analyze: ([0, 1, 2, 3] as const).map(index => ({ q: faq[`q${index}`], a: faq[`a${index}`] })),
    screener: [{ q: discovery.faqBuildQuestion, a: discovery.faqBuildAnswer }, screener[2], { q: discovery.faqResultsQuestion, a: screener[3].a }],
    'screener-legacy': screener,
    compare: faqFromMessages(messages, 'compare'),
    calculator: faqFromMessages(messages, 'calculator'),
    quant: faqFromMessages(messages, 'quant'),
  };
}

export async function generateMetadata() {
  const t = await getTranslations('faq');
  return publicPageMetadata('/help', t('title'), t('description'));
}

export default async function HelpPage() {
  const [session, locale, t] = await Promise.all([auth(), getLocale(), getTranslations('faq')]);
  const language = locale as Locale;
  const questions = questionsByTopic(serverMessages(language));
  const publicTopics = topics.filter(topic => topic !== 'compare' && topic !== 'screener-legacy');
  const role = (session?.user as { role?: string } | undefined)?.role;
  const visibleTopics = role === 'admin' ? topics : publicTopics;
  const publicQuestions = new Map(publicTopics.flatMap(topic => questions[topic]).map(item => [item.q, item]));
  const schema = faqSchema([...publicQuestions.values()], '/help', language);

  return (
    <article className="mx-auto max-w-[760px] px-4 pt-6 pb-14 sm:px-6 sm:pt-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, '\\u003c') }} />
      <h1 className="text-2xl font-bold tracking-tight sm:text-[2rem]">{t('title')}</h1>
      <nav aria-label={t('contents')} className="mt-3 mb-6 flex flex-wrap gap-x-5 border-b border-border-subtle pb-3 dark:border-border-subtle-dark">
        {visibleTopics.map(topic => (
          <a key={topic} href={`#${topic}`} className="inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4">
            {t(helpTopics[topic].label)}
          </a>
        ))}
      </nav>
      <div className="space-y-6">
        {visibleTopics.map(topic => {
          const { path, label } = helpTopics[topic];
          const title = t(label);
          return (
            <section
              key={topic}
              id={topic}
              aria-labelledby={`${topic}-heading`}
              className="scroll-mt-[calc(var(--navigation-h,48px)+16px)] rounded-2xl border border-border-subtle bg-surface-card px-4 pt-1 pb-2 target:outline target:outline-brand-ink dark:border-border-subtle-dark dark:bg-surface-dark-card"
            >
              <div className="flex min-h-13 flex-wrap items-center justify-between gap-x-4">
                <h2 id={`${topic}-heading`} className="text-lg font-semibold tracking-tight">{title}</h2>
                <Link href={path} className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-ink underline underline-offset-4">
                  {t('openTool', { title })}
                </Link>
              </div>
              {questions[topic].map(({ q, a }) => (
                <details key={q} className="group border-t border-border-subtle dark:border-border-subtle-dark">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 py-3 text-sm font-semibold break-keep [&::-webkit-details-marker]:hidden">
                    {q} <span aria-hidden="true" className="shrink-0 text-brand-ink group-open:rotate-45">＋</span>
                  </summary>
                  <p className="pb-4 text-sm leading-7 break-keep text-neutral-600 dark:text-neutral-300">{a}</p>
                </details>
              ))}
              {(topic === 'calculator' || topic === 'compare') && (
                <nav aria-label={`${title} · ${t('related')}`} className="flex flex-wrap gap-x-4 border-t border-border-subtle dark:border-border-subtle-dark">
                  {relatedTools.filter(tool => tool !== topic).map(tool => (
                    <Link key={tool} href={helpTopics[tool].path} className="inline-flex min-h-11 items-center text-sm text-brand-ink underline underline-offset-4">
                      {t(helpTopics[tool].label)}
                    </Link>
                  ))}
                </nav>
              )}
            </section>
          );
        })}
      </div>
    </article>
  );
}
