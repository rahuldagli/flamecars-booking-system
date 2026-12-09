import React from 'react';
import Link from 'next/link';

export const metadata = {
  title: 'Passenger Booking Terms | Flame Cars',
  description: 'Passenger booking terms, waiting time policy, fixed fares, and cancellation rules for Flame Cars London.',
};

export default function BookingTermsPage() {
  return (
    <div style={{ maxWidth: '800px', margin: '36px auto', padding: '0 16px 60px' }}>
      <div
        style={{
          background: '#ffffff',
          borderRadius: '16px',
          border: '1px solid #e2e8f0',
          boxShadow: '0 8px 24px rgba(15, 23, 42, 0.05)',
          padding: '32px',
        }}
      >
        <div style={{ marginBottom: '20px' }}>
          <Link
            href="/book"
            style={{
              fontSize: '13px',
              fontWeight: 600,
              color: '#ed6b24',
              textDecoration: 'none',
            }}
          >
            ← Back to Book Transfer
          </Link>
        </div>

        <h1 style={{ fontSize: '26px', fontWeight: 800, color: '#0f172a', margin: '0 0 8px' }}>
          Flame Cars Passenger Booking Terms
        </h1>
        <p style={{ fontSize: '13px', color: '#64748b', margin: '0 0 24px' }}>
          Licensed London Private Hire Operator (TfL) &bull; Last Updated: December 2026
        </p>

        <div style={{ fontSize: '14px', color: '#334155', lineHeight: 1.7, display: 'grid', gap: '18px' }}>
          <section>
            <h2 style={{ fontSize: '16px', fontWeight: 700, color: '#0f172a', margin: '0 0 6px' }}>
              1. Complimentary Waiting Time &amp; Flight Tracking
            </h2>
            <p style={{ margin: 0 }}>
              All airport pickups include <strong>45 minutes of complimentary waiting time</strong> calculated from your flight&rsquo;s actual landing time. Our dispatch desk monitors flight arrivals in real time and adjusts pickup timing for delays. Standard non-airport pickups (residential, hotel, station, or business addresses) include <strong>15 minutes of complimentary waiting time</strong> from the scheduled pickup time.
            </p>
          </section>

          <section>
            <h2 style={{ fontSize: '16px', fontWeight: 700, color: '#0f172a', margin: '0 0 6px' }}>
              2. Fixed Fares &amp; Airport Charges
            </h2>
            <p style={{ margin: 0 }}>
              Quoted fares are guaranteed fixed prices calculated at the time of booking and include applicable airport terminal drop-off charges, collection allowances, and standard pickup parking budgets. Additional waiting time beyond the complimentary period or unscheduled route diversions/extra stops requested by the passenger may incur additional charges.
            </p>
          </section>

          <section>
            <h2 style={{ fontSize: '16px', fontWeight: 700, color: '#0f172a', margin: '0 0 6px' }}>
              3. Cancellations, Amendments &amp; No-Shows
            </h2>
            <p style={{ margin: 0 }}>
              You may amend or cancel your booking free of charge up to <strong>24 hours before your scheduled pickup time</strong>. Cancellations made within 24 hours of pickup, or passenger no-shows after the complimentary waiting window has elapsed, may be charged up to 100% of the quoted fare.
            </p>
          </section>

          <section>
            <h2 style={{ fontSize: '16px', fontWeight: 700, color: '#0f172a', margin: '0 0 6px' }}>
              4. Vehicle Capacity &amp; Luggage
            </h2>
            <p style={{ margin: 0 }}>
              Passengers are responsible for selecting a vehicle class with adequate seating and luggage capacity for their party. Drivers reserve the right to decline unsafe excess luggage that cannot be safely secured in the luggage compartment.
            </p>
          </section>

          <section>
            <h2 style={{ fontSize: '16px', fontWeight: 700, color: '#0f172a', margin: '0 0 6px' }}>
              5. Operator Contact Details
            </h2>
            <p style={{ margin: 0 }}>
              For amendments, assistance, or complaints, please contact our 24/7 dispatch team on{' '}
              <a href="tel:02034008257" style={{ color: '#ed6b24', fontWeight: 700 }}>
                020 3400 8257
              </a>{' '}
              or email{' '}
              <a href="mailto:support@flamecars.co.uk" style={{ color: '#ed6b24', fontWeight: 700 }}>
                support@flamecars.co.uk
              </a>
              .<br />
              Flame Cars &bull; 112 College Road, Harrow Weald, Harrow, England, HA3 6EB.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
