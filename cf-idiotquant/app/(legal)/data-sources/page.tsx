import type { Metadata } from 'next';
import { auth } from '@/auth';
import { getTranslations } from 'next-intl/server';
import { DATA_SOURCES, type DataSourceId } from '@/lib/data-sources';

export const runtime = 'edge';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('legal.dataSources'))('title'), alternates: { canonical: '/data-sources' }, robots: { index: false, follow: false } };
}

export default async function DataSourcesPage() {
  const session = await auth();
  const isAdmin = (session?.user as { role?: string } | undefined)?.role === 'admin';
  const t = await getTranslations('legal.dataSources');
  // 누구나 제공처와 용도를 본다. 한국투자증권과 이용 조건 검토 메모·확인일은 관리자에게만 보인다.
  const ids = (Object.keys(DATA_SOURCES) as DataSourceId[]).filter(id => isAdmin || id !== 'kis');
  return <div className="space-y-6 text-sm leading-relaxed">
    <h1 className="text-2xl font-bold">{t('title')}</h1>
    <p>{t('intro')}</p>
    {ids.map(id => <section key={id} id={id} className="space-y-2 border-t border-neutral-200 pt-4 dark:border-neutral-700">
      <h2 className="font-semibold"><a href={DATA_SOURCES[id].url} target="_blank" rel="noreferrer" className="underline underline-offset-4">{t(`sources.${id}.name`)} ↗</a></h2>
      <p>{t(`sources.${id}.usage`)}</p>
      {isAdmin && <p className="text-neutral-600 dark:text-neutral-400">{t(`sources.${id}.terms`)}</p>}
    </section>)}
    <section className="space-y-2 border-t border-neutral-200 pt-4 dark:border-neutral-700">
      <h2 className="font-semibold">{t('derivedTitle')}</h2>
      <p>{t('derivedBody')}</p>
      {isAdmin && <p>{t('derivedNote')}</p>}
    </section>
    {isAdmin && <p className="text-xs text-neutral-500">{t('checkedOn')}</p>}
  </div>;
}
