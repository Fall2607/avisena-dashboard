import type { Metadata } from 'next';
import '@fontsource-variable/inter';
import { Providers } from '@/components/providers';
import './globals.css';

export const metadata: Metadata = {
  title: 'RSU Avisena Cimahi — Management Dashboard',
  description: 'Executive & Operational Intelligence Dashboard RSU Avisena Cimahi',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body className="min-h-screen bg-[#f6f8fb] text-slate-900 antialiased selection:bg-[#009990]/15 selection:text-[#0B438C]">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
