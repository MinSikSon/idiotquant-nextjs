import type { Metadata } from 'next';
import AdminShell from './AdminShell';

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <div data-admin-screen className="contents"><AdminShell>{children}</AdminShell></div>;
}
