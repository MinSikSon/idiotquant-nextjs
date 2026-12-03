import { publicPageMetadata } from '@/lib/seo';

export const metadata = publicPageMetadata('/etfs', '공개 가상 ETF 피드', '종목을 골라 가상 ETF를 만들고, 다른 사람들이 공개한 가상 ETF와 고른 이유를 둘러보세요.');

export default function EtfsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
