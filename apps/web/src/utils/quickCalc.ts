import { areUnitsCompatible, calculateMarkupPriceWithFee, convertUnit } from '@doce-certo/core';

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
}

export interface QuickInput {
  items: QuickItem[];
  /** Extra costs for the whole batch (gas, energy, labor...), in cents */
  extraCents: number;
  /** Packaging per unit sold, in cents */
  packagingPerUnitCents: number;
  /** How many units the batch yields */
  yieldUnits: number;
  /** Profit over cost, as decimal (1 = 100%) */
  profitPct: number;
  /** Sales fee as decimal (0.05 = 5%) */
  feePct: number;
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
  return (item.paidCents * usedInPackageUnit) / item.packageQty;
}

export function priceForUnit(unitCostCents: number, profitPct: number, feePct: number): number {
  return calculateMarkupPriceWithFee(Math.round(unitCostCents), Math.max(0, profitPct), feePct);
}

export function computeQuick(input: QuickInput) {
  const ingredientsCents = input.items.reduce((acc, it) => acc + itemCost(it), 0);
  const batchCents = ingredientsCents + Math.max(0, input.extraCents);
  const units = Math.max(1, Math.floor(input.yieldUnits) || 1);
  const unitCostCents = Math.round(batchCents / units + Math.max(0, input.packagingPerUnitCents));
  const priceCents = priceForUnit(unitCostCents, input.profitPct, input.feePct);
  const feeCents = Math.round(priceCents * input.feePct);
  const profitPerUnitCents = priceCents - feeCents - unitCostCents;
  return {
    ingredientsCents: Math.round(ingredientsCents),
    batchCents: Math.round(batchCents),
    units,
    unitCostCents,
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

/** Items that are complete enough to be saved as ingredients. */
export function savableItems(items: QuickItem[]): QuickItem[] {
  return items.filter((it) => it.name.trim() && itemCost(it) > 0);
}
