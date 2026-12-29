import { describe, it, expect } from 'vitest';
import {
  compatibleUnits,
  computeQuick,
  friendlyPrice,
  itemCost,
  measuresFor,
  toRealQuantity,
  type QuickItem,
} from './quickCalc';
import { CATALOG, TEMPLATES, findInCatalog, searchCatalog } from './catalog';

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
      miscPct: 0.1,
      timeCents: 300,
      yieldUnits: 20,
      profitPct: 1,
      feePct: 0,
    });
    // (1000 + 10% + 300) / 20 = 70 por unidade
    expect(r.unitCostCents).toBe(70);
    expect(r.priceCents).toBe(140);
    expect(r.profitPerUnitCents).toBe(70);
    expect(r.profitBatchCents).toBe(1400);
  });

  it('desconta taxa de venda do lucro', () => {
    const r = computeQuick({
      items: [],
      miscPct: 0,
      timeCents: 1000,
      yieldUnits: 1,
      profitPct: 0,
      feePct: 0.1,
    });
    // preço cobre custo + taxa: 1000 / 0.9 ≈ 1111
    expect(r.priceCents).toBe(1111);
    expect(r.profitPerUnitCents).toBeGreaterThanOrEqual(0);
  });

  it('usa o preço escolhido pela pessoa e recalcula o lucro', () => {
    const base = { items: [], miscPct: 0, timeCents: 1000, yieldUnits: 1, profitPct: 1, feePct: 0 };
    const r = computeQuick({ ...base, customPriceCents: 1500 });
    expect(r.suggestedCents).toBe(2000);
    expect(r.priceCents).toBe(1500);
    expect(r.profitPerUnitCents).toBe(500);
  });

  it('considera a perda do ingrediente', () => {
    expect(itemCost(item({ paidCents: 800, packageQty: 100, usedQty: 10, lossPct: 0.2 }))).toBe(100);
  });

  it('converte embalagens e medidas de cozinha', () => {
    expect(toRealQuantity(2, 'pack', 395, 'g')).toEqual({ qty: 790, unit: 'g' });
    expect(toRealQuantity(0.5, 'pack', 1, 'kg')).toEqual({ qty: 0.5, unit: 'kg' });
    expect(toRealQuantity(1, 'cup', 1, 'L')).toEqual({ qty: 240, unit: 'ml' });
    expect(toRealQuantity(2, 'cup', 1, 'kg', 120)).toEqual({ qty: 240, unit: 'g' });
    expect(toRealQuantity(1, 'tbsp', 200, 'g', 96)).toEqual({ qty: 6, unit: 'g' });
    // sem saber quanto pesa uma xícara, a medida não é oferecida
    expect(measuresFor('g')).not.toContain('cup');
    expect(measuresFor('un')).toEqual(['un', 'pack']);
  });

  it('arredonda sempre para cima, para um preço fácil de cobrar', () => {
    expect(friendlyPrice(106)).toBe(110);
    expect(friendlyPrice(347)).toBe(350);
    expect(friendlyPrice(350)).toBe(350);
    expect(friendlyPrice(4230)).toBe(4300);
    expect(friendlyPrice(12100)).toBe(12500);
  });
});

describe('catálogo', () => {
  it('reconhece nome com marca, sem acento e sem confundir parecidos', () => {
    expect(findInCatalog('Leite Condensado Moça')?.name).toBe('Leite condensado');
    expect(findInCatalog('acucar')?.name).toBe('Açúcar');
    expect(findInCatalog('leite ninho')?.name).toBe('Leite em pó');
    expect(findInCatalog('pistache')).toBeUndefined();
    expect(searchCatalog('cond').map((i) => i.name)).toContain('Leite condensado');
  });

  it('só usa nos modelos itens do catálogo, com unidades compatíveis', () => {
    for (const t of TEMPLATES) {
      for (const [name, , unit] of t.items) {
        const found = CATALOG.find((i) => i.name === name);
        expect(found, name).toBeDefined();
        expect(compatibleUnits(found!.packageUnit), name).toContain(unit);
      }
    }
  });
});
