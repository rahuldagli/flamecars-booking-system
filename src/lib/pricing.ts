import { BookingQuote, JourneyType, QuoteRequest, VehicleCategory, VehicleOption } from '@/types/booking';
import { getFareSettings, ensureFareConfigLoadedAsync, AirportFareConfig, SystemFareSettings, DEFAULT_AIRPORTS, CHARING_CROSS_REF, LONDON_REFERENCE_HUBS, REFERENCE_HUBS } from '@/lib/fareConfig';
import { getEnv } from '@/lib/env';

export { APPROVED_AIRPORTS } from '@/lib/fareConfig';

export class QuoteValidationError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = 'QuoteValidationError';
    this.status = status;
  }
}

function matchesKeyword(cleanText: string, keyword: string): boolean {
  const k = keyword.toLowerCase().trim();
  if (!k) return false;
  if (k.length <= 4) {
    const escaped = k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`\\b${escaped}\\b`, 'i').test(cleanText);
  }
  return cleanText.includes(k);
}

const NON_UK_INDICATORS = [
  'france', 'paris', 'germany', 'berlin', 'munich', 'frankfurt', 'spain', 'madrid', 'barcelona',
  'italy', 'rome', 'milan', 'netherlands', 'amsterdam', 'belgium', 'brussels', 'switzerland',
  'zurich', 'geneva', 'austria', 'vienna', 'portugal', 'lisbon', 'dublin', 'ireland',
  'usa', 'united states', 'new york', 'los angeles', 'chicago', 'canada', 'toronto',
  'australia', 'sydney', 'melbourne', 'dubai', 'uae', 'abu dhabi', 'india', 'mumbai', 'delhi',
  'tokyo', 'japan', 'china', 'beijing', 'singapore',
];

export function parseStrictDateTime(dateStr: string, timeStr: string): Date | null {
  if (!dateStr || !timeStr) return null;
  const dMatch = dateStr.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const tMatch = timeStr.trim().match(/^(\d{2}):(\d{2})$/);
  if (!dMatch || !tMatch) return null;

  const year = Number(dMatch[1]);
  const month = Number(dMatch[2]);
  const day = Number(dMatch[3]);
  const hour = Number(tMatch[1]);
  const minute = Number(tMatch[2]);

  if (month < 1 || month > 12 || day < 1 || day > 31 || hour < 0 || hour > 23 || minute < 0 || minute > 59) {
    return null;
  }

  const dt = new Date(year, month - 1, day, hour, minute, 0, 0);
  if (
    dt.getFullYear() !== year ||
    dt.getMonth() !== month - 1 ||
    dt.getDate() !== day ||
    dt.getHours() !== hour ||
    dt.getMinutes() !== minute
  ) {
    return null;
  }
  return dt;
}

export function validateJourneyTiming(
  pickupDate: string,
  pickupTime: string,
  isReturn?: boolean,
  returnDate?: string,
  returnTime?: string,
  outboundDurationMinutes?: number
): { pickupDateTime: Date; returnDateTime?: Date } {
  const pickupDt = parseStrictDateTime(pickupDate, pickupTime);
  if (!pickupDt) {
    throw new QuoteValidationError('Please enter a valid pickup date (YYYY-MM-DD) and time (HH:mm).');
  }

  const minLeadMs = 44 * 60 * 1000;
  if (pickupDt.getTime() < Date.now() + minLeadMs) {
    throw new QuoteValidationError('Pickup date and time must be at least 45 minutes in the future.');
  }

  if (isReturn) {
    if (!returnDate || !returnTime) {
      throw new QuoteValidationError('Please provide both return pickup date and time for a return journey.');
    }
    const returnDt = parseStrictDateTime(returnDate, returnTime);
    if (!returnDt) {
      throw new QuoteValidationError('Please enter a valid return pickup date (YYYY-MM-DD) and time (HH:mm).');
    }
    if (returnDt.getTime() <= pickupDt.getTime()) {
      throw new QuoteValidationError('Return pickup date & time must be after your outbound departure time.');
    }
    if (outboundDurationMinutes && outboundDurationMinutes > 0) {
      const estimatedArrivalMs = pickupDt.getTime() + outboundDurationMinutes * 60 * 1000;
      if (returnDt.getTime() < estimatedArrivalMs) {
        const arr = new Date(estimatedArrivalMs);
        const hh = String(arr.getHours()).padStart(2, '0');
        const mm = String(arr.getMinutes()).padStart(2, '0');
        throw new QuoteValidationError(
          `Return pickup (${returnTime}) cannot be before your outbound journey arrives (est. ${outboundDurationMinutes} mins, arriving ~${hh}:${mm}).`
        );
      }
    }
    return { pickupDateTime: pickupDt, returnDateTime: returnDt };
  }

  return { pickupDateTime: pickupDt };
}

// Greater London Postcode Area Prefixes for Geofencing
const GREATER_LONDON_POSTCODE_PREFIXES = [
  'E', 'EC', 'N', 'NW', 'SE', 'SW', 'W', 'WC',
  'BR', 'CR', 'DA', 'EN', 'HA', 'IG', 'KT', 'RM', 'SM', 'TW', 'UB', 'WD',
];

