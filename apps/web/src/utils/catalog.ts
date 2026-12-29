import type { SweetArtName } from '../components/SweetArt';
import type { QuickUnit } from './quickCalc';

/**
 * Common confectionery ingredients with the package size usually found in Brazil.
 * Only sizes are suggested: prices always come from the user.
 */
export interface CatalogItem {
  name: string;
  aliases?: string[];
  packageQty: number;
  packageUnit: QuickUnit;
  /** How people call the package: "lata", "pacote"... */
  packLabel: string;
  category: string;
  type?: 'packaging';
  /** Approximate weight of one 240 ml cup, for items sold by weight */
  cupGrams?: number;
}

export const CATALOG: CatalogItem[] = [
  { name: 'Leite condensado', packageQty: 395, packageUnit: 'g', packLabel: 'lata', category: 'Laticínio', cupGrams: 300 },
  { name: 'Creme de leite', packageQty: 200, packageUnit: 'g', packLabel: 'caixinha', category: 'Laticínio', cupGrams: 240 },
  { name: 'Leite', aliases: ['leite integral'], packageQty: 1, packageUnit: 'L', packLabel: 'caixa', category: 'Laticínio' },
  { name: 'Leite em pó', aliases: ['leite ninho', 'ninho'], packageQty: 380, packageUnit: 'g', packLabel: 'lata', category: 'Laticínio', cupGrams: 120 },
  { name: 'Leite de coco', packageQty: 200, packageUnit: 'ml', packLabel: 'garrafinha', category: 'Outros' },
  { name: 'Manteiga', packageQty: 200, packageUnit: 'g', packLabel: 'tablete', category: 'Laticínio', cupGrams: 200 },
  { name: 'Margarina', packageQty: 500, packageUnit: 'g', packLabel: 'pote', category: 'Laticínio', cupGrams: 200 },
  { name: 'Cream cheese', packageQty: 150, packageUnit: 'g', packLabel: 'pote', category: 'Laticínio', cupGrams: 240 },
  { name: 'Doce de leite', packageQty: 400, packageUnit: 'g', packLabel: 'pote', category: 'Laticínio', cupGrams: 300 },
  { name: 'Chantilly', aliases: ['chantily'], packageQty: 1, packageUnit: 'L', packLabel: 'caixa', category: 'Laticínio' },
  { name: 'Chocolate em pó', aliases: ['chocolate 50', 'achocolatado'], packageQty: 200, packageUnit: 'g', packLabel: 'pacote', category: 'Chocolate', cupGrams: 90 },
  { name: 'Cacau em pó', aliases: ['cacau'], packageQty: 200, packageUnit: 'g', packLabel: 'pacote', category: 'Chocolate', cupGrams: 90 },
  { name: 'Chocolate meio amargo', aliases: ['chocolate nobre', 'chocolate em barra'], packageQty: 1, packageUnit: 'kg', packLabel: 'barra', category: 'Chocolate' },
  { name: 'Chocolate ao leite', packageQty: 1, packageUnit: 'kg', packLabel: 'barra', category: 'Chocolate' },
  { name: 'Chocolate branco', packageQty: 1, packageUnit: 'kg', packLabel: 'barra', category: 'Chocolate' },
  { name: 'Granulado', aliases: ['chocolate granulado', 'confeito'], packageQty: 500, packageUnit: 'g', packLabel: 'pacote', category: 'Chocolate', cupGrams: 160 },
  { name: 'Creme de avelã', aliases: ['nutella'], packageQty: 350, packageUnit: 'g', packLabel: 'pote', category: 'Chocolate', cupGrams: 300 },
  { name: 'Açúcar', aliases: ['acucar refinado', 'acucar cristal'], packageQty: 1, packageUnit: 'kg', packLabel: 'pacote', category: 'Açúcar', cupGrams: 180 },
  { name: 'Açúcar de confeiteiro', packageQty: 500, packageUnit: 'g', packLabel: 'pacote', category: 'Açúcar', cupGrams: 120 },
  { name: 'Açúcar mascavo', packageQty: 1, packageUnit: 'kg', packLabel: 'pacote', category: 'Açúcar', cupGrams: 150 },
  { name: 'Farinha de trigo', aliases: ['farinha'], packageQty: 1, packageUnit: 'kg', packLabel: 'pacote', category: 'Farinha', cupGrams: 120 },
  { name: 'Amido de milho', aliases: ['maizena'], packageQty: 200, packageUnit: 'g', packLabel: 'caixa', category: 'Farinha', cupGrams: 120 },
  { name: 'Fermento em pó', aliases: ['fermento'], packageQty: 100, packageUnit: 'g', packLabel: 'potinho', category: 'Outros', cupGrams: 190 },
  { name: 'Ovos', aliases: ['ovo'], packageQty: 12, packageUnit: 'un', packLabel: 'dúzia', category: 'Ovos' },
  { name: 'Óleo', aliases: ['oleo de soja'], packageQty: 900, packageUnit: 'ml', packLabel: 'garrafa', category: 'Outros' },
  { name: 'Coco ralado', packageQty: 100, packageUnit: 'g', packLabel: 'pacote', category: 'Outros', cupGrams: 80 },
  { name: 'Amendoim', packageQty: 500, packageUnit: 'g', packLabel: 'pacote', category: 'Outros', cupGrams: 140 },
  { name: 'Biscoito maisena', aliases: ['bolacha maizena'], packageQty: 170, packageUnit: 'g', packLabel: 'pacote', category: 'Outros' },
  { name: 'Morango', aliases: ['morangos'], packageQty: 250, packageUnit: 'g', packLabel: 'bandeja', category: 'Frutas' },
  { name: 'Limão', packageQty: 1, packageUnit: 'kg', packLabel: 'pacote', category: 'Frutas' },
  { name: 'Essência de baunilha', aliases: ['baunilha'], packageQty: 30, packageUnit: 'ml', packLabel: 'frasco', category: 'Outros' },
  { name: 'Forminhas', aliases: ['forminha', 'forminhas de papel'], packageQty: 100, packageUnit: 'un', packLabel: 'pacote', category: 'Embalagem', type: 'packaging' },
  { name: 'Potes com tampa', aliases: ['pote', 'potes', 'potinho'], packageQty: 50, packageUnit: 'un', packLabel: 'pacote', category: 'Embalagem', type: 'packaging' },
  { name: 'Saquinhos', aliases: ['saquinho', 'saco celofane'], packageQty: 100, packageUnit: 'un', packLabel: 'pacote', category: 'Embalagem', type: 'packaging' },
  { name: 'Caixa para bolo', aliases: ['caixa de bolo'], packageQty: 1, packageUnit: 'un', packLabel: 'unidade', category: 'Embalagem', type: 'packaging' },
  { name: 'Caixa para doces', aliases: ['caixinha', 'caixa'], packageQty: 10, packageUnit: 'un', packLabel: 'pacote', category: 'Embalagem', type: 'packaging' },
];

