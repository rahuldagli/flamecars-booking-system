import type { Metadata } from 'next';
import { headers } from 'next/headers';
import './globals.css';
import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';
import { detectPortalFromHost } from '@/lib/subdomains';

export const metadata: Metadata = {
  title: 'Flame Cars | Premium Private Hire & Airport Transfers London',
  description:
    'Licensed London Private Hire Operator. Fixed-rate airport transfers, executive chauffeur hire, and digital driver onboarding portal.',
  keywords: ['Flame Cars', 'London Airport Transfer', 'Private Hire London', 'Driver Onboarding', 'TfL Private Hire'],
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const hdrs = await headers();
  const host = hdrs.get('x-forwarded-host') || hdrs.get('host') || '';
  const initialPortal = (hdrs.get('x-flamecars-portal') as any) || detectPortalFromHost(host);

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=5.0" />
      </head>
      <body suppressHydrationWarning>
        <SiteHeader initialPortal={initialPortal} initialHost={host} />

        <main style={{ minHeight: 'calc(100vh - 160px)' }}>
          {children}
        </main>

        <SiteFooter />
      </body>
    </html>
  );
}
