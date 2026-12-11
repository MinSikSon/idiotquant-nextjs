import { publicPageMetadata } from '@/lib/seo';
import { getTranslations } from 'next-intl/server';

export async function generateMetadata() {
  const t = await getTranslations('community.meta');
  return publicPageMetadata('/etfs', t('title'), t('description'));
}

export default function EtfsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
