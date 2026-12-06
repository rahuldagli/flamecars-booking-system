import { NextRequest, NextResponse } from 'next/server';
import { bookingStore } from '@/lib/bookingStore';
import { sendCustomerBookingConfirmationEmail, sendStaffBookingAlertEmail } from '@/lib/mailgun';

const resendRateLimit = new Map<string, { count: number; resetAt: number }>();

function allowResend(ip: string): boolean {
  const now = Date.now();
  const entry = resendRateLimit.get(ip);
  if (!entry || now > entry.resetAt) {
    resendRateLimit.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= 5) return false;
  entry.count += 1;
  return true;
}

function maskEmail(email?: string): string {
  if (!email || !email.includes('@')) return '';
  const [local, domain] = email.split('@');
  return `${local.slice(0, Math.min(2, local.length))}***@${domain}`;
}

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get('cf-connecting-ip') || req.headers.get('x-forwarded-for') || 'unknown';
    if (!allowResend(ip)) {
      return NextResponse.json(
        { success: false, error: 'Too many resend requests. Please wait a minute before trying again.' },
        { status: 429 }
      );
    }

    const body = await req.json();
    const { ref } = body || {};

    if (!ref || typeof ref !== 'string') {
      return NextResponse.json(
        { success: false, error: 'Booking reference is required.' },
        { status: 400 }
      );
    }

    const booking = await bookingStore.getAsync(ref);
    if (!booking) {
      return NextResponse.json(
        { success: false, error: `Booking reference "${ref}" not found.` },
        { status: 404 }
      );
    }

    console.log(`[RESEND EMAIL] Triggering resend for ref ${booking.referenceNumber}...`);

    const [custRes, staffRes] = await Promise.allSettled([
      sendCustomerBookingConfirmationEmail(booking),
      sendStaffBookingAlertEmail(booking, req),
    ]);

    let customerResult = { success: false, message: 'Not attempted' };
    if (custRes.status === 'fulfilled') {
      customerResult = {
        success: custRes.value.success,
        message: custRes.value.success
          ? `Dispatched successfully (Message ID: ${custRes.value.messageId || 'queued'})`
          : custRes.value.error || 'Failed to dispatch email',
      };
      if (custRes.value.success) {
        booking.customerEmailSent = true;
        booking.customerEmailMessageId = custRes.value.messageId;
      }
    } else {
      customerResult = { success: false, message: custRes.reason?.message || 'Email dispatch rejected' };
    }

    let staffResult = { success: false, message: 'Not attempted' };
    if (staffRes.status === 'fulfilled') {
      staffResult = {
        success: staffRes.value.success,
        message: staffRes.value.success
          ? `Dispatched successfully (Message ID: ${staffRes.value.messageId || 'queued'})`
          : staffRes.value.error || 'Failed to dispatch alert',
      };
      if (staffRes.value.success) {
        booking.staffEmailSent = true;
      }
    }

    await bookingStore.saveAsync(booking);

    return NextResponse.json({
      success: customerResult.success,
      customerEmail: maskEmail(booking.customerEmail),
      customerResult,
      staffResult,
      bookingReference: booking.referenceNumber,
    });
  } catch (err: any) {
    console.error('[API /booking/resend-email] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to resend confirmation email.' },
      { status: 500 }
    );
  }
}
