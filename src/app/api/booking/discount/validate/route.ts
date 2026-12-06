import { NextRequest, NextResponse } from 'next/server';
import { validateAndCalculateDiscount, DiscountValidationParams, ensureFareConfigLoadedAsync } from '@/lib/fareConfig';
import { bookingStore } from '@/lib/bookingStore';

const promoRateLimitMap = new Map<string, { count: number; resetAt: number }>();

function checkPromoRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = promoRateLimitMap.get(ip);
  if (!entry || now > entry.resetAt) {
    promoRateLimitMap.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= 15) return false;
  entry.count += 1;
  return true;
}

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get('cf-connecting-ip') || req.headers.get('x-forwarded-for') || 'unknown';
    if (!checkPromoRateLimit(ip)) {
      return NextResponse.json(
        { success: false, error: 'Too many promotion code attempts. Please wait a minute and try again.' },
        { status: 429 }
      );
    }

    const body = await req.json();
    const {
      code,
      quoteId,
      fare,
      driverPayout,
      airportCharges,
      airportCode,
      vehicleCategory,
    } = body || {};

    if (!code || typeof code !== 'string') {
      return NextResponse.json(
        { success: false, error: 'Please enter a promotion code.' },
        { status: 400 }
      );
    }

    await ensureFareConfigLoadedAsync();

    // Prefer authoritative server-side quote pricing if quoteId is supplied
    let serverFare = Number(fare) || 0;
    let serverPayout = Number(driverPayout) || 0;
    let serverAirportCharges = Number(airportCharges) || 0;
    let serverAirportCode = airportCode || undefined;

    if (quoteId && typeof quoteId === 'string') {
      const quote = await bookingStore.getQuoteAsync(quoteId);
      if (quote) {
        const vehicle = quote.vehicles.find((v) => v.id === vehicleCategory) || quote.vehicles[0];
        if (vehicle) {
          serverFare = vehicle.totalFare;
          serverPayout = vehicle.driverPayout;
          serverAirportCharges = quote.airportCharges;
          serverAirportCode = quote.airportCode;
        }
      }
    }

    const params: DiscountValidationParams = {
      code: code.trim().toUpperCase(),
      fare: serverFare,
      driverPayout: serverPayout,
      airportCharges: serverAirportCharges,
      airportCode: serverAirportCode,
      vehicleCategory: vehicleCategory || undefined,
    };

    const result = validateAndCalculateDiscount(params);

    if (!result.valid) {
      const publicError = result.minMarginViolation
        ? 'This promotion code cannot be applied to the selected journey fare.'
        : result.error;

      return NextResponse.json(
        {
          success: false,
          error: publicError,
        },
        { status: 400 }
      );
    }

    // Strip internal profit, margin, and target thresholds from public response
    return NextResponse.json({
      success: true,
      result: {
        valid: true,
        discountCode: {
          code: result.discountCode?.code,
          description: result.discountCode?.description,
          discountType: result.discountCode?.discountType,
          discountValue: result.discountCode?.discountValue,
        },
        originalFare: result.originalFare,
        discountAmount: result.discountAmount,
        discountedFare: result.discountedFare,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to validate promotion code' },
      { status: 500 }
    );
  }
}
