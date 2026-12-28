import type { Metadata } from 'next';
import AdminShell from './AdminShell';
import { RouteMessages } from '@/i18n/RouteMessages';

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <div data-admin-screen className="contents"><RouteMessages route="admin"><AdminShell>{children}</AdminShell></RouteMessages></div>;
}
