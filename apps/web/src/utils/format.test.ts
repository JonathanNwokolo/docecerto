import { describe, it, expect } from 'vitest';
import { centsToInputValue, formatCents, formatUnitCost, parseReaisInput } from './format';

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

  it('formata centavos para campo de entrada com vírgula', () => {
    expect(centsToInputValue(2500)).toBe('25,00');
  });

  it('exibe custo por 100g quando valor por grama é muito pequeno', () => {
    const label = formatUnitCost(0.6, 'g');
    expect(label).toContain('0,60');
    expect(label).toContain('/ 100g');
  });
});
