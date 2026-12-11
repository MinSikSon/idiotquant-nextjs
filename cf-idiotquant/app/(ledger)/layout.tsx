import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

// 로그인해야만 닿는 화면이라 색인하지 않는다 — 검색 결과에서 들어와도 로그인으로 튕긴다.
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('ledger.meta');
  return {
    title: t('title'),
    description: t('description'),
    robots: { index: false, follow: false },
  };
}

export default function LedgerLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
