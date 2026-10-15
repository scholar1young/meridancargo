export type PackageInput = { quantity: number; weightKg: number; lengthCm: number; widthCm: number; heightCm: number; description?: string };

export type RateInput = {
  baseFee: number;
  perKg: number;
  minCharge: number;
  fuelSurchargePct: number;
  volumetricDivisor: number;
  fragileSurcharge: number;
  dangerousGoodsSurcharge: number;
  currency: string;
  transitDaysMin: number;
  transitDaysMax: number;
};

export function volumetricWeight(l: number, w: number, h: number, divisor = 5000) {
  return (l * w * h) / divisor;
}

export function packageTotals(items: PackageInput[], divisor = 5000) {
  let actual = 0;
  let vol = 0;
  let cbm = 0;
  let count = 0;
  for (const i of items) {
    const q = Math.max(1, Math.floor(i.quantity || 1));
    count += q;
    actual += (i.weightKg || 0) * q;
    vol += volumetricWeight(i.lengthCm || 0, i.widthCm || 0, i.heightCm || 0, divisor) * q;
    cbm += ((i.lengthCm || 0) * (i.widthCm || 0) * (i.heightCm || 0) * q) / 1_000_000;
  }
  const r = (n: number, d = 2) => Math.round(n * 10 ** d) / 10 ** d;
  return { count, actualWeight: r(actual), volumetricWeight: r(vol), chargeableWeight: r(Math.max(actual, vol)), volumeCbm: r(cbm, 4) };
}

/** Indicative price estimate from an admin-configured rate card. Final price is always set by staff. */
export function estimatePrice(rate: RateInput, chargeableWeight: number, flags: { fragile?: boolean; dangerousGoods?: boolean; doorToDoor?: boolean; pickup?: boolean } = {}) {
  let price = rate.baseFee + rate.perKg * chargeableWeight;
  price = Math.max(price, rate.minCharge);
  price += price * (rate.fuelSurchargePct / 100);
  if (flags.fragile) price += rate.fragileSurcharge;
  if (flags.dangerousGoods) price += rate.dangerousGoodsSurcharge;
  if (flags.doorToDoor) price += 35;
  if (flags.pickup) price += 20;
  return Math.round(price * 100) / 100;
}
