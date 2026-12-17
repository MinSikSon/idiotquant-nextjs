import { getTranslations } from 'next-intl/server';
import { helpTopics, type HelpTopic } from '@/lib/help';
import { cn } from '@/lib/utils';

export default async function PageHelpLink({ topic, id, className }: {
  topic: HelpTopic;
  id?: string;
  className?: string;
}) {
  const t = await getTranslations('faq');
  return (
    <a
      id={id}
      href={`/help#${topic}`}
      className={cn('inline-flex min-h-11 items-center gap-1 font-semibold underline underline-offset-4', className)}
    >
      {t('help', { title: t(helpTopics[topic].label) })} <span aria-hidden="true">›</span>
    </a>
  );
}

export function PageHelpFooter({ topic }: { topic: HelpTopic }) {
  return (
    <footer className="mx-auto mt-4 max-w-5xl px-4 pb-8 text-[0.8125rem] text-neutral-500 sm:px-6 lg:max-w-none dark:text-neutral-400">
      <PageHelpLink topic={topic} />
    </footer>
  );
}
