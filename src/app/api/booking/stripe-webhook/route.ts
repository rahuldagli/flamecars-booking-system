import { NextRequest, NextResponse } from 'next/server';
import { bookingStore } from '@/lib/bookingStore';
import { syncCustomerBookingToTbms } from '@/lib/tbms';
import { sendCustomerBookingConfirmationEmail, sendStaffBookingAlertEmail } from '@/lib/mailgun';
import { verifyStripeSession } from '@/lib/stripe';
import { getAsyncEnv } from '@/lib/env';

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    const sig = req.headers.get('stripe-signature');
    const webhookSecret = await getAsyncEnv('STRIPE_WEBHOOK_SECRET');

    let event: any;
    let verifiedByStripeApi = false;

    if (webhookSecret) {
      if (!sig) {
        return NextResponse.json({ error: 'Missing stripe-signature header' }, { status: 400 });
      }
      const stripeKey = await getAsyncEnv('STRIPE_SECRET_KEY');
      if (!stripeKey) {
        return NextResponse.json({ error: 'Stripe key not configured' }, { status: 500 });
      }
      try {
        const Stripe = (await import('stripe')).default;
        const stripe = new Stripe(stripeKey, { apiVersion: '2023-10-16' as any, httpClient: Stripe.createFetchHttpClient() });
        event = await stripe.webhooks.constructEventAsync(rawBody, sig, webhookSecret);
        verifiedByStripeApi = true;
      } catch (err: any) {
        console.warn('[STRIPE WEBHOOK] Signature verification failed:', err.message);
        return NextResponse.json({ error: 'Webhook signature verification failed' }, { status: 400 });
      }
    } else {
      try {
        event = JSON.parse(rawBody);
      } catch {
        return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
      }
    }

    if (event?.type === 'checkout.session.completed') {
      const session = event.data?.object;
      if (!session || typeof session !== 'object') {
        return NextResponse.json({ error: 'Invalid session payload' }, { status: 400 });
      }

      // When STRIPE_WEBHOOK_SECRET is omitted, verify directly with Stripe API before trusting event!
      let paymentIntentId = session.payment_intent;
      if (!verifiedByStripeApi) {
        if (!session.id || typeof session.id !== 'string') {
          return NextResponse.json({ error: 'Missing session ID for verification' }, { status: 400 });
        }
        const verification = await verifyStripeSession(session.id);
        if (!verification.isValid || !verification.isPaid) {
          console.warn('[STRIPE WEBHOOK] Unverified or unpaid session rejected:', session.id);
          return NextResponse.json({ error: 'Stripe session could not be verified as paid' }, { status: 400 });
        }
        if (verification.paymentIntentId) {
          paymentIntentId = verification.paymentIntentId;
        }
      }

      const ref = session.metadata?.referenceNumber || session.metadata?.bookingId || session.client_reference_id;

      if (ref) {
        const booking = await bookingStore.getAsync(ref);
        if (booking && booking.paymentStatus !== 'PAID') {
          booking.paymentStatus = 'PAID';
          booking.bookingStatus = 'CONFIRMED';
          booking.stripePaymentIntentId = paymentIntentId;
          booking.paidAt = new Date().toISOString();
          booking.updatedAt = new Date().toISOString();

          // Dispatch to TBMS
          if (booking.tbmsStatus !== 'SYNCED') {
            try {
              const tbmsRes = await syncCustomerBookingToTbms(booking);
              if (tbmsRes.success) {
                booking.tbmsStatus = 'SYNCED';
                booking.tbmsJobReference = tbmsRes.jobReference;
                booking.tbmsReturnJobReference = tbmsRes.returnJobReference;
                booking.tbmsSyncedAt = new Date().toISOString();
                booking.tbmsError = undefined;
              } else {
                booking.tbmsStatus = 'FAILED';
                booking.tbmsError = tbmsRes.error;
              }
            } catch (err: any) {
              booking.tbmsStatus = 'FAILED';
              booking.tbmsError = err?.message;
            }
          }

          // Await emails so Cloudflare Workers finishes dispatch before terminating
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
          } catch {}

          await bookingStore.saveAsync(booking);
        }
      }
    }

    return NextResponse.json({ received: true });
  } catch (err: any) {
    console.error('[STRIPE WEBHOOK] Error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
