import { NextRequest, NextResponse } from 'next/server';
import { requireAdminAuth } from '@/lib/auth';
import { bookingStore } from '@/lib/bookingStore';
import { syncCustomerBookingToTbms } from '@/lib/tbms';
import { sendCustomerBookingConfirmationEmail, sendStaffBookingAlertEmail } from '@/lib/mailgun';

export async function GET(req: NextRequest) {
  const auth = await requireAdminAuth(req);
  if (!auth.authenticated) return auth.response;

  try {
    const rawBookings = await bookingStore.getAllAsync();
    const STALE_CHECKOUT_MS = 30 * 60 * 1000;
    const now = Date.now();

    // Mark stale unpaid PENDING_PAYMENT checkouts (>30 mins old) as EXPIRED/ABANDONED
    const bookings = [];
    for (const b of rawBookings) {
      if (
        b.bookingStatus === 'PENDING_PAYMENT' &&
        b.paymentStatus !== 'PAID' &&
        b.createdAt &&
        now - new Date(b.createdAt).getTime() > STALE_CHECKOUT_MS
      ) {
        b.bookingStatus = 'CANCELLED';
        b.updatedAt = new Date().toISOString();
        await bookingStore.saveAsync(b);
      }
      bookings.push(b);
    }

    const activeBookings = bookings.filter(
      (b) => b.bookingStatus !== 'CANCELLED' && !(b.bookingStatus === 'PENDING_PAYMENT' && b.paymentStatus !== 'PAID')
    );

    const counts = {
      TOTAL: activeBookings.length,
      ALL_INCLUDING_ABANDONED: bookings.length,
      CONFIRMED: bookings.filter((b) => b.bookingStatus === 'CONFIRMED').length,
      PENDING_PAYMENT: bookings.filter((b) => b.bookingStatus === 'PENDING_PAYMENT' && b.paymentStatus !== 'PAID').length,
      ABANDONED: bookings.filter((b) => b.bookingStatus === 'CANCELLED' && b.paymentStatus !== 'PAID').length,
      TBMS_SYNCED: bookings.filter((b) => b.tbmsStatus === 'SYNCED').length,
      TBMS_FAILED: bookings.filter((b) => b.tbmsStatus === 'FAILED').length,
    };

    return NextResponse.json({
      success: true,
      counts,
      bookings,
    });
  } catch (error: any) {
    console.error('Admin Bookings List Error:', error);
    return NextResponse.json({ error: 'Failed to retrieve bookings' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminAuth(req);
  if (!auth.authenticated) return auth.response;

  try {
    const body = await req.json();
    const { bookingRef, action } = body || {};

    if (!bookingRef) {
      return NextResponse.json({ error: 'bookingRef is required' }, { status: 400 });
    }

    const booking = await bookingStore.getAsync(bookingRef);
    if (!booking) {
      return NextResponse.json({ error: 'Booking not found' }, { status: 404 });
    }

    if (action === 'retry-tbms') {
      const tbmsRes = await syncCustomerBookingToTbms(booking);
      if (tbmsRes.success) {
        booking.tbmsStatus = 'SYNCED';
        booking.tbmsJobReference = tbmsRes.jobReference;
        booking.tbmsSyncedAt = new Date().toISOString();
        booking.tbmsError = undefined;
      } else {
        booking.tbmsStatus = 'FAILED';
        booking.tbmsError = tbmsRes.error;
      }
      booking.updatedAt = new Date().toISOString();
      await bookingStore.saveAsync(booking);

      return NextResponse.json({
        success: tbmsRes.success,
        tbmsStatus: booking.tbmsStatus,
        jobReference: booking.tbmsJobReference,
        error: tbmsRes.error,
        booking,
      });
    }

    if (action === 'resend-email') {
      const [custRes, staffRes] = await Promise.allSettled([
        sendCustomerBookingConfirmationEmail(booking),
        sendStaffBookingAlertEmail(booking, req),
      ]);

      let emailSuccess = false;
      let emailError: string | undefined = undefined;

      if (custRes.status === 'fulfilled') {
        emailSuccess = custRes.value.success;
        if (custRes.value.success) {
          booking.customerEmailSent = true;
          booking.customerEmailMessageId = custRes.value.messageId;
        } else {
          emailError = custRes.value.error;
        }
      } else {
        emailError = custRes.reason?.message || 'Email dispatch rejected';
      }

      if (staffRes.status === 'fulfilled' && staffRes.value.success) {
        booking.staffEmailSent = true;
      }

      booking.updatedAt = new Date().toISOString();
      await bookingStore.saveAsync(booking);

      return NextResponse.json({
        success: emailSuccess,
        customerEmail: booking.customerEmail,
        messageId: booking.customerEmailMessageId,
        error: emailError,
        booking,
      });
    }

    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch (error: any) {
    console.error('Admin Booking Action Error:', error);
    return NextResponse.json({ error: 'Failed to process booking action' }, { status: 500 });
  }
}