/**
 * Detects if an address corresponds to one of the 6 London airports
 */
export function detectAirport(address: string): AirportFareConfig | null {
  const clean = address.toLowerCase().trim();
  const settings = getFareSettings();

  for (const ap of Object.values(settings.airports)) {
    if (ap.keywords.some((k) => matchesKeyword(clean, k))) {
      return ap;
    }
  }

  return null;
}

/**
 * Check if an address refers to any airport
 */
export function isAirportAddress(address: string): boolean {
  return detectAirport(address) !== null;
}

/**
 * Validates whether the pickup location is within Greater London or one of the 6 approved airports.
 */
export function validatePickupEligibility(pickup: string): { isEligible: boolean; zoneName: string; isAirport: boolean } {
  const clean = pickup.toLowerCase().trim();

  // Check airports first
  const airport = detectAirport(pickup);
  if (airport) {
    return { isEligible: true, zoneName: airport.name, isAirport: true };
  }

  // Check known London reference hubs
  for (const hub of LONDON_REFERENCE_HUBS) {
    if (hub.keywords.some((k) => clean.includes(k))) {
      return { isEligible: true, zoneName: hub.name, isAirport: false };
    }
  }

  // Check London postcodes
  const postcodeMatch = clean.match(/\b([a-z]{1,2})\d{1,2}[a-z]?\s*\d[a-z]{2}\b/i);
  if (postcodeMatch) {
    const area = postcodeMatch[1].toUpperCase();
    if (GREATER_LONDON_POSTCODE_PREFIXES.includes(area)) {
      return { isEligible: true, zoneName: `Greater London (${area})`, isAirport: false };
    }
  }

  // Check general London keywords
  const londonKeywords = [
    'london', 'harrow', 'wembley', 'kensington', 'chelsea', 'fulham', 'camden',
    'islington', 'hackney', 'greenwich', 'wandsworth', 'croydon', 'barnet', 'ealing',
    'brent', 'hounslow', 'uxbridge', 'kingston', 'stratford', 'canary wharf', 'barking',
    'enfield', 'bromley', 'bexley', 'havering', 'richmond', 'twickenham'
  ];
  if (londonKeywords.some((k) => clean.includes(k))) {
    return { isEligible: true, zoneName: 'Greater London', isAirport: false };
  }

  return { isEligible: false, zoneName: 'Outside Greater London / Approved Airports', isAirport: false };
}

/**
 * Approximate geographical coordinates for an address or UK location
 */
function resolveApproxCoordinates(address: string): { lat: number; lng: number } {
  const clean = address.toLowerCase();

  // Check airports
  const ap = detectAirport(address);
  if (ap) {
    return { lat: ap.lat, lng: ap.lng };
  }

  // Check reference hubs with word boundaries
  for (const hub of REFERENCE_HUBS) {
    if (hub.keywords.some((k) => matchesKeyword(clean, k))) {
      return { lat: hub.lat, lng: hub.lng };
    }
  }

  // Check specific London zones by postcode
  if (/\b(ha\d|wembley|harrow)/i.test(clean)) return { lat: 51.5806, lng: -0.3418 };
  if (/\b(tw\d|richmond|twickenham|kingston)/i.test(clean)) return { lat: 51.4613, lng: -0.3037 };
  if (/\b(e14|canary|docklands)/i.test(clean)) return { lat: 51.5054, lng: -0.0235 };
  if (/\b(cr\d|croydon)/i.test(clean)) return { lat: 51.3762, lng: -0.0982 };
  if (/\b(n\d|islington|camden)/i.test(clean)) return { lat: 51.5465, lng: -0.1058 };
  if (/\b(sw1|westminster|victoria)/i.test(clean)) return { lat: 51.4995, lng: -0.1333 };
  if (/\b(w1|mayfair|soho|marylebone)/i.test(clean)) return { lat: 51.5136, lng: -0.1486 };
  if (/\b(ec1|ec2|city of london)/i.test(clean)) return { lat: 51.5155, lng: -0.0922 };

  // Default to Central London
  return { lat: 51.5074, lng: -0.1278 };
}

/**
 * Estimate road distance and duration using Haversine with road winding factor & traffic time model
 */
export function estimateRoadDistanceAndDuration(
  pickup: string,
  destination: string,
  travelDateTime?: Date
): { miles: number; minutes: number } {
  const p = resolveApproxCoordinates(pickup);
  const d = resolveApproxCoordinates(destination);

  const pClean = pickup.toLowerCase();
  const dClean = destination.toLowerCase();

  // Direct known airport corridors to Central London / Charing Cross
  const isCharingCrossOrCentral = (str: string) =>
    str.includes('charing cross') || str.includes('central london') || str.includes('westminster') || str.includes('london');

  if (pClean.includes('heathrow') && isCharingCrossOrCentral(dClean)) return { miles: 16.5, minutes: 50 };
  if (isCharingCrossOrCentral(pClean) && dClean.includes('heathrow')) return { miles: 16.5, minutes: 50 };

  if (pClean.includes('gatwick') && isCharingCrossOrCentral(dClean)) return { miles: 29.5, minutes: 75 };
  if (isCharingCrossOrCentral(pClean) && dClean.includes('gatwick')) return { miles: 29.5, minutes: 75 };

  if (pClean.includes('stansted') && isCharingCrossOrCentral(dClean)) return { miles: 38.0, minutes: 70 };
  if (isCharingCrossOrCentral(pClean) && dClean.includes('stansted')) return { miles: 38.0, minutes: 70 };

  if (pClean.includes('luton') && isCharingCrossOrCentral(dClean)) return { miles: 34.5, minutes: 65 };
  if (isCharingCrossOrCentral(pClean) && dClean.includes('luton')) return { miles: 34.5, minutes: 65 };

  if (pClean.includes('city') && isCharingCrossOrCentral(dClean)) return { miles: 9.5, minutes: 35 };
  if (isCharingCrossOrCentral(pClean) && dClean.includes('city')) return { miles: 9.5, minutes: 35 };

  if (pClean.includes('southend') && isCharingCrossOrCentral(dClean)) return { miles: 42.0, minutes: 75 };
  if (isCharingCrossOrCentral(pClean) && dClean.includes('southend')) return { miles: 42.0, minutes: 75 };

  // Haversine calculation with 1.28 road winding factor
  const R = 3958.8; // Earth radius in miles
  const dLat = ((d.lat - p.lat) * Math.PI) / 180;
  const dLng = ((d.lng - p.lng) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((p.lat * Math.PI) / 180) *
    Math.cos((d.lat * Math.PI) / 180) *
    Math.sin(dLng / 2) *
    Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const straightMiles = R * c;

  const roadMiles = Math.max(1.5, Math.round(straightMiles * 1.28 * 10) / 10);

  // Time calculation based on road type and traffic
  let avgMph = 24;
  if (roadMiles < 5) avgMph = 14;
  else if (roadMiles < 15) avgMph = 20;
  else if (roadMiles < 30) avgMph = 28;
  else if (roadMiles < 60) avgMph = 38;
  else avgMph = 50;

  // Traffic multiplier based on departure time
  let trafficMultiplier = 1.0;
  if (travelDateTime) {
    const hour = travelDateTime.getHours() + travelDateTime.getMinutes() / 60;
    const isWeekend = travelDateTime.getDay() === 0 || travelDateTime.getDay() === 6;

    if (!isWeekend) {
      if (hour >= 7.0 && hour <= 9.5) {
        // Morning rush hour
        trafficMultiplier = 1.35;
      } else if (hour >= 16.5 && hour <= 19.0) {
        // Evening rush hour
        trafficMultiplier = 1.35;
      } else if (hour >= 22.0 || hour < 6.0) {
        // Late night
        trafficMultiplier = 0.85;
      }
    }
  }

  const baseMinutes = (roadMiles / avgMph) * 60;
  const minutes = Math.max(8, Math.round(baseMinutes * trafficMultiplier));

  return { miles: roadMiles, minutes };
}

function haversineMiles(p: { lat: number; lng: number }, d: { lat: number; lng: number }): number {
  const R = 3958.8;
  const dLat = ((d.lat - p.lat) * Math.PI) / 180;
  const dLng = ((d.lng - p.lng) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((p.lat * Math.PI) / 180) *
    Math.cos((d.lat * Math.PI) / 180) *
    Math.sin(dLng / 2) *
    Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Resolves and validates a UK address to real coordinates.
 * Rejects non-UK destinations (e.g. Paris, France) and unrecognisable gibberish.
 */
async function geocodeUkAddress(address: string): Promise<{ lat: number; lng: number; verified: boolean }> {
  const clean = address.toLowerCase().trim();
  if (clean.length < 2) {
    throw new QuoteValidationError(`Please enter a valid UK address instead of "${address}".`);
  }

  // In-isolate geocode cache to avoid external rate limits on repeat queries (e.g. Charing Cross ref / return leg)
  const g = globalThis as any;
  if (!g.__flamecars_geocode_cache) {
    g.__flamecars_geocode_cache = new Map<string, { lat: number; lng: number }>();
  }
  const cachedCoord = g.__flamecars_geocode_cache.get(clean);
  if (cachedCoord) {
    return { ...cachedCoord, verified: true };
  }

  // 1. Approved London airports
  const ap = detectAirport(address);
  if (ap) {
    return { lat: ap.lat, lng: ap.lng, verified: true };
  }

  // 2. Reject explicit non-UK country/foreign city names (unless UK postcode or "united kingdom" / "london" present)
  const hasUkPostcode = /\b([a-z]{1,2}\d[a-z\d]?\s*\d[a-z]{2})\b/i.test(clean);
  const hasUkHint = hasUkPostcode || /\b(united kingdom|england|scotland|wales|london)\b/i.test(clean);
  if (!hasUkHint && NON_UK_INDICATORS.some((ind) => matchesKeyword(clean, ind))) {
    throw new QuoteValidationError(
      `We only operate transfers within the United Kingdom. "${address}" appears to be outside the UK.`
    );
  }

  // 3. Official UK Postcode lookup via postcodes.io if a full UK postcode is present
  if (hasUkPostcode) {
    const pcMatch = clean.match(/\b([a-z]{1,2}\d[a-z\d]?\s*\d[a-z]{2})\b/i);
    if (pcMatch) {
      const compactPc = pcMatch[1].replace(/\s+/g, '');
      try {
        const controller = new AbortController();
        const tid = setTimeout(() => controller.abort(), 2000);
        const pcRes = await fetch(`https://api.postcodes.io/postcodes/${encodeURIComponent(compactPc)}`, {
          signal: controller.signal,
        });
        clearTimeout(tid);
        if (pcRes.ok) {
          const pcData = await pcRes.json();
          if (pcData?.status === 200 && pcData?.result?.latitude && pcData?.result?.longitude) {
            const coord = { lat: pcData.result.latitude, lng: pcData.result.longitude };
            g.__flamecars_geocode_cache.set(clean, coord);
            return { ...coord, verified: true };
          }
        }
      } catch { }
    }
  }

  // 4. Photon OpenStreetMap UK Geocoding
  try {
    const controller = new AbortController();
    const tid = setTimeout(() => controller.abort(), 3500);
    const photonRes = await fetch(
      `https://photon.komoot.io/api/?q=${encodeURIComponent(address)}&countrycode=gb&limit=2`,
      {
        signal: controller.signal,
        headers: { Accept: 'application/json', 'User-Agent': 'FlameCars-Geocoder/1.0' },
      }
    );
    clearTimeout(tid);
    if (photonRes.ok) {
      const pData = await photonRes.json();
      const feat = pData?.features?.[0];
      if (feat?.geometry?.coordinates?.length >= 2) {
        const [lng, lat] = feat.geometry.coordinates;
        const coord = { lat, lng };
        g.__flamecars_geocode_cache.set(clean, coord);
        return { ...coord, verified: true };
      }
    }
  } catch { }

  // 5. Fallback to official UK outward postcode (e.g. WC2N, SW1A, HA3) via postcodes.io
  const outcodeMatch = clean.match(/\b([a-z]{1,2}\d[a-z\d]?)\b/i);
  if (outcodeMatch) {
    try {
      const controller = new AbortController();
      const tid = setTimeout(() => controller.abort(), 2000);
      const outRes = await fetch(`https://api.postcodes.io/outcodes/${encodeURIComponent(outcodeMatch[1].toUpperCase())}`, {
        signal: controller.signal,
      });
      clearTimeout(tid);
      if (outRes.ok) {
        const outData = await outRes.json();
        if (outData?.status === 200 && outData?.result?.latitude && outData?.result?.longitude) {
          const coord = { lat: outData.result.latitude, lng: outData.result.longitude };
          g.__flamecars_geocode_cache.set(clean, coord);
          return { ...coord, verified: true };
        }
      }
    } catch { }
  }

  // 6. Fallback to curated UK Reference Hubs (word-boundary matched)
  for (const hub of REFERENCE_HUBS) {
    if (hub.keywords.some((k) => matchesKeyword(clean, k))) {
      return { lat: hub.lat, lng: hub.lng, verified: true };
    }
  }

  // 7. Fallback to London postcode area prefixes if clearly a London area
  if (/\b(ha\d|wembley|harrow)\b/i.test(clean)) return { lat: 51.5806, lng: -0.3418, verified: true };
  if (/\b(tw\d|richmond|twickenham|kingston)\b/i.test(clean)) return { lat: 51.4613, lng: -0.3037, verified: true };
  if (/\b(e14|canary|docklands)\b/i.test(clean)) return { lat: 51.5054, lng: -0.0235, verified: true };
  if (/\b(cr\d|croydon)\b/i.test(clean)) return { lat: 51.3762, lng: -0.0982, verified: true };

  throw new QuoteValidationError(
    `Could not verify "${address}" as a valid UK address. Please select an address from the dropdown suggestions or include a valid UK postcode.`
  );
}

/**
 * Fetch route distance & duration using Google Maps Distance Matrix API if configured,
 * or Photon UK Geocoding + OSRM real road routing, with traffic-aware Haversine fallback.
 */
export async function getRouteDistanceAndDuration(
  origin: string,
  destination: string,
  departureDateTime?: Date
): Promise<{ miles: number; minutes: number; isGoogleRoute: boolean }> {
  if (origin.trim().toLowerCase() === destination.trim().toLowerCase()) {
    throw new QuoteValidationError('Pickup and destination locations cannot be the same.');
  }

  const googleKey = getEnv('GOOGLE_MAPS_API_KEY') || getEnv('NEXT_PUBLIC_GOOGLE_MAPS_API_KEY');

  if (googleKey && !googleKey.startsWith('your_') && googleKey.length > 15) {
    try {
      const departureTimeParam = departureDateTime
        ? Math.floor(Math.max(Date.now(), departureDateTime.getTime()) / 1000)
        : Math.floor(Date.now() / 1000);

      const url = `https://maps.googleapis.com/maps/api/distancematrix/json?origins=${encodeURIComponent(
        origin
      )}&destinations=${encodeURIComponent(
        destination
      )}&departure_time=${departureTimeParam}&traffic_model=best_guess&units=imperial&key=${googleKey}`;

      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        const element = data?.rows?.[0]?.elements?.[0];

        if (element && element.status === 'OK') {
          const meters = element.distance.value;
          const seconds = element.duration_in_traffic ? element.duration_in_traffic.value : element.duration.value;

          const miles = Math.round((meters / 1609.344) * 10) / 10;
          const minutes = Math.round(seconds / 60);

          if (miles < 0.3) {
            throw new QuoteValidationError('Pickup and destination locations cannot be the same.');
          }

          return { miles, minutes, isGoogleRoute: true };
        }
      }
    } catch (err) {
      if (err instanceof QuoteValidationError) throw err;
      console.warn('[ROUTING] Google Distance Matrix request failed, using UK geocoder + OSRM:', err);
    }
  }

  // Resolve real UK coordinates for both origin & destination (throws QuoteValidationError if invalid/non-UK)
  const [p, d] = await Promise.all([geocodeUkAddress(origin), geocodeUkAddress(destination)]);
  const straightMiles = haversineMiles(p, d);

  if (straightMiles < 0.25) {
    throw new QuoteValidationError('Pickup and destination locations are too close or identical.');
  }

  // Try OSRM live UK road routing for accurate driving miles & duration
  try {
    const controller = new AbortController();
    const tid = setTimeout(() => controller.abort(), 2500);
    const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${p.lng},${p.lat};${d.lng},${d.lat}?overview=false`;
    const osrmRes = await fetch(osrmUrl, {
      signal: controller.signal,
      headers: { 'User-Agent': 'FlameCars-Router/1.0' },
    });
    clearTimeout(tid);
    if (osrmRes.ok) {
      const osrmData = await osrmRes.json();
      const route = osrmData?.routes?.[0];
      if (route && typeof route.distance === 'number' && typeof route.duration === 'number') {
        const miles = Math.max(0.5, Math.round((route.distance / 1609.344) * 10) / 10);
        let trafficMultiplier = 1.0;
        if (departureDateTime) {
          const hour = departureDateTime.getHours() + departureDateTime.getMinutes() / 60;
          const isWeekend = departureDateTime.getDay() === 0 || departureDateTime.getDay() === 6;
          if (!isWeekend && ((hour >= 7.0 && hour <= 9.5) || (hour >= 16.5 && hour <= 19.0))) {
            trafficMultiplier = 1.25;
          }
        }
        const minutes = Math.max(5, Math.round((route.duration / 60) * trafficMultiplier));
        return { miles, minutes, isGoogleRoute: false };
      }
    }
  } catch {
    // Fall back to Haversine road-winding model
  }

  const roadMiles = Math.max(1.0, Math.round(straightMiles * 1.28 * 10) / 10);
  let avgMph = 24;
  if (roadMiles < 5) avgMph = 14;
  else if (roadMiles < 15) avgMph = 20;
  else if (roadMiles < 30) avgMph = 28;
  else if (roadMiles < 60) avgMph = 38;
  else avgMph = 50;

  let trafficMultiplier = 1.0;
  if (departureDateTime) {
    const hour = departureDateTime.getHours() + departureDateTime.getMinutes() / 60;
    const isWeekend = departureDateTime.getDay() === 0 || departureDateTime.getDay() === 6;
    if (!isWeekend) {
      if ((hour >= 7.0 && hour <= 9.5) || (hour >= 16.5 && hour <= 19.0)) trafficMultiplier = 1.35;
      else if (hour >= 22.0 || hour < 6.0) trafficMultiplier = 0.85;
    }
  }
  const minutes = Math.max(8, Math.round(((roadMiles / avgMph) * 60) * trafficMultiplier));
  return { miles: roadMiles, minutes, isGoogleRoute: false };
}

/**
 * Build priced VehicleOption list including Economy, Executive, legacy categories, and 5/6/7/8-seat MPV tiers.
 */
function buildVehicleOptions(
  settings: SystemFareSettings,
  economyDriverPayout: number,
  airportCharges: number,
  activeAirport: AirportFareConfig | null
): VehicleOption[] {
  const rates = settings.rates;
  const divisor = 1.0 - rates.targetMargin - rates.processingPercent; // 0.785

  const toOption = (cfg: {
    id: string;
    category: string;
    name: string;
    exampleModels: string;
    maxPassengers: number;
    maxLuggage: number;
    multiplier: number;
    tbmsCarTypeId: string;
    inclusions: string[];
  }): VehicleOption => {
    const vehicleDriverPayout = Math.round(economyDriverPayout * cfg.multiplier * 100) / 100;
    const totalCosts = vehicleDriverPayout + airportCharges + rates.processingFixed;
    const finalCustomerFare = Math.ceil(totalCosts / divisor);
    return {
      id: cfg.id as VehicleCategory,
      category: cfg.category as VehicleCategory,
      name: cfg.name,
      tagline: `${cfg.maxPassengers} Passengers · ${cfg.maxLuggage} Large Bags`,
      exampleModels: cfg.exampleModels,
      maxPassengers: cfg.maxPassengers,
      maxLuggage: cfg.maxLuggage,
      multiplier: cfg.multiplier,
      driverPayout: vehicleDriverPayout,
      baseFare: cfg.multiplier * (activeAirport ? activeAirport.baseDriverFare : rates.nonAirportBasePayout),
      perMileRate: rates.mileageRate,
      minFare: rates.minEconomyDriverPayout,
      totalFare: finalCustomerFare,
      tbmsCarTypeId: cfg.tbmsCarTypeId,
      inclusions: cfg.inclusions,
    };
  };

  const baseVehicles = Object.values(settings.vehicles).map(toOption);
  const mpvCfg = settings.vehicles.mpv;
  const execMpvCfg = settings.vehicles.executive_mpv;
  const mpvMult = mpvCfg?.multiplier ?? 1.25;
  const execMpvMult = execMpvCfg?.multiplier ?? 1.7;
  const mpvModels = mpvCfg?.exampleModels || 'Ford Galaxy, VW Sharan, Mercedes Vito or similar';
  const mpvInclusions = mpvCfg?.inclusions || [
    'Airport parking and drop-off charges',
    'Flight tracking',
    'No surge pricing, ever',
  ];

  const mpvSizes = [
    {
      id: 'mpv_5',
      category: 'MPV',
      name: 'MPV (5 seats)',
      exampleModels: mpvModels,
      maxPassengers: 5,
      maxLuggage: 4,
      multiplier: Math.max(1.15, Number((mpvMult - 0.05).toFixed(2))),
      tbmsCarTypeId: '28',
      inclusions: mpvInclusions,
    },
    {
      id: 'mpv_6',
      category: 'MPV',
      name: 'MPV (6 seats)',
      exampleModels: mpvModels,
      maxPassengers: 6,
      maxLuggage: 4,
      multiplier: mpvMult,
      tbmsCarTypeId: '28',
      inclusions: mpvInclusions,
    },
    {
      id: 'mpv_7',
      category: 'MPV',
      name: 'MPV (7 seats)',
      exampleModels: execMpvCfg?.exampleModels || 'Mercedes V-Class, Ford Tourneo or similar',
      maxPassengers: 7,
      maxLuggage: 6,
      multiplier: Number(((mpvMult + execMpvMult) / 2).toFixed(2)),
      tbmsCarTypeId: '34',
      inclusions: execMpvCfg?.inclusions || mpvInclusions,
    },
    {
      id: 'mpv_8',
      category: 'MPV',
      name: 'MPV (8 seats)',
      exampleModels: execMpvCfg?.exampleModels || 'Mercedes V-Class, Vito Tourer or similar',
      maxPassengers: 8,
      maxLuggage: 6,
      multiplier: execMpvMult,
      tbmsCarTypeId: '34',
      inclusions: execMpvCfg?.inclusions || mpvInclusions,
    },
  ].map(toOption);

  const existingIds = new Set(baseVehicles.map((v) => v.id));
  for (const mv of mpvSizes) {
    if (!existingIds.has(mv.id)) {
      baseVehicles.push(mv);
    }
  }

  return baseVehicles;
}

/**
 * Generate a verified server-side Quote following the Flame Cars Fare Calculation specification.
 * Supports both One-Way and Return (Round-Trip) journeys.
 */
export async function generateBookingQuoteAsync(req: QuoteRequest): Promise<BookingQuote> {
  await ensureFareConfigLoadedAsync();
  const outbound = await calculateSingleLegQuoteAsync(req);

  if (!req.isReturn || !req.returnDate || !req.returnTime) {
    return outbound;
  }

  // Calculate return leg with swapped pickup/destination and return date/time
  const returnLeg = await calculateSingleLegQuoteAsync({
    pickupAddress: req.destinationAddress,
    destinationAddress: req.pickupAddress,
    pickupDate: req.returnDate,
    pickupTime: req.returnTime,
    passengers: req.passengers,
    luggage: req.luggage,
  });

  const combinedVehicles: VehicleOption[] = outbound.vehicles.map((v) => {
    const retV = returnLeg.vehicles.find((rv) => rv.id === v.id);
    const outFare = v.totalFare;
    const retFare = retV ? retV.totalFare : outFare;
    const outPayout = v.driverPayout;
    const retPayout = retV ? retV.driverPayout : outPayout;

    return {
      ...v,
      outboundFare: outFare,
      returnFare: retFare,
      outboundDriverPayout: outPayout,
      returnDriverPayout: retPayout,
      totalFare: outFare + retFare,
      driverPayout: Math.round((outPayout + retPayout) * 100) / 100,
    };
  });

  return {
    ...outbound,
    isReturn: true,
    returnDate: req.returnDate,
    returnTime: req.returnTime,
    returnDateTimeIso: `${req.returnDate}T${req.returnTime}:00`,
    returnJourneyType: returnLeg.journeyType,
    returnAirportCharges: returnLeg.airportCharges,
    returnDistanceMiles: returnLeg.distanceMiles,
    returnDurationMinutes: returnLeg.durationMinutes,
    airportCharges: Math.round((outbound.airportCharges + returnLeg.airportCharges) * 100) / 100,
    airportFee: Math.round((outbound.airportCharges + returnLeg.airportCharges) * 100) / 100,
    vehicles: combinedVehicles,
  };
}

async function calculateSingleLegQuoteAsync(req: QuoteRequest): Promise<BookingQuote> {
  const settings = getFareSettings();
  const rates = settings.rates;

  // 1. Check pickup geofence eligibility
  const originCheck = validatePickupEligibility(req.pickupAddress);

  // 2. Parse pickup date & time for traffic estimation
  let travelDateTime: Date | undefined;
  try {
    travelDateTime = new Date(`${req.pickupDate}T${req.pickupTime}:00`);
    if (isNaN(travelDateTime.getTime())) travelDateTime = new Date();
  } catch {
    travelDateTime = new Date();
  }

  // 3. Classify Journey Type & Detect Airport
  const pickupAirport = detectAirport(req.pickupAddress);
  const dropoffAirport = detectAirport(req.destinationAddress);

  let journeyType: JourneyType = 'POINT_TO_POINT';
  let activeAirport: AirportFareConfig | null = null;

  if (pickupAirport) {
    journeyType = 'AIRPORT_PICKUP';
    activeAirport = pickupAirport;
  } else if (dropoffAirport) {
    journeyType = 'AIRPORT_DROPOFF';
    activeAirport = dropoffAirport;
  }

  // 4. Calculate Actual Journey Distance & Time
  const actualRoute = await getRouteDistanceAndDuration(req.pickupAddress, req.destinationAddress, travelDateTime);
  const actualMiles = actualRoute.miles;
  const actualMins = actualRoute.minutes;

  // 5. Calculate Airport Charges
  // - Pickups: £5 collection allowance + parking budget
  // - Drop-offs: Terminal drop-off charge only
  // - Point-to-point: £0
  let airportCharges = 0.0;
  if (journeyType === 'AIRPORT_PICKUP' && activeAirport) {
    airportCharges = activeAirport.collectionAllowance + activeAirport.pickupParking;
  } else if (journeyType === 'AIRPORT_DROPOFF' && activeAirport) {
    airportCharges = activeAirport.dropoffCharge;
  }

  // 6. Calculate Reference Journey & Traffic Surcharge (if airport journey)
  let refMiles = 0;
  let refMins = 0;
  let refTrafficThreshold = 0;
  let refTrafficSurcharge = 0;
  let economyDriverPayout = 0;

  if (activeAirport) {
    // Reference direction matches actual journey:
    // If Pickup: Airport -> Charing Cross
    // If Dropoff: Charing Cross -> Airport
    const refOrigin = journeyType === 'AIRPORT_PICKUP' ? activeAirport.name : settings.charingCross.name;
    const refDest = journeyType === 'AIRPORT_PICKUP' ? settings.charingCross.name : activeAirport.name;

    const refRoute = await getRouteDistanceAndDuration(refOrigin, refDest, travelDateTime);
    refMiles = refRoute.miles;
    refMins = refRoute.minutes;
    refTrafficThreshold = activeAirport.trafficThresholdMinutes;

    // Traffic surcharge if predicted reference duration exceeds airport threshold:
    // Reference traffic surcharge = £0.17 x minutes above threshold
    if (refMins > refTrafficThreshold) {
      refTrafficSurcharge = Math.round((refMins - refTrafficThreshold) * rates.trafficRate * 100) / 100;
    }

    // Mileage & Time Differences
    const mileageDiff = actualMiles - refMiles;
    const timeDiff = actualMins - refMins;

    // Economy driver payout:
    // MAX(£20, Airport base fare + reference traffic surcharge + mileage diff x £1.25 + time diff x £0.17)
    const rawEconomyPayout =
      activeAirport.baseDriverFare +
      refTrafficSurcharge +
      mileageDiff * rates.mileageRate +
      timeDiff * rates.minuteRate;

    economyDriverPayout = Math.max(rates.minEconomyDriverPayout, Math.round(rawEconomyPayout * 100) / 100);
  } else {
    // Point-to-Point (Non-Airport) Journey
    // Minimum £20.00, calculated with £1.25/mile and £0.17/minute from base
    const rawNonAirportPayout =
      rates.nonAirportBasePayout + actualMiles * rates.mileageRate + actualMins * rates.minuteRate;
    economyDriverPayout = Math.max(rates.minEconomyDriverPayout, Math.round(rawNonAirportPayout * 100) / 100);
  }

  // 7. Calculate Vehicle Fares & Customer Pricing
  const vehicles = buildVehicleOptions(settings, economyDriverPayout, airportCharges, activeAirport);

  const quoteId = 'qt_' + Math.random().toString(36).substring(2, 10);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 15 * 60 * 1000).toISOString();
  const pickupIso = `${req.pickupDate}T${req.pickupTime}:00`;

  return {
    quoteId,
    pickupAddress: req.pickupAddress.trim(),
    destinationAddress: req.destinationAddress.trim(),
    pickupDate: req.pickupDate,
    pickupTime: req.pickupTime,
    pickupDateTimeIso: pickupIso,
    passengers: Number(req.passengers) || 1,
    luggage: Number(req.luggage) || 0,
    distanceMiles: actualMiles,
    durationMinutes: actualMins,
    journeyType,
    airportCode: activeAirport?.code,
    airportName: activeAirport?.name,
    airportCharges,
    isOriginEligible: originCheck.isEligible,
    originZoneName: originCheck.zoneName,
    isAirportPickup: journeyType === 'AIRPORT_PICKUP',
    airportFee: airportCharges,
    driverPayoutEconomy: economyDriverPayout,
    referenceJourney: activeAirport
      ? {
        distanceMiles: refMiles,
        durationMinutes: refMins,
        trafficThresholdMinutes: refTrafficThreshold,
        trafficSurcharge: refTrafficSurcharge,
      }
      : undefined,
    vehicles,
    expiresAt,
    createdAt: now.toISOString(),
  };
}

/**
 * Synchronous quote wrapper for existing backwards compatibility
 */
export function generateBookingQuote(req: QuoteRequest): BookingQuote {
  const settings = getFareSettings();
  const rates = settings.rates;

  const originCheck = validatePickupEligibility(req.pickupAddress);

  let travelDateTime: Date | undefined;
  try {
    travelDateTime = new Date(`${req.pickupDate}T${req.pickupTime}:00`);
    if (isNaN(travelDateTime.getTime())) travelDateTime = new Date();
  } catch {
    travelDateTime = new Date();
  }

  const pickupAirport = detectAirport(req.pickupAddress);
  const dropoffAirport = detectAirport(req.destinationAddress);

  let journeyType: JourneyType = 'POINT_TO_POINT';
  let activeAirport: AirportFareConfig | null = null;

  if (pickupAirport) {
    journeyType = 'AIRPORT_PICKUP';
    activeAirport = pickupAirport;
  } else if (dropoffAirport) {
    journeyType = 'AIRPORT_DROPOFF';
    activeAirport = dropoffAirport;
  }

  const actualRoute = estimateRoadDistanceAndDuration(req.pickupAddress, req.destinationAddress, travelDateTime);
  const actualMiles = actualRoute.miles;
  const actualMins = actualRoute.minutes;

  let airportCharges = 0.0;
  if (journeyType === 'AIRPORT_PICKUP' && activeAirport) {
    airportCharges = activeAirport.collectionAllowance + activeAirport.pickupParking;
  } else if (journeyType === 'AIRPORT_DROPOFF' && activeAirport) {
    airportCharges = activeAirport.dropoffCharge;
  }

  let refMiles = 0;
  let refMins = 0;
  let refTrafficThreshold = 0;
  let refTrafficSurcharge = 0;
  let economyDriverPayout = 0;

  if (activeAirport) {
    const refOrigin = journeyType === 'AIRPORT_PICKUP' ? activeAirport.name : settings.charingCross.name;
    const refDest = journeyType === 'AIRPORT_PICKUP' ? settings.charingCross.name : activeAirport.name;

    const refRoute = estimateRoadDistanceAndDuration(refOrigin, refDest, travelDateTime);
    refMiles = refRoute.miles;
    refMins = refRoute.minutes;
    refTrafficThreshold = activeAirport.trafficThresholdMinutes;

    if (refMins > refTrafficThreshold) {
      refTrafficSurcharge = Math.round((refMins - refTrafficThreshold) * rates.trafficRate * 100) / 100;
    }

    const mileageDiff = actualMiles - refMiles;
    const timeDiff = actualMins - refMins;

    const rawEconomyPayout =
      activeAirport.baseDriverFare +
      refTrafficSurcharge +
      mileageDiff * rates.mileageRate +
      timeDiff * rates.minuteRate;

    economyDriverPayout = Math.max(rates.minEconomyDriverPayout, Math.round(rawEconomyPayout * 100) / 100);
  } else {
    const rawNonAirportPayout =
      rates.nonAirportBasePayout + actualMiles * rates.mileageRate + actualMins * rates.minuteRate;
    economyDriverPayout = Math.max(rates.minEconomyDriverPayout, Math.round(rawNonAirportPayout * 100) / 100);
  }

  const vehicles = buildVehicleOptions(settings, economyDriverPayout, airportCharges, activeAirport);

  const quoteId = 'qt_' + Math.random().toString(36).substring(2, 10);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 15 * 60 * 1000).toISOString();
  const pickupIso = `${req.pickupDate}T${req.pickupTime}:00`;

  return {
    quoteId,
    pickupAddress: req.pickupAddress.trim(),
    destinationAddress: req.destinationAddress.trim(),
    pickupDate: req.pickupDate,
    pickupTime: req.pickupTime,
    pickupDateTimeIso: pickupIso,
    passengers: Number(req.passengers) || 1,
    luggage: Number(req.luggage) || 0,
    distanceMiles: actualMiles,
    durationMinutes: actualMins,
    journeyType,
    airportCode: activeAirport?.code,
    airportName: activeAirport?.name,
    airportCharges,
    isOriginEligible: originCheck.isEligible,
    originZoneName: originCheck.zoneName,
    isAirportPickup: journeyType === 'AIRPORT_PICKUP',
    airportFee: airportCharges,
    driverPayoutEconomy: economyDriverPayout,
    referenceJourney: activeAirport
      ? {
        distanceMiles: refMiles,
        durationMinutes: refMins,
        trafficThresholdMinutes: refTrafficThreshold,
        trafficSurcharge: refTrafficSurcharge,
      }
      : undefined,
    vehicles,
    expiresAt,
    createdAt: now.toISOString(),
  };
}
