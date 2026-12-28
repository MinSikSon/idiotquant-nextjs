import { publicPageMetadata } from '@/lib/seo';
import { getTranslations } from 'next-intl/server';
import { RouteMessages } from '@/i18n/RouteMessages';

export async function generateMetadata() {
  const t = await getTranslations('pageTitle');
  return publicPageMetadata('', t('home'),
    '관심 시장과 투자 조건을 고르고, 최근 스캔에서 조건에 맞는 국내 및 미국 종목을 확인하세요.');
}

export default function HomeLayout({ children }: { children: React.ReactNode }) {
  return (
    <RouteMessages route="home">
      {children}
    </RouteMessages>
  );
}
