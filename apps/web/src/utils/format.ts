import { centavosToReais, reaisToCentavos } from '@doce-certo/core';

export function formatCents(cents: number): string {
  const reais = Number(centavosToReais(cents));
  return reais.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

export function formatUnitCost(exactCents: number, unit: string): string {
  const reais = exactCents / 100;
  if (reais < 0.05 && (unit === 'g' || unit === 'ml')) {
    const per100 = reais * 100;
    return `${per100.toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} / 100${unit}`;
  }
  return `${reais.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  })} / ${unit}`;
}

/**
 * Reads a number the way Brazilians type it: "1.250,00" is 1250 and "1.000" is 1000.
 * A lone dot is decimal unless it looks like a thousands separator ("19.9", "0.125").
 * Returns NaN when there is no number.
 */
export function parseDecimalBR(raw: string): number {
  let s = raw.replace(/[^\d,.-]/g, '');
  const comma = s.lastIndexOf(',');
  const dot = s.lastIndexOf('.');
  if (comma >= 0 && dot > comma) {
    s = s.replace(/,/g, ''); // "1,250.00"
  } else if (comma >= 0) {
    s = s.replace(/\./g, '').replace(',', '.');
  } else if (/^-?[1-9]\d{0,2}(\.\d{3})+$/.test(s)) {
    s = s.replace(/\./g, '');
  }
  return Number.parseFloat(s);
}

/** Number for an editable field, with decimal comma so parseDecimalBR reads it back unchanged. */
export function numberToInput(value: number): string {
  return String(value).replace('.', ',');
}

export function parseReaisInput(raw: string): number {
  const parsed = parseDecimalBR(raw);
  if (Number.isNaN(parsed) || parsed < 0) return 0;
  return reaisToCentavos(parsed);
}

export function centsToInputValue(cents: number): string {
  return centavosToReais(cents).replace('.', ',');
}

export function formatDateBR(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}
