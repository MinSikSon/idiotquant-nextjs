import type { Metadata } from 'next';
import { RouteMessages } from '@/i18n/RouteMessages';

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function BalanceLayout({ children }: { children: React.ReactNode }) {
  return <RouteMessages route="balance">{children}</RouteMessages>;
}
