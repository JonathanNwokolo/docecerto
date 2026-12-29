import Decimal from 'decimal.js';

// Configure Decimal for financial calculations
Decimal.set({
  precision: 20,
  rounding: Decimal.ROUND_HALF_UP,
  toExpNeg: -7,
  toExpPos: 21,
});

/**
 * Convert reais to centavos (integer cents)
 */
export function reaisToCentavos(reais: number): number {
  return new Decimal(reais).mul(100).round().toNumber();
}

/**
 * Convert centavos to reais for display
 */
export function centavosToReais(centavos: number): string {
  return new Decimal(centavos).div(100).toFixed(2);
}

/**
 * Calculate unit cost of an ingredient
 * @param purchasePriceCents - Price paid in centavos
 * @param purchaseQuantity - Quantity purchased
 * @param lossPercentage - Loss percentage (0 to 1, exclusive)
 * @returns Unit cost in centavos per reference unit
 */
export function calculateUnitCost(
  purchasePriceCents: number,
  purchaseQuantity: number,
  lossPercentage: number = 0
): Decimal {
  if (purchaseQuantity <= 0) {
    throw new Error('Quantidade comprada deve ser maior que zero');
  }
  if (lossPercentage < 0 || lossPercentage >= 1) {
    throw new Error('Percentual de perda deve estar entre 0 e 1 (exclusivo)');
  }

  const effectiveQuantity = new Decimal(purchaseQuantity).mul(
    new Decimal(1).minus(lossPercentage)
  );

  if (effectiveQuantity.lte(0)) {
    throw new Error('Quantidade efetiva deve ser maior que zero após perda');
  }

  return new Decimal(purchasePriceCents).div(effectiveQuantity);
}

/**
 * Calculate cost of ingredient usage in a recipe
 * @param unitCost - Cost per unit in centavos
 * @param quantityUsed - Quantity used
 * @returns Cost in centavos
 */
export function calculateUsageCost(unitCost: Decimal, quantityUsed: number): number {
  if (quantityUsed <= 0) {
    throw new Error('Quantidade utilizada deve ser maior que zero');
  }

  return unitCost.mul(quantityUsed).round().toNumber();
}

/**
 * Calculate price using markup method
 * Price = cost × (1 + markup)
 * @param costCents - Total cost in centavos
 * @param markupPercentage - Markup as decimal (e.g., 0.5 for 50%)
 * @returns Suggested price in centavos
 */
export function calculateMarkupPrice(costCents: number, markupPercentage: number): number {
  if (costCents < 0) {
    throw new Error('Custo não pode ser negativo');
  }
  if (markupPercentage < 0) {
    throw new Error('Markup não pode ser negativo');
  }

  return new Decimal(costCents)
    .mul(new Decimal(1).plus(markupPercentage))
    .round()
    .toNumber();
}

/**
 * Calculate price using margin method
 * Price = cost / (1 - margin)
 * @param costCents - Total cost in centavos
 * @param marginPercentage - Margin as decimal (e.g., 0.5 for 50%)
 * @returns Suggested price in centavos
 */
export function calculateMarginPrice(costCents: number, marginPercentage: number): number {
  if (costCents < 0) {
    throw new Error('Custo não pode ser negativo');
  }
  if (marginPercentage < 0 || marginPercentage >= 1) {
    throw new Error('Margem deve estar entre 0 e 1 (exclusivo)');
  }

  const denominator = new Decimal(1).minus(marginPercentage);
  if (denominator.lte(0)) {
    throw new Error('Margem inválida: denominador seria zero ou negativo');
  }

  return new Decimal(costCents).div(denominator).round().toNumber();
}

/**
 * Calculate price with markup considering sales fees
 * Price = [cost × (1 + markup)] / (1 - fee)
 * @param costCents - Total cost in centavos
 * @param markupPercentage - Markup as decimal
 * @param feePercentage - Sales fee as decimal (e.g., 0.05 for 5%)
 * @returns Suggested price in centavos
 */
export function calculateMarkupPriceWithFee(
  costCents: number,
  markupPercentage: number,
  feePercentage: number
): number {
  if (feePercentage < 0 || feePercentage >= 1) {
    throw new Error('Taxa de venda deve estar entre 0 e 1 (exclusivo)');
  }

  const denominator = new Decimal(1).minus(feePercentage);
  if (denominator.lte(0)) {
    throw new Error('Taxa de venda inválida: denominador seria zero ou negativo');
  }

  const basePrice = calculateMarkupPrice(costCents, markupPercentage);
  return new Decimal(basePrice).div(denominator).round().toNumber();
}

/**
 * Calculate price with margin considering sales fees
 * Price = cost / (1 - fee - margin)
 * @param costCents - Total cost in centavos
 * @param marginPercentage - Margin as decimal
 * @param feePercentage - Sales fee as decimal
 * @returns Suggested price in centavos
 */