export function normalizeName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

const catalogKeys = CATALOG.flatMap((item) =>
  [item.name, ...(item.aliases ?? [])].map((k) => ({ key: normalizeName(k), item }))
).sort((a, b) => b.key.length - a.key.length);

/** Catalog item for a typed name; accepts brands after it ("Leite condensado Moça"). */
export function findInCatalog(name: string): CatalogItem | undefined {
  const n = normalizeName(name);
  return catalogKeys.find(({ key }) => n === key || n.startsWith(`${key} `))?.item;
}

export function searchCatalog(query: string): CatalogItem[] {
  const q = normalizeName(query);
  if (!q) return [];
  return CATALOG.filter((item) =>
    [item.name, ...(item.aliases ?? [])].some((k) =>
      normalizeName(k)
        .split(' ')
        .some((_, i, words) => words.slice(i).join(' ').startsWith(q))
    )
  );
}

export interface SweetTemplate {
  id: string;
  art: SweetArtName;
  name: string;
  yieldUnits: number;
  /** Catalog name and quantity in g, ml or un */
  items: Array<[name: string, qty: number, unit: 'g' | 'ml' | 'un']>;
}

/** Starting points: the user adjusts quantities to their own recipe. */
export const TEMPLATES: SweetTemplate[] = [
  {
    id: 'brigadeiro',
    art: 'brigadeiro',
    name: 'Brigadeiro',
    yieldUnits: 25,
    items: [
      ['Leite condensado', 395, 'g'],
      ['Chocolate em pó', 30, 'g'],
      ['Manteiga', 15, 'g'],
      ['Granulado', 100, 'g'],
      ['Forminhas', 25, 'un'],
    ],
  },
  {
    id: 'bolo-de-pote',
    art: 'pote',
    name: 'Bolo de pote',
    yieldUnits: 10,
    items: [
      ['Farinha de trigo', 240, 'g'],
      ['Açúcar', 180, 'g'],
      ['Chocolate em pó', 50, 'g'],
      ['Ovos', 3, 'un'],
      ['Leite', 240, 'ml'],
      ['Óleo', 120, 'ml'],
      ['Fermento em pó', 12, 'g'],
      ['Leite condensado', 395, 'g'],
      ['Creme de leite', 200, 'g'],
      ['Potes com tampa', 10, 'un'],
    ],
  },
  {
    id: 'brownie',
    art: 'brownie',
    name: 'Brownie',
    yieldUnits: 12,
    items: [
      ['Chocolate meio amargo', 200, 'g'],
      ['Manteiga', 150, 'g'],
      ['Açúcar', 200, 'g'],
      ['Ovos', 3, 'un'],
      ['Farinha de trigo', 100, 'g'],
      ['Saquinhos', 12, 'un'],
    ],
  },
  {
    id: 'bolo-de-festa',
    art: 'bolo',
    name: 'Bolo de festa',
    yieldUnits: 1,
    items: [
      ['Farinha de trigo', 360, 'g'],
      ['Açúcar', 360, 'g'],
      ['Ovos', 6, 'un'],
      ['Leite', 240, 'ml'],
      ['Óleo', 120, 'ml'],
      ['Fermento em pó', 15, 'g'],
      ['Leite condensado', 790, 'g'],
      ['Creme de leite', 400, 'g'],
      ['Chantilly', 500, 'ml'],
      ['Caixa para bolo', 1, 'un'],
    ],
  },
];
