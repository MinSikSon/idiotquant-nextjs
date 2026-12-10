import { publicPageMetadata } from '@/lib/seo';

export const metadata = publicPageMetadata('/screener', '주식 스크리너 - NCAV·저PBR·저PER 종목 발굴', 'NCAV·저PBR·마법공식 등 기본 전략을 고르고 발굴 조건을 추가해 국내외 종목을 찾으세요.');

const jsonLdBreadcrumb = {
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: [
    { '@type': 'ListItem', position: 1, name: '홈', item: 'https://idiotquant.com' },
    { '@type': 'ListItem', position: 2, name: '종목 발굴', item: 'https://idiotquant.com/screener' },
  ],
};

export default function ScreenerLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdBreadcrumb) }} />
      {children}
    </>
  );
}
