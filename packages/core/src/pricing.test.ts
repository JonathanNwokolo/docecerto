import { describe, it, expect } from 'vitest';
import Decimal from 'decimal.js';
import {
  calculateUnitCost,
  calculateUsageCost,
  calculateMarkupPrice,
  calculateMarginPrice,
  calculateMarkupPriceWithFee,
  calculateBreakEvenPrice,
  convertUnit,
  areUnitsCompatible,
} from './pricing.js';
import { calculateMiscCost } from './pricing';

describe('Motor Financeiro - Doce Certo', () => {
  describe('Teste 1 — Custo de Ingrediente', () => {
    it('Farinha: 1kg por R$6,00, uso de 300g = R$1,80', () => {
      const unitCost = calculateUnitCost(600, 1000); // 600 centavos / 1000g
      const usageCost = calculateUsageCost(unitCost, 300); // 300g
      expect(usageCost).toBe(180); // R$ 1,80 em centavos
    });
  });

  describe('Teste 7 — Perdas', () => {
    it('Ingrediente R$6,00/kg, consumo 300g, perda 10% = R$2,00', () => {
      const unitCost = calculateUnitCost(600, 1000, 0.1); // 10% perda
      const usageCost = calculateUsageCost(unitCost, 300);
      expect(usageCost).toBe(200); // R$ 2,00 em centavos
    });
  });

  describe('Teste 4 — Markup', () => {
    it('Custo R$80,00, markup 50% = R$120,00', () => {
      const price = calculateMarkupPrice(8000, 0.5);
      expect(price).toBe(12000); // R$ 120,00
    });
  });

  describe('Teste 5 — Margem', () => {
    it('Custo R$80,00, margem 50% = R$160,00', () => {
      const price = calculateMarginPrice(8000, 0.5);
      expect(price).toBe(16000); // R$ 160,00
    });
  });

  describe('Teste 6 — Taxa de Venda', () => {
    it('Custo R$80,00, markup 50%, taxa 5% ≈ R$126,32', () => {
      const price = calculateMarkupPriceWithFee(8000, 0.5, 0.05);
      expect(price).toBe(12632); // R$ 126,32 arredondado
    });
  });

  describe('Conversões de Unidade', () => {
    it('1 kg = 1000 g', () => {
      expect(convertUnit(1, 'kg', 'g')).toBe(1000);
    });

    it('500 ml = 0.5 L', () => {
      expect(convertUnit(500, 'ml', 'L')).toBe(0.5);
    });

    it('Unidades incompatíveis lançam erro', () => {
      expect(() => convertUnit(1, 'kg', 'ml')).toThrow();
    });

    it('Verifica compatibilidade de unidades', () => {
      expect(areUnitsCompatible('kg', 'g')).toBe(true);
      expect(areUnitsCompatible('kg', 'ml')).toBe(false);
      expect(areUnitsCompatible('un', 'un')).toBe(true);
    });
  });

  describe('Validações', () => {
    it('Quantidade zero lança erro', () => {
      expect(() => calculateUnitCost(600, 0)).toThrow();
    });

    it('Perda >= 1 lança erro', () => {
      expect(() => calculateUnitCost(600, 1000, 1)).toThrow();
    });

    it('Margem >= 1 lança erro', () => {
      expect(() => calculateMarginPrice(8000, 1)).toThrow();
    });
  });
});

describe('Gastos miúdos', () => {
  it('soma uma fração do custo dos ingredientes, em centavos inteiros', () => {
    expect(calculateMiscCost(1249, 0.1)).toBe(125);
    expect(calculateMiscCost(1249, 0)).toBe(0);
    expect(() => calculateMiscCost(100, 1.5)).toThrow();
  });
});
