import { describe, it, expect } from 'vitest';
import { computeQuick, itemCost, compatibleUnits, type QuickItem } from './quickCalc';

const item = (over: Partial<QuickItem>): QuickItem => ({
  id: '1',
  name: 'x',
  paidCents: 0,
  packageQty: 0,
  packageUnit: 'g',
  usedQty: 0,
  usedUnit: 'g',
  ...over,
});

describe('cálculo rápido', () => {
  it('calcula custo proporcional com conversão de unidade', () => {
    // 1 kg por R$ 40,00, usa 250 g -> R$ 10,00
    expect(itemCost(item({ paidCents: 4000, packageQty: 1, packageUnit: 'kg', usedQty: 250 }))).toBe(1000);
    // lata 395 g por R$ 7,50, usa a lata toda
    expect(itemCost(item({ paidCents: 750, packageQty: 395, usedQty: 395 }))).toBe(750);
  });

  it('ignora itens incompletos ou com unidades incompatíveis', () => {
    expect(itemCost(item({ paidCents: 500, packageQty: 0, usedQty: 10 }))).toBe(0);
    expect(itemCost(item({ paidCents: 500, packageQty: 1, usedQty: 1, usedUnit: 'un' }))).toBe(0);
    expect(compatibleUnits('kg')).toEqual(['kg', 'g']);
  });

  it('calcula custo unitário, preço e lucro do lote', () => {
    const r = computeQuick({
      items: [item({ paidCents: 1000, packageQty: 1, packageUnit: 'un', usedQty: 1, usedUnit: 'un' })],
      extraCents: 200,
      packagingPerUnitCents: 10,
      yieldUnits: 20,
      profitPct: 1,
      feePct: 0,
    });
    // (1000 + 200) / 20 + 10 = 70 por unidade
    expect(r.unitCostCents).toBe(70);
    expect(r.priceCents).toBe(140);
    expect(r.profitPerUnitCents).toBe(70);
    expect(r.profitBatchCents).toBe(1400);
  });

  it('desconta taxa de venda do lucro', () => {
    const r = computeQuick({
      items: [],
      extraCents: 1000,
      packagingPerUnitCents: 0,
      yieldUnits: 1,
      profitPct: 0,
      feePct: 0.1,
    });
    // preço cobre custo + taxa: 1000 / 0.9 ≈ 1111
    expect(r.priceCents).toBe(1111);
    expect(r.profitPerUnitCents).toBeGreaterThanOrEqual(0);
  });
});
