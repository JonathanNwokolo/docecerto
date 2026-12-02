import { Hono } from 'hono';
import type { Env } from '../index.js';
import { pricingCalculateSchema } from '@doce-certo/contracts';
import {
  calculateBreakEvenPrice,
  calculateMarginPriceWithFee,
  calculateMarkupPriceWithFee,
  calculateProfitMetrics,
} from '@doce-certo/core';

const pricing = new Hono<{ Bindings: Env }>();

pricing.post('/calculate', async (c) => {
  const body = await c.req.json();
  const parsed = pricingCalculateSchema.safeParse(body);

  if (!parsed.success) {
    return c.json({ error: 'Dados inválidos', details: parsed.error.flatten() }, 400);
  }

  const {
    cost_cents,
    pricing_method,
    markup_percentage,
    margin_percentage,
    fee_percentage,
    custom_sale_price_cents,
  } = parsed.data;

  try {
    const breakEvenPriceCents = calculateBreakEvenPrice(cost_cents, fee_percentage);
    const suggestedPriceCents =
      pricing_method === 'margin'
        ? calculateMarginPriceWithFee(cost_cents, margin_percentage ?? 0.3, fee_percentage)
        : calculateMarkupPriceWithFee(cost_cents, markup_percentage ?? 0.5, fee_percentage);

    const effectiveSalePriceCents = custom_sale_price_cents ?? suggestedPriceCents;
    const feeAmountCents = Math.round(effectiveSalePriceCents * fee_percentage);
    const netRevenueCents = Math.max(0, effectiveSalePriceCents - feeAmountCents);
    const metrics = calculateProfitMetrics(netRevenueCents, cost_cents);
    const isBelowBreakEven =
      breakEvenPriceCents > 0 && effectiveSalePriceCents < breakEvenPriceCents;

    return c.json({
      data: {
        cost_cents,
        fee_percentage,
        suggested_price_cents: suggestedPriceCents,
        break_even_price_cents: breakEvenPriceCents,
        effective_sale_price_cents: effectiveSalePriceCents,
        fee_amount_cents: feeAmountCents,
        net_revenue_cents: netRevenueCents,
        estimated_profit_cents: metrics.profitCents,
        profit_margin_percent:
          effectiveSalePriceCents > 0
            ? Number(((metrics.profitCents / effectiveSalePriceCents) * 100).toFixed(2))
            : 0,
        return_on_cost_percent: metrics.returnOnCost,
        is_below_break_even: isBelowBreakEven,
        warning: isBelowBreakEven ? 'Este preço não cobre os custos.' : null,
      },
    });
  } catch (err) {
    return c.json(
      { error: err instanceof Error ? err.message : 'Erro no cálculo de precificação' },
      400
    );
  }
});

export default pricing;
