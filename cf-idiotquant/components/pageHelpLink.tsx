import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { helpTopics, type HelpTopic } from '@/lib/help';

const LINK_CLS = 'inline-flex min-h-11 items-center font-semibold underline underline-offset-4 md:min-h-8';

export async function PageHelpFooter({ topic }: { topic: HelpTopic }) {
  const t = await getTranslations('faq');
  return (
    <footer className="sticky top-[100vh] flex items-center justify-center gap-1.5 whitespace-nowrap border-t border-[var(--service-line)] px-2 text-[min(0.75rem,3.2vw)] text-neutral-500 dark:text-neutral-400">
      <a href={`/help#${topic}`} aria-label={t('help', { title: t(helpTopics[topic].label) })} className={LINK_CLS}>{t('link')}</a>
      <span aria-hidden="true">·</span>
      <p>{t('notice')}</p>
      <span aria-hidden="true">·</span>
      <Link href="/data-sources" className={LINK_CLS}>{t('sources')}</Link>
    </footer>
  );
}
