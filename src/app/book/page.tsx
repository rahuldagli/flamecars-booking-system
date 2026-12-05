'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { BookingQuote, VehicleCategory, VehicleOption } from '@/types/booking';
import AddressAutocomplete from '@/components/AddressAutocomplete';
import DateTimePicker from '@/components/DateTimePicker';

const AIRPORT_PRESETS = [
  { label: 'Heathrow (LHR)', value: 'London Heathrow Airport (LHR)' },
  { label: 'Gatwick (LGW)', value: 'London Gatwick Airport (LGW)' },
  { label: 'Stansted (STN)', value: 'London Stansted Airport (STN)' },
  { label: 'Luton (LTN)', value: 'London Luton Airport (LTN)' },
  { label: 'City (LCY)', value: 'London City Airport (LCY)' },
  { label: 'Southend (SEN)', value: 'London Southend Airport (SEN)' },
];

export default function CustomerBookingPage() {
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Form State - Step 1: Journey
  const [pickup, setPickup] = useState('');
  const [destination, setDestination] = useState('');
  const [pickupDate, setPickupDate] = useState('');
  const [pickupTime, setPickupTime] = useState('09:00');
  const [isReturn, setIsReturn] = useState(false);
  const [returnDate, setReturnDate] = useState('');
  const [returnTime, setReturnTime] = useState('14:00');
  const [passengers, setPassengers] = useState(2);
  const [luggage, setLuggage] = useState(2);

  // Quote State
  const [quote, setQuote] = useState<BookingQuote | null>(null);
  const [selectedVehicle, setSelectedVehicle] = useState<VehicleCategory>('economy');
  const [isQuoting, setIsQuoting] = useState(false);
  const [quoteError, setQuoteError] = useState<string>('');

  // Form State - Step 3: Passenger Details
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [flightNumber, setFlightNumber] = useState('');
  const [returnFlightNumber, setReturnFlightNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [termsAgreed, setTermsAgreed] = useState(false);

  // Promo / Discount Code State
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<{
    code: string;
    discountAmount: number;
    discountedFare: number;
    originalFare: number;
    description?: string;
  } | null>(null);
  const [isCheckingPromo, setIsCheckingPromo] = useState(false);
  const [promoError, setPromoError] = useState('');
  const [promoSuccessMsg, setPromoSuccessMsg] = useState('');

  // Checkout State
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string>('');
  const [leadBookingRef, setLeadBookingRef] = useState<string | null>(null);
  const [isAutoQuotingWp, setIsAutoQuotingWp] = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);

  // Pre-fill date to today and default time to 90 mins ahead
  useEffect(() => {
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    setPickupDate(`${yyyy}-${mm}-${dd}`);

    // Set pickup time to 90 mins ahead rounded to next 15-minute slot
    const future = new Date();
    future.setMinutes(future.getMinutes() + 90);
    const roundedMinutes = Math.ceil(future.getMinutes() / 15) * 15;
    if (roundedMinutes === 60) {
      future.setHours(future.getHours() + 1);
      future.setMinutes(0);
    } else {
      future.setMinutes(roundedMinutes);
    }
    const hh = String(future.getHours()).padStart(2, '0');
    const minStr = String(future.getMinutes()).padStart(2, '0');
    setPickupTime(`${hh}:${minStr}`);

    // Default return date to +3 days
    const retDefault = new Date(today.getTime() + 3 * 24 * 60 * 60 * 1000);
    const rY = retDefault.getFullYear();
    const rM = String(retDefault.getMonth() + 1).padStart(2, '0');
    const rD = String(retDefault.getDate()).padStart(2, '0');
    setReturnDate(`${rY}-${rM}-${rD}`);

    // If cancelled from stripe
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('cancelled') === '1') {
      setCheckoutError('Payment was cancelled. You can select a vehicle and try again.');
    }

    // Parse incoming WordPress Contact Form 7 / external prefill parameters
    const wpPickup = (urlParams.get('pickup') || urlParams.get('pickuplocation') || '').trim();
    const wpDest = (urlParams.get('destination') || urlParams.get('droplocation') || '').trim();
    const wpName = (urlParams.get('name') || urlParams.get('your-name') || '').trim();
    const wpPhone = (urlParams.get('phone') || '').trim();
    const wpEmail = (urlParams.get('email') || urlParams.get('mailid') || '').trim();
    const wpNotes = (urlParams.get('notes') || urlParams.get('journey-details') || '').trim();
    const wpPax = Math.max(1, Math.min(8, Number(urlParams.get('passengers')) || 2));
    const wpBags = Math.max(0, Math.min(10, Number(urlParams.get('luggage')) || 2));
    const wpIsReturn = urlParams.get('isReturn') === '1' || urlParams.get('isReturn') === 'true';

    // Helper to parse either separate date+time OR combined datetime string from walcf7-datetimepicker
    const parseDateTimeInput = (rawDate: string | null, rawTime: string | null, rawCombined: string | null, fallbackDate: string, fallbackTime: string) => {
      let d = fallbackDate;
      let t = fallbackTime;
      if (rawDate && /^\d{4}-\d{2}-\d{2}$/.test(rawDate.trim())) d = rawDate.trim();
      if (rawTime && /^\d{1,2}:\d{2}/.test(rawTime.trim())) t = rawTime.trim().slice(0, 5).padStart(5, '0');
      if (rawCombined && rawCombined.trim()) {
        const str = rawCombined.trim();
        const isoMatch = str.match(/(\d{4}-\d{2}-\d{2})[T\s]+(\d{1,2}:\d{2})/);
        const ukMatch = str.match(/(\d{2})[\/\-](\d{2})[\/\-](\d{4})[T\s,]+(\d{1,2}:\d{2})/);
        if (isoMatch) {
          d = isoMatch[1];
          t = isoMatch[2].padStart(5, '0');
        } else if (ukMatch) {
          d = `${ukMatch[3]}-${ukMatch[2]}-${ukMatch[1]}`;
          t = ukMatch[4].padStart(5, '0');
        }
      }
      return { d, t };
    };

    if (wpPickup && wpDest) {
      const defaultDate = `${yyyy}-${mm}-${dd}`;
      const defaultTime = `${hh}:${minStr}`;
      const defaultRetDate = `${rY}-${rM}-${rD}`;

      const outParsed = parseDateTimeInput(
        urlParams.get('date') || urlParams.get('pickupDate'),
        urlParams.get('time') || urlParams.get('pickupTime'),
        urlParams.get('datetime') || urlParams.get('date-picker'),
        defaultDate,
        defaultTime
      );
      const retParsed = parseDateTimeInput(
        urlParams.get('returnDate'),
        urlParams.get('returnTime'),
        urlParams.get('returnDatetime') || urlParams.get('return-date-picker'),
        defaultRetDate,
        '14:00'
      );

      setPickup(wpPickup);
      setDestination(wpDest);
      setPickupDate(outParsed.d);
      setPickupTime(outParsed.t);
      setPassengers(wpPax);
      setLuggage(wpBags);
      setIsReturn(wpIsReturn);
      if (wpIsReturn) {
        setReturnDate(retParsed.d);
        setReturnTime(retParsed.t);
      }
      if (wpName) setCustomerName(wpName);
      if (wpPhone) setCustomerPhone(wpPhone);
      if (wpEmail) setCustomerEmail(wpEmail);
      if (wpNotes) setNotes(wpNotes);

      // Auto-calculate quote & jump directly to Step 2
      setIsAutoQuotingWp(true);
      fetch('/api/booking/quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pickupAddress: wpPickup,
          destinationAddress: wpDest,
          pickupDate: outParsed.d,
          pickupTime: outParsed.t,
          passengers: wpPax,
          luggage: wpBags,
          isReturn: wpIsReturn,
          returnDate: wpIsReturn ? retParsed.d : undefined,
          returnTime: wpIsReturn ? retParsed.t : undefined,
          customerName: wpName || undefined,
          customerPhone: wpPhone || undefined,
          customerEmail: wpEmail || undefined,
          notes: wpNotes || undefined,
          source: urlParams.get('from') || 'wordpress_cf7',
        }),
      })
        .then((r) => r.json())
        .then((data) => {
          if (data.success && data.quote) {
            const newQuote: BookingQuote = data.quote;
            setQuote(newQuote);
            if (data.leadBookingRef) setLeadBookingRef(data.leadBookingRef);
            const validVehicles = newQuote.vehicles.filter(
              (v) => wpPax <= v.maxPassengers && wpBags <= v.maxLuggage
            );
            if (validVehicles.length > 0) setSelectedVehicle(validVehicles[0].id);
            setStep(2);
          } else {
            setQuoteError(data.error || 'Could not auto-calculate quote from form details.');
          }
        })
        .catch(() => {
          setQuoteError('Network error calculating your quote. Please click Calculate Fixed Fare.');
        })
        .finally(() => {
          setIsAutoQuotingWp(false);
        });
    }
  }, []);

  // Request Quote from Server
  const handleGetQuote = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setQuoteError('');

    if (!pickup.trim()) {
      setQuoteError('Please enter a pickup address or choose an airport.');
      return;
    }
    if (!destination.trim()) {
      setQuoteError('Please enter a destination address.');
      return;
    }
    if (!pickupDate || !pickupTime) {
      setQuoteError('Please select both pickup date and time.');
      return;
    }

    const selectedDateTime = new Date(`${pickupDate}T${pickupTime}:00`);
    const now = new Date();
    const minAdvance = new Date(now.getTime() + 30 * 60 * 1000);
    if (selectedDateTime < minAdvance) {
      const suggestedTime = new Date(now.getTime() + 45 * 60 * 1000).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });
      setQuoteError(`Please choose a pickup time at least 30 minutes in advance (e.g. from ${suggestedTime} onwards).`);
      return;
    }

    if (isReturn) {
      if (!returnDate || !returnTime) {
        setQuoteError('Please select both return pickup date and time.');
        return;
      }
      const retDateTime = new Date(`${returnDate}T${returnTime}:00`);
      if (retDateTime <= selectedDateTime) {
        setQuoteError('Return pickup date & time must be after your outbound pickup time.');
        return;
      }
    }

    setIsQuoting(true);

    try {
      const res = await fetch('/api/booking/quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pickupAddress: pickup.trim(),
          destinationAddress: destination.trim(),
          pickupDate,
          pickupTime,
          passengers,
          luggage,
          isReturn,
          returnDate: isReturn ? returnDate : undefined,
          returnTime: isReturn ? returnTime : undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setQuoteError(data.error || 'Failed to calculate quote. Please try again.');
        setIsQuoting(false);
        return;
      }

      const newQuote: BookingQuote = data.quote;
      setQuote(newQuote);

      // Auto-select lowest tier vehicle that fits the required passengers and luggage
      const validVehicles = newQuote.vehicles.filter(
        (v) => passengers <= v.maxPassengers && luggage <= v.maxLuggage
      );

      if (validVehicles.length > 0) {
        setSelectedVehicle(validVehicles[0].id);
      }

      setStep(2);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err: any) {
      setQuoteError(err?.message || 'Network error while getting quote.');
    } finally {
      setIsQuoting(false);
    }
  };

  // Step 2 Proceed to Step 3
  const handleProceedToDetails = () => {
    if (!quote) return;
    const vehicle = quote.vehicles.find((v) => v.id === selectedVehicle);
    if (!vehicle) {
      setQuoteError('Please select a vehicle category.');
      return;
    }
    if (passengers > vehicle.maxPassengers || luggage > vehicle.maxLuggage) {
      setQuoteError(`The selected ${vehicle.name} cannot accommodate ${passengers} passengers with ${luggage} bags.`);
      return;
    }
    setStep(3);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Step 3 Checkout
  const handleProceedToPayment = async (e?: React.FormEvent, isTest: boolean = false) => {
    if (e) e.preventDefault();
    setCheckoutError('');

    if (!quote) {
      setCheckoutError('Booking session expired. Please restart your quote.');
      setStep(1);
      return;
    }

    if (!customerName.trim()) {
      setCheckoutError('Please enter passenger full name.');
      return;
    }

    if (!customerPhone.trim() || customerPhone.replace(/\D/g, '').length < 7) {
      setCheckoutError('Please enter a valid contact phone number.');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!customerEmail.trim() || !emailRegex.test(customerEmail)) {
      setCheckoutError('Please enter a valid email address for your confirmation receipt.');
      return;
    }

    if (!termsAgreed) {
      setCheckoutError('Please accept the booking terms to proceed to payment.');
      return;
    }

    setIsCheckingOut(true);

    try {
      const res = await fetch('/api/booking/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          quoteId: quote.quoteId,
          selectedVehicleCategory: selectedVehicle,
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          customerEmail: customerEmail.trim(),
          flightNumber: flightNumber.trim() || undefined,
          returnFlightNumber: quote.isReturn && returnFlightNumber.trim() ? returnFlightNumber.trim() : undefined,
          notes: notes.trim() || undefined,
          discountCode: appliedPromo?.code || undefined,
          isTestSubmission: isTest,
          existingBookingRef: leadBookingRef || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setCheckoutError(data.error || 'Unable to initialize checkout. Please try again.');
        setIsCheckingOut(false);
        return;
      }

      // Redirect to Stripe Checkout or local demo/test confirmation
      if (data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
      } else {
        setCheckoutError('No checkout URL returned from payment server.');
        setIsCheckingOut(false);
      }
    } catch (err: any) {
      setCheckoutError(err?.message || 'Network error processing checkout.');
      setIsCheckingOut(false);
    }
  };

  const handleApplyPromo = async () => {
    if (!promoInput.trim()) {
      setPromoError('Please enter a promotion code.');
      return;
    }
    if (!quote) return;
    const vObj = quote.vehicles.find((v) => v.id === selectedVehicle);
    if (!vObj) return;

    setPromoError('');
    setPromoSuccessMsg('');
    setIsCheckingPromo(true);

    try {
      const res = await fetch('/api/booking/discount/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: promoInput.trim().toUpperCase(),
          quoteId: quote.quoteId,
          fare: vObj.totalFare,
          airportCharges: quote.airportCharges,
          airportCode: quote.airportCode,
          vehicleCategory: vObj.id,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setPromoError(data.error || 'Invalid promotion code.');
        setAppliedPromo(null);
        return;
      }

      const resObj = data.result;
      setAppliedPromo({
        code: resObj.discountCode.code,
        discountAmount: resObj.discountAmount,
        discountedFare: resObj.discountedFare,
        originalFare: resObj.originalFare,
        description: resObj.discountCode.description,
      });
      setPromoSuccessMsg(`✓ Code '${resObj.discountCode.code}' applied! You saved £${resObj.discountAmount.toFixed(2)}.`);
    } catch (err: any) {
      setPromoError(err?.message || 'Error checking promo code.');
    } finally {
      setIsCheckingPromo(false);
    }
  };

  const handleRemovePromo = () => {
    setAppliedPromo(null);
    setPromoInput('');
    setPromoError('');
    setPromoSuccessMsg('');
  };

  const currentVehicleObj = quote?.vehicles.find((v) => v.id === selectedVehicle);

  return (
    <div style={{ maxWidth: '960px', margin: '24px auto', padding: '0 16px' }}>
      {/* Top Banner Notice */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          background: '#f8fafc',
          border: '1px solid #e2e8f0',
          borderRadius: '12px',
          padding: '12px 18px',
          marginBottom: '20px',
          fontSize: '13px',
          color: '#334155',
        }}
      >
        <span style={{ fontSize: '18px' }}>🛡️</span>
        <div>
          <strong>TfL Licensed London Operator</strong> • All pickups from Greater London &amp; 6 London Airports (LHR, LGW, STN, LTN, LCY, SEN) with drop-offs anywhere across the UK.
        </div>
      </div>

      {/* Main Booking Container */}
      <div
        style={{
          background: '#ffffff',
          borderRadius: '16px',
          border: '1px solid #e2e8f0',
          boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.05), 0 8px 10px -6px rgba(0, 0, 0, 0.01)',
          padding: '28px',
        }}
      >
        {/* Step Indicator */}
        <div style={{ display: 'flex', gap: '10px', marginBottom: '28px' }}>
          <div
            style={{
              flex: 1,
              padding: '12px 8px',
              textAlign: 'center',
              borderRadius: '10px',
              fontWeight: 700,
              fontSize: '13px',
              background: step === 1 ? '#ffedd5' : step > 1 ? '#dcfce7' : '#f1f5f9',
              color: step === 1 ? '#c2410c' : step > 1 ? '#15803d' : '#64748b',
              border: step === 1 ? '1px solid #fdba74' : '1px solid transparent',
              cursor: step > 1 ? 'pointer' : 'default',
            }}
            onClick={() => {
              if (step > 1) setStep(1);
            }}
          >
            {step > 1 ? '✓ ' : '1. '}Journey Details
          </div>

          <div
            style={{
              flex: 1,
              padding: '12px 8px',
              textAlign: 'center',
              borderRadius: '10px',
              fontWeight: 700,
              fontSize: '13px',
              background: step === 2 ? '#ffedd5' : step > 2 ? '#dcfce7' : '#f1f5f9',
              color: step === 2 ? '#c2410c' : step > 2 ? '#15803d' : '#64748b',
              border: step === 2 ? '1px solid #fdba74' : '1px solid transparent',
              cursor: quote ? 'pointer' : 'default',
            }}
            onClick={() => {
              if (quote) setStep(2);
            }}
          >
            {step > 2 ? '✓ ' : '2. '}Vehicle &amp; Fare
          </div>

          <div
            style={{
              flex: 1,
              padding: '12px 8px',
              textAlign: 'center',
              borderRadius: '10px',
              fontWeight: 700,
              fontSize: '13px',
              background: step === 3 ? '#ffedd5' : '#f1f5f9',
              color: step === 3 ? '#c2410c' : '#64748b',
              border: step === 3 ? '1px solid #fdba74' : '1px solid transparent',
            }}
          >
            3. Passenger &amp; Payment
          </div>
        </div>

        {/* Auto-quoting loader when redirected from WordPress */}
        {isAutoQuotingWp && (
          <div style={{ textAlign: 'center', padding: '48px 20px' }}>
            <div style={{ fontSize: '36px', marginBottom: '12px' }}>🚗</div>
            <h2 style={{ fontSize: '20px', fontWeight: 800, color: '#0f172a', margin: '0 0 8px' }}>
              Calculating Your Fixed-Price Quote...
            </h2>
            <p style={{ color: '#64748b', fontSize: '14px', margin: 0 }}>
              Loading your journey details and checking live vehicle availability.
            </p>
          </div>
        )}

        {/* ================= STEP 1: JOURNEY ================= */}
        {!isAutoQuotingWp && step === 1 && (
          <section>
            <h1 style={{ fontSize: '24px', fontWeight: 800, margin: '0 0 6px', color: '#0f172a' }}>
              Where can we take you?
            </h1>
            <p style={{ color: '#64748b', fontSize: '14px', margin: '0 0 24px' }}>
              Fixed-rate private hire transfers from Greater London or major airports to any destination in the UK.
            </p>

            <form onSubmit={handleGetQuote}>
              {/* One-Way vs Return Journey Toggle */}
              <div
                style={{
                  display: 'inline-flex',
                  background: '#f1f5f9',
                  padding: '4px',
                  borderRadius: '10px',
                  marginBottom: '18px',
                  border: '1px solid #e2e8f0',
                }}
              >
                <button
                  type="button"
                  onClick={() => setIsReturn(false)}
                  style={{
                    padding: '8px 18px',
                    borderRadius: '8px',
                    border: 'none',
                    fontSize: '13px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    background: !isReturn ? '#ffffff' : 'transparent',
                    color: !isReturn ? '#ed6b24' : '#64748b',
                    boxShadow: !isReturn ? '0 1px 4px rgba(0,0,0,0.08)' : 'none',
                  }}
                >
                  ➡️ One-Way Transfer
                </button>
                <button
                  type="button"
                  onClick={() => setIsReturn(true)}
                  style={{
                    padding: '8px 18px',
                    borderRadius: '8px',
                    border: 'none',
                    fontSize: '13px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    background: isReturn ? '#ffffff' : 'transparent',
                    color: isReturn ? '#ed6b24' : '#64748b',
                    boxShadow: isReturn ? '0 1px 4px rgba(0,0,0,0.08)' : 'none',
                  }}
                >
                  🔄 Return Journey (Round Trip)
                </button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '18px' }}>
                {/* Pickup Address with UK Autocomplete */}
                <div>
                  <AddressAutocomplete
                    id="pickup-address"
                    label="Pickup Address or London Airport"
                    value={pickup}
                    onChange={setPickup}
                    placeholder="e.g. Heathrow Terminal 5, 10 Downing St, or Harrow HA3"
                    required
                    isOrigin={true}
                  />

                  {/* Airport Shortcut Chips */}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '8px' }}>
                    <span style={{ fontSize: '12px', color: '#64748b', alignSelf: 'center' }}>Airports:</span>
                    {AIRPORT_PRESETS.map((ap) => (
                      <button
                        key={ap.value}
                        type="button"
                        onClick={() => setPickup(ap.value)}
                        style={{
                          fontSize: '12px',
                          padding: '4px 10px',
                          borderRadius: '16px',
                          border: '1px solid #cbd5e1',
                          background: pickup.includes(ap.label.split(' ')[0]) ? '#ffedd5' : '#f8fafc',
                          color: pickup.includes(ap.label.split(' ')[0]) ? '#c2410c' : '#334155',
                          cursor: 'pointer',
                          fontWeight: 500,
                        }}
                      >
                        {ap.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Destination Address with UK Autocomplete */}
                <div>
                  <AddressAutocomplete
                    id="destination-address"
                    label="Destination Address"
                    value={destination}
                    onChange={setDestination}
                    placeholder="e.g. Southampton Cruise Terminal, Birmingham New Street, or Oxford"
                    required
                    isOrigin={false}
                  />
                </div>

                {/* Modern Interactive Date & Time Picker */}
                <DateTimePicker
                  date={pickupDate}
                  time={pickupTime}
                  onDateChange={setPickupDate}
                  onTimeChange={setPickupTime}
                  minAdvanceNoticeMinutes={45}
                />

                {/* Return Date & Time Picker when Return Journey is enabled */}
                {isReturn && (
                  <div
                    style={{
                      background: '#fffaf5',
                      border: '1px solid #fed7aa',
                      borderRadius: '12px',
                      padding: '16px',
                    }}
                  >
                    <div style={{ fontSize: '14px', fontWeight: 700, color: '#c2410c', marginBottom: '6px' }}>
                      🔄 Return Journey Pickup Date &amp; Time
                    </div>
                    <div style={{ fontSize: '12px', color: '#64748b', marginBottom: '12px' }}>
                      Return Route: <strong>{destination || 'Destination'}</strong> ➔ <strong>{pickup || 'Pickup'}</strong>
                    </div>
                    <DateTimePicker
                      date={returnDate}
                      time={returnTime}
                      onDateChange={setReturnDate}
                      onTimeChange={setReturnTime}
                      minAdvanceNoticeMinutes={45}
                    />
                  </div>
                )}

                {/* Passengers & Bags */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                  <div>
                    <label htmlFor="booking-passengers" style={{ display: 'block', fontWeight: 600, fontSize: '13px', marginBottom: '6px' }}>
                      Passengers
                    </label>
                    <select
                      id="booking-passengers"
                      value={passengers}
                      onChange={(e) => setPassengers(Number(e.target.value))}
                      style={{
                        width: '100%',
                        padding: '12px 14px',
                        borderRadius: '8px',
                        border: '1px solid #cbd5e1',
                        fontSize: '15px',
                        background: '#ffffff',
                      }}
                    >
                      {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                        <option key={n} value={n}>
                          {n} {n === 1 ? 'Passenger' : 'Passengers'}
                        </option>
                      ))}
                    </select>
                    <div style={{ fontSize: '11px', color: '#64748b', marginTop: '4px' }}>
                      8+ passengers? Call <a href="tel:02034008257" style={{ color: '#ed6b24', fontWeight: 600 }}>020 3400 8257</a> for minibus/group quotes.
                    </div>
                  </div>

                  <div>
                    <label htmlFor="booking-luggage" style={{ display: 'block', fontWeight: 600, fontSize: '13px', marginBottom: '6px' }}>
                      Luggage (Large Cases)
                    </label>
                    <select
                      id="booking-luggage"
                      value={luggage}
                      onChange={(e) => setLuggage(Number(e.target.value))}
                      style={{
                        width: '100%',
                        padding: '12px 14px',
                        borderRadius: '8px',
                        border: '1px solid #cbd5e1',
                        fontSize: '15px',
                        background: '#ffffff',
                      }}
                    >
                      {[0, 1, 2, 3, 4, 5, 6].map((n) => (
                        <option key={n} value={n}>
                          {n} {n === 1 ? 'Large Bag' : 'Large Bags'}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Error Message */}
              {quoteError && (
                <div
                  style={{
                    marginTop: '16px',
                    padding: '12px 16px',
                    borderRadius: '8px',
                    background: '#fef2f2',
                    border: '1px solid #fecaca',
                    color: '#991b1b',
                    fontSize: '13px',
                  }}
                >
                  ⚠️ {quoteError}
                </div>
              )}

              {/* Action Button */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '24px' }}>
                <button
                  type="submit"
                  disabled={isQuoting}
                  style={{
                    background: '#ed6b24',
                    color: '#ffffff',
                    padding: '14px 26px',
                    borderRadius: '8px',
                    border: 'none',
                    fontWeight: 700,
                    fontSize: '15px',
                    cursor: isQuoting ? 'wait' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    boxShadow: '0 4px 12px rgba(237, 107, 36, 0.25)',
                  }}
                >
                  {isQuoting ? 'Calculating Instant Quote...' : 'See Vehicle Options →'}
                </button>
              </div>
            </form>
          </section>
        )}

        {/* ================= STEP 2: VEHICLE & FARE ================= */}
        {step === 2 && quote && (
          <section>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <div>
                <h1 style={{ fontSize: '24px', fontWeight: 800, margin: '0 0 4px', color: '#0f172a' }}>
                  Choose Your Vehicle
                </h1>
                <p style={{ color: '#64748b', fontSize: '14px', margin: 0 }}>
                  Estimated Road Distance: <strong>{quote.distanceMiles} miles</strong> (~{quote.durationMinutes} mins)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setStep(1)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#ed6b24',
                  fontWeight: 600,
                  fontSize: '14px',
                  cursor: 'pointer',
                }}
              >
                ✎ Edit Journey
              </button>
            </div>

            {/* Geofence Check Notice if Ineligible */}
            {!quote.isOriginEligible && (
              <div
                style={{
                  marginBottom: '20px',
                  padding: '16px',
                  borderRadius: '10px',
                  background: '#fffbeb',
                  border: '1px solid #fde68a',
                  color: '#92400e',
                  fontSize: '13px',
                  lineHeight: '1.6',
                }}
              >
                <strong>⚠️ Pickup Outside Operating Boundary:</strong>
                <p style={{ margin: '6px 0' }}>
                  Flame Cars provides pickups exclusively within Greater London and the 6 London airports (Heathrow, Gatwick, Stansted, Luton, London City, Southend).
                </p>
                <p style={{ margin: 0 }}>
                  Please contact our dispatch team on <a href="tel:02034008257" style={{ color: '#92400e', fontWeight: 700 }}>020 3400 8257</a> or <a href="mailto:hello@flamecars.co.uk" style={{ color: '#92400e', fontWeight: 700 }}>hello@flamecars.co.uk</a> to arrange a custom chauffeur dispatch.
                </p>
              </div>
            )}

            {/* Vehicle Cards List */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginBottom: '24px' }}>
              {quote.vehicles.map((v) => {
                const exceedsPax = passengers > v.maxPassengers;
                const exceedsLuggage = luggage > v.maxLuggage;
                const isOverCapacity = exceedsPax || exceedsLuggage;
                const isSelected = selectedVehicle === v.id;

                return (
                  <div
                    key={v.id}
                    onClick={() => {
                      if (!isOverCapacity) setSelectedVehicle(v.id);
                    }}
                    style={{
                      border: isSelected ? '2px solid #ed6b24' : '1px solid #e2e8f0',
                      background: isSelected ? '#fffaf5' : isOverCapacity ? '#f8fafc' : '#ffffff',
                      borderRadius: '12px',
                      padding: '18px 20px',
                      cursor: isOverCapacity ? 'not-allowed' : 'pointer',
                      opacity: isOverCapacity ? 0.6 : 1,
                      transition: 'all 0.15s ease-in-out',
                      display: 'flex',
                      flexWrap: 'wrap',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '12px',
                    }}
                  >
                    <div style={{ flex: '1 1 300px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '4px' }}>
                        <span style={{ fontSize: '20px' }}>
                          {v.id === 'economy'
                            ? '🚗'
                            : v.id === 'estate'
                              ? '🚙'
                              : v.id === 'mpv'
                                ? '🚐'
                                : v.id === 'executive'
                                  ? '👑'
                                  : '✨'}
                        </span>
                        <strong style={{ fontSize: '18px', color: '#0f172a' }}>{v.name}</strong>
                        {isSelected && !isOverCapacity && (
                          <span
                            style={{
                              background: '#ed6b24',
                              color: '#fff',
                              fontSize: '11px',
                              fontWeight: 700,
                              padding: '2px 8px',
                              borderRadius: '12px',
                            }}
                          >
                            Selected
                          </span>
                        )}
                      </div>

                      <div style={{ fontSize: '13px', color: '#64748b', marginBottom: '6px' }}>
                        {v.exampleModels}
                      </div>

                      <div style={{ display: 'flex', gap: '14px', fontSize: '13px', color: '#475569', fontWeight: 500 }}>
                        <span>👤 Up to {v.maxPassengers} passengers</span>
                        <span>🧳 Up to {v.maxLuggage} bags</span>
                      </div>

                      {isOverCapacity && (
                        <div style={{ fontSize: '12px', color: '#ef4444', fontWeight: 600, marginTop: '6px' }}>
                          ⚠️ Exceeds capacity for {passengers} passengers / {luggage} bags
                        </div>
                      )}

                      {/* Inclusions */}
                      <ul
                        style={{
                          margin: '8px 0 0',
                          paddingLeft: '18px',
                          fontSize: '12px',
                          color: '#64748b',
                          lineHeight: '1.5',
                        }}
                      >
                        {v.inclusions.slice(0, 2).map((inc, i) => (
                          <li key={i}>{inc}</li>
                        ))}
                      </ul>
                    </div>

                    {/* Price column */}
                    <div style={{ textAlign: 'right', minWidth: '140px' }}>
                      <div style={{ fontSize: '24px', fontWeight: 800, color: '#0f172a' }}>
                        £{v.totalFare.toFixed(2)}
                      </div>
                      <div style={{ fontSize: '11px', color: '#64748b' }}>
                        {quote.isReturn ? 'Total Return Fixed Fare' : 'All-inclusive fixed fare'}
                      </div>
                      {quote.isReturn && v.outboundFare !== undefined && v.returnFare !== undefined && (
                        <div style={{ fontSize: '11px', color: '#c2410c', fontWeight: 600, marginTop: '2px' }}>
                          Out: £{v.outboundFare.toFixed(2)} + Ret: £{v.returnFare.toFixed(2)}
                        </div>
                      )}
                      {quote.airportCharges > 0 ? (
                        <div style={{ fontSize: '11px', color: '#0284c7', marginTop: '2px' }}>
                          {quote.journeyType === 'AIRPORT_PICKUP'
                            ? `Includes £${quote.airportCharges.toFixed(2)} airport fees (£5 collection + parking)`
                            : `Includes £${quote.airportCharges.toFixed(2)} terminal drop-off charge`}
                        </div>
                      ) : (
                        <div style={{ fontSize: '11px', color: '#16a34a', marginTop: '2px' }}>
                          Direct point-to-point transfer
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Journey Summary Bar */}
            <div
              style={{
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: '10px',
                padding: '14px 18px',
                fontSize: '13px',
                color: '#334155',
                marginBottom: '24px',
              }}
            >
              <div><strong>Pickup:</strong> {quote.pickupAddress}</div>
              <div><strong>Destination:</strong> {quote.destinationAddress}</div>
              <div><strong>Outbound Time:</strong> {quote.pickupDate} at {quote.pickupTime}</div>
              {quote.isReturn && quote.returnDate && (
                <div><strong>Return Pickup Time:</strong> {quote.returnDate} at {quote.returnTime} ({quote.destinationAddress} ➔ {quote.pickupAddress})</div>
              )}
              <div><strong>Requirements:</strong> {passengers} Passengers · {luggage} Bags</div>
            </div>

            {/* Over-capacity / Large Group Notice */}
            {!quote.vehicles.some((v) => passengers <= v.maxPassengers && luggage <= v.maxLuggage) && (
              <div
                style={{
                  marginBottom: '20px',
                  padding: '16px',
                  borderRadius: '10px',
                  background: '#fffbeb',
                  border: '1px solid #fde68a',
                  color: '#92400e',
                  fontSize: '13px',
                  lineHeight: '1.6',
                }}
              >
                <strong>⚠️ Larger Group or Excess Luggage ({passengers} Pax · {luggage} Bags):</strong>
                <p style={{ margin: '6px 0 0' }}>
                  Our largest single online vehicle (Executive V-Class) accommodates up to 7 passengers and 6 large bags. Please call our 24/7 dispatch desk on <a href="tel:02034008257" style={{ color: '#92400e', fontWeight: 700 }}>020 3400 8257</a> or email <a href="mailto:support@flamecars.co.uk" style={{ color: '#92400e', fontWeight: 700 }}>support@flamecars.co.uk</a> to arrange a minibus or multi-vehicle booking.
                </p>
              </div>
            )}

            {/* Buttons */}
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
              <button
                type="button"
                onClick={() => setStep(1)}
                style={{
                  background: '#f1f5f9',
                  color: '#334155',
                  padding: '12px 20px',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  fontWeight: 600,
                  fontSize: '14px',
                  cursor: 'pointer',
                }}
              >
                ← Back
              </button>

              <button
                type="button"
                disabled={
                  !quote.isOriginEligible ||
                  !quote.vehicles.some((v) => passengers <= v.maxPassengers && luggage <= v.maxLuggage)
                }
                onClick={handleProceedToDetails}
                style={{
                  background: '#ed6b24',
                  color: '#ffffff',
                  padding: '12px 26px',
                  borderRadius: '8px',
                  border: 'none',
                  fontWeight: 700,
                  fontSize: '15px',
                  cursor:
                    !quote.isOriginEligible ||
                    !quote.vehicles.some((v) => passengers <= v.maxPassengers && luggage <= v.maxLuggage)
                      ? 'not-allowed'
                      : 'pointer',
                  opacity:
                    !quote.isOriginEligible ||
                    !quote.vehicles.some((v) => passengers <= v.maxPassengers && luggage <= v.maxLuggage)
                      ? 0.5
                      : 1,
                  boxShadow: '0 4px 12px rgba(237, 107, 36, 0.25)',
                }}
              >
                Continue to Checkout →
              </button>
            </div>
          </section>
        )}

        {/* ================= STEP 3: PASSENGER & PAYMENT ================= */}
        {step === 3 && quote && currentVehicleObj && (
          <section>
            <h1 style={{ fontSize: '24px', fontWeight: 800, margin: '0 0 6px', color: '#0f172a' }}>
              Passenger Details &amp; Checkout
            </h1>
            <p style={{ color: '#64748b', fontSize: '14px', margin: '0 0 20px' }}>
              No account required. Instant confirmation receipt sent immediately to your email.
            </p>

            <form onSubmit={handleProceedToPayment}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '16px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                  <div>
                    <label htmlFor="customer-name" style={{ display: 'block', fontWeight: 600, fontSize: '13px', marginBottom: '6px' }}>
                      Passenger Full Name <span style={{ color: '#ef4444' }}>*</span>
                    </label>
                    <input
                      id="customer-name"
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="e.g. Sarah Jenkins"
                      required
                      style={{
                        width: '100%',
                        padding: '12px 14px',
                        borderRadius: '8px',
                        border: '1px solid #cbd5e1',
                        fontSize: '15px',
                      }}
                    />
                  </div>

                  <div>
                    <label htmlFor="customer-phone" style={{ display: 'block', fontWeight: 600, fontSize: '13px', marginBottom: '6px' }}>
                      Mobile Phone Number <span style={{ color: '#ef4444' }}>*</span>
                    </label>
                    <input
                      id="customer-phone"
                      type="tel"
                      pattern="[0-9+\s\-()]{7,20}"
                      title="Please enter a valid UK or international phone number (digits only)"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="e.g. 07700 900123"
                      required
                      style={{
                        width: '100%',
                        padding: '12px 14px',
                        borderRadius: '8px',
                        border: '1px solid #cbd5e1',
                        fontSize: '15px',
                      }}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="customer-email" style={{ display: 'block', fontWeight: 600, fontSize: '13px', marginBottom: '6px' }}>
                    Email Address (for Booking Receipt &amp; Driver Updates) <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  <input
                    id="customer-email"
                    type="email"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="e.g. sarah.jenkins@example.com"
                    required
                    style={{
                      width: '100%',
                      padding: '12px 14px',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      fontSize: '15px',
                    }}
                  />
                </div>

                <div>
                  <label htmlFor="flight-number" style={{ display: 'block', fontWeight: 600, fontSize: '13px', marginBottom: '6px' }}>
                    {quote.isReturn ? 'Outbound Flight Number (if airport arrival)' : 'Flight Number (Airport arrivals — we track your landing)'}
                  </label>
                  <input
                    id="flight-number"
                    type="text"
                    value={flightNumber}
                    onChange={(e) => setFlightNumber(e.target.value)}
                    placeholder="e.g. BA 1478 or EK 009 (Optional)"
                    style={{
                      width: '100%',
                      padding: '12px 14px',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      fontSize: '15px',
                    }}
                  />
                </div>

                {quote.isReturn && (
                  <div>
                    <label htmlFor="return-flight-number" style={{ display: 'block', fontWeight: 600, fontSize: '13px', marginBottom: '6px' }}>
                      Return Flight Number (for return airport pickup tracking)
                    </label>
                    <input
                      id="return-flight-number"
                      type="text"
                      value={returnFlightNumber}
                      onChange={(e) => setReturnFlightNumber(e.target.value)}
                      placeholder="e.g. BA 1479 (Optional)"
                      style={{
                        width: '100%',
                        padding: '12px 14px',
                        borderRadius: '8px',
                        border: '1px solid #cbd5e1',
                        fontSize: '15px',
                      }}
                    />
                  </div>
                )}

                <div>
                  <label htmlFor="driver-notes" style={{ display: 'block', fontWeight: 600, fontSize: '13px', marginBottom: '6px' }}>
                    Driver Instructions or Notes (Optional)
                  </label>
                  <textarea
                    id="driver-notes"
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="e.g. Terminal meeting point, baby seat request, or excess golf bags"
                    style={{
                      width: '100%',
                      padding: '12px 14px',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      fontSize: '14px',
                    }}
                  />
                </div>
              </div>

              {/* Promo Code Input Box */}
              <div
                style={{
                  background: '#f8fafc',
                  border: '1px dashed #cbd5e1',
                  borderRadius: '12px',
                  padding: '16px 18px',
                  marginTop: '16px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <span style={{ fontSize: '13px', fontWeight: 700, color: '#334155' }}>
                    🏷️ Have a Promotion or Discount Code?
                  </span>
                  {appliedPromo && (
                    <button
                      type="button"
                      onClick={handleRemovePromo}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#ef4444',
                        fontSize: '12px',
                        cursor: 'pointer',
                        fontWeight: 600,
                      }}
                    >
                      Remove Code ✕
                    </button>
                  )}
                </div>

                {!appliedPromo ? (
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <input
                      id="promo-code-input"
                      type="text"
                      placeholder="Enter promo code"
                      value={promoInput}
                      onChange={(e) => {
                        setPromoInput(e.target.value.toUpperCase());
                        setPromoError('');
                      }}
                      style={{
                        flex: 1,
                        padding: '10px 14px',
                        borderRadius: '8px',
                        border: '1px solid #cbd5e1',
                        fontSize: '14px',
                        textTransform: 'uppercase',
                        fontWeight: 600,
                        letterSpacing: '0.5px',
                      }}
                    />
                    <button
                      type="button"
                      onClick={handleApplyPromo}
                      disabled={isCheckingPromo || !promoInput.trim()}
                      style={{
                        background: '#0f172a',
                        color: '#ffffff',
                        padding: '10px 18px',
                        borderRadius: '8px',
                        border: 'none',
                        fontSize: '13px',
                        fontWeight: 700,
                        cursor: isCheckingPromo || !promoInput.trim() ? 'not-allowed' : 'pointer',
                        opacity: isCheckingPromo || !promoInput.trim() ? 0.6 : 1,
                      }}
                    >
                      {isCheckingPromo ? 'Checking...' : 'Apply'}
                    </button>
                  </div>
                ) : (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      padding: '10px 14px',
                      background: '#dcfce7',
                      border: '1px solid #86efac',
                      borderRadius: '8px',
                      color: '#166534',
                      fontSize: '13px',
                      fontWeight: 600,
                    }}
                  >
                    <span>✓</span>
                    <span>
                      Code <strong>{appliedPromo.code}</strong> applied — You save £{appliedPromo.discountAmount.toFixed(2)}!
                    </span>
                  </div>
                )}

                {promoError && (
                  <div style={{ marginTop: '8px', fontSize: '12px', color: '#dc2626', fontWeight: 600 }}>
                    ⚠️ {promoError}
                  </div>
                )}
                {promoSuccessMsg && !promoError && !appliedPromo && (
                  <div style={{ marginTop: '8px', fontSize: '12px', color: '#16a34a', fontWeight: 600 }}>
                    {promoSuccessMsg}
                  </div>
                )}
              </div>

              {/* Order Breakdown Box */}
              <div
                style={{
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '12px',
                  padding: '18px',
                  marginTop: '16px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                  <span style={{ color: '#64748b', fontSize: '14px' }}>Vehicle Selected:</span>
                  <strong style={{ color: '#0f172a' }}>{currentVehicleObj.name}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                  <span style={{ color: '#64748b', fontSize: '14px' }}>Route:</span>
                  <span style={{ color: '#0f172a', fontSize: '13px', textAlign: 'right' }}>
                    {quote.pickupAddress} ➔ {quote.destinationAddress}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                  <span style={{ color: '#64748b', fontSize: '14px' }}>{quote.isReturn ? 'Outbound Date & Time:' : 'Date & Time:'}</span>
                  <span style={{ color: '#0f172a', fontSize: '13px' }}>
                    {quote.pickupDate} at {quote.pickupTime}
                  </span>
                </div>
                {quote.isReturn && quote.returnDate && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                    <span style={{ color: '#c2410c', fontSize: '14px', fontWeight: 600 }}>Return Date &amp; Time:</span>
                    <span style={{ color: '#0f172a', fontSize: '13px', fontWeight: 600 }}>
                      {quote.returnDate} at {quote.returnTime}
                    </span>
                  </div>
                )}
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                  <span style={{ color: '#64748b', fontSize: '14px' }}>Distance:</span>
                  <span style={{ color: '#0f172a', fontSize: '13px' }}>{quote.distanceMiles} miles</span>
                </div>

                {appliedPromo && (
                  <>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px', marginTop: '10px', paddingTop: '10px', borderTop: '1px dashed #cbd5e1' }}>
                      <span style={{ color: '#64748b', fontSize: '14px' }}>Standard Fare:</span>
                      <span style={{ color: '#94a3b8', fontSize: '14px', textDecoration: 'line-through' }}>
                        £{appliedPromo.originalFare.toFixed(2)}
                      </span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                      <span style={{ color: '#16a34a', fontSize: '14px', fontWeight: 600 }}>
                        Promo Code ({appliedPromo.code}):
                      </span>
                      <span style={{ color: '#16a34a', fontSize: '14px', fontWeight: 700 }}>
                        -£{appliedPromo.discountAmount.toFixed(2)}
                      </span>
                    </div>
                  </>
                )}

                <div
                  style={{
                    borderTop: '1px solid #cbd5e1',
                    marginTop: '12px',
                    paddingTop: '12px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'baseline',
                  }}
                >
                  <span style={{ fontSize: '16px', fontWeight: 700, color: '#0f172a' }}>Total Fare to Pay:</span>
                  <div style={{ textAlign: 'right' }}>
                    {appliedPromo && (
                      <span style={{ fontSize: '15px', color: '#94a3b8', textDecoration: 'line-through', marginRight: '8px' }}>
                        £{appliedPromo.originalFare.toFixed(2)}
                      </span>
                    )}
                    <span style={{ fontSize: '26px', fontWeight: 800, color: '#ed6b24' }}>
                      £{(appliedPromo ? appliedPromo.discountedFare : currentVehicleObj.totalFare).toFixed(2)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Terms Checkbox */}
              <div style={{ marginTop: '18px' }}>
                <label style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', fontSize: '13px', color: '#475569' }}>
                  <input
                    type="checkbox"
                    checked={termsAgreed}
                    onChange={(e) => setTermsAgreed(e.target.checked)}
                    required
                    style={{ marginTop: '3px', width: 'auto' }}
                  />
                  <span>
                    I agree to Flame Cars{' '}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        setShowTermsModal(true);
                      }}
                      style={{
                        background: 'none',
                        border: 'none',
                        padding: 0,
                        color: '#ed6b24',
                        textDecoration: 'underline',
                        fontWeight: 700,
                        cursor: 'pointer',
                        fontSize: 'inherit',
                      }}
                    >
                      Passenger Booking Terms
                    </button>
                    , including 45 minutes complimentary airport waiting time, flight tracking, and 24-hour cancellation terms.
                  </span>
                </label>
              </div>

              {/* Checkout Error */}
              {checkoutError && (
                <div
                  style={{
                    marginTop: '16px',
                    padding: '12px 16px',
                    borderRadius: '8px',
                    background: '#fef2f2',
                    border: '1px solid #fecaca',
                    color: '#991b1b',
                    fontSize: '13px',
                  }}
                >
                  ⚠️ {checkoutError}
                </div>
              )}

              {/* Actions */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '14px', marginTop: '24px' }}>
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  style={{
                    background: '#f1f5f9',
                    color: '#334155',
                    padding: '12px 20px',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    fontWeight: 600,
                    fontSize: '14px',
                    cursor: 'pointer',
                  }}
                >
                  ← Back
                </button>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', alignItems: 'flex-end' }}>
                  <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      onClick={() => handleProceedToPayment(undefined, true)}
                      disabled={isCheckingOut || !termsAgreed}
                      style={{
                        background: '#f8fafc',
                        color: '#0f172a',
                        padding: '13px 20px',
                        borderRadius: '8px',
                        border: '1px dashed #cbd5e1',
                        fontWeight: 700,
                        fontSize: '14px',
                        cursor: isCheckingOut || !termsAgreed ? 'not-allowed' : 'pointer',
                        opacity: isCheckingOut || !termsAgreed ? 0.6 : 1,
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                      }}
                      title="Instantly test booking confirmation, email receipt, and TBMS dispatch without a card charge"
                    >
                      🧪 Test Booking (Bypass Payment)
                    </button>

                    <button
                      type="submit"
                      disabled={isCheckingOut || !termsAgreed}
                      style={{
                        background: '#ed6b24',
                        color: '#ffffff',
                        padding: '14px 28px',
                        borderRadius: '8px',
                        border: 'none',
                        fontWeight: 700,
                        fontSize: '16px',
                        cursor: isCheckingOut || !termsAgreed ? 'not-allowed' : 'pointer',
                        opacity: isCheckingOut || !termsAgreed ? 0.6 : 1,
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        boxShadow: '0 4px 14px rgba(237, 107, 36, 0.3)',
                      }}
                    >
                      🔒 {isCheckingOut ? 'Opening Secure Payment...' : `Pay £${(appliedPromo ? appliedPromo.discountedFare : currentVehicleObj.totalFare).toFixed(2)} Securely →`}
                    </button>
                  </div>
                  <div style={{ fontSize: '11px', color: '#64748b' }}>
                    💡 Testing? Click <strong>Test Booking</strong> to confirm the journey, sync to TBMS, and send confirmation emails without charging a card.
                  </div>
                </div>
              </div>

              <div style={{ textAlign: 'center', marginTop: '16px', fontSize: '12px', color: '#94a3b8' }}>
                🔒 256-Bit SSL Encrypted Card Payment Powered by Stripe. We do not store card details.
              </div>
            </form>
          </section>
        )}
      </div>

      {/* Passenger Booking Terms Modal */}
      {showTermsModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.55)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 10000,
            padding: '16px',
          }}
          onClick={() => setShowTermsModal(false)}
        >
          <div
            style={{
              background: '#ffffff',
              borderRadius: '14px',
              maxWidth: '560px',
              width: '100%',
              padding: '24px',
              maxHeight: '85vh',
              overflowY: 'auto',
              boxShadow: '0 20px 40px rgba(0, 0, 0, 0.2)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 800, color: '#0f172a' }}>
                Flame Cars Passenger Booking Terms
              </h3>
              <button
                type="button"
                onClick={() => setShowTermsModal(false)}
                style={{ background: 'none', border: 'none', fontSize: '18px', cursor: 'pointer', color: '#64748b' }}
              >
                ✕
              </button>
            </div>
            <div style={{ fontSize: '13px', color: '#475569', lineHeight: 1.65 }}>
              <p><strong>1. Airport Waiting Time &amp; Flight Monitoring:</strong> All airport pickups include 45 minutes complimentary waiting time from actual flight landing time. Standard pickups include 15 minutes complimentary wait.</p>
              <p><strong>2. Fixed Fares:</strong> Quoted fares are fixed and include airport drop-off / parking allowances where applicable.</p>
              <p><strong>3. Cancellations &amp; Amendments:</strong> Free cancellation or modification up to 24 hours before scheduled pickup. Contact our 24/7 dispatch desk on <strong>020 3400 8257</strong> or <strong>support@flamecars.co.uk</strong>.</p>
              <p><strong>4. Licensed Operator:</strong> Flame Cars operates under Transport for London (TfL) Private Hire regulations.</p>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '16px' }}>
              <button
                type="button"
                onClick={() => setShowTermsModal(false)}
                style={{
                  background: '#ed6b24',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '8px',
                  padding: '9px 18px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
