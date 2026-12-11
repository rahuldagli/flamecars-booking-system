'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { CustomerBooking } from '@/types/booking';
import BookingHeader from '@/components/BookingHeader';
import '../booking-flow.css';

function formatPrice(amount: number): string {
  return Number.isInteger(amount) ? String(amount) : amount.toFixed(2);
}

function formatShortDate(dateStr?: string): string {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (isNaN(d.getTime())) return dateStr;
  const weekday = d.toLocaleDateString('en-GB', { weekday: 'short' });
  const day = d.getDate();
  const month = d.toLocaleDateString('en-GB', { month: 'short' });
  return `${weekday} ${day} ${month}`;
}

function formatCarLabel(booking: CustomerBooking): string {
  const cat = String(booking.vehicleCategory || '').toLowerCase();
  if (cat === 'economy') return 'Economy';
  if (cat === 'executive') return 'Executive';
  if (cat === 'mpv_5') return 'MPV (5 seats)';
  if (cat === 'mpv_6') return 'MPV (6 seats)';
  if (cat === 'mpv_7') return 'MPV (7 seats)';
  if (cat === 'mpv_8') return 'MPV (8 seats)';
  return booking.vehicleName || 'Economy';
}

function toIcsTimestamp(dateStr: string, timeStr: string): string {
  const [y, m, d] = dateStr.split('-');
  const [hh, mm] = (timeStr || '09:00').split(':');
  return `${y}${m}${d}T${hh.padStart(2, '0')}${mm.padStart(2, '0')}00`;
}

