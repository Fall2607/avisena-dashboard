import type { ReactNode } from 'react';
import { DashboardFilterProvider } from '@/components/dashboard/filter-context';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <DashboardFilterProvider>
      <DashboardShell>{children}</DashboardShell>
    </DashboardFilterProvider>
  );
}
