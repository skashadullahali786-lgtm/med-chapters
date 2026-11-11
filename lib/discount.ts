/** Pure price helpers, shared by the server and tests. */

/** A friend's referral code gives this much off their first Premium. */
export const referralPercent = 10;

export const normalCode = (code: string) =>
  code
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, "")
    .slice(0, 24);

/** Price in paise after a percentage discount, rounded to whole rupees; never below ₹1. */
export const discounted = (rupees: number, percent: number) =>
  Math.max(100, Math.round((rupees * (100 - percent)) / 100) * 100);
