// Keep rupee displays and totals exact to the paise within the supported range.
export const validPaise = value => Number.isSafeInteger(value) && value >= 0 && value <= 999_999_999_999;
export const validRefundReference = value => typeof value === 'string' && value.length > 0 && value.length <= 100 &&
  value === value.trim() && !/[\u0000-\u001f\u007f]/u.test(value);

export function latestReportedCredits(events) {
  const credits = new Map();
  for (const event of events) credits.set(event.receipt.toUpperCase(), event);
  return credits;
}

export function reportedTotal(credits) {
  let total = 0;
  for (const { amountMinor } of credits.values()) total += amountMinor;
  return total;
}
