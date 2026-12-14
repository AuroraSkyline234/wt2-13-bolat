const MS_PER_DAY = 1000 * 60 * 60 * 24;
const ALLOWED_EXTRA_BED = ['yes', 'no'];
const ALLOWED_SEASONS = ['low', 'mid', 'high'];

export const LIMITS = {
  nightlyRate: { min: 1, max: 10_000_000 },
  guests: { min: 1, max: 12 },
  maxNights: 365,
  historyLimit: { min: 1, max: 100, default: 20 },
};

function isValidIsoDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) {
    return false;
  }
  return date.toISOString().slice(0, 10) === value;
}

export function validateStayInput(raw = {}) {
  const errors = {};
  const values = {};

  const rawRate = String(raw.nightlyRate ?? '').trim();
  if (rawRate === '') {
    errors.nightlyRate = 'Nightly rate is required';
  } else {
    const rate = Number(rawRate);
    if (
      !Number.isFinite(rate) ||
      rate < LIMITS.nightlyRate.min ||
      rate > LIMITS.nightlyRate.max
    ) {
      errors.nightlyRate = `Nightly rate must be between ${LIMITS.nightlyRate.min} and ${LIMITS.nightlyRate.max} KZT`;
    } else {
      values.nightlyRate = rate;
    }
  }

  const rawCheckIn = String(raw.checkIn ?? '').trim();
  let checkInValid = false;
  if (rawCheckIn === '') {
    errors.checkIn = 'Check-in date is required';
  } else if (!isValidIsoDate(rawCheckIn)) {
    errors.checkIn = 'Check-in must be a valid date (YYYY-MM-DD)';
  } else {
    checkInValid = true;
    values.checkIn = rawCheckIn;
  }

  const rawCheckOut = String(raw.checkOut ?? '').trim();
  if (rawCheckOut === '') {
    errors.checkOut = 'Check-out date is required';
  } else if (!isValidIsoDate(rawCheckOut)) {
    errors.checkOut = 'Check-out must be a valid date (YYYY-MM-DD)';
  } else if (checkInValid) {
    const start = new Date(`${rawCheckIn}T00:00:00Z`);
    const end = new Date(`${rawCheckOut}T00:00:00Z`);
    const nights = Math.round((end - start) / MS_PER_DAY);

    if (nights < 1) {
      errors.checkOut = 'Check-out date must be after check-in date';
    } else if (nights > LIMITS.maxNights) {
      errors.checkOut = `Stay cannot exceed ${LIMITS.maxNights} nights`;
    } else {
      values.checkOut = rawCheckOut;
    }
  } else {
    values.checkOut = rawCheckOut;
  }

  const rawGuests = String(raw.guests ?? '').trim();
  if (rawGuests === '') {
    errors.guests = 'Number of guests is required';
  } else {
    const guests = Number(rawGuests);
    if (
      !Number.isInteger(guests) ||
      guests < LIMITS.guests.min ||
      guests > LIMITS.guests.max
    ) {
      errors.guests = `Guests must be a whole number between ${LIMITS.guests.min} and ${LIMITS.guests.max}`;
    } else {
      values.guests = guests;
    }
  }

  const rawExtraBed = String(raw.extraBed ?? '').trim().toLowerCase();
  if (rawExtraBed === '') {
    errors.extraBed = 'Extra bed option is required';
  } else if (!ALLOWED_EXTRA_BED.includes(rawExtraBed)) {
    errors.extraBed = 'Extra bed must be "yes" or "no"';
  } else {
    values.extraBed = rawExtraBed;
  }

  const rawSeason = String(raw.season ?? '').trim().toLowerCase();
  if (rawSeason === '') {
    errors.season = 'Season is required';
  } else if (!ALLOWED_SEASONS.includes(rawSeason)) {
    errors.season = 'Season must be "low", "mid", or "high"';
  } else {
    values.season = rawSeason;
  }

  return {
    ok: Object.keys(errors).length === 0,
    values,
    errors,
  };
}

export function validateHistoryLimit(rawLimit) {
  if (rawLimit === undefined || rawLimit === null) {
    return { ok: true, value: LIMITS.historyLimit.default };
  }

  const trimmed = String(rawLimit).trim();
  if (trimmed === '') {
    return { ok: false, error: 'Limit must be an integer between 1 and 100' };
  }

  const limit = Number(trimmed);
  if (
    !Number.isInteger(limit) ||
    limit < LIMITS.historyLimit.min ||
    limit > LIMITS.historyLimit.max
  ) {
    return { ok: false, error: 'Limit must be an integer between 1 and 100' };
  }

  return { ok: true, value: limit };
}