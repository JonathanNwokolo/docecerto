import {
  areUnitsCompatible,
  calculateMarkupPriceWithFee,
  calculateMiscCost,
  convertUnit,
} from '@doce-certo/core';

export type QuickUnit = 'kg' | 'g' | 'L' | 'ml' | 'un';

export interface QuickItem {
  id: string;
  name: string;
  /** What was paid for the package, in cents */
  paidCents: number;
  /** Package size, e.g. 395 (g) or 1 (kg) */
  packageQty: number;
  packageUnit: QuickUnit;
  /** How much of it goes into the recipe */
  usedQty: number;
  usedUnit: QuickUnit;
  /** Share lost in preparation (peel, leftovers), as decimal */
  lossPct?: number;
}

export interface QuickInput {
  items: QuickItem[];
  /** Gas, power, plastic and labels as a share of the ingredients (0.1 = 10%) */
  miscPct: number;
  /** Time cost for the whole batch, in cents */
  timeCents: number;
  /** How many units the batch yields */
  yieldUnits: number;
  /** Profit over cost, as decimal (1 = 100%) */
  profitPct: number;
  /** Sales fee as decimal (0.05 = 5%) */
  feePct: number;
  /** Price chosen by the user instead of the suggested one, in cents */
  customPriceCents?: number;
}

/** Units that can be used for an item bought in `unit`. */
export function compatibleUnits(unit: QuickUnit): QuickUnit[] {
  return (['kg', 'g', 'L', 'ml', 'un'] as QuickUnit[]).filter((u) => areUnitsCompatible(unit, u));
}

/** Cost (cents, fractional) of the used amount of one item. 0 when incomplete. */
export function itemCost(item: QuickItem): number {
  if (item.paidCents <= 0 || item.packageQty <= 0 || item.usedQty <= 0) return 0;
  if (!areUnitsCompatible(item.usedUnit, item.packageUnit)) return 0;
  const usedInPackageUnit = convertUnit(item.usedQty, item.usedUnit, item.packageUnit);
  return (item.paidCents * usedInPackageUnit) / (item.packageQty * (1 - (item.lossPct ?? 0)));
}

export function priceForUnit(unitCostCents: number, profitPct: number, feePct: number): number {
  return calculateMarkupPriceWithFee(Math.round(unitCostCents), Math.max(0, profitPct), feePct);
}

export function computeQuick(input: QuickInput) {
  const ingredientsCents = input.items.reduce((acc, it) => acc + Math.round(itemCost(it)), 0);
  const miscCents = calculateMiscCost(ingredientsCents, input.miscPct);
  const batchCents = ingredientsCents + miscCents + Math.max(0, input.timeCents);
  const units = Math.max(1, Math.floor(input.yieldUnits) || 1);
  const unitCostCents = Math.round(batchCents / units);
  const suggestedCents = priceForUnit(unitCostCents, input.profitPct, input.feePct);
  const priceCents = input.customPriceCents || suggestedCents;
  const feeCents = Math.round(priceCents * input.feePct);
  const profitPerUnitCents = priceCents - feeCents - unitCostCents;
  return {
    ingredientsCents,
    miscCents,
    batchCents,
    units,
    unitCostCents,
    suggestedCents,
    priceCents,
    feeCents,
    profitPerUnitCents,
    profitBatchCents: profitPerUnitCents * units,
    marginPercent: priceCents > 0 ? (profitPerUnitCents / priceCents) * 100 : 0,
  };
}

/** Unit used to display/compare an ingredient bought in `unit`. */
export function referenceUnitFor(unit: QuickUnit): QuickUnit {
  if (unit === 'kg') return 'g';
  if (unit === 'L') return 'ml';
  return unit;
}

/** How the user says how much was used: units, whole packages or kitchen measures. */
export type UsedMeasure = QuickUnit | 'pack' | 'cup' | 'tbsp' | 'tsp';

/** Volume of each kitchen measure in ml */
const MEASURE_ML = { cup: 240, tbsp: 15, tsp: 5 } as const;

/** Measures offered for an item. Cups and spoons need volume or a known weight per cup. */
export function measuresFor(packageUnit: QuickUnit, cupGrams?: number): UsedMeasure[] {
  const isVolume = packageUnit === 'L' || packageUnit === 'ml';
  const kitchen: UsedMeasure[] =
    isVolume || (cupGrams && packageUnit !== 'un') ? ['cup', 'tbsp', 'tsp'] : [];
  return [...compatibleUnits(packageUnit), 'pack', ...kitchen];
}

/** Converts any measure into a real unit, so it can be priced and saved. */
export function toRealQuantity(
  qty: number,
  measure: UsedMeasure,
  packageQty: number,
  packageUnit: QuickUnit,
  cupGrams?: number
): { qty: number; unit: QuickUnit } {
  if (measure === 'pack') return { qty: Number((qty * packageQty).toFixed(4)), unit: packageUnit };
  if (measure === 'cup' || measure === 'tbsp' || measure === 'tsp') {
    const ml = qty * MEASURE_ML[measure];
    if (packageUnit === 'L' || packageUnit === 'ml') return { qty: Number(ml.toFixed(2)), unit: 'ml' };
    return { qty: Number(((ml / 240) * (cupGrams ?? 0)).toFixed(2)), unit: 'g' };
  }
  return { qty, unit: measure };
}

/** Rounds up to a price that is easy to charge: 3,47 -> 3,50; 42,30 -> 43,00. */
export function friendlyPrice(cents: number): number {
  const step = cents < 200 ? 10 : cents < 2000 ? 50 : cents < 10000 ? 100 : 500;
  return Math.ceil(cents / step) * step;
}
