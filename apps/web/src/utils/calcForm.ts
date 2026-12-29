import type { IngredientDTO, ProductDTO, RecipeDTO } from '../services/api';
import { CATALOG, findInCatalog, normalizeName, type SweetTemplate } from './catalog';
import { centsToInputValue, numberToInput, parseDecimalBR, parseReaisInput } from './format';
import {
  compatibleUnits,
  itemCost,
  measuresFor,
  toRealQuantity,
  type QuickItem,
  type QuickUnit,
  type UsedMeasure,
} from './quickCalc';

const STORAGE_KEY = 'doce-certo:calculo:v2';
const OLD_STORAGE_KEY = 'doce-certo:calculo-rapido';

export interface RowState {
  id: string;
  /** Saved ingredient this row came from */
  ingredientId: string | null;
  name: string;
  paid: string;
  packageQty: string;
  packageUnit: QuickUnit;
  usedQty: string;
  usedMeasure: UsedMeasure;
  /** Shows price fields for a saved ingredient */
  editingPrice: boolean;
}

export interface CalcForm {
  started: boolean;
  name: string;
  rows: RowState[];
  yieldUnits: string;
  /** null = not answered yet */
  hours: number | null;
  /** Small expenses in %; null = use the default */
  misc: number | null;
  percent: string;
  fee: string;
  /** Price typed or rounded by the user; empty = suggested price */
  customPrice: string;
  productId: string | null;
  recipeId: string | null;
  /** Has changes that were not saved as a product */
  dirty: boolean;
}

export const newRow = (patch: Partial<RowState> = {}): RowState => ({
  id: crypto.randomUUID(),
  ingredientId: null,
  name: '',
  paid: '',
  packageQty: '',
  packageUnit: 'g',
  usedQty: '',
  usedMeasure: 'g',
  editingPrice: false,
  ...patch,
});

export const emptyForm = (): CalcForm => ({
  started: false,
  name: '',
  rows: [newRow()],
  yieldUnits: '',
  hours: null,
  misc: null,
  percent: '100',
  fee: '',
  customPrice: '',
  productId: null,
  recipeId: null,
  dirty: false,
});

export const positive = (raw: string) => {
  const n = parseDecimalBR(raw);
  return Number.isFinite(n) && n > 0 ? n : 0;
};

const smallUnit = (unit: QuickUnit): QuickUnit => (unit === 'kg' ? 'g' : unit === 'L' ? 'ml' : unit);

export function savedPatch(item: IngredientDTO): Partial<RowState> {
  return {
    ingredientId: item.id,
    name: item.name,
    paid: centsToInputValue(item.purchase_price_cents),
    packageQty: numberToInput(item.purchase_quantity),
    packageUnit: item.purchase_unit,
    usedMeasure: smallUnit(item.purchase_unit),
    editingPrice: false,
  };
}

export function packagePatch(item: { packageQty: number; packageUnit: QuickUnit }): Partial<RowState> {
  return {
    packageQty: numberToInput(item.packageQty),
    packageUnit: item.packageUnit,
    usedMeasure: smallUnit(item.packageUnit),
  };
}

/** Saved ingredient a row refers to: the linked one, or one with the same name and kind of unit. */
export function matchSaved(row: RowState, saved: IngredientDTO[]): IngredientDTO | undefined {
  const fits = (i: IngredientDTO) => compatibleUnits(row.packageUnit).includes(i.reference_unit);
  const linked = saved.find((i) => i.id === row.ingredientId && fits(i));
  if (linked) return linked;
  const n = normalizeName(row.name);
  return n ? saved.find((i) => normalizeName(i.name) === n && fits(i)) : undefined;
}

export function packLabelFor(row: RowState): string {
  const c = findInCatalog(row.name);
  return c && c.packageQty === positive(row.packageQty) && c.packageUnit === row.packageUnit
    ? c.packLabel
    : 'embalagem';
}

export function rowToItem(row: RowState, saved: IngredientDTO[]): QuickItem {
  const packageQty = positive(row.packageQty);
  const used = toRealQuantity(
    positive(row.usedQty),
    row.usedMeasure,
    packageQty,
    row.packageUnit,
    findInCatalog(row.name)?.cupGrams
  );
  return {
    id: row.id,
    name: row.name,
    paidCents: parseReaisInput(row.paid),
    packageQty,
    packageUnit: row.packageUnit,
    usedQty: used.qty,
    usedUnit: used.unit,
    lossPct: matchSaved(row, saved)?.loss_percentage ?? 0,
  };
}

