import { describe, it, expect } from 'vitest';
import { centsToInputValue, formatCents, formatUnitCost, numberToInput, parseDecimalBR, parseReaisInput } from './format';

describe('Utilitários de formatação monetária', () => {
  it('converte centavos para BRL', () => {
    expect(formatCents(600)).toContain('6,00');
    expect(formatCents(12550)).toContain('125,50');
  });

  it('converte entrada em reais (vírgula ou ponto) para centavos inteiros', () => {
    expect(parseReaisInput('6,00')).toBe(600);
    expect(parseReaisInput('R$ 12,50')).toBe(1250);
    expect(parseReaisInput('19.99')).toBe(1999);
    expect(parseReaisInput('')).toBe(0);
  });

  it('entende o ponto de milhar brasileiro', () => {
    expect(parseReaisInput('1.250,00')).toBe(125000);
    expect(parseReaisInput('R$ 1.250')).toBe(125000);
    expect(parseDecimalBR('1.000')).toBe(1000);
    expect(parseDecimalBR('0.125')).toBe(0.125);
    expect(parseDecimalBR('1,5')).toBe(1.5);
    expect(parseDecimalBR('')).toBeNaN();
  });

  it('relê sem perda um número colocado no campo', () => {
    for (const n of [1.125, 0.395, 1000, 12.5]) expect(parseDecimalBR(numberToInput(n))).toBe(n);
  });

  it('formata centavos para campo de entrada com vírgula', () => {
    expect(centsToInputValue(2500)).toBe('25,00');
  });

  it('exibe custo por 100g quando valor por grama é muito pequeno', () => {
    const label = formatUnitCost(0.6, 'g');
    expect(label).toContain('0,60');
    expect(label).toContain('/ 100g');
  });
});