export function calculateMarginPriceWithFee(
  costCents: number,
  marginPercentage: number,
  feePercentage: number
): number {
  if (feePercentage < 0 || feePercentage >= 1) {
    throw new Error('Taxa de venda deve estar entre 0 e 1 (exclusivo)');
  }
  if (marginPercentage < 0 || marginPercentage >= 1) {
    throw new Error('Margem deve estar entre 0 e 1 (exclusivo)');
  }

  const denominator = new Decimal(1).minus(feePercentage).minus(marginPercentage);
  if (denominator.lte(0)) {
    throw new Error(
      'Combinação de taxa e margem inválida: denominador seria zero ou negativo'
    );
  }

  return new Decimal(costCents).div(denominator).round().toNumber();
}

/**
 * Calculate break-even price
 * Break-even = cost / (1 - fee)
 * @param costCents - Total cost in centavos
 * @param feePercentage - Sales fee as decimal
 * @returns Break-even price in centavos
 */
export function calculateBreakEvenPrice(costCents: number, feePercentage: number): number {
  if (feePercentage < 0 || feePercentage >= 1) {
    throw new Error('Taxa de venda deve estar entre 0 e 1 (exclusivo)');
  }

  const denominator = new Decimal(1).minus(feePercentage);
  if (denominator.lte(0)) {
    throw new Error('Taxa de venda inválida: denominador seria zero ou negativo');
  }

  return new Decimal(costCents).div(denominator).round().toNumber();
}

/**
 * Calculate profit metrics from sale price and cost
 * @param salePriceCents - Sale price in centavos
 * @param costCents - Total cost in centavos
 * @returns Profit analysis object
 */
export function calculateProfitMetrics(salePriceCents: number, costCents: number) {
  if (salePriceCents < 0 || costCents < 0) {
    throw new Error('Valores não podem ser negativos');
  }

  const profitCents = salePriceCents - costCents;
  const profitMargin =
    salePriceCents > 0
      ? new Decimal(profitCents).div(salePriceCents).mul(100).toDP(2).toNumber()
      : 0;
  const returnOnCost =
    costCents > 0
      ? new Decimal(profitCents).div(costCents).mul(100).toDP(2).toNumber()
      : 0;

  return {
    profitCents,
    profitMargin, // as percentage
    returnOnCost, // as percentage
    isProfitable: profitCents > 0,
  };
}

/**
 * Labor cost calculation
 * @param hourlyRateCents - Hourly rate in centavos
 * @param hoursWorked - Hours worked
 * @returns Labor cost in centavos
 */
export function calculateLaborCost(hourlyRateCents: number, hoursWorked: number): number {
  if (hourlyRateCents < 0) {
    throw new Error('Valor da hora não pode ser negativo');
  }
  if (hoursWorked < 0) {
    throw new Error('Horas trabalhadas não podem ser negativas');
  }

  return new Decimal(hourlyRateCents).mul(hoursWorked).round().toNumber();
}

/**
 * Fixed cost allocation per hour
 * @param monthlyFixedCostsCents - Monthly fixed costs in centavos
 * @param productiveHoursMonthly - Productive hours in the month
 * @returns Fixed cost per hour in centavos
 */
export function calculateFixedCostPerHour(
  monthlyFixedCostsCents: number,
  productiveHoursMonthly: number
): number {
  if (monthlyFixedCostsCents < 0) {
    throw new Error('Custos fixos não podem ser negativos');
  }
  if (productiveHoursMonthly <= 0) {
    throw new Error('Horas produtivas devem ser maiores que zero');
  }

  return new Decimal(monthlyFixedCostsCents)
    .div(productiveHoursMonthly)
    .round()
    .toNumber();
}

/**
 * Small expenses (gas, power, plastic, labels) estimated as a share of the ingredients cost
 * @param ingredientsCents - Ingredients cost in centavos
 * @param miscPercentage - Share as decimal (0.1 = 10%)
 */
export function calculateMiscCost(ingredientsCents: number, miscPercentage: number): number {
  if (ingredientsCents < 0) {
    throw new Error('Custo não pode ser negativo');
  }
  if (miscPercentage < 0 || miscPercentage > 1) {
    throw new Error('Gastos miúdos devem estar entre 0% e 100%');
  }
  return new Decimal(ingredientsCents).mul(miscPercentage).round().toNumber();
}

/**
 * Unit conversion factors
 */
export const CONVERSION_FACTORS: Record<string, Record<string, number>> = {
  kg: { g: 1000, kg: 1 },
  g: { kg: 0.001, g: 1 },
  L: { ml: 1000, L: 1 },
  ml: { L: 0.001, ml: 1 },
  un: { un: 1 },
};

/**
 * Convert quantity between compatible units
 * @param quantity - Quantity to convert
 * @param fromUnit - Source unit
 * @param toUnit - Target unit
 * @returns Converted quantity
 */
export function convertUnit(quantity: number, fromUnit: string, toUnit: string): number {
  if (fromUnit === toUnit) {
    return quantity;
  }

  const factor = CONVERSION_FACTORS[fromUnit]?.[toUnit];
  if (factor === undefined) {
    throw new Error(
      `Conversão de ${fromUnit} para ${toUnit} não é suportada sem densidade`
    );
  }

  return new Decimal(quantity).mul(factor).toNumber();
}

/**
 * Check if two units are compatible for conversion
 */
export function areUnitsCompatible(unitA: string, unitB: string): boolean {
  if (unitA === unitB) return true;
  return CONVERSION_FACTORS[unitA]?.[unitB] !== undefined;
}