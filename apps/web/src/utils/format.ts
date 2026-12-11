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

export function parseReaisInput(raw: string): number {
  const normalized = raw.replace(/[^\d,.-]/g, '').replace(',', '.');
  const parsed = Number.parseFloat(normalized);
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

/** Local date as YYYY-MM-DD (avoids UTC shift from toISOString). */
export function todayISODate(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Formats a plain YYYY-MM-DD date as DD/MM without timezone conversion. */
export function formatDayMonth(isoDate: string): string {
  const [, m, d] = isoDate.split('-');
  return m && d ? `${d}/${m}` : isoDate;
}

/** "2026-12" -> "Dezembro de 2026" */
export function formatMonthLabel(month: string): string {
  const [y, m] = month.split('-').map(Number);
  const label = new Date(y, m - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  return label.charAt(0).toUpperCase() + label.slice(1);
}

/** Shifts a YYYY-MM month by delta months. */
export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
