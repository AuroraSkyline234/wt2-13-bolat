const SEASON_MULTIPLIERS = {
  low: 0.8,
  mid: 1.0,
  high: 1.3,
};

const EXTRA_BED_PER_NIGHT = 5000;
const TOURIST_FEE_RATE = 0.02;
const LONG_STAY_NIGHTS = 7;
const LONG_STAY_DISCOUNT_RATE = 0.1;
const MS_PER_DAY = 1000 * 60 * 60 * 24;

function roundMoney(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function calculateNights(checkIn, checkOut) {
  const start = new Date(`${checkIn}T00:00:00Z`);
  const end = new Date(`${checkOut}T00:00:00Z`);
  return Math.round((end - start) / MS_PER_DAY);
}

function getCategory(nights) {
  if (nights <= 2) return 'short';
  if (nights < LONG_STAY_NIGHTS) return 'standard';
  return 'long_stay';
}

export function calculateStayPrice({
  nightlyRate,
  checkIn,
  checkOut,
  guests,
  extraBed,
  season,
}) {
  const nights = calculateNights(checkIn, checkOut);
  const seasonMultiplier = SEASON_MULTIPLIERS[season];

  const roomCost = nightlyRate * nights * seasonMultiplier;
  const extraBedCost = extraBed === 'yes' ? EXTRA_BED_PER_NIGHT * nights : 0;
  const subtotal = roomCost + extraBedCost;

  const discounts =
    nights >= LONG_STAY_NIGHTS ? subtotal * LONG_STAY_DISCOUNT_RATE : 0;
  const fees = subtotal * TOURIST_FEE_RATE;
  const total = subtotal - discounts + fees;

  return {
    nights,
    subtotal: roundMoney(subtotal),
    discounts: roundMoney(discounts),
    fees: roundMoney(fees),
    total: roundMoney(total),
    category: getCategory(nights),
  };
}