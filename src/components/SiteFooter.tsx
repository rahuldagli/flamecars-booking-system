'use client';

import React from 'react';
import { usePathname } from 'next/navigation';

export default function SiteFooter() {
  const pathname = usePathname();

  if (pathname === '/book' || pathname === '/book/confirmation') {
    return null;
  }

  return (
    <footer
      style={{
        borderTop: '1px solid var(--border-subtle)',
        background: '#ffffff',
        padding: '30px 0',
        marginTop: '48px',
        fontSize: '13px',
        color: 'var(--text-muted)',
      }}
    >
      <div className="container" style={{ textAlign: 'center' }}>
        <p style={{ marginBottom: '8px', color: 'var(--text-secondary)' }}>
          <strong>Flame Cars</strong> • Licensed London Private Hire Operator (TfL)
        </p>
        <p style={{ marginBottom: '6px' }}>
          112 College Road, Harrow Weald, Harrow, England, HA3 6EB • Telephone:{' '}
          <a href="tel:02034008257">020 3400 8257</a> • Support:{' '}
          <a href="mailto:support@flamecars.co.uk">support@flamecars.co.uk</a>
        </p>
        <p style={{ fontSize: '11px', marginTop: '12px', color: 'var(--text-muted)' }}>
          &copy; {new Date().getFullYear()} Flame Cars. All applicant data is processed securely under UK GDPR and TfL regulatory retention standards.
        </p>
      </div>
    </footer>
  );
}