function downloadBookingCalendar(booking: CustomerBooking) {
  const start = toIcsTimestamp(booking.pickupDate, booking.pickupTime);
  const durMins = booking.durationMinutes || 60;
  const startDt = new Date(`${booking.pickupDate}T${booking.pickupTime || '09:00'}:00`);
  const endDt = new Date(startDt.getTime() + durMins * 60 * 1000);
  const endY = endDt.getFullYear();
  const endM = String(endDt.getMonth() + 1).padStart(2, '0');
  const endD = String(endDt.getDate()).padStart(2, '0');
  const endH = String(endDt.getHours()).padStart(2, '0');
  const endMin = String(endDt.getMinutes()).padStart(2, '0');
  const end = `${endY}${endM}${endD}T${endH}${endMin}00`;

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Flame Cars//Booking//EN',
    'BEGIN:VEVENT',
    `UID:${booking.referenceNumber}@flamecars.co.uk`,
    `DTSTART:${start}`,
    `DTEND:${end}`,
    `SUMMARY:Flame Cars: ${booking.pickupAddress} to ${booking.destinationAddress}`,
    `DESCRIPTION:Booking ref ${booking.referenceNumber}. Car: ${formatCarLabel(booking)}. 24/7 dispatch: 020 3400 8257`,
    `LOCATION:${booking.pickupAddress}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([lines], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `flame-cars-${booking.referenceNumber}.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export default function BookingConfirmationPage() {
  const [booking, setBooking] = useState<CustomerBooking | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>('');
  const [isResending, setIsResending] = useState(false);
  const [resendStatus, setResendStatus] = useState<{ success?: boolean; message?: string } | null>(null);

  const handleResendEmail = async () => {
    if (!booking) return;
    setIsResending(true);
    setResendStatus(null);
    try {
      const res = await fetch('/api/booking/resend-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ref: booking.referenceNumber }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setResendStatus({
          success: true,
          message: `Confirmation email resent to ${booking.customerEmail || 'your email'}.`,
        });
      } else {
        setResendStatus({
          success: false,
          message: data.error || data.customerResult?.message || 'Failed to resend email.',
        });
      }
    } catch (e: any) {
      setResendStatus({
        success: false,
        message: e?.message || 'Network error resending email.',
      });
    } finally {
      setIsResending(false);
    }
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const ref = params.get('ref') || params.get('id');
    const sessionId = params.get('session_id') || params.get('sessionId');

    if (!ref) {
      setError('No booking reference provided in URL.');
      setLoading(false);
      return;
    }

    const checkStatus = async () => {
      try {
        const query = new URLSearchParams({ ref });
        if (sessionId) query.set('session_id', sessionId);

        const res = await fetch(`/api/booking/status?${query.toString()}`);
        const data = await res.json();

        if (!res.ok || !data.success) {
          setError(data.error || 'Failed to verify booking payment status.');
          setLoading(false);
          return;
        }

        setBooking(data.booking);
      } catch (err: any) {
        setError(err?.message || 'Error communicating with booking server.');
      } finally {
        setLoading(false);
      }
    };

    checkStatus();
  }, []);

  if (loading) {
    return (
      <div className="fc-shell">
        <BookingHeader mode="booked" />
        <main className="fc-booked-main" style={{ textAlign: 'center', paddingTop: '64px' }}>
          <h1 className="fc-booked-title">Confirming your booking…</h1>
          <p className="fc-booked-sub">
            Verifying payment and sending your booking details.
          </p>
        </main>
      </div>
    );
  }

  if (error || !booking) {
    return (
      <div className="fc-shell">
        <BookingHeader mode="booked" />
        <main className="fc-booked-main">
          <div className="fc-booked-card">
            <h1 className="fc-booked-title" style={{ fontSize: '22px' }}>
              Booking not found
            </h1>
            <p className="fc-booked-sub" style={{ textAlign: 'left' }}>
              {error || 'Unable to locate booking details.'}
            </p>
            <div className="fc-booked-actions" style={{ marginTop: '8px' }}>
              <Link href="/book" className="fc-cta-btn fc-cta-btn--compact" style={{ color: '#FFFFFF', textDecoration: 'none' }}>
                Book a car
              </Link>
              <a href="tel:02034008257" className="fc-booked-secondary-btn">
                020 3400 8257
              </a>
            </div>
          </div>
        </main>
      </div>
    );
  }

  const isPaid = booking.paymentStatus === 'PAID';
  const isAirportPickup =
    booking.journeyType === 'AIRPORT_PICKUP' || Boolean(booking.isAirportPickup);
  const pickupLower = (booking.pickupAddress || '').toLowerCase();
  const isHeathrowT5 = pickupLower.includes('terminal 5') || pickupLower.includes('t5');

  const step3Title = isHeathrowT5
    ? 'Meet at Meeting Point South'
    : isAirportPickup
    ? 'Meet at arrivals'
    : 'Meet your driver at pickup';
  const step3Body = isHeathrowT5
    ? 'Terminal 5 arrivals. Your driver will be waiting'
    : isAirportPickup
    ? 'Arrivals hall. Your driver will be waiting with a name board'
    : `${booking.pickupAddress}. Your driver will wait outside`;

  const whatsappText = encodeURIComponent(
    `Hi Flame Cars, my booking reference is ${booking.referenceNumber}.`
  );

  const returnHref = booking.isReturn
    ? '/book'
    : `/book?prefillPickup=${encodeURIComponent(booking.destinationAddress)}&prefillDest=${encodeURIComponent(booking.pickupAddress)}`;

  return (
    <div className="fc-shell">
      <BookingHeader mode="booked" />

      <main className="fc-booked-main">
        {/* Hero Confirmation */}
        <div className="fc-booked-hero">
          <span className={`fc-booked-badge ${!isPaid ? 'is-pending' : ''}`}>
            {isPaid ? (
              <svg
                width="32"
                height="32"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#15803D"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M20 6 9 17l-5-5" />
              </svg>
            ) : (
              <svg
                width="30"
                height="30"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#B45309"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="9" />
                <path d="M12 7v5l3 2" />
              </svg>
            )}
          </span>

          <h1 className="fc-booked-title">
            {isPaid ? "You're booked" : 'Payment pending'}
          </h1>

          <p className="fc-booked-sub">
            Booking ref <strong style={{ color: '#0F172A' }}>{booking.referenceNumber}</strong>
            <br />
            {isPaid
              ? booking.customerEmail
                ? `Confirmation sent to ${booking.customerEmail}`
                : 'Confirmation sent to your email'
              : 'Waiting for payment confirmation'}
          </p>
        </div>

        {/* Trip Summary Card */}
        <div className="fc-booked-card">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <span style={{ fontSize: '16px', fontWeight: 700 }}>
              {formatShortDate(booking.pickupDate)} · {booking.pickupTime}
            </span>
            <span style={{ fontSize: '14px', color: '#475569' }}>
              {booking.pickupAddress} → {booking.destinationAddress}
            </span>
            {booking.isReturn && booking.returnDate && (
              <span style={{ fontSize: '13px', color: '#64748B', marginTop: '2px' }}>
                Return: {formatShortDate(booking.returnDate)} · {booking.returnTime}
              </span>
            )}
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              paddingTop: '12px',
              borderTop: '1px solid #E2E8F0',
              fontSize: '14px',
            }}
          >
            <span style={{ color: '#475569' }}>
              {formatCarLabel(booking)} · {booking.passengers}{' '}
              {booking.passengers === 1 ? 'passenger' : 'passengers'}
            </span>
            <span style={{ fontWeight: 700 }}>
              £{formatPrice(booking.fare)} {isPaid ? 'paid' : 'due'}
            </span>
          </div>
        </div>

        {/* What happens next */}
        <section className="fc-booked-steps">
          <h2 className="fc-booked-steps-title">What happens next</h2>

          <div className="fc-booked-step-row">
            <span className="fc-booked-step-num">1</span>
            <span style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
              <span style={{ fontSize: '15px', fontWeight: 600 }}>
                {isAirportPickup ? 'We track your flight' : 'Confirmed in dispatch'}
              </span>
              <span style={{ fontSize: '13px', lineHeight: 1.45, color: '#64748B' }}>
                {isAirportPickup
                  ? 'Early or late, your pickup time moves with it'
                  : 'Your journey is scheduled with our 24/7 dispatch team'}
              </span>
            </span>
          </div>

          <div className="fc-booked-step-row">
            <span className="fc-booked-step-num">2</span>
            <span style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
              <span style={{ fontSize: '15px', fontWeight: 600 }}>
                Your driver&apos;s details by text
              </span>
              <span style={{ fontSize: '13px', lineHeight: 1.45, color: '#64748B' }}>
                Name, car and number plate before pickup
              </span>
            </span>
          </div>

          <div className="fc-booked-step-row">
            <span className="fc-booked-step-num">3</span>
            <span style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
              <span style={{ fontSize: '15px', fontWeight: 600 }}>{step3Title}</span>
              <span style={{ fontSize: '13px', lineHeight: 1.45, color: '#64748B' }}>
                {step3Body}
              </span>
            </span>
          </div>
        </section>

        {/* Action Buttons */}
        <div className="fc-booked-actions">
          <button
            type="button"
            onClick={() => downloadBookingCalendar(booking)}
            className="fc-booked-secondary-btn"
          >
            Add to calendar
          </button>
          <a
            href={`https://wa.me/447407657124?text=${whatsappText}`}
            target="_blank"
            rel="noopener noreferrer"
            className="fc-booked-secondary-btn"
          >
            WhatsApp us
          </a>
        </div>

        <Link href={returnHref} className="fc-booked-return-link">
          {booking.isReturn ? 'Book another journey' : 'Book your return journey'}
        </Link>

        {/* Subtle Resend Email Utility */}
        {isPaid && (
          <div style={{ textAlign: 'center', fontSize: '13px', color: '#64748B' }}>
            <button
              type="button"
              onClick={handleResendEmail}
              disabled={isResending}
              style={{
                background: 'transparent',
                border: 0,
                color: '#64748B',
                textDecoration: 'underline',
                fontSize: '13px',
                cursor: isResending ? 'wait' : 'pointer',
              }}
            >
              {isResending ? 'Resending confirmation email…' : 'Resend confirmation email'}
            </button>
            {resendStatus && (
              <div
                style={{
                  marginTop: '8px',
                  fontSize: '12px',
                  color: resendStatus.success ? '#15803D' : '#DC2626',
                }}
              >
                {resendStatus.message}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
