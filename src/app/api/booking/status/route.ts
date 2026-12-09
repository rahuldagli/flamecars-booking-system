import { NextRequest, NextResponse } from 'next/server';
import { bookingStore } from '@/lib/bookingStore';
import { verifyStripeSession } from '@/lib/stripe';
import { syncCustomerBookingToTbms } from '@/lib/tbms';
import { sendCustomerBookingConfirmationEmail, sendStaffBookingAlertEmail } from '@/lib/mailgun';
import { CustomerBooking } from '@/types/booking';

function maskEmail(email?: string): string {
  if (!email || !email.includes('@')) return '';
  const [local, domain] = email.split('@');
  if (local.length <= 2) return `${local[0] || '*'}***@${domain}`;
  return `${local.slice(0, 2)}***@${domain}`;
}

function maskPhone(phone?: string): string {
  if (!phone) return '';
  const clean = phone.trim();
  if (clean.length <= 4) return '****';
  return `${'*'.repeat(Math.max(4, clean.length - 4))}${clean.slice(-4)}`;
}

function maskName(name?: string): string {
  if (!name) return 'Customer';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return parts[0] || 'Customer';
  return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
}

function sanitizeBookingForPublic(b: CustomerBooking) {
  return {
    id: b.id,
    referenceNumber: b.referenceNumber,
    bookingStatus: b.bookingStatus,
    paymentStatus: b.paymentStatus,
    paymentMethod: b.paymentMethod,
    pickupAddress: b.pickupAddress,
    destinationAddress: b.destinationAddress,
    pickupDate: b.pickupDate,
    pickupTime: b.pickupTime,
    pickupDateTimeIso: b.pickupDateTimeIso,
    isReturn: b.isReturn,
    returnDate: b.returnDate,
    returnTime: b.returnTime,
    returnDateTimeIso: b.returnDateTimeIso,
    returnFlightNumber: b.returnFlightNumber,
    outboundFare: b.outboundFare,
    returnFare: b.returnFare,
    passengers: b.passengers,
    luggage: b.luggage,
    distanceMiles: b.distanceMiles,
    durationMinutes: b.durationMinutes,
    journeyType: b.journeyType,
    vehicleCategory: b.vehicleCategory,
    vehicleName: b.vehicleName,
    fare: b.fare,
    originalFare: b.originalFare,
    discountCode: b.discountCode,
    discountAmount: b.discountAmount,
    customerName: maskName(b.customerName),
    customerEmail: maskEmail(b.customerEmail),
    customerPhone: maskPhone(b.customerPhone),
    flightNumber: b.flightNumber,
    tbmsStatus: b.tbmsStatus,
    createdAt: b.createdAt,
    updatedAt: b.updatedAt,
  };
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const ref = searchParams.get('ref') || searchParams.get('id');
    const sessionId = searchParams.get('session_id') || searchParams.get('sessionId');

    if (!ref) {
      return NextResponse.json(
        { success: false, error: 'Booking reference or ID is required.' },
        { status: 400 }
      );
    }

    const booking = await bookingStore.getAsync(ref);
    if (!booking) {
      return NextResponse.json(
        { success: false, error: 'Booking not found.' },
        { status: 404 }
      );
    }

    // If already marked as paid, ensure emails are dispatched if pending, then return
    if (booking.paymentStatus === 'PAID') {
      if (!booking.customerEmailSent) {
        try {
          const [custRes, staffRes] = await Promise.allSettled([
            sendCustomerBookingConfirmationEmail(booking),
            sendStaffBookingAlertEmail(booking, req),
          ]);
          if (custRes.status === 'fulfilled' && custRes.value.success) {
            booking.customerEmailSent = true;
            booking.customerEmailMessageId = custRes.value.messageId;
          }
          if (staffRes.status === 'fulfilled' && staffRes.value.success) {
            booking.staffEmailSent = true;
          }
          await bookingStore.saveAsync(booking);
        } catch (e) {
          console.warn('[EMAIL] Failed sending confirmation email for paid booking:', e);
        }
      }
      return NextResponse.json({
        success: true,
        booking: sanitizeBookingForPublic(booking),
      });
    }

    // If session_id provided, verify payment
    if (sessionId) {
      const verification = await verifyStripeSession(sessionId);

      if (verification.isValid && verification.isPaid) {
        booking.paymentStatus = 'PAID';
        booking.bookingStatus = 'CONFIRMED';
        if (verification.paymentIntentId) {
          booking.stripePaymentIntentId = verification.paymentIntentId;
        }
        booking.updatedAt = new Date().toISOString();

        // Dispatch to TBMS system
        if (booking.tbmsStatus !== 'SYNCED') {
          try {
            const tbmsResult = await syncCustomerBookingToTbms(booking);
            if (tbmsResult.success) {
              booking.tbmsStatus = 'SYNCED';
              booking.tbmsJobReference = tbmsResult.jobReference;
              booking.tbmsReturnJobReference = tbmsResult.returnJobReference;
              booking.tbmsSyncedAt = new Date().toISOString();
              booking.tbmsError = undefined;
            } else {
              booking.tbmsStatus = 'FAILED';
              booking.tbmsError = tbmsResult.error;
            }
          } catch (tbmsErr: any) {
            booking.tbmsStatus = 'FAILED';
            booking.tbmsError = tbmsErr?.message || 'Failed connecting to TBMS';
          }
        }

        // Send confirmation emails (awaited to guarantee completion in serverless Cloudflare Workers)
        try {
          const [custRes, staffRes] = await Promise.allSettled([
            sendCustomerBookingConfirmationEmail(booking),
            sendStaffBookingAlertEmail(booking, req),
          ]);
          if (custRes.status === 'fulfilled' && custRes.value.success) {
            booking.customerEmailSent = true;
            booking.customerEmailMessageId = custRes.value.messageId;
          }
          if (staffRes.status === 'fulfilled' && staffRes.value.success) {
            booking.staffEmailSent = true;
          }
          await bookingStore.saveAsync(booking);
        } catch (emailErr) {
          console.warn('[EMAIL] Failed sending confirmation emails after payment verification:', emailErr);
        }

        return NextResponse.json({
          success: true,
          booking: sanitizeBookingForPublic(booking),
          justConfirmed: true,
        });
      }
    }

    return NextResponse.json({
      success: true,
      booking: sanitizeBookingForPublic(booking),
    });
  } catch (err: any) {
    console.error('[API /booking/status] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Error checking booking status' },
      { status: 500 }
    );
  }
}
