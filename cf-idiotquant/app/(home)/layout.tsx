import { publicPageMetadata } from '@/lib/seo';
import { getTranslations } from 'next-intl/server';

export async function generateMetadata() {
  const t = await getTranslations('pageTitle');
  return publicPageMetadata('', t('home'),
    '관심 시장과 투자 조건을 고르고, 최근 스캔에서 조건에 맞는 국내 및 미국 종목을 확인하세요.'); // i18n-ignore 검색엔진 설명문은 쿠키 없이 읽히므로 한국어로 고정
}

export default function HomeLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
    </>
  );
}
