'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { BookingQuote, VehicleCategory, VehicleOption } from '@/types/booking';
import AddressAutocomplete from '@/components/AddressAutocomplete';
import DateTimePicker from '@/components/DateTimePicker';
import BookingHeader from '@/components/BookingHeader';
import './booking-flow.css';

const AIRPORT_PRESETS = [
  { label: 'Heathrow', match: ['heathrow', 'lhr'], value: 'London Heathrow Airport (LHR)' },
  { label: 'Gatwick', match: ['gatwick', 'lgw'], value: 'London Gatwick Airport (LGW)' },
  { label: 'Stansted', match: ['stansted', 'stn'], value: 'London Stansted Airport (STN)' },
  { label: 'Luton', match: ['luton', 'ltn'], value: 'London Luton Airport (LTN)' },
  { label: 'London City', match: ['london city', 'lcy'], value: 'London City Airport (LCY)' },
  { label: 'Southend', match: ['southend', 'sen'], value: 'London Southend Airport (SEN)' },
];

const MPV_TIERS: Array<{ id: VehicleCategory; seats: number; cases: number }> = [
  { id: 'mpv_5', seats: 5, cases: 4 },
  { id: 'mpv_6', seats: 6, cases: 4 },
  { id: 'mpv_7', seats: 7, cases: 6 },
  { id: 'mpv_8', seats: 8, cases: 6 },
];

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

function getCarDisplayLabel(v?: VehicleOption): string {
  if (!v) return '';
  if (v.id === 'economy') return 'Economy';
  if (v.id === 'executive') return 'Executive';
  if (v.id === 'mpv_5') return 'MPV (5 seats)';
  if (v.id === 'mpv_6') return 'MPV (6 seats)';
  if (v.id === 'mpv_7') return 'MPV (7 seats)';
  if (v.id === 'mpv_8') return 'MPV (8 seats)';
  return v.name;
}

