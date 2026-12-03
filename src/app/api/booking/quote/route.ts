import { NextRequest, NextResponse } from 'next/server';
import { generateBookingQuoteAsync } from '@/lib/pricing';
import { bookingStore, generateSecureBookingId, generateSecureBookingRef } from '@/lib/bookingStore';
import { CustomerBooking, QuoteRequest } from '@/types/booking';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as Partial<QuoteRequest> & {
      customerName?: string;
      customerPhone?: string;
      customerEmail?: string;
      notes?: string;
      source?: string;
    };

    if (!body.pickupAddress || typeof body.pickupAddress !== 'string' || body.pickupAddress.trim().length < 2) {
      return NextResponse.json(
        { success: false, error: 'Please enter a valid pickup address.' },
        { status: 400 }
      );
    }

    if (!body.destinationAddress || typeof body.destinationAddress !== 'string' || body.destinationAddress.trim().length < 2) {
      return NextResponse.json(
        { success: false, error: 'Please enter a valid destination address.' },
        { status: 400 }
      );
    }

    if (!body.pickupDate || !body.pickupTime) {
      return NextResponse.json(
        { success: false, error: 'Please provide a valid pickup date and time.' },
        { status: 400 }
      );
    }

    const quoteReq: QuoteRequest = {
      pickupAddress: body.pickupAddress.trim(),
      destinationAddress: body.destinationAddress.trim(),
      pickupDate: body.pickupDate,
      pickupTime: body.pickupTime,
      passengers: Math.max(1, Math.min(8, Number(body.passengers) || 1)),
      luggage: Math.max(0, Math.min(10, Number(body.luggage) || 0)),
      isReturn: Boolean(body.isReturn),
      returnDate: body.isReturn && body.returnDate ? String(body.returnDate) : undefined,
      returnTime: body.isReturn && body.returnTime ? String(body.returnTime) : undefined,
    };

    const quote = await generateBookingQuoteAsync(quoteReq);

    // Save quote to memory/cache store for subsequent checkout validation
    await bookingStore.saveQuoteAsync(quote);

    // If customer contact details were provided (e.g. from WordPress Contact Form 7),
    // persist a QUOTED booking lead in the portal so staff can view & follow up immediately.
    let leadBookingRef: string | undefined;
    if (body.customerName || body.customerEmail || body.customerPhone) {
      const nowIso = new Date().toISOString();
      const defaultVehicle = quote.vehicles[0];
      leadBookingRef = generateSecureBookingRef();

      const leadBooking: CustomerBooking = {
        id: generateSecureBookingId(),
        referenceNumber: leadBookingRef,
        quoteId: quote.quoteId,
        customerName: (body.customerName || 'WordPress Lead').trim(),
        customerEmail: (body.customerEmail || '').trim().toLowerCase(),
        customerPhone: (body.customerPhone || '').trim(),
        pickupAddress: quote.pickupAddress,
        destinationAddress: quote.destinationAddress,
        pickupDate: quote.pickupDate,
        pickupTime: quote.pickupTime,
        pickupDateTimeIso: quote.pickupDateTimeIso,
        isReturn: quote.isReturn,
        returnDate: quote.returnDate,
        returnTime: quote.returnTime,
        returnDateTimeIso: quote.returnDateTimeIso,
        outboundFare: defaultVehicle?.outboundFare,
        returnFare: defaultVehicle?.returnFare,
        passengers: quote.passengers,
        luggage: quote.luggage,
        vehicleCategory: defaultVehicle?.id || 'economy',
        vehicleName: defaultVehicle?.name || 'Economy Saloon',
        tbmsCarTypeId: defaultVehicle?.tbmsCarTypeId || '26',
        fare: defaultVehicle?.totalFare || 0,
        driverPayout: defaultVehicle?.driverPayout || 0,
        journeyType: quote.journeyType,
        airportCharges: quote.airportCharges,
        airportFee: quote.airportCharges,
        distanceMiles: quote.distanceMiles,
        notes: body.notes
          ? `${String(body.notes).trim()}${body.source ? ` [Source: ${body.source}]` : ''}`
          : body.source
          ? `[Source: ${body.source}]`
          : undefined,
        bookingStatus: 'QUOTED',
        paymentStatus: 'UNPAID',
        tbmsStatus: 'NOT_ATTEMPTED',
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      await bookingStore.saveAsync(leadBooking);
    }

    return NextResponse.json({
      success: true,
      quote,
      leadBookingRef,
    });
  } catch (err: any) {
    console.error('[API /booking/quote] Error generating quote:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to calculate quote' },
      { status: 500 }
    );
  }
}