export const rowIsBlank = (r: RowState) => !r.name.trim() && !r.paid.trim() && !r.usedQty.trim();

/** Rows the user started but that still do not count in the price. */
export function incompleteRows(rows: RowState[], saved: IngredientDTO[]): RowState[] {
  return rows.filter((r) => !rowIsBlank(r) && itemCost(rowToItem(r, saved)) <= 0);
}

/** Applies a change and keeps the measure valid for the package unit. */
export function patchRow(row: RowState, patch: Partial<RowState>): RowState {
  const next = { ...row, ...patch };
  if (!measuresFor(next.packageUnit, findInCatalog(next.name)?.cupGrams).includes(next.usedMeasure)) {
    next.usedMeasure = smallUnit(next.packageUnit);
  }
  return next;
}

export function formFromTemplate(t: SweetTemplate, saved: IngredientDTO[]): CalcForm {
  return {
    ...emptyForm(),
    started: true,
    dirty: true,
    name: t.name,
    yieldUnits: String(t.yieldUnits),
    rows: t.items.map(([name, qty, unit]) => {
      const catalogItem = CATALOG.find((i) => i.name === name)!;
      const base = newRow({ name, ...packagePatch(catalogItem) });
      const own = matchSaved(base, saved);
      return { ...base, ...(own ? savedPatch(own) : {}), usedQty: numberToInput(qty), usedMeasure: unit };
    }),
  };
}

export function formFromProduct(
  product: ProductDTO,
  recipe: RecipeDTO,
  saved: IngredientDTO[]
): CalcForm {
  const price = product.sale_price_cents;
  return {
    ...emptyForm(),
    started: true,
    name: product.name,
    yieldUnits: String(recipe.yield_amount),
    hours: recipe.labor_hours,
    misc: Number((recipe.misc_percentage * 100).toFixed(2)),
    percent: numberToInput(Number(((product.markup_percentage ?? 1) * 100).toFixed(2))),
    customPrice:
      price !== null && price !== product.pricing_summary.suggested_price_cents
        ? centsToInputValue(price)
        : '',
    productId: product.id,
    recipeId: recipe.id,
    rows: recipe.ingredients.map((line) => {
      const item = saved.find((i) => i.id === line.ingredient_id);
      if (!item) {
        // Ingredient deleted after the recipe was made: ask for its price again
        return newRow({
          name: line.ingredient_name ?? '',
          packageUnit: line.unit as QuickUnit,
          usedQty: numberToInput(line.quantity),
          usedMeasure: line.unit as QuickUnit,
        });
      }
      return newRow({
        ...savedPatch(item),
        usedQty: numberToInput(line.quantity),
        usedMeasure: line.unit as QuickUnit,
      });
    }),
  };
}

export function loadForm(): CalcForm {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return { ...emptyForm(), ...(JSON.parse(raw) as CalcForm) };

    // Keeps a calculation started in the previous version of this screen
    const old = JSON.parse(localStorage.getItem(OLD_STORAGE_KEY) ?? 'null') as {
      rows?: Array<Partial<RowState> & { usedUnit?: QuickUnit }>;
      yieldUnits?: string;
      percent?: string;
      fee?: string;
    } | null;
    localStorage.removeItem(OLD_STORAGE_KEY);
    const rows = (old?.rows ?? [])
      .map(({ usedUnit, ...r }) => newRow({ ...r, usedMeasure: usedUnit ?? 'g' }))
      .filter((r) => !rowIsBlank(r));
    if (old && rows.length > 0) {
      return {
        ...emptyForm(),
        started: true,
        dirty: true,
        rows,
        yieldUnits: old.yieldUnits ?? '',
        percent: old.percent ?? '100',
        fee: old.fee ?? '',
      };
    }
  } catch {
    /* unreadable draft: start clean */
  }
  return emptyForm();
}

export function storeForm(form: CalcForm) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(form));
}

/** Drafts belong to one account: drop them on logout. */
export function clearStoredForm() {
  localStorage.removeItem(STORAGE_KEY);
  localStorage.removeItem(OLD_STORAGE_KEY);
}