function GreenCheckIcon({ size = 18 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="#15803D"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

function ArrowRightIcon({ size = 18 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

function PersonIcon({ size = 14 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c0-4 4-6 8-6s8 2 8 6" />
    </svg>
  );
}

function CaseIcon({ size = 14 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="6" y="7" width="12" height="13" rx="2" />
      <path d="M9 7V4h6v3M9 20v1M15 20v1" />
    </svg>
  );
}

function PlusIcon({ size = 18 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

function LockIcon({ size = 18 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="4" y="11" width="16" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  );
}

export default function CustomerBookingPage() {
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Step 1: Journey state
  const [pickup, setPickup] = useState('');
  const [destination, setDestination] = useState('');
  const [pickupDate, setPickupDate] = useState('');
  const [pickupTime, setPickupTime] = useState('09:00');
  const [isReturn, setIsReturn] = useState(false);
  const [returnDate, setReturnDate] = useState('');
  const [returnTime, setReturnTime] = useState('14:00');
  const [passengers, setPassengers] = useState(2);
  const [luggage, setLuggage] = useState(2);

  // Quote & Vehicle state
  const [quote, setQuote] = useState<BookingQuote | null>(null);
  const [selectedVehicle, setSelectedVehicle] = useState<VehicleCategory>('economy');
  const [selectedMpvSize, setSelectedMpvSize] = useState<VehicleCategory>('mpv_5');
  const [isQuoting, setIsQuoting] = useState(false);
  const [quoteError, setQuoteError] = useState<string>('');

  // Step 3: Passenger & Payment state
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [flightNumber, setFlightNumber] = useState('');
  const [returnFlightNumber, setReturnFlightNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [showNoteField, setShowNoteField] = useState(false);
  const [showPromoField, setShowPromoField] = useState(false);
  const [termsAgreed, setTermsAgreed] = useState(false);

  // Promo code state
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

  // Checkout & mode state
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string>('');
  const [leadBookingRef, setLeadBookingRef] = useState<string | null>(null);
  const [isAutoQuotingWp, setIsAutoQuotingWp] = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);
  const [isTestMode, setIsTestMode] = useState(false);

  // Pick initial default vehicle from a quote based on pax & luggage
  const pickDefaultVehicleForQuote = (q: BookingQuote, pax: number, bags: number) => {
    const fits = (v: VehicleOption) => pax <= v.maxPassengers && bags <= v.maxLuggage;
    const mpvOptions = MPV_TIERS.map((t) => q.vehicles.find((v) => v.id === t.id)).filter(
      (v): v is VehicleOption => Boolean(v)
    );
    const firstFittingMpv = mpvOptions.find(fits);
    if (firstFittingMpv) {
      setSelectedMpvSize(firstFittingMpv.id);
    }

    const econ = q.vehicles.find((v) => v.id === 'economy');
    if (econ && fits(econ)) {
      setSelectedVehicle('economy');
      return;
    }
    if (firstFittingMpv) {
      setSelectedVehicle(firstFittingMpv.id);
      return;
    }
    const exec = q.vehicles.find((v) => v.id === 'executive');
    if (exec && fits(exec)) {
      setSelectedVehicle('executive');
    }
  };

  useEffect(() => {
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    setPickupDate(`${yyyy}-${mm}-${dd}`);

    // Default pickup time to 90 mins ahead rounded to next 15-minute slot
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

    const retDefault = new Date(today.getTime() + 3 * 24 * 60 * 60 * 1000);
    const rY = retDefault.getFullYear();
    const rM = String(retDefault.getMonth() + 1).padStart(2, '0');
    const rD = String(retDefault.getDate()).padStart(2, '0');
    setReturnDate(`${rY}-${rM}-${rD}`);

    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('cancelled') === '1') {
      setCheckoutError('Payment was cancelled. Please check your details and try again.');
    }
    if (urlParams.get('test') === '1') {
      setIsTestMode(true);
    }

    // Prefill return route from confirmation screen without auto-submitting
    const prefillPickup = (urlParams.get('prefillPickup') || '').trim();
    const prefillDest = (urlParams.get('prefillDest') || '').trim();
    if (prefillPickup) setPickup(prefillPickup);
    if (prefillDest) setDestination(prefillDest);

    // Parse incoming WordPress Contact Form 7 / external prefill parameters
    const wpPickup = (urlParams.get('pickup') || urlParams.get('pickuplocation') || '').trim();
    const wpDest = (urlParams.get('destination') || urlParams.get('droplocation') || '').trim();
    const wpName = (urlParams.get('name') || urlParams.get('your-name') || '').trim();
    const wpPhone = (urlParams.get('phone') || '').trim();
    const wpEmail = (urlParams.get('email') || urlParams.get('mailid') || '').trim();
    const wpNotes = (urlParams.get('notes') || urlParams.get('journey-details') || '').trim();
    const wpPax = Math.max(1, Math.min(8, Number(urlParams.get('passengers')) || 2));
    const wpBags = Math.max(0, Math.min(8, Number(urlParams.get('luggage')) || 2));
    const wpIsReturn = urlParams.get('isReturn') === '1' || urlParams.get('isReturn') === 'true';

    const parseDateTimeInput = (
      rawDate: string | null,
      rawTime: string | null,
      rawCombined: string | null,
      fallbackDate: string,
      fallbackTime: string
    ) => {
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
      if (wpNotes) {
        setNotes(wpNotes);
        setShowNoteField(true);
      }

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
            pickDefaultVehicleForQuote(newQuote, wpPax, wpBags);
            setStep(2);
          } else {
            setQuoteError(data.error || 'Could not auto-calculate quote from form details.');
          }
        })
        .catch(() => {
          setQuoteError('Network error calculating your quote. Please click See my price.');
        })
        .finally(() => {
          setIsAutoQuotingWp(false);
        });
    }
  }, []);

  const handleSwapAddresses = () => {
    const prevPickup = pickup;
    setPickup(destination);
    setDestination(prevPickup);
  };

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
      setQuoteError('Please select both date and pickup time.');
      return;
    }

    const selectedDateTime = new Date(`${pickupDate}T${pickupTime}:00`);
    const now = new Date();
    const minAdvance = new Date(now.getTime() + 45 * 60 * 1000);
    if (selectedDateTime < minAdvance) {
      const suggestedTime = minAdvance.toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });
      setQuoteError(`Please choose a pickup time at least 45 minutes in advance (from ${suggestedTime} onwards).`);
      return;
    }

    if (isReturn) {
      if (!returnDate || !returnTime) {
        setQuoteError('Please select both return date and pickup time.');
        return;
      }
      const retDateTime = new Date(`${returnDate}T${returnTime}:00`);
      if (retDateTime <= selectedDateTime) {
        setQuoteError('Return pickup date and time must be after your outbound pickup time.');
        return;
      }
    }

    setIsQuoting(true);
    setAppliedPromo(null);
    setPromoError('');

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
      pickDefaultVehicleForQuote(newQuote, passengers, luggage);
      setStep(2);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err: any) {
      setQuoteError(err?.message || 'Network error while getting quote.');
    } finally {
      setIsQuoting(false);
    }
  };

  const handleSelectVehicle = (cat: VehicleCategory) => {
    if (cat !== selectedVehicle) {
      setAppliedPromo(null);
      setPromoError('');
    }
    setSelectedVehicle(cat);
    if (cat.startsWith('mpv_')) {
      setSelectedMpvSize(cat);
    }
  };

  const handleProceedToDetails = () => {
    if (!quote) return;
    const vehicle = quote.vehicles.find((v) => v.id === selectedVehicle);
    if (!vehicle) {
      setQuoteError('Please choose a car to continue.');
      return;
    }
    if (passengers > vehicle.maxPassengers || luggage > vehicle.maxLuggage) {
      setQuoteError(
        `This car cannot carry ${passengers} passenger${passengers === 1 ? '' : 's'} and ${luggage} case${luggage === 1 ? '' : 's'}.`
      );
      return;
    }
    setQuoteError('');
    setStep(3);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleApplyPromo = async () => {
    if (!promoInput.trim()) {
      setPromoError('Please enter a promo code.');
      return;
    }
    if (!quote) return;
    const vObj = quote.vehicles.find((v) => v.id === selectedVehicle);
    if (!vObj) return;

    setPromoError('');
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
        setPromoError(data.error || 'Invalid promo code.');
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
  };

  const handleProceedToPayment = async (e?: React.FormEvent, isTest: boolean = false) => {
    if (e) e.preventDefault();
    setCheckoutError('');

    if (!quote) {
      setCheckoutError('Your quote expired. Please check your journey again.');
      setStep(1);
      return;
    }
    if (!customerName.trim()) {
      setCheckoutError('Please enter your full name.');
      return;
    }
    if (!customerPhone.trim() || customerPhone.replace(/\D/g, '').length < 7) {
      setCheckoutError('Please enter a valid mobile number.');
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!customerEmail.trim() || !emailRegex.test(customerEmail)) {
      setCheckoutError('Please enter a valid email address.');
      return;
    }
    if (!termsAgreed) {
      setCheckoutError('Please agree to the booking terms and cancellation policy.');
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
        setCheckoutError(data.error || 'Unable to start payment. Please try again.');
        setIsCheckingOut(false);
        return;
      }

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

  // Derived Step 2 / Step 3 vehicle data
  const vehicleLookup = useMemo(() => {
    const map = new Map<string, VehicleOption>();
    quote?.vehicles.forEach((v) => map.set(v.id, v));
    return map;
  }, [quote]);

  const economyOption = vehicleLookup.get('economy');
  const executiveOption = vehicleLookup.get('executive');
  const mpvSizeOptions = MPV_TIERS.map((tier) => ({
    ...tier,
    option: vehicleLookup.get(tier.id),
  })).filter((item): item is { id: VehicleCategory; seats: number; cases: number; option: VehicleOption } =>
    Boolean(item.option)
  );

  const fitsCapacity = (v?: VehicleOption) =>
    Boolean(v && passengers <= v.maxPassengers && luggage <= v.maxLuggage);

  const showEconomy = fitsCapacity(economyOption);
  const showExecutive = fitsCapacity(executiveOption);
  const eligibleMpvSizes = mpvSizeOptions.filter((m) => fitsCapacity(m.option));
  const showMpv = eligibleMpvSizes.length > 0;
  const hasAnyFittingCar = showEconomy || showExecutive || showMpv;

  const isMpvSelected = selectedVehicle.startsWith('mpv_');
  const activeMpvOption =
    vehicleLookup.get(selectedMpvSize) || eligibleMpvSizes[0]?.option || mpvSizeOptions[0]?.option;
  const lowestMpvFare = eligibleMpvSizes.length
    ? Math.min(...eligibleMpvSizes.map((m) => m.option.totalFare))
    : activeMpvOption?.totalFare ?? 0;

  const currentVehicleObj = vehicleLookup.get(selectedVehicle);
  const activeFare = appliedPromo
    ? appliedPromo.discountedFare
    : currentVehicleObj?.totalFare ?? 0;

  const paxLabel = `${passengers} ${passengers === 1 ? 'passenger' : 'passengers'}`;
  const caseLabel = `${luggage} ${luggage === 1 ? 'case' : 'cases'}`;

  const headerMode = step === 1 ? 'step1' : step === 2 ? 'step2' : 'step3';

  return (
    <div className="fc-shell">
      <BookingHeader
        mode={headerMode}
        onBack={() => {
          if (step === 2) setStep(1);
          else if (step === 3) setStep(2);
        }}
        onSelectStep={(target) => {
          if (target === 1) setStep(1);
          else if (target === 2 && quote) setStep(2);
        }}
        canGoStep2={Boolean(quote)}
      />

      {/* Auto-quoting loader when redirected from external WordPress form */}
      {isAutoQuotingWp && (
        <main className="fc-booked-main" style={{ textAlign: 'center', paddingTop: '64px' }}>
          <h1 className="fc-booked-title">Getting your fixed price…</h1>
          <p className="fc-booked-sub">
            Checking live cars and fares for your journey.
          </p>
        </main>
      )}

      {/* ================= STEP 1: JOURNEY ================= */}
      {!isAutoQuotingWp && step === 1 && (
        <main className="fc-step1-main">
          {/* Desktop Left Hero Copy */}
          <div className="fc-step1-hero-desktop">
            <span className="fc-hero-eyebrow">London airport transfers</span>
            <h1 className="fc-hero-h1">Get your fixed price</h1>
            <p className="fc-hero-sub">
              From all six London airports and anywhere in Greater London, to anywhere in the UK. The price you see is the price you pay.
            </p>
            <div className="fc-hero-checks">
              <div className="fc-hero-check-row">
                <GreenCheckIcon size={22} />
                <span>Fixed price, no surge</span>
              </div>
              <div className="fc-hero-check-row">
                <GreenCheckIcon size={22} />
                <span>Airport parking and drop-off charges included</span>
              </div>
              <div className="fc-hero-check-row">
                <GreenCheckIcon size={22} />
                <span>We track your flight</span>
              </div>
              <div className="fc-hero-check-row">
                <GreenCheckIcon size={22} />
                <span>TfL licensed London operator</span>
              </div>
            </div>
            <p className="fc-hero-group-note">
              9 or more passengers?{' '}
              <a href="tel:02034008257" style={{ fontWeight: 600 }}>
                Call 020 3400 8257
              </a>
            </p>
          </div>

          {/* Mobile Intro Copy */}
          <div className="fc-step1-intro-mobile">
            <h1>Get your fixed price</h1>
            <p>Airport and London transfers. The price you see is the price you pay.</p>
          </div>

          {/* Journey Form (Card on Desktop, Seamless Stack on Mobile) */}
          <form onSubmit={handleGetQuote} className="fc-step1-form-card" noValidate>
            {/* One way / Return Segmented Toggle */}
            <div role="group" aria-label="Trip type" className="fc-trip-toggle">
              <button
                type="button"
                onClick={() => setIsReturn(false)}
                className={`fc-trip-btn ${!isReturn ? 'is-active' : ''}`}
              >
                One way
              </button>
              <button
                type="button"
                onClick={() => setIsReturn(true)}
                className={`fc-trip-btn ${isReturn ? 'is-active' : ''}`}
              >
                Return
              </button>
            </div>

            {/* Combined From / To Route Card with Swap Button */}
            <div className="fc-route-card">
              <AddressAutocomplete
                id="pickup-address"
                label="From"
                value={pickup}
                onChange={setPickup}
                placeholder="Heathrow Terminal 5 or postcode"
                required
                isOrigin={true}
                variant="embedded"
              />
              <AddressAutocomplete
                id="destination-address"
                label="To"
                value={destination}
                onChange={setDestination}
                placeholder="Address, postcode or hotel"
                required
                isOrigin={false}
                variant="embedded"
              />
              <button
                type="button"
                onClick={handleSwapAddresses}
                aria-label="Swap pickup and destination"
                title="Swap pickup and destination"
                className="fc-swap-btn"
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M7 4v16M3 8l4-4 4 4M17 20V4M13 16l4 4 4-4" />
                </svg>
              </button>
            </div>

            {/* Airports Quick Chips */}
            <div className="fc-airports-wrap">
              <span className="fc-airports-label">Airports</span>
              <div className="fc-airports-grid">
                {AIRPORT_PRESETS.map((ap) => {
                  const lower = pickup.toLowerCase();
                  const isActive = ap.match.some((m) => lower.includes(m));
                  return (
                    <button
                      key={ap.value}
                      type="button"
                      onClick={() => setPickup(ap.value)}
                      className={`fc-airport-chip ${isActive ? 'is-active' : ''}`}
                    >
                      {ap.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Outbound Date & Pickup Time */}
            <DateTimePicker
              date={pickupDate}
              time={pickupTime}
              onDateChange={setPickupDate}
              onTimeChange={setPickupTime}
              minAdvanceNoticeMinutes={45}
              dateLabel="Date"
              timeLabel="Pickup time"
            />

            {/* Return Date & Time when Return selected */}
            {isReturn && (
              <div className="fc-return-box">
                <div className="fc-return-title">
                  Return pickup ({destination ? destination.split(',')[0] : 'Destination'} →{' '}
                  {pickup ? pickup.split(',')[0] : 'Pickup'})
                </div>
                <DateTimePicker
                  date={returnDate}
                  time={returnTime}
                  onDateChange={setReturnDate}
                  onTimeChange={setReturnTime}
                  minAdvanceNoticeMinutes={45}
                  dateLabel="Return date"
                  timeLabel="Return time"
                />
              </div>
            )}

            {/* Passengers & Large suitcases Steppers */}
            <div className="fc-counts-wrap">
              <div className="fc-count-item fc-count-item--first">
                <div className="fc-count-label-col">
                  <span className="fc-count-title">Passengers</span>
                </div>
                <div className="fc-stepper-box">
                  <button
                    type="button"
                    aria-label="Fewer passengers"
                    disabled={passengers <= 1}
                    onClick={() => setPassengers((p) => Math.max(1, p - 1))}
                    className="fc-stepper-circle-btn"
                  >
                    −
                  </button>
                  <span className="fc-stepper-val">{passengers}</span>
                  <button
                    type="button"
                    aria-label="More passengers"
                    disabled={passengers >= 8}
                    onClick={() => setPassengers((p) => Math.min(8, p + 1))}
                    className="fc-stepper-circle-btn"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="fc-count-item">
                <div className="fc-count-label-col">
                  <span className="fc-count-title">Large suitcases</span>
                  <span className="fc-count-sub">Hand luggage is free</span>
                </div>
                <div className="fc-stepper-box">
                  <button
                    type="button"
                    aria-label="Fewer suitcases"
                    disabled={luggage <= 0}
                    onClick={() => setLuggage((l) => Math.max(0, l - 1))}
                    className="fc-stepper-circle-btn"
                  >
                    −
                  </button>
                  <span className="fc-stepper-val">{luggage}</span>
                  <button
                    type="button"
                    aria-label="More suitcases"
                    disabled={luggage >= 8}
                    onClick={() => setLuggage((l) => Math.min(8, l + 1))}
                    className="fc-stepper-circle-btn"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>

            {quoteError && <div className="fc-error-banner">{quoteError}</div>}

            {/* Primary CTA */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', paddingTop: '4px' }}>
              <button type="submit" disabled={isQuoting} className="fc-cta-btn">
                <span>{isQuoting ? 'Checking prices…' : 'See my price'}</span>
                {!isQuoting && <ArrowRightIcon size={18} />}
              </button>
              <p className="fc-cta-note">No payment until the last step</p>
            </div>
          </form>

          {/* Mobile Trust Card & Group Callout */}
          <div className="fc-trust-card-mobile">
            <div className="fc-trust-row">
              <GreenCheckIcon size={18} />
              <span>Fixed price, no surge</span>
            </div>
            <div className="fc-trust-row">
              <GreenCheckIcon size={18} />
              <span>We track your flight</span>
            </div>
            <div className="fc-trust-row">
              <GreenCheckIcon size={18} />
              <span>TfL licensed · 24/7</span>
            </div>
          </div>

          <p className="fc-group-note-mobile">
            9 or more passengers?{' '}
            <a href="tel:02034008257" style={{ fontWeight: 600 }}>
              Call 020 3400 8257
            </a>
          </p>
        </main>
      )}

      {/* ================= STEP 2: CHOOSE YOUR CAR ================= */}
      {!isAutoQuotingWp && step === 2 && quote && (
        <>
          <main className="fc-flow-main">
            {/* Mobile Trip Summary Card */}
            <div className="fc-mobile-summary-card">
              <div className="fc-mobile-summary-top">
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', minWidth: 0 }}>
                  <span className="fc-summary-route">
                    {quote.pickupAddress} → {quote.destinationAddress}
                  </span>
                  <span className="fc-summary-meta">
                    {formatShortDate(quote.pickupDate)} · {quote.pickupTime} · {paxLabel} · {caseLabel}
                  </span>
                  {quote.isReturn && quote.returnDate && (
                    <span className="fc-summary-meta">
                      Return: {formatShortDate(quote.returnDate)} · {quote.returnTime}
                    </span>
                  )}
                </div>
                <button type="button" onClick={() => setStep(1)} className="fc-edit-link">
                  Edit
                </button>
              </div>
            </div>

            <div className="fc-flow-left">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="fc-desktop-back-link"
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M15 18l-6-6 6-6" />
                </svg>
                <span>Back</span>
              </button>

              <h1 className="fc-step-title">Choose your car</h1>

              {!quote.isOriginEligible && (
                <div className="fc-warn-banner">
                  <strong>Pickup outside Greater London:</strong> Flame Cars picks up within Greater London and the 6 London airports. Call{' '}
                  <a href="tel:02034008257" style={{ fontWeight: 700, color: '#92400E' }}>
                    020 3400 8257
                  </a>{' '}
                  to arrange a custom trip.
                </div>
              )}

              {quoteError && <div className="fc-error-banner">{quoteError}</div>}

              {!hasAnyFittingCar && (
                <div className="fc-warn-banner">
                  <strong>Larger group or extra luggage ({paxLabel} · {caseLabel}):</strong> Our largest online MPV takes up to 8 passengers and 6 large suitcases. Call our 24/7 desk on{' '}
                  <a href="tel:02034008257" style={{ fontWeight: 700, color: '#92400E' }}>
                    020 3400 8257
                  </a>{' '}
                  for a minibus quote.
                </div>
              )}

              {/* Vehicle Radio Group */}
              <div role="radiogroup" aria-label="Vehicle" className="fc-car-list">
                {/* Economy */}
                {showEconomy && economyOption && (
                  <button
                    type="button"
                    role="radio"
                    aria-checked={selectedVehicle === 'economy'}
                    onClick={() => handleSelectVehicle('economy')}
                    className={`fc-car-card fc-car-card--economy ${
                      selectedVehicle === 'economy' ? 'is-selected' : ''
                    }`}
                  >
                    <span
                      className={`fc-radio-dot ${
                        selectedVehicle === 'economy' ? 'is-selected' : ''
                      }`}
                    >
                      {selectedVehicle === 'economy' && (
                        <svg
                          width="13"
                          height="13"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="#FFFFFF"
                          strokeWidth="3.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <path d="M20 6 9 17l-5-5" />
                        </svg>
                      )}
                    </span>

                    <span className="fc-car-info">
                      <span className="fc-car-name">Economy</span>
                      <span className="fc-car-models">VW ID.4 or similar</span>
                      <span className="fc-car-specs fc-car-specs--mobile">
                        <span className="fc-car-spec-item">
                          <PersonIcon size={14} />4
                        </span>
                        <span className="fc-car-spec-item">
                          <CaseIcon size={14} />2
                        </span>
                      </span>
                    </span>

                    <span className="fc-car-specs fc-car-specs--desktop">
                      <span className="fc-car-spec-item">
                        <PersonIcon size={16} />4 seats
                      </span>
                      <span className="fc-car-spec-item">
                        <CaseIcon size={16} />2 cases
                      </span>
                    </span>

                    <span className="fc-car-price-col">
                      <span className="fc-car-price">£{formatPrice(economyOption.totalFare)}</span>
                    </span>
                  </button>
                )}

                {/* Executive */}
                {showExecutive && executiveOption && (
                  <button
                    type="button"
                    role="radio"
                    aria-checked={selectedVehicle === 'executive'}
                    onClick={() => handleSelectVehicle('executive')}
                    className={`fc-car-card fc-car-card--executive ${
                      selectedVehicle === 'executive' ? 'is-selected' : ''
                    }`}
                  >
                    <span
                      className={`fc-radio-dot ${
                        selectedVehicle === 'executive' ? 'is-selected' : ''
                      }`}
                    >
                      {selectedVehicle === 'executive' && (
                        <svg
                          width="13"
                          height="13"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="#FFFFFF"
                          strokeWidth="3.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <path d="M20 6 9 17l-5-5" />
                        </svg>
                      )}
                    </span>

                    <span className="fc-car-info">
                      <span className="fc-car-name">Executive</span>
                      <span className="fc-car-models">Mercedes E-Class or similar</span>
                      <span className="fc-car-specs fc-car-specs--mobile">
                        <span className="fc-car-spec-item">
                          <PersonIcon size={14} />3
                        </span>
                        <span className="fc-car-spec-item">
                          <CaseIcon size={14} />2
                        </span>
                      </span>
                    </span>

                    <span className="fc-car-specs fc-car-specs--desktop">
                      <span className="fc-car-spec-item">
                        <PersonIcon size={16} />3 seats
                      </span>
                      <span className="fc-car-spec-item">
                        <CaseIcon size={16} />2 cases
                      </span>
                    </span>

                    <span className="fc-car-price-col">
                      <span className="fc-car-price">£{formatPrice(executiveOption.totalFare)}</span>
                    </span>
                  </button>
                )}

                {/* MPV with 5/6/7/8-seat selector */}
                {showMpv && (
                  <div
                    className={`fc-car-card fc-car-card--mpv ${
                      isMpvSelected ? 'is-selected' : ''
                    }`}
                  >
                    <button
                      type="button"
                      role="radio"
                      aria-checked={isMpvSelected}
                      onClick={() => {
                        const target =
                          eligibleMpvSizes.find((m) => m.id === selectedMpvSize)?.id ||
                          eligibleMpvSizes[0].id;
                        handleSelectVehicle(target);
                      }}
                      className="fc-car-mpv-header"
                    >
                      <span className={`fc-radio-dot ${isMpvSelected ? 'is-selected' : ''}`}>
                        {isMpvSelected && (
                          <svg
                            width="13"
                            height="13"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="#FFFFFF"
                            strokeWidth="3.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                          >
                            <path d="M20 6 9 17l-5-5" />
                          </svg>
                        )}
                      </span>

                      <span className="fc-car-info">
                        <span className="fc-car-name">MPV</span>
                        <span className="fc-car-models">
                          For groups and extra luggage. Pick a size.
                        </span>
                      </span>

                      <span className="fc-car-price-col">
                        {!isMpvSelected && <span className="fc-car-from">from</span>}
                        <span className="fc-car-price">
                          £
                          {formatPrice(
                            isMpvSelected && activeMpvOption
                              ? activeMpvOption.totalFare
                              : lowestMpvFare
                          )}
                        </span>
                      </span>
                    </button>

                    <div role="group" aria-label="MPV size" className="fc-mpv-grid">
                      {mpvSizeOptions.map((tier) => {
                        const fits = fitsCapacity(tier.option);
                        const isTierSelected = selectedVehicle === tier.id;
                        return (
                          <button
                            key={tier.id}
                            type="button"
                            disabled={!fits}
                            onClick={() => handleSelectVehicle(tier.id)}
                            className={`fc-mpv-size-btn ${isTierSelected ? 'is-selected' : ''}`}
                          >
                            <span className="fc-mpv-seats">{tier.seats} seats</span>
                            <span className="fc-mpv-cases">{tier.cases} cases</span>
                            <span className="fc-mpv-size-price">
                              £{formatPrice(tier.option.totalFare)}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    <span className="fc-mpv-helper">
                      Bigger MPVs take more luggage. Prices update for each size.
                    </span>
                  </div>
                )}

                {/* Mobile filter note */}
                <div aria-disabled="true" className="fc-filter-note-mobile">
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                    style={{ flexShrink: 0 }}
                  >
                    <circle cx="12" cy="12" r="9" />
                    <path d="M12 8h.01M11 12h1v4h1" />
                  </svg>
                  <span>
                    Only cars that fit {paxLabel} and {caseLabel} are shown
                  </span>
                </div>
              </div>

              <p className="fc-filter-note-desktop">
                Only cars that fit {paxLabel} and {caseLabel} are shown.
              </p>

              {/* Mobile Inclusions Card */}
              <div className="fc-inclusions-mobile">
                <span style={{ fontSize: '14px', fontWeight: 700 }}>Every price includes</span>
                <div className="fc-trust-row">
                  <GreenCheckIcon size={18} />
                  <span>Airport parking and drop-off charges</span>
                </div>
                <div className="fc-trust-row">
                  <GreenCheckIcon size={18} />
                  <span>Flight tracking</span>
                </div>
                <div className="fc-trust-row">
                  <GreenCheckIcon size={18} />
                  <span>No surge pricing, ever</span>
                </div>
              </div>
            </div>

            {/* Desktop Sticky Right Summary Aside */}
            <aside className="fc-desktop-aside">
              <div className="fc-aside-header">
                <h2 className="fc-aside-title">Your trip</h2>
                <button type="button" onClick={() => setStep(1)} className="fc-edit-link">
                  Edit
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <span style={{ fontSize: '15px', fontWeight: 600 }}>{quote.pickupAddress}</span>
                <span style={{ fontSize: '13px', color: '#64748B' }}>to</span>
                <span style={{ fontSize: '15px', fontWeight: 600 }}>{quote.destinationAddress}</span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '14px', color: '#475569' }}>
                <span>
                  {formatShortDate(quote.pickupDate)} · {quote.pickupTime}
                </span>
                {quote.isReturn && quote.returnDate && (
                  <span>
                    Return: {formatShortDate(quote.returnDate)} · {quote.returnTime}
                  </span>
                )}
                <span>
                  {paxLabel} · {caseLabel}
                </span>
                <span>{getCarDisplayLabel(currentVehicleObj)}</span>
              </div>

              <div className="fc-aside-total-row">
                <span className="fc-aside-total-label">Total</span>
                <span className="fc-aside-total-price">
                  £{formatPrice(currentVehicleObj?.totalFare ?? 0)}
                </span>
              </div>

              <button
                type="button"
                disabled={!quote.isOriginEligible || !hasAnyFittingCar || !currentVehicleObj}
                onClick={handleProceedToDetails}
                className="fc-cta-btn fc-cta-btn--compact"
              >
                <span>Continue</span>
                <ArrowRightIcon size={18} />
              </button>

              <div className="fc-aside-checks">
                <span className="fc-aside-check-item">
                  <GreenCheckIcon size={16} />
                  <span>Parking and drop-off charges included</span>
                </span>
                <span className="fc-aside-check-item">
                  <GreenCheckIcon size={16} />
                  <span>Flight tracking</span>
                </span>
                <span className="fc-aside-check-item">
                  <GreenCheckIcon size={16} />
                  <span>No surge pricing, ever</span>
                </span>
              </div>
            </aside>
          </main>

          {/* Mobile Sticky Bottom Bar */}
          <div className="fc-mobile-sticky-bar">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
              <span style={{ fontSize: '22px', fontWeight: 800, letterSpacing: '-0.01em' }}>
                £{formatPrice(currentVehicleObj?.totalFare ?? 0)}
              </span>
              <span style={{ fontSize: '12px', color: '#64748B' }}>
                Total · {getCarDisplayLabel(currentVehicleObj)}
              </span>
            </div>
            <button
              type="button"
              disabled={!quote.isOriginEligible || !hasAnyFittingCar || !currentVehicleObj}
              onClick={handleProceedToDetails}
              className="fc-cta-btn fc-cta-btn--compact"
              style={{ flex: 1 }}
            >
              <span>Continue</span>
              <ArrowRightIcon size={18} />
            </button>
          </div>
        </>
      )}

      {/* ================= STEP 3: DETAILS & PAY ================= */}
      {!isAutoQuotingWp && step === 3 && quote && currentVehicleObj && (
        <form onSubmit={handleProceedToPayment} noValidate>
          <main className="fc-flow-main">
            {/* Mobile Top Summary Card */}
            <div className="fc-mobile-summary-card">
              <div className="fc-mobile-summary-top">
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', minWidth: 0 }}>
                  <span className="fc-summary-route">
                    {quote.pickupAddress} → {quote.destinationAddress}
                  </span>
                  <span className="fc-summary-meta">
                    {formatShortDate(quote.pickupDate)} · {quote.pickupTime} ·{' '}
                    {getCarDisplayLabel(currentVehicleObj)}
                  </span>
                  {quote.isReturn && quote.returnDate && (
                    <span className="fc-summary-meta">
                      Return: {formatShortDate(quote.returnDate)} · {quote.returnTime}
                    </span>
                  )}
                </div>
                <button type="button" onClick={() => setStep(2)} className="fc-edit-link">
                  Edit
                </button>
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'baseline',
                  paddingTop: '10px',
                  borderTop: '1px solid #E2E8F0',
                }}
              >
                <span style={{ fontSize: '14px', color: '#475569' }}>Total, all-inclusive</span>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
                  {appliedPromo && (
                    <span
                      style={{
                        fontSize: '14px',
                        color: '#94A3B8',
                        textDecoration: 'line-through',
                      }}
                    >
                      £{formatPrice(appliedPromo.originalFare)}
                    </span>
                  )}
                  <span style={{ fontSize: '20px', fontWeight: 800 }}>
                    £{formatPrice(activeFare)}
                  </span>
                </div>
              </div>
            </div>

            <div className="fc-flow-left">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="fc-desktop-back-link"
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M15 18l-6-6 6-6" />
                </svg>
                <span>Back</span>
              </button>

              <h1 className="fc-step3-title">Who&apos;s travelling?</h1>

              {/* Passenger Contact Section */}
              <section className="fc-step3-section fc-step3-card">
                <label className="fc-field-label">
                  <span className="fc-field-caption">Full name</span>
                  <input
                    id="customer-name"
                    type="text"
                    autoComplete="name"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="As on your booking"
                    required
                    className="fc-input-52"
                  />
                </label>

                <div className="fc-step3-two-col">
                  <label className="fc-field-label">
                    <span className="fc-field-caption">Mobile number</span>
                    <input
                      id="customer-phone"
                      type="tel"
                      autoComplete="tel"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="07…"
                      required
                      className="fc-input-52"
                    />
                    <span className="fc-field-hint">Your driver will text you on arrival</span>
                  </label>

                  <label className="fc-field-label">
                    <span className="fc-field-caption">Email</span>
                    <input
                      id="customer-email"
                      type="email"
                      autoComplete="email"
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      placeholder="For your confirmation"
                      required
                      className="fc-input-52"
                    />
                  </label>
                </div>
              </section>

              {/* Flight Number, Driver Note & Promo Code */}
              <section className="fc-step3-section fc-step3-card">
                <div className="fc-step3-two-col">
                  <label className="fc-field-label">
                    <span className="fc-field-caption-row">
                      <span className="fc-field-caption">
                        {quote.isReturn ? 'Outbound flight number' : 'Flight number'}
                      </span>
                      <span className="fc-optional-tag">Optional</span>
                    </span>
                    <span className="fc-flight-wrap">
                      <svg
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="#64748B"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z" />
                      </svg>
                      <input
                        id="flight-number"
                        type="text"
                        value={flightNumber}
                        onChange={(e) => setFlightNumber(e.target.value)}
                        placeholder="e.g. BA 1478"
                        className="fc-flight-input"
                      />
                    </span>
                  </label>

                  {quote.isReturn && (
                    <label className="fc-field-label">
                      <span className="fc-field-caption-row">
                        <span className="fc-field-caption">Return flight number</span>
                        <span className="fc-optional-tag">Optional</span>
                      </span>
                      <span className="fc-flight-wrap">
                        <svg
                          width="18"
                          height="18"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="#64748B"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z" />
                        </svg>
                        <input
                          id="return-flight-number"
                          type="text"
                          value={returnFlightNumber}
                          onChange={(e) => setReturnFlightNumber(e.target.value)}
                          placeholder="e.g. BA 1479"
                          className="fc-flight-input"
                        />
                      </span>
                    </label>
                  )}
                </div>

                <span className="fc-field-hint" style={{ marginTop: '-4px' }}>
                  We track it, so your driver is there even if you land early or late
                </span>

                {/* Expandable Driver Note & Promo Code */}
                <div className="fc-expand-card">
                  <div className="fc-expand-triggers-desktop">
                    <div className="fc-expand-row">
                      <button
                        type="button"
                        onClick={() => setShowNoteField((prev) => !prev)}
                        className="fc-expand-btn"
                      >
                        <span style={{ color: '#C2410C', display: 'inline-flex' }}>
                          <PlusIcon size={18} />
                        </span>
                        <span>Add a note for your driver</span>
                      </button>
                    </div>

                    <div className="fc-expand-row">
                      <button
                        type="button"
                        onClick={() => setShowPromoField((prev) => !prev)}
                        className="fc-expand-btn"
                      >
                        <span style={{ color: '#C2410C', display: 'inline-flex' }}>
                          <PlusIcon size={18} />
                        </span>
                        <span>
                          {appliedPromo ? `Promo applied (${appliedPromo.code})` : 'Add a promo code'}
                        </span>
                      </button>
                    </div>
                  </div>

                  {showNoteField && (
                    <div className="fc-expand-body" style={{ paddingTop: '10px' }}>
                      <textarea
                        id="driver-notes"
                        rows={2}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Terminal meeting point, baby seat request, or extra luggage notes"
                        className="fc-textarea"
                      />
                    </div>
                  )}

                  {(showPromoField || appliedPromo) && (
                    <div className="fc-expand-body" style={{ paddingTop: '10px' }}>
                      {!appliedPromo ? (
                        <div className="fc-promo-row">
                          <input
                            id="promo-code-input"
                            type="text"
                            placeholder="Enter promo code"
                            value={promoInput}
                            onChange={(e) => {
                              setPromoInput(e.target.value.toUpperCase());
                              setPromoError('');
                            }}
                            className="fc-input-52"
                            style={{
                              flex: 1,
                              height: '44px',
                              textTransform: 'uppercase',
                              fontWeight: 600,
                              fontSize: '14px',
                            }}
                          />
                          <button
                            type="button"
                            onClick={handleApplyPromo}
                            disabled={isCheckingPromo || !promoInput.trim()}
                            className="fc-promo-apply-btn"
                          >
                            {isCheckingPromo ? 'Checking…' : 'Apply'}
                          </button>
                        </div>
                      ) : (
                        <div className="fc-promo-applied">
                          <span>
                            Code <strong>{appliedPromo.code}</strong> applied — £
                            {appliedPromo.discountAmount.toFixed(2)} off
                          </span>
                          <button
                            type="button"
                            onClick={handleRemovePromo}
                            style={{
                              background: 'transparent',
                              border: 0,
                              color: '#166534',
                              fontWeight: 700,
                              cursor: 'pointer',
                              fontSize: '12px',
                            }}
                          >
                            Remove
                          </button>
                        </div>
                      )}
                      {promoError && (
                        <span style={{ fontSize: '12px', color: '#DC2626', fontWeight: 500 }}>
                          {promoError}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </section>

              {/* Mobile Terms, Pay CTA & Support Card */}
              <section className="fc-mobile-pay-block">
                {checkoutError && <div className="fc-error-banner">{checkoutError}</div>}

                <label className="fc-terms-label">
                  <input
                    type="checkbox"
                    checked={termsAgreed}
                    onChange={(e) => setTermsAgreed(e.target.checked)}
                    className="fc-terms-checkbox"
                  />
                  <span>
                    I agree to the{' '}
                    <Link
                      href="/booking-terms"
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      style={{ fontWeight: 600 }}
                    >
                      booking terms
                    </Link>{' '}
                    and{' '}
                    <a
                      href="#cancellation-policy"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setShowTermsModal(true);
                      }}
                      style={{ fontWeight: 600 }}
                    >
                      cancellation policy
                    </a>
                  </span>
                </label>

                <button type="submit" disabled={isCheckingOut} className="fc-cta-btn">
                  <LockIcon size={18} />
                  <span>
                    {isCheckingOut
                      ? 'Opening Stripe…'
                      : `Pay £${formatPrice(activeFare)} and book`}
                  </span>
                </button>

                {isTestMode && (
                  <button
                    type="button"
                    onClick={() => handleProceedToPayment(undefined, true)}
                    disabled={isCheckingOut}
                    className="fc-booked-secondary-btn"
                  >
                    Test booking (bypass payment)
                  </button>
                )}

                <p className="fc-stripe-note">
                  Secure payment by Stripe
                  <br />
                  Card, Apple Pay or Google Pay
                </p>
              </section>

              <div className="fc-support-card-mobile">
                <svg
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#0F172A"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  style={{ flexShrink: 0 }}
                >
                  <path d="M21 12a9 9 0 0 1-13.4 7.8L3 21l1.2-4.6A9 9 0 1 1 21 12z" />
                </svg>
                <span>
                  Questions before you pay?{' '}
                  <a href="tel:02034008257" style={{ fontWeight: 600 }}>
                    020 3400 8257
                  </a>
                </span>
              </div>
            </div>

            {/* Desktop Right Summary & Pay Aside */}
            <aside className="fc-desktop-aside">
              <div className="fc-aside-header">
                <h2 className="fc-aside-title">Your trip</h2>
                <button type="button" onClick={() => setStep(2)} className="fc-edit-link">
                  Edit
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '14px', color: '#475569' }}>
                <span style={{ fontSize: '15px', fontWeight: 600, color: '#0F172A' }}>
                  {quote.pickupAddress} → {quote.destinationAddress}
                </span>
                <span>
                  {formatShortDate(quote.pickupDate)} · {quote.pickupTime}
                </span>
                {quote.isReturn && quote.returnDate && (
                  <span>
                    Return: {formatShortDate(quote.returnDate)} · {quote.returnTime}
                  </span>
                )}
                <span>
                  {getCarDisplayLabel(currentVehicleObj)} · {paxLabel} · {caseLabel}
                </span>
              </div>

              {appliedPromo && (
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '13px',
                    color: '#15803D',
                    fontWeight: 600,
                    paddingTop: '12px',
                    borderTop: '1px dashed #CBD5E1',
                  }}
                >
                  <span>Promo ({appliedPromo.code})</span>
                  <span>-£{appliedPromo.discountAmount.toFixed(2)}</span>
                </div>
              )}

              <div className="fc-aside-total-row">
                <span className="fc-aside-total-label">Total, all-inclusive</span>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
                  {appliedPromo && (
                    <span
                      style={{
                        fontSize: '15px',
                        color: '#94A3B8',
                        textDecoration: 'line-through',
                      }}
                    >
                      £{formatPrice(appliedPromo.originalFare)}
                    </span>
                  )}
                  <span className="fc-aside-total-price">£{formatPrice(activeFare)}</span>
                </div>
              </div>

              {checkoutError && <div className="fc-error-banner">{checkoutError}</div>}

              <label className="fc-terms-label" style={{ fontSize: '13px', gap: '10px' }}>
                <input
                  type="checkbox"
                  checked={termsAgreed}
                  onChange={(e) => setTermsAgreed(e.target.checked)}
                  className="fc-terms-checkbox"
                  style={{ width: '20px', height: '20px' }}
                />
                <span>
                  I agree to the{' '}
                  <Link
                    href="/booking-terms"
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    style={{ fontWeight: 600 }}
                  >
                    booking terms
                  </Link>{' '}
                  and{' '}
                  <a
                    href="#cancellation-policy"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setShowTermsModal(true);
                    }}
                    style={{ fontWeight: 600 }}
                  >
                    cancellation policy
                  </a>
                </span>
              </label>

              <button type="submit" disabled={isCheckingOut} className="fc-cta-btn">
                <LockIcon size={18} />
                <span>
                  {isCheckingOut
                    ? 'Opening Stripe…'
                    : `Pay £${formatPrice(activeFare)} and book`}
                </span>
              </button>

              {isTestMode && (
                <button
                  type="button"
                  onClick={() => handleProceedToPayment(undefined, true)}
                  disabled={isCheckingOut}
                  className="fc-booked-secondary-btn"
                >
                  Test booking (bypass payment)
                </button>
              )}

              <p className="fc-stripe-note">
                Secure payment by Stripe
                <br />
                Card, Apple Pay or Google Pay
              </p>

              <div className="fc-aside-checks fc-aside-checks--bordered">
                <span className="fc-aside-check-item">
                  <GreenCheckIcon size={16} />
                  <span>Parking and drop-off charges included</span>
                </span>
                <span className="fc-aside-check-item">
                  <GreenCheckIcon size={16} />
                  <span>Flight tracking</span>
                </span>
              </div>
            </aside>
          </main>
        </form>
      )}

      {/* Booking Terms & Cancellation Policy Modal */}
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
              background: '#FFFFFF',
              borderRadius: '16px',
              maxWidth: '540px',
              width: '100%',
              padding: '24px',
              maxHeight: '85vh',
              overflowY: 'auto',
              boxShadow: '0 20px 40px rgba(0, 0, 0, 0.2)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '12px',
              }}
            >
              <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 800 }}>
                Booking Terms &amp; Cancellation Policy
              </h3>
              <button
                type="button"
                onClick={() => setShowTermsModal(false)}
                aria-label="Close"
                style={{
                  background: 'transparent',
                  border: 0,
                  fontSize: '18px',
                  cursor: 'pointer',
                  color: '#64748B',
                }}
              >
                ✕
              </button>
            </div>
            <div style={{ fontSize: '14px', color: '#475569', lineHeight: 1.65, display: 'grid', gap: '10px' }}>
              <p style={{ margin: 0 }}>
                <strong>1. Waiting time &amp; flight tracking:</strong> Airport pickups include 45 minutes complimentary waiting time from actual landing time. Standard pickups include 15 minutes complimentary waiting time.
              </p>
              <p style={{ margin: 0 }}>
                <strong>2. Fixed fares:</strong> Quoted fares include airport parking and terminal drop-off charges.
              </p>
              <p style={{ margin: 0 }}>
                <strong>3. Cancellation policy:</strong> Free cancellation or amendment up to 24 hours before scheduled pickup. Cancellations within 24 hours may incur up to 100% of the fare. Call{' '}
                <a href="tel:02034008257" style={{ fontWeight: 600 }}>
                  020 3400 8257
                </a>
                .
              </p>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '18px' }}>
              <button
                type="button"
                onClick={() => setShowTermsModal(false)}
                className="fc-cta-btn fc-cta-btn--compact"
                style={{ width: 'auto', padding: '0 22px' }}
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
