import {
  DEMO_FLUJO_CAJA,
  DEMO_SHEET_PAYLOAD,
  DEMO_TEAM,
  DEMO_VENTAS_VS_META,
  DEMO_WORKSHOP_ORDERS,
} from '../data/demoData';
import {
  CashFlowPoint,
  CategorySlice,
  DashboardMetrics,
  DateRangeKey,
  FacturaRow,
  GastoExternoRow,
  GastoRow,
  MonthlySalesPoint,
  SheetPayload,
  StockRow,
  TeamMemberRow,
  VentaRow,
} from '../types/sheets';
import { formatCurrency } from './format';

export type SheetKey =
  | 'stock'
  | 'ventas_1'
  | 'ventas_facturas'
  | 'gastos'
  | 'gastos_externos';

export type SheetTabMapping = Record<SheetKey, string>;

export interface ColumnOverrides {
  stock?: {
    SKU?: string;
    Producto?: string;
    Categoria?: string;
    Stock_Actual?: string;
    Stock_Minimo?: string;
    Costo_Unitario?: string;
    Precio_Venta?: string;
    Estado?: string;
  };
  ventas_1?: {
    Fecha?: string;
    ID_Venta?: string;
    Producto_SKU?: string;
    Cantidad?: string;
    Precio_Unitario?: string;
    Costo?: string;
    Utilidad?: string;
    Total?: string;
    Vendedor?: string;
    Canal?: string;
    Categoria?: string;
  };
  ventas_facturas?: {
    Fecha?: string;
    Nro_Factura?: string;
    ID_Venta?: string;
    Cliente?: string;
    Identificacion?: string;
    Subtotal?: string;
    Impuestos?: string;
    Total_Facturado?: string;
    Estado_Pago?: string;
  };
  gastos?: {
    Fecha?: string;
    Tipo_Gasto?: string;
    Categoria_Gasto?: string;
    Descripcion?: string;
    Monto?: string;
    Responsable?: string;
  };
  gastos_externos?: {
    Fecha?: string;
    Tipo_Gasto?: string;
    Proveedor?: string;
    Categoria?: string;
    Descripcion?: string;
    Monto?: string;
    Forma_Pago?: string;
    Comprobante?: string;
    Sucursal?: string;
    Mes?: string;
    Anio?: string;
    Estado?: string;
  };
}

export interface SalesReconciliationRow {
  sheetRow: number;
  id: string;
  producto: string;
  qty: number;
  unitPrice: number;
  rawTotal: number;
  computedTotal: number;
  diff: number;
  reason: string;
}

export interface SalesReconciliation {
  sumPrecioUnitario: number;
  sumTotal: number;
  diffAmount: number;
  diffCount: number;
  diffRows: SalesReconciliationRow[];
}

export interface SheetDiagnostic {
  key: SheetKey;
  tabName: string;
  headerRowIndex: number;
  headers: string[];
  totalRows: number;
  sampleRows: Record<string, unknown>[];
  matchedFields: Record<string, string>;
  reconciliation?: SalesReconciliation;
  warning?: string;
}

export interface TabAnalysisItem {
  tabName: string;
  headerRowIndex: number;
  headers: string[];
  totalRows: number;
  sampleRow: Record<string, unknown> | null;
  suggestedKey: SheetKey | null;
}

export const DEFAULT_TAB_CANDIDATES: Record<SheetKey, string[]> = {
  stock: ['stock', 'inventario', 'productos', 'existencias', 'almacen', 'bodega', 'catalogo'],
  ventas_1: [
    'ventas',
    'venta',
    'ventas_1',
    'ventas 1',
    'ventas1',
    'registro de ventas',
    'registro_ventas',
    'detalle ventas',
    'ventas generales',
    'sales',
  ],
  ventas_facturas: [
    'ventas_facturas',
    'ventas facturas',
    'facturas',
    'facturación',
    'facturacion',
    'comprobantes',
    'boletas',
    'invoices',
  ],
  gastos: [
    'gastos',
    'gastos_operativos',
    'gastos operativos',
    'gastos internos',
    'egresos',
    'costos fijos',
    'expenses',
  ],
  gastos_externos: [
    'gastos_externos',
    'gastos externos',
    'gasto externo',
    'gastos-externos',
    'gastosexternos',
    'gastos ext',
    'gastos_ext',
    'egresos externos',
    'egresos_externos',
    'otros gastos',
    'otros_gastos',
    'gastos operativos externos',
    'gastos administrativos',
    'proveedores',
    'tercerizados',
    'externos',
    'fletes',
  ],
};

export const EMPTY_TAB_MAPPING: SheetTabMapping = {
  stock: '',
  ventas_1: '',
  ventas_facturas: '',
  gastos: '',
  gastos_externos: '',
};

export class UnauthorizedSheetError extends Error {
  constructor(message = 'Tu sesión de Google expiró o no tiene permiso para leer esta hoja.') {
    super(message);
    this.name = 'UnauthorizedSheetError';
  }
}

export interface SpreadsheetMeta {
  spreadsheetId: string;
  title: string;
  tabNames: string[];
}

export interface SpreadsheetFetchResult {
  payload: SheetPayload;
  metadata: SpreadsheetMeta;
  mapping: SheetTabMapping;
  missingTabs: SheetKey[];
  diagnostics: SheetDiagnostic[];
  allTabsAnalysis: TabAnalysisItem[];
}

const RANGE_MULTIPLIER: Record<DateRangeKey, number> = {
  '7d': 0.26,
  '30d': 1,
  '90d': 2.85,
  '1y': 10.6,
};

const MONTH_LABELS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

const CATEGORY_COLORS: Record<string, string> = {
  Laptops: '#18C4E0',
  'PCs Ensambladas': '#2B9BE8',
  Componentes: '#4F6BED',
  'Servicios Técnicos': '#7C5CFA',
  Servicios: '#7C5CFA',
  Accesorios: '#10B981',
};

const HEADER_KEYWORDS = [
  'sku',
  'producto',
  'categoria',
  'stock',
  'minimo',
  'costo',
  'precio',
  'estado',
  'fecha',
  'venta',
  'cantidad',
  'total',
  'monto',
  'importe',
  'vendedor',
  'canal',
  'factura',
  'cliente',
  'nit',
  'rut',
  'ruc',
  'subtotal',
  'impuesto',
  'iva',
  'igv',
  'pago',
  'gasto',
  'tipodegasto',
  'tipogasto',
  'descripcion',
  'detalle',
  'responsable',
  'proveedor',
  'beneficiario',
  'montobs',
  'formapago',
  'comprobante',
  'sucursal',
  'valor',
];

export function extractSpreadsheetId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const urlMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (urlMatch?.[1]) return urlMatch[1];
  if (/^[a-zA-Z0-9-_]{20,}$/.test(trimmed)) return trimmed;
  return null;
}

function normalizeToken(val: string): string {
  return val
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

/**
 * Classifies a tab purely by inspecting its actual column headers (content-based analysis).
 */
function classifyTabByHeaders(headers: string[], tabName: string): SheetKey | null {
  const normHeaders = headers.map(normalizeToken);
  const normName = normalizeToken(tabName);
  const has = (tokens: string[]) =>
    normHeaders.some((h) => tokens.some((t) => h.includes(t)));

  const scores: Record<SheetKey, number> = {
    stock: 0,
    ventas_1: 0,
    ventas_facturas: 0,
    gastos: 0,
    gastos_externos: 0,
  };

  // Name match bonus (strong priority so exact tab names always win)
  (Object.keys(DEFAULT_TAB_CANDIDATES) as SheetKey[]).forEach((key) => {
    const cands = DEFAULT_TAB_CANDIDATES[key];
    if (cands.some((c) => normalizeToken(c) === normName)) {
      scores[key] += 25;
    } else if (cands.some((c) => normName.includes(normalizeToken(c)) && normalizeToken(c).length >= 4)) {
      scores[key] += 10;
    }
  });

  const looksLikeInventory = has(['stockactual', 'stockminimo', 'existencia', 'sku', 'costounitario', 'precioventa']);
  const nameLooksLikeStock = ['stock', 'inventario', 'existencia', 'almacen', 'bodega'].some((w) =>
    normName.includes(w)
  );
  const looksLikeExternalExpense = has(['beneficiarioproveedor', 'beneficiario', 'montobs', 'formapago']);

  // Header fingerprint scoring
  if (has(['stockactual', 'stockminimo', 'existencia', 'stock'])) scores.stock += 20;
  if (has(['sku', 'costounitario', 'precioventa', 'pvp'])) scores.stock += 12;

  if (has(['nrofactura', 'factura', 'totalfacturado', 'estadopago'])) scores.ventas_facturas += 14;
  if (has(['nit', 'rut', 'ruc', 'identificacion', 'impuesto', 'iva', 'igv'])) scores.ventas_facturas += 8;

  if (!looksLikeInventory && !nameLooksLikeStock) {
    if (has(['beneficiarioproveedor', 'beneficiario'])) scores.gastos_externos += 20;
    if (has(['proveedor', 'terceriz', 'importacion', 'flete'])) scores.gastos_externos += 14;
    if (has(['comprobante', 'formapago', 'montobs', 'sucursal'])) scores.gastos_externos += 8;
  }

  if (has(['categoriagasto', 'nomina', 'alquiler', 'responsable'])) scores.gastos += 10;
  if (has(['gasto', 'egreso', 'monto']) && !has(['proveedor', 'beneficiario', 'vendedor', 'factura']) && !looksLikeInventory && !looksLikeExternalExpense) {
    scores.gastos += 7;
  }

  if (has(['vendedor', 'idventa', 'canal'])) scores.ventas_1 += 12;
  if (
    has(['cantidad', 'total', 'precio', 'importe', 'venta']) &&
    !has(['factura', 'stockactual', 'proveedor', 'beneficiario']) &&
    !looksLikeInventory &&
    !looksLikeExternalExpense
  ) {
    scores.ventas_1 += 5;
  }

  let bestKey: SheetKey | null = null;
  let bestScore = 4; // minimum threshold to avoid wild guesses
  (Object.keys(scores) as SheetKey[]).forEach((k) => {
    if (scores[k] > bestScore) {
      bestScore = scores[k];
      bestKey = k;
    }
  });

  return bestKey;
}

export function autoMapSpreadsheetTabs(
  tabNames: string[],
  existingMapping?: Partial<SheetTabMapping>,
  analyzedHeaders?: Record<string, string[]>,
  strictManual = false
): SheetTabMapping {
  const result: SheetTabMapping = { ...EMPTY_TAB_MAPPING };
  const tabByNorm = new Map<string, string>();
  tabNames.forEach((t) => tabByNorm.set(normalizeToken(t), t));
  const usedTabs = new Set<string>();

  const orderedKeys: SheetKey[] = [
    'stock',
    'ventas_1',
    'ventas_facturas',
    'gastos_externos',
    'gastos',
  ];

  const resolveRealTabName = (candidate: string): string | undefined => {
    const trimmed = candidate.trim();
    if (!trimmed) return undefined;
    if (tabNames.includes(trimmed)) return trimmed;
    return tabByNorm.get(normalizeToken(trimmed));
  };

  // When the user explicitly clicks "Aplicar mapeo y recargar", honor their selections verbatim
  // (matching exact first, then trimmed case/accent/underscore-insensitive).
  if (strictManual && existingMapping) {
    orderedKeys.forEach((key) => {
      const manual = existingMapping[key]?.trim();
      if (!manual) return;
      const realTab = resolveRealTabName(manual);
      if (realTab) {
        result[key] = realTab;
        usedTabs.add(realTab);
      }
    });
    return result;
  }

  // Pass 1: exact tab name matches FIRST so e.g. "stock" NEVER gets stolen by gastos_externos
  orderedKeys.forEach((key) => {
    const exactMatch = DEFAULT_TAB_CANDIDATES[key]
      .map((c) => tabByNorm.get(normalizeToken(c)))
      .find((found) => Boolean(found) && !usedTabs.has(found!));

    if (exactMatch) {
      result[key] = exactMatch;
      usedTabs.add(exactMatch);
    }
  });

  // Pass 2: respect valid user manual overrides for remaining unassigned slots,
  // only rejecting stale overrides that point gastos/gastos_externos at a stock/inventory tab
  orderedKeys.forEach((key) => {
    if (result[key]) return;
    const manual = existingMapping?.[key];
    if (!manual) return;
    const realManual = resolveRealTabName(manual);
    if (!realManual || usedTabs.has(realManual)) return;
    const normManual = normalizeToken(realManual);

    const exactBelongsToOtherKey = orderedKeys.some(
      (otherKey) =>
        otherKey !== key &&
        DEFAULT_TAB_CANDIDATES[otherKey].some((c) => normalizeToken(c) === normManual)
    );
    const manualIsStockForExpenses =
      (key === 'gastos_externos' || key === 'gastos') &&
      ['stock', 'inventario', 'existencia', 'almacen', 'bodega'].some((w) => normManual.includes(w));

    if (!exactBelongsToOtherKey && !manualIsStockForExpenses) {
      result[key] = realManual;
      usedTabs.add(realManual);
    }
  });

  // Pass 3: content-based classification using actual column headers inside each tab
  // Process gastos_externos right after stock so Beneficiario/Proveedor + Monto_Bs locks cleanly
  if (analyzedHeaders) {
    tabNames.forEach((tab) => {
      if (usedTabs.has(tab)) return;
      const headers = analyzedHeaders[tab] ?? [];
      if (!headers.length) return;
      const suggested = classifyTabByHeaders(headers, tab);
      if (suggested && !result[suggested]) {
        result[suggested] = tab;
        usedTabs.add(tab);
      }
    });
  }

  // Pass 4: soft name contains match (skip inventory tabs when matching expenses)
  orderedKeys.forEach((key) => {
    if (result[key]) return;
    const candidates = DEFAULT_TAB_CANDIDATES[key];
    const softMatch = tabNames.find((tab) => {
      if (usedTabs.has(tab)) return false;
      const nt = normalizeToken(tab);
      if (
        (key === 'gastos_externos' || key === 'gastos') &&
        ['stock', 'inventario', 'existencia', 'almacen', 'bodega'].some((w) => nt.includes(w))
      ) {
        return false;
      }
      return candidates.some((c) => {
        const nc = normalizeToken(c);
        return nc.length >= 4 && nt.includes(nc);
      });
    });
    if (softMatch) {
      result[key] = softMatch;
      usedTabs.add(softMatch);
    }
  });

  return result;
}

function detectHeaderRowIndex(values: unknown[][]): number {
  let bestIdx = 0;
  let bestScore = -1;
  const maxScan = Math.min(values.length, 10);

  for (let i = 0; i < maxScan; i++) {
    const row = values[i] ?? [];
    const nonEmptyCells = row
      .map((c) => String(c ?? '').trim())
      .filter((s) => s.length > 0);
    if (nonEmptyCells.length === 0) continue;

    const keywordHits = nonEmptyCells.reduce((hits, cell) => {
      const nt = normalizeToken(cell);
      return hits + (HEADER_KEYWORDS.some((kw) => nt.includes(kw)) ? 1 : 0);
    }, 0);

    const textCells = nonEmptyCells.filter((s) => Number.isNaN(Number(s.replace(/[$,.\s]/g, '')))).length;
    const score = keywordHits * 10 + textCells * 2 + nonEmptyCells.length * 0.5;

    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }
  return bestIdx;
}

function matrixToTable(values: unknown[][] | undefined): {
  headerRowIndex: number;
  headers: string[];
  rows: Record<string, unknown>[];
} {
  if (!values || values.length === 0) {
    return { headerRowIndex: 1, headers: [], rows: [] };
  }

  const hIdx = detectHeaderRowIndex(values);
  const rawHeaders = values[hIdx] ?? [];

  const seen = new Map<string, number>();
  const headers: string[] = rawHeaders.map((h, idx) => {
    const base = String(h ?? '').trim() || `Col_${idx + 1}`;
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    return count === 0 ? base : `${base}_${count + 1}`;
  });

  const dataSlice = values.slice(hIdx + 1).filter((row) =>
    row.some((cell) => cell !== '' && cell !== null && cell !== undefined)
  );

  const usedHeaders = headers.filter((header, colIdx) => {
    if (!header.startsWith('Col_')) return true;
    return dataSlice.some((r) => r[colIdx] !== '' && r[colIdx] !== null && r[colIdx] !== undefined);
  });

  const rows = dataSlice.map((row) => {
    const obj: Record<string, unknown> = {};
    headers.forEach((header, colIdx) => {
      if (!usedHeaders.includes(header)) return;
      obj[header] = row[colIdx] ?? '';
    });
    return obj;
  });

  return {
    headerRowIndex: hIdx + 1,
    headers: usedHeaders,
    rows,
  };
}

export function parseCsvText(csv: string): {
  headerRowIndex: number;
  headers: string[];
  rows: Record<string, unknown>[];
} {
  const cleanCsv = csv.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < cleanCsv.length; i++) {
    const ch = cleanCsv[i];
    const next = cleanCsv[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
      i++;
    } else if (ch === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }

  return matrixToTable(rows);
}

export function parseNum(value: unknown): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (typeof value !== 'string') return 0;

  const trimmed = value.trim();
  if (!trimmed) return 0;
  const isNegParen = /^\(.*\)$/.test(trimmed);
  const withoutCurrency = trimmed
    .replace(/\b(bs\.?|bob|usd|us\$|\$b\.?|s\/\.?|ars|clp|cop|mxn|pen|eur)\b/gi, '')
    .replace(/[$€£¥]/g, '');
  let cleaned = withoutCurrency.replace(/[^0-9.,-]/g, '');
  if (!cleaned) return 0;

  const hasComma = cleaned.includes(',');
  const hasDot = cleaned.includes('.');

  if (hasComma && hasDot) {
    const lastComma = cleaned.lastIndexOf(',');
    const lastDot = cleaned.lastIndexOf('.');
    if (lastComma > lastDot) {
      cleaned = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      cleaned = cleaned.replace(/,/g, '');
    }
  } else if (hasComma && !hasDot) {
    const parts = cleaned.split(',');
    if (parts.length === 2 && parts[1].length <= 2) {
      cleaned = `${parts[0]}.${parts[1]}`;
    } else {
      cleaned = cleaned.replace(/,/g, '');
    }
  } else if (hasDot && !hasComma) {
    const parts = cleaned.split('.');
    if (
      parts.length > 2 ||
      (parts.length === 2 && parts[1].length === 3 && parts[0].length <= 3 && !cleaned.startsWith('0.'))
    ) {
      cleaned = cleaned.replace(/\./g, '');
    }
  }

  const parsed = Number(cleaned);
  if (!Number.isFinite(parsed)) return 0;
  return isNegParen ? -Math.abs(parsed) : parsed;
}

function normalizeDateString(raw: unknown): string {
  if (typeof raw === 'number' && raw > 20000 && raw < 80000) {
    const utcMs = Date.UTC(1899, 11, 30) + raw * 86400000;
    return new Date(utcMs).toISOString().slice(0, 10);
  }
  const str = String(raw ?? '').trim();
  if (!str) return '';

  const isoMatch = str.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    const [, y, m, d] = isoMatch;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }

  const latamMatch = str.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})/);
  if (latamMatch) {
    const [, p1, p2, yr] = latamMatch;
    const fullYear = yr.length === 2 ? `20${yr}` : yr;
    const n1 = parseInt(p1, 10);
    const n2 = parseInt(p2, 10);
    const month = n2 > 12 ? n1 : n2;
    const day = n2 > 12 ? n2 : n1;
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${fullYear}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }

  const parsed = new Date(str);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return str;
}

function resolveHeader(
  headers: string[],
  candidates: string[],
  override?: string,
  excludeTokens: string[] = []
): string {
  if (override && headers.includes(override)) return override;
  const normHeaders = headers.map((h) => ({ raw: h, norm: normalizeToken(h) }));

  for (const cand of candidates) {
    const nc = normalizeToken(cand);
    const exact = normHeaders.find((h) => h.norm === nc);
    if (exact) return exact.raw;
  }

  for (const cand of candidates) {
    const nc = normalizeToken(cand);
    if (nc.length < 3) continue;
    const found = normHeaders.find(
      (h) =>
        h.norm.includes(nc) &&
        !excludeTokens.some((ex) => h.norm.includes(normalizeToken(ex)))
    );
    if (found) return found.raw;
  }

  return '';
}

function normalizeCategory(raw: string): string {
  const lower = raw.toLowerCase();
  if (lower.includes('laptop') || lower.includes('portatil') || lower.includes('portátil') || lower.includes('macbook') || lower.includes('notebook')) {
    return 'Laptops';
  }
  if (lower.includes('pc') || lower.includes('ensambl') || lower.includes('workstation') || lower.includes('desktop') || lower.includes('computador')) {
    return 'PCs Ensambladas';
  }
  if (lower.includes('component') || lower.includes('gpu') || lower.includes('cpu') || lower.includes('ram') || lower.includes('ssd') || lower.includes('hardware') || lower.includes('repuest')) {
    return 'Componentes';
  }
  if (lower.includes('serv') || lower.includes('taller') || lower.includes('repar') || lower.includes('manten') || lower.includes('soporte')) {
    return 'Servicios Técnicos';
  }
  if (lower.includes('acces') || lower.includes('perifer')) {
    return 'Accesorios';
  }
  return raw || 'Otros';
}

export function normalizeSheetPayload(
  rawTables: Partial<Record<SheetKey, { headerRowIndex: number; headers: string[]; rows: Record<string, unknown>[] }>>,
  sheetName = 'Google Spreadsheet',
  mapping: SheetTabMapping = EMPTY_TAB_MAPPING,
  overrides: ColumnOverrides = {},
  useUnitPriceAsTotal = false
): { payload: SheetPayload; diagnostics: SheetDiagnostic[] } {
  const diagnostics: SheetDiagnostic[] = [];

  // STOCK
  const stockTable = rawTables.stock ?? { headerRowIndex: 1, headers: [], rows: [] };
  const sH = stockTable.headers;
  const sO = overrides.stock ?? {};
  const stockCols = {
    SKU: resolveHeader(sH, ['SKU', 'Codigo', 'Código', 'Cod', 'ID Producto', 'ID'], sO.SKU),
    Producto: resolveHeader(sH, ['Producto', 'Nombre Producto', 'Nombre', 'Articulo', 'Item', 'Descripcion'], sO.Producto),
    Categoria: resolveHeader(sH, ['Categoría', 'Categoria', 'Category', 'Rubro', 'Linea', 'Tipo'], sO.Categoria),
    Stock_Actual: resolveHeader(sH, ['Stock_Actual', 'Stock Actual', 'Existencia', 'Stock', 'Cantidad', 'Disponible', 'Unidades', 'Saldo'], sO.Stock_Actual, ['minimo', 'min']),
    Stock_Minimo: resolveHeader(sH, ['Stock_Minimo', 'Stock Minimo', 'Minimo', 'Stock Min', 'Min', 'Punto Reorden'], sO.Stock_Minimo),
    Costo_Unitario: resolveHeader(sH, ['Costo_Unitario', 'Costo Unitario', 'Costo', 'Precio Compra', 'Precio Costo', 'UnitCost'], sO.Costo_Unitario),
    Precio_Venta: resolveHeader(sH, ['Precio_Venta', 'Precio Venta', 'PVP', 'Precio', 'Valor Venta', 'Price'], sO.Precio_Venta, ['compra', 'costo']),
    Estado: resolveHeader(sH, ['Estado', 'Status', 'Condicion', 'Situacion'], sO.Estado),
  };
  diagnostics.push({
    key: 'stock',
    tabName: mapping.stock || 'stock',
    headerRowIndex: stockTable.headerRowIndex,
    headers: sH,
    totalRows: stockTable.rows.length,
    sampleRows: stockTable.rows.slice(0, 3),
    matchedFields: stockCols,
  });

  const stock: StockRow[] = stockTable.rows.map((r, i) => {
    const stockActual = parseNum(stockCols.Stock_Actual ? r[stockCols.Stock_Actual] : 0);
    const stockMinimo = parseNum(stockCols.Stock_Minimo ? r[stockCols.Stock_Minimo] : 0);
    const rawEstado = String(stockCols.Estado ? r[stockCols.Estado] ?? '' : '').trim();
    return {
      SKU: String((stockCols.SKU ? r[stockCols.SKU] : '') || `SKU-${i + 1}`),
      Producto: String((stockCols.Producto ? r[stockCols.Producto] : '') || 'Producto'),
      Categoria: String((stockCols.Categoria ? r[stockCols.Categoria] : '') || 'Componentes'),
      Stock_Actual: stockActual,
      Stock_Minimo: stockMinimo,
      Costo_Unitario: parseNum(stockCols.Costo_Unitario ? r[stockCols.Costo_Unitario] : 0),
      Precio_Venta: parseNum(stockCols.Precio_Venta ? r[stockCols.Precio_Venta] : 0),
      Estado: rawEstado || (stockActual <= stockMinimo ? 'Stock Bajo' : 'Óptimo'),
    };
  });

  // SINGLE UNIFIED VENTAS SHEET
  const vTbl = rawTables.ventas_1 ?? { headerRowIndex: 1, headers: [], rows: [] };
  const vH = vTbl.headers;
  const vO = overrides.ventas_1 ?? {};
  const vCols = {
    Fecha: resolveHeader(vH, ['Fecha', 'Date', 'Dia', 'Fecha Venta'], vO.Fecha),
    ID_Venta: resolveHeader(vH, ['ID_Venta', 'ID Venta', 'Nro Venta', 'Numero', 'Ticket', 'Orden', 'Comprobante', 'ID'], vO.ID_Venta),
    Producto_SKU: resolveHeader(vH, ['Producto/SKU', 'Producto_SKU', 'SKU', 'Producto', 'Servicio', 'Item', 'Descripcion', 'Detalle'], vO.Producto_SKU),
    Cantidad: resolveHeader(vH, ['Cantidad', 'Cant', 'Qty', 'Unidades', 'Q'], vO.Cantidad),
    Precio_Unitario: resolveHeader(
      vH,
      ['Precio_Unitario', 'Precio Unitario', 'Precio de Venta', 'Precio Venta', 'Valor Unitario', 'PVP', 'Precio'],
      vO.Precio_Unitario,
      ['total', 'compra', 'costo', 'utilidad', 'ganancia']
    ),
    Costo: resolveHeader(
      vH,
      ['Costo_Unitario', 'Costo Unitario', 'Costo Compra', 'Costo de Compra', 'Costo de Venta', 'Costo Venta', 'Precio Compra', 'Precio Costo', 'Costo', 'Cost', 'COGS'],
      vO.Costo,
      ['utilidad', 'ganancia', 'precio venta', 'precio de venta']
    ),
    Utilidad: resolveHeader(
      vH,
      ['Utilidad', 'Ganancia', 'Beneficio', 'Profit', 'Utilidad Neta', 'Utilidad Bruta', 'Margen', 'Diferencia'],
      vO.Utilidad,
      ['porcentaje', 'pct', '%']
    ),
    Total: resolveHeader(
      vH,
      ['Total', 'Total Venta', 'Monto Total', 'Importe Total', 'Total Neto', 'Monto', 'Importe', 'Valor Total', 'Valor', 'Venta', 'Ingresos', 'Ingreso', 'Subtotal'],
      vO.Total,
      ['unitario', 'costo', 'utilidad', 'ganancia']
    ),
    Vendedor: resolveHeader(vH, ['Vendedor', 'Asesor', 'Responsable', 'Tecnico', 'Técnico', 'Usuario', 'Empleado', 'Agente'], vO.Vendedor),
    Canal: resolveHeader(vH, ['Canal', 'Channel', 'Sucursal', 'Tienda', 'Origen', 'Medio'], vO.Canal),
    Categoria: resolveHeader(vH, ['Categoría', 'Categoria', 'Rubro', 'Tipo', 'Linea'], vO.Categoria),
  };
  diagnostics.push({
    key: 'ventas_1',
    tabName: mapping.ventas_1 || 'ventas',
    headerRowIndex: vTbl.headerRowIndex,
    headers: vH,
    totalRows: vTbl.rows.length,
    sampleRows: vTbl.rows.slice(0, 3),
    matchedFields: vCols,
  });

  let sumPrecioUnitario = 0;
  let sumTotal = 0;
  let diffCount = 0;
  const diffRows: SalesReconciliationRow[] = [];

  const ventas_1: VentaRow[] = vTbl.rows.map((r, i) => {
    const qtyRaw = vCols.Cantidad ? parseNum(r[vCols.Cantidad]) : 1;
    const qty = qtyRaw > 0 ? qtyRaw : 1;
    const unitPrice = vCols.Precio_Unitario ? parseNum(r[vCols.Precio_Unitario]) : 0;
    const rawCosto = vCols.Costo ? parseNum(r[vCols.Costo]) : 0;
    const rawUtilidad = vCols.Utilidad ? parseNum(r[vCols.Utilidad]) : 0;
    const rawTotal = vCols.Total ? parseNum(r[vCols.Total]) : 0;

    // Total revenue for the row
    const total = useUnitPriceAsTotal
      ? unitPrice > 0
        ? unitPrice
        : rawTotal
      : rawTotal > 0
        ? rawTotal
        : unitPrice > 0
          ? unitPrice * qty
          : 0;

    const idVal = String((vCols.ID_Venta ? r[vCols.ID_Venta] : '') || `VTA-${i + 1}`);
    const prodVal = String((vCols.Producto_SKU ? r[vCols.Producto_SKU] : '') || 'SKU');

    sumPrecioUnitario += unitPrice;
    sumTotal += total;
    const rowDiff = total - unitPrice;
    if (Math.abs(rowDiff) > 0.01) {
      diffCount += 1;
      if (diffRows.length < 15) {
        const reason =
          !useUnitPriceAsTotal && rawTotal <= 0 && unitPrice > 0 && qty > 1
            ? `Multiplicado por Cantidad (${qty})`
            : rawTotal > 0 && Math.abs(rawTotal - unitPrice) > 0.01
              ? `Columna "${vCols.Total}" distinta de Precio Unitario`
              : 'Diferencia de cálculo';
        diffRows.push({
          sheetRow: vTbl.headerRowIndex + 1 + i,
          id: idVal,
          producto: prodVal,
          qty,
          unitPrice,
          rawTotal,
          computedTotal: total,
          diff: rowDiff,
          reason,
        });
      }
    }

    // Smart detection: check if Costo & Utilidad are per-unit (Precio Unitario - Costo = Utilidad)
    // or already totalized for the row quantity
    const isPerUnitProfit =
      !useUnitPriceAsTotal &&
      qty > 1 &&
      unitPrice > 0 &&
      rawCosto > 0 &&
      rawUtilidad !== 0 &&
      Math.abs(unitPrice - rawCosto - rawUtilidad) <= 0.05;

    let costoTotal = 0;
    let utilidadTotal = 0;

    if (useUnitPriceAsTotal) {
      costoTotal = rawCosto;
      utilidadTotal =
        rawUtilidad !== 0
          ? rawUtilidad
          : rawCosto > 0
            ? total - rawCosto
            : 0;
    } else if (isPerUnitProfit) {
      costoTotal = rawCosto * qty;
      utilidadTotal = rawUtilidad * qty;
    } else if (rawUtilidad !== 0) {
      utilidadTotal = rawUtilidad;
      costoTotal = rawCosto > 0 ? rawCosto : Math.max(0, total - rawUtilidad);
    } else if (rawCosto > 0) {
      const looksUnitCost =
        qty > 1 &&
        unitPrice > 0 &&
        Math.abs(total - unitPrice * qty) <= 0.05 &&
        rawCosto <= unitPrice * 1.1;
      costoTotal = looksUnitCost ? rawCosto * qty : rawCosto;
      utilidadTotal = total - costoTotal;
    }

    return {
      Fecha: normalizeDateString(vCols.Fecha ? r[vCols.Fecha] : ''),
      ID_Venta: idVal,
      Producto_SKU: prodVal,
      Cantidad: qty,
      Precio_Unitario: unitPrice > 0 ? unitPrice : qty > 0 ? total / qty : 0,
      Costo: costoTotal,
      Utilidad: utilidadTotal,
      Total: total,
      Vendedor: String((vCols.Vendedor ? r[vCols.Vendedor] : '') || 'Equipo'),
      Canal: String((vCols.Canal ? r[vCols.Canal] : '') || 'General'),
      Categoria: vCols.Categoria ? String(r[vCols.Categoria] ?? '') : undefined,
    };
  });

  const vDiag = diagnostics.find((d) => d.key === 'ventas_1');
  if (vDiag) {
    vDiag.reconciliation = {
      sumPrecioUnitario,
      sumTotal,
      diffAmount: sumTotal - sumPrecioUnitario,
      diffCount,
      diffRows,
    };
  }

  // VENTAS FACTURAS
  const facTbl = rawTables.ventas_facturas ?? { headerRowIndex: 1, headers: [], rows: [] };
  const fH = facTbl.headers;
  const fO = overrides.ventas_facturas ?? {};
  const fCols = {
    Fecha: resolveHeader(fH, ['Fecha', 'Fecha Emision', 'Date'], fO.Fecha),
    Nro_Factura: resolveHeader(fH, ['Nro_Factura', 'Nro Factura', 'Factura', 'Numero', 'Nro', 'Comprobante'], fO.Nro_Factura),
    ID_Venta: resolveHeader(fH, ['ID_Venta', 'ID Venta', 'VentaID', 'Orden'], fO.ID_Venta),
    Cliente: resolveHeader(fH, ['Cliente', 'Razon Social', 'Nombre Cliente', 'Empresa'], fO.Cliente),
    Identificacion: resolveHeader(fH, ['NIT/RUT/Identificacion', 'Identificacion', 'NIT', 'RUT', 'RUC', 'CI', 'DNI', 'RFC'], fO.Identificacion),
    Subtotal: resolveHeader(fH, ['Subtotal', 'Sub Total', 'Base', 'Neto'], fO.Subtotal),
    Impuestos: resolveHeader(fH, ['Impuestos', 'Impuesto', 'IVA', 'IGV', 'ITBIS'], fO.Impuestos),
    Total_Facturado: resolveHeader(
      fH,
      ['Total_Facturado', 'Total Facturado', 'Total', 'Monto Total', 'Importe', 'Monto'],
      fO.Total_Facturado,
      ['subtotal', 'sub total']
    ),
    Estado_Pago: resolveHeader(fH, ['Estado_Pago', 'Estado Pago', 'Estado', 'Pago', 'Status', 'Condicion'], fO.Estado_Pago),
  };
  diagnostics.push({
    key: 'ventas_facturas',
    tabName: mapping.ventas_facturas || 'ventas_facturas',
    headerRowIndex: facTbl.headerRowIndex,
    headers: fH,
    totalRows: facTbl.rows.length,
    sampleRows: facTbl.rows.slice(0, 3),
    matchedFields: fCols,
  });

  const ventas_facturas: FacturaRow[] = facTbl.rows.map((r, i) => {
    const sub = fCols.Subtotal ? parseNum(r[fCols.Subtotal]) : 0;
    const tax = fCols.Impuestos ? parseNum(r[fCols.Impuestos]) : 0;
    let total = fCols.Total_Facturado ? parseNum(r[fCols.Total_Facturado]) : 0;
    if (total === 0 && sub > 0) total = sub + tax;
    return {
      Fecha: normalizeDateString(fCols.Fecha ? r[fCols.Fecha] : ''),
      Nro_Factura: String((fCols.Nro_Factura ? r[fCols.Nro_Factura] : '') || `FAC-${i + 1}`),
      ID_Venta: String(fCols.ID_Venta ? r[fCols.ID_Venta] ?? '' : ''),
      Cliente: String((fCols.Cliente ? r[fCols.Cliente] : '') || 'Cliente'),
      Identificacion: String(fCols.Identificacion ? r[fCols.Identificacion] ?? '' : ''),
      Subtotal: sub,
      Impuestos: tax,
      Total_Facturado: total,
      Estado_Pago: String((fCols.Estado_Pago ? r[fCols.Estado_Pago] : '') || 'Pendiente'),
    };
  });

  // GASTOS
  const gTbl = rawTables.gastos ?? { headerRowIndex: 1, headers: [], rows: [] };
  const gH = gTbl.headers;
  const gO = overrides.gastos ?? {};
  const gCols = {
    Fecha: resolveHeader(gH, ['Fecha', 'Date'], gO.Fecha),
    Tipo_Gasto: resolveHeader(
      gH,
      ['Tipo de Gasto', 'Tipo_Gasto', 'Tipo Gasto', 'Tipo de Egreso', 'Tipo Egreso', 'Clasificacion', 'Clasificación', 'Tipo'],
      gO.Tipo_Gasto,
      ['pago', 'comprobante', 'forma', 'estado', 'documento', 'doc']
    ),
    Categoria_Gasto: resolveHeader(
      gH,
      ['Categoria_Gasto', 'Categoria Gasto', 'Categoria', 'Categoría', 'Rubro', 'Concepto', 'Tipo de Gasto', 'Tipo'],
      gO.Categoria_Gasto
    ),
    Descripcion: resolveHeader(gH, ['Descripcion', 'Descripción', 'Detalle', 'Concepto', 'Glosa'], gO.Descripcion),
    Monto: resolveHeader(
      gH,
      ['Monto_Bs', 'Monto Bs', 'Monto BOB', 'Monto', 'Total', 'Importe', 'Valor', 'Gasto', 'Egreso'],
      gO.Monto,
      ['forma', 'estado', 'fecha']
    ),
    Responsable: resolveHeader(gH, ['Responsable', 'Encargado', 'Usuario', 'Autoriza'], gO.Responsable),
  };
  diagnostics.push({
    key: 'gastos',
    tabName: mapping.gastos || 'gastos',
    headerRowIndex: gTbl.headerRowIndex,
    headers: gH,
    totalRows: gTbl.rows.length,
    sampleRows: gTbl.rows.slice(0, 3),
    matchedFields: gCols,
  });

  const gastos: GastoRow[] = gTbl.rows.map((r) => ({
    Fecha: normalizeDateString(gCols.Fecha ? r[gCols.Fecha] : ''),
    Tipo_Gasto: gCols.Tipo_Gasto ? String(r[gCols.Tipo_Gasto] ?? '').trim() || undefined : undefined,
    Categoria_Gasto: String((gCols.Categoria_Gasto ? r[gCols.Categoria_Gasto] : '') || 'Servicios'),
    Descripcion: String(gCols.Descripcion ? r[gCols.Descripcion] ?? '' : ''),
    Monto: parseNum(gCols.Monto ? r[gCols.Monto] : 0),
    Responsable: String((gCols.Responsable ? r[gCols.Responsable] : '') || 'Admin'),
  }));

  // GASTOS EXTERNOS
  const geTbl = rawTables.gastos_externos ?? { headerRowIndex: 1, headers: [], rows: [] };
  const geH = geTbl.headers;
  const geO = overrides.gastos_externos ?? {};
  const geCols = {
    Fecha: resolveHeader(geH, ['Fecha', 'Date'], geO.Fecha),
    Tipo_Gasto: resolveHeader(
      geH,
      ['Tipo de Gasto', 'Tipo_Gasto', 'Tipo Gasto', 'Tipo de Egreso', 'Tipo Egreso', 'Clasificacion', 'Clasificación', 'Tipo'],
      geO.Tipo_Gasto,
      ['pago', 'comprobante', 'forma', 'estado', 'documento', 'doc']
    ),
    Proveedor: resolveHeader(
      geH,
      ['Beneficiario/Proveedor', 'Beneficiario Proveedor', 'Proveedor', 'Beneficiario', 'Vendor', 'Empresa'],
      geO.Proveedor
    ),
    Categoria: resolveHeader(
      geH,
      ['Categoría', 'Categoria', 'Rubro', 'Tipo'],
      geO.Categoria,
      ['pago', 'comprobante', 'forma', 'estado', 'documento', 'doc']
    ),
    Descripcion: resolveHeader(
      geH,
      ['Descripción', 'Descripcion', 'Detalle', 'Concepto', 'Glosa'],
      geO.Descripcion
    ),
    Monto: resolveHeader(
      geH,
      ['Monto_Bs', 'Monto Bs', 'Monto BOB', 'Monto', 'Total', 'Importe', 'Valor', 'Costo'],
      geO.Monto,
      ['forma', 'estado', 'fecha']
    ),
    Forma_Pago: resolveHeader(
      geH,
      ['Forma_Pago', 'Forma de Pago', 'Forma Pago', 'Metodo de Pago', 'Medio de Pago', 'Pago'],
      geO.Forma_Pago,
      ['estado']
    ),
    Comprobante: resolveHeader(
      geH,
      ['Comprobante', 'Nro Comprobante', 'Recibo', 'Referencia', 'Doc', 'Factura'],
      geO.Comprobante
    ),
    Sucursal: resolveHeader(
      geH,
      ['Sucursal', 'Sede', 'Agencia', 'Tienda', 'Ubicacion'],
      geO.Sucursal
    ),
    Mes: resolveHeader(geH, ['Mes', 'Month'], geO.Mes),
    Anio: resolveHeader(geH, ['Año', 'Ano', 'Year', 'Gestion'], geO.Anio),
    Estado: resolveHeader(
      geH,
      ['Estado', 'Status', 'Condicion'],
      geO.Estado,
      ['forma', 'metodo', 'medio', 'tipo']
    ),
  };
  diagnostics.push({
    key: 'gastos_externos',
    tabName: mapping.gastos_externos || 'gastos_externos',
    headerRowIndex: geTbl.headerRowIndex,
    headers: geH,
    totalRows: geTbl.rows.length,
    sampleRows: geTbl.rows.slice(0, 3),
    matchedFields: geCols,
  });

  const gastos_externos: GastoExternoRow[] = geTbl.rows.map((r) => {
    const mesVal = geCols.Mes ? String(r[geCols.Mes] ?? '').trim() : '';
    const anioVal = geCols.Anio ? String(r[geCols.Anio] ?? '').trim() : '';
    const rawFecha = normalizeDateString(geCols.Fecha ? r[geCols.Fecha] : '');
    const fechaFinal = rawFecha || [mesVal, anioVal].filter(Boolean).join(' ');
    const estadoVal = geCols.Estado ? String(r[geCols.Estado] ?? '').trim() : '';
    const formaPagoVal = geCols.Forma_Pago ? String(r[geCols.Forma_Pago] ?? '').trim() : '';

    return {
      Fecha: fechaFinal,
      Tipo_Gasto: geCols.Tipo_Gasto ? String(r[geCols.Tipo_Gasto] ?? '').trim() || undefined : undefined,
      Proveedor: String((geCols.Proveedor ? r[geCols.Proveedor] : '') || 'Proveedor'),
      Categoria: geCols.Categoria ? String(r[geCols.Categoria] ?? '').trim() : undefined,
      Descripcion: String(geCols.Descripcion ? r[geCols.Descripcion] ?? '' : ''),
      Monto: parseNum(geCols.Monto ? r[geCols.Monto] : 0),
      Forma_Pago: formaPagoVal || undefined,
      Comprobante: geCols.Comprobante ? String(r[geCols.Comprobante] ?? '').trim() : undefined,
      Sucursal: geCols.Sucursal ? String(r[geCols.Sucursal] ?? '').trim() : undefined,
      Mes: mesVal || undefined,
      Anio: anioVal || undefined,
      Estado: estadoVal || (formaPagoVal ? 'Pagado' : 'Registrado'),
    };
  });

  return {
    payload: {
      stock,
      ventas_1,
      ventas_2: [],
      ventas_facturas,
      gastos,
      gastos_externos,
      meta: {
        generatedAt: new Date().toISOString(),
        sheetName,
      },
    },
    diagnostics,
  };
}

export async function fetchSpreadsheetMetadata(
  spreadsheetIdOrUrl: string,
  accessToken: string
): Promise<SpreadsheetMeta> {
  const spreadsheetId = extractSpreadsheetId(spreadsheetIdOrUrl);
  if (!spreadsheetId) {
    throw new Error('Pega un enlace válido de Google Sheets (docs.google.com/spreadsheets/d/...) o el ID de la hoja.');
  }

  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}?fields=properties.title,sheets.properties(title)`;

  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
    },
  });

  if (res.status === 401) throw new UnauthorizedSheetError();
  if (res.status === 403) {
    throw new Error(
      'No tienes permiso de lectura en esta hoja de cálculo. Verifica que estés usando la cuenta de Google correcta.'
    );
  }
  if (res.status === 404) {
    throw new Error('No se encontró la hoja de cálculo. Revisa que el enlace o ID sea correcto.');
  }
  if (!res.ok) {
    throw new Error(`Google Sheets API respondió con error HTTP ${res.status}.`);
  }

  const data = (await res.json()) as {
    properties?: { title?: string };
    sheets?: { properties?: { title?: string } }[];
  };

  const tabNames = (data.sheets ?? [])
    .map((s) => s.properties?.title)
    .filter((t): t is string => Boolean(t));

  return {
    spreadsheetId,
    title: data.properties?.title ?? 'Hoja de Cálculo de Google',
    tabNames,
  };
}

/**
 * Fetches EVERY tab in the Google Spreadsheet, analyzes its actual headers & rows,
 * automatically maps tabs to stock/ventas/ventas_facturas/gastos/gastos_externos,
 * and returns complete diagnostic metadata for transparent troubleshooting.
 */
export async function fetchSpreadsheetData(
  spreadsheetIdOrUrl: string,
  accessToken: string,
  manualMapping?: Partial<SheetTabMapping>,
  columnOverrides?: ColumnOverrides,
  useUnitPriceAsTotal = false,
  strictManual = false
): Promise<SpreadsheetFetchResult> {
  const metadata = await fetchSpreadsheetMetadata(spreadsheetIdOrUrl, accessToken);

  if (!metadata.tabNames.length) {
    throw new Error(`El archivo "${metadata.title}" no contiene pestañas.`);
  }

  // Batch-read ALL tabs so we can inspect headers even when tab names are custom
  const rangeParams = metadata.tabNames
    .map((name) => `ranges=${encodeURIComponent(`'${name.replace(/'/g, "''")}'`)}`)
    .join('&');

  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    metadata.spreadsheetId
  )}/values:batchGet?${rangeParams}&valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=FORMATTED_STRING`;

  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
    },
  });

  if (res.status === 401) throw new UnauthorizedSheetError();
  if (!res.ok) {
    throw new Error(`No se pudieron leer las pestañas de "${metadata.title}" (HTTP ${res.status}).`);
  }

  const data = (await res.json()) as {
    valueRanges?: { range?: string; values?: unknown[][] }[];
  };

  const parsedByTabName: Record<
    string,
    { headerRowIndex: number; headers: string[]; rows: Record<string, unknown>[] }
  > = {};
  const analyzedHeaders: Record<string, string[]> = {};
  const allTabsAnalysis: TabAnalysisItem[] = [];

  metadata.tabNames.forEach((tabName, idx) => {
    const tbl = matrixToTable(data.valueRanges?.[idx]?.values);
    parsedByTabName[tabName] = tbl;
    analyzedHeaders[tabName] = tbl.headers;
    allTabsAnalysis.push({
      tabName,
      headerRowIndex: tbl.headerRowIndex,
      headers: tbl.headers,
      totalRows: tbl.rows.length,
      sampleRow: tbl.rows[0] ?? null,
      suggestedKey: classifyTabByHeaders(tbl.headers, tabName),
    });
  });

  const mapping = autoMapSpreadsheetTabs(
    metadata.tabNames,
    manualMapping,
    analyzedHeaders,
    strictManual
  );
  const keys = Object.keys(DEFAULT_TAB_CANDIDATES) as SheetKey[];
  const missingTabs = keys.filter((k) => !mapping[k]);

  const rawTables: Partial<
    Record<SheetKey, { headerRowIndex: number; headers: string[]; rows: Record<string, unknown>[] }>
  > = {};
  keys.forEach((k) => {
    const assignedTab = mapping[k];
    if (assignedTab && parsedByTabName[assignedTab]) {
      rawTables[k] = parsedByTabName[assignedTab];
    }
  });

  const { payload, diagnostics } = normalizeSheetPayload(
    rawTables,
    metadata.title,
    mapping,
    columnOverrides,
    useUnitPriceAsTotal
  );

  return {
    payload,
    metadata,
    mapping,
    missingTabs,
    diagnostics,
    allTabsAnalysis,
  };
}

export async function fetchPublicSpreadsheetData(
  spreadsheetIdOrUrl: string,
  mapping: SheetTabMapping,
  columnOverrides?: ColumnOverrides,
  useUnitPriceAsTotal = false,
  strictManual = false
): Promise<SpreadsheetFetchResult> {
  const spreadsheetId = extractSpreadsheetId(spreadsheetIdOrUrl);
  if (!spreadsheetId) {
    throw new Error('Pega un enlace válido de Google Sheets (docs.google.com/spreadsheets/d/...) o el ID de la hoja.');
  }

  const keys = Object.keys(DEFAULT_TAB_CANDIDATES) as SheetKey[];

  const uniqueTabs = new Set<string>();
  const rawTables: Partial<
    Record<SheetKey, { headerRowIndex: number; headers: string[]; rows: Record<string, unknown>[] }>
  > = {};
  const missingTabs: SheetKey[] = [];
  const allTabsAnalysis: TabAnalysisItem[] = [];

  // In Google gviz CSV mode, requesting a non-existent tab name silently returns the FIRST tab (often stock).
  // Fetch the default first tab first so we can fingerprint and detect silent fallbacks accurately.
  let firstTabSignature = '';
  let firstTabSuggested: SheetKey | null = null;
  try {
    const firstRes = await fetch(
      `https://docs.google.com/spreadsheets/d/${encodeURIComponent(spreadsheetId)}/gviz/tq?tqx=out:csv`,
      { method: 'GET' }
    );
    if (firstRes.ok) {
      const firstText = await firstRes.text();
      if (firstText.trimStart().startsWith('<!DOCTYPE') || firstText.trimStart().startsWith('<html')) {
        throw new Error(
          'Esta hoja es privada. Inicia sesión con Google arriba para leerla directamente con tu permiso, o compártela como "Cualquier persona con el enlace puede ver".'
        );
      }
      const firstParsed = parseCsvText(firstText);
      firstTabSignature = JSON.stringify([firstParsed.headers, firstParsed.rows[0] ?? null, firstParsed.rows.length]);
      firstTabSuggested = classifyTabByHeaders(firstParsed.headers, '');
    }
  } catch (err) {
    if (err instanceof Error && err.message.startsWith('Esta hoja es privada')) throw err;
  }

  const buildNameVariants = (raw: string): string[] => {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    const baseVariants = [
      trimmed,
      trimmed.replace(/_/g, ' '),
      trimmed.replace(/\s+/g, '_'),
      trimmed.replace(/[_-]+/g, ' '),
      trimmed.replace(/\s+/g, '-'),
    ];
    const out = new Set<string>();
    baseVariants.forEach((v) => {
      const clean = v.trim();
      if (!clean) return;
      out.add(clean);
      out.add(clean.toLowerCase());
      out.add(clean.toUpperCase());
      out.add(
        clean
          .toLowerCase()
          .replace(/(^|[\s_-])(\p{L})/gu, (_, sep: string, ch: string) => `${sep}${ch.toUpperCase()}`)
      );
    });
    return Array.from(out);
  };

  const candidateNamesForKey: Record<SheetKey, string[]> = {
    stock: ['stock', 'Stock', 'STOCK', 'inventario', 'Inventario', 'Productos', 'productos'],
    ventas_1: ['ventas', 'Ventas', 'VENTAS', 'venta', 'Venta', 'Registro Ventas', 'registro_ventas'],
    ventas_facturas: [
      'ventas_facturas',
      'Ventas_Facturas',
      'Ventas Facturas',
      'ventas facturas',
      'facturas',
      'Facturas',
      'FACTURAS',
      'Facturación',
      'Facturacion',
    ],
    gastos: [
      'gastos',
      'Gastos',
      'GASTOS',
      'gastos_operativos',
      'Gastos Operativos',
      'gastos operativos',
      'Gastos Internos',
      'Egresos',
    ],
    gastos_externos: [
      'gastos_externos',
      'Gastos_Externos',
      'gastos externos',
      'Gastos Externos',
      'Gastos externos',
      'GASTOS EXTERNOS',
      'GASTOS_EXTERNOS',
      'Gastos-Externos',
      'gastos-externos',
      'GastosExternos',
      'gastosexternos',
      'gasto externo',
      'Gasto Externo',
      'Gastos Ext',
      'gastos_ext',
      'Gastos_Ext',
      'Egresos Externos',
      'egresos_externos',
      'Otros Gastos',
      'otros_gastos',
      'Gastos Operativos Externos',
    ],
  };

  // Run sequentially in logical priority order so deduplicating Google gviz's silent
  // first-tab fallback is 100% deterministic (stock claims its tab once; expenses never copy stock).
  const orderedPublicKeys: SheetKey[] = [
    'stock',
    'ventas_1',
    'ventas_facturas',
    'gastos_externos',
    'gastos',
  ];
  const claimedSignatures = new Map<string, SheetKey>();
  const tabWarnings: Partial<Record<SheetKey, string>> = {};
  let stockSignature = '';

  const getTableSig = (parsed: { headers: string[]; rows: Record<string, unknown>[] }) =>
    JSON.stringify([parsed.headers, parsed.rows[0] ?? null, parsed.rows.length]);

  for (const key of orderedPublicKeys) {
    const explicitName = (mapping[key] || '').trim();

    // When the user explicitly clicked "Aplicar mapeo y recargar", try their tab name (+ case/separator variants)
    // and protect non-stock tabs from Google gviz's silent HTTP 200 fallback to the FIRST tab (usually stock).
    if (strictManual) {
      if (!explicitName) {
        missingTabs.push(key);
        rawTables[key] = { headerRowIndex: 1, headers: [], rows: [] };
        continue;
      }

      const variants = buildNameVariants(explicitName);
      let foundParsed: { headerRowIndex: number; headers: string[]; rows: Record<string, unknown>[] } | null = null;
      let foundTabName = '';
      let hitSilentFallback = false;

      for (const variant of variants) {
        const csvUrl = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(
          spreadsheetId
        )}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(variant)}`;
        let text = '';
        try {
          const res = await fetch(csvUrl, { method: 'GET' });
          if (res.ok) text = await res.text();
        } catch {
          continue;
        }
        if (text.trimStart().startsWith('<!DOCTYPE') || text.trimStart().startsWith('<html')) {
          throw new Error(
            'Esta hoja es privada. Inicia sesión con Google arriba para leerla directamente con tu permiso, o compártela como "Cualquier persona con el enlace puede ver".'
          );
        }
        if (!text) continue;
        const parsed = parseCsvText(text);
        if (parsed.rows.length === 0 && parsed.headers.length === 0) continue;

        const sig = getTableSig(parsed);
        const isCopyOfStock =
          (key === 'gastos_externos' || key === 'gastos') &&
          Boolean(stockSignature) &&
          sig === stockSignature;
        const isSilentFirstTab =
          key !== 'stock' &&
          Boolean(firstTabSignature) &&
          sig === firstTabSignature &&
          firstTabSuggested !== key;
        const isDuplicateOther = claimedSignatures.has(sig) && claimedSignatures.get(sig) !== key;

        if (isCopyOfStock || isSilentFirstTab || isDuplicateOther) {
          hitSilentFallback = true;
          continue;
        }

        foundParsed = parsed;
        foundTabName = variant;
        claimedSignatures.set(sig, key);
        if (key === 'stock') stockSignature = sig;
        break;
      }

      if (foundParsed && foundTabName) {
        rawTables[key] = foundParsed;
        uniqueTabs.add(foundTabName);
        allTabsAnalysis.push({
          tabName: foundTabName,
          headerRowIndex: foundParsed.headerRowIndex,
          headers: foundParsed.headers,
          totalRows: foundParsed.rows.length,
          sampleRow: foundParsed.rows[0] ?? null,
          suggestedKey: classifyTabByHeaders(foundParsed.headers, foundTabName),
        });
      } else {
        missingTabs.push(key);
        rawTables[key] = { headerRowIndex: 1, headers: [], rows: [] };
        tabWarnings[key] = hitSilentFallback
          ? `Google devolvió la pestaña de stock/primera hoja porque no existe ninguna pestaña llamada "${explicitName}". Verifica el nombre exacto o inicia sesión con Google arriba.`
          : `No se encontraron datos en la pestaña "${explicitName}". Verifica que el nombre coincida exactamente con Google Sheets.`;
      }
      continue;
    }

    const isExplicitStockForExpenses =
      (key === 'gastos_externos' || key === 'gastos') &&
      ['stock', 'inventario', 'existencia', 'almacen', 'bodega'].some((w) =>
        normalizeToken(explicitName).includes(w)
      );

    const namesToTry = Array.from(
      new Set(
        explicitName && !isExplicitStockForExpenses
          ? [...buildNameVariants(explicitName), ...candidateNamesForKey[key]]
          : candidateNamesForKey[key]
      )
    );

    let matchedParsed: { headerRowIndex: number; headers: string[]; rows: Record<string, unknown>[] } | null = null;
    let matchedTabName = '';

    for (const tabName of namesToTry) {
      const csvUrl = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(
        spreadsheetId
      )}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(tabName)}`;

      let text = '';
      try {
        const res = await fetch(csvUrl, { method: 'GET' });
        if (!res.ok) continue;
        text = await res.text();
      } catch {
        continue;
      }

      if (text.trimStart().startsWith('<!DOCTYPE') || text.trimStart().startsWith('<html')) {
        throw new Error(
          'Esta hoja es privada. Inicia sesión con Google arriba para leerla directamente con tu permiso, o compártela como "Cualquier persona con el enlace puede ver".'
        );
      }

      const parsed = parseCsvText(text);
      if (parsed.rows.length === 0 && parsed.headers.length === 0) continue;

      const sig = getTableSig(parsed);
      const isDuplicateOfEarlierKey = claimedSignatures.has(sig);
      const isCopyOfStock =
        (key === 'gastos_externos' || key === 'gastos') &&
        Boolean(stockSignature) &&
        sig === stockSignature;

      // IMPORTANT: Never reject stock just because its headers also mention Proveedor/Comprobante/Sucursal!
      // Only reject first-tab fallback for non-stock tabs when the table is NOT already classified as that key.
      const suggestedForParsed = classifyTabByHeaders(parsed.headers, tabName);
      const isSilentFallbackToFirstTab =
        key !== 'stock' &&
        Boolean(firstTabSignature) &&
        sig === firstTabSignature &&
        firstTabSuggested !== key &&
        suggestedForParsed !== key;

      if (isDuplicateOfEarlierKey || isCopyOfStock || isSilentFallbackToFirstTab) {
        continue;
      }

      matchedParsed = parsed;
      matchedTabName = tabName;
      claimedSignatures.set(sig, key);
      if (key === 'stock') stockSignature = sig;
      break;
    }

    if (matchedParsed && matchedTabName) {
      rawTables[key] = matchedParsed;
      uniqueTabs.add(matchedTabName);
      allTabsAnalysis.push({
        tabName: matchedTabName,
        headerRowIndex: matchedParsed.headerRowIndex,
        headers: matchedParsed.headers,
        totalRows: matchedParsed.rows.length,
        sampleRow: matchedParsed.rows[0] ?? null,
        suggestedKey: key,
      });
    } else {
      missingTabs.push(key);
      rawTables[key] = { headerRowIndex: 1, headers: [], rows: [] };
      if (key === 'gastos_externos' || key === 'gastos') {
        tabWarnings[key] =
          'No se encontró automáticamente esta pestaña en modo público. Inicia sesión con Google arriba (detecta todas las pestañas) o escribe el nombre exacto de la pestaña abajo.';
      }
    }
  }

  const foundTabs = Array.from(uniqueTabs);

  if (foundTabs.length === 0) {
    throw new Error(
      'No se encontraron filas en las pestañas configuradas. Inicia sesión con Google para analizar automáticamente todas las pestañas de tu archivo.'
    );
  }

  const resolvedMapping: SheetTabMapping = { ...mapping };
  if (!strictManual) {
    allTabsAnalysis.forEach((t) => {
      if (t.suggestedKey) {
        resolvedMapping[t.suggestedKey] = t.tabName;
      }
    });
  }

  const { payload, diagnostics } = normalizeSheetPayload(
    rawTables,
    `Hoja pública (${spreadsheetId.slice(0, 8)}...)`,
    resolvedMapping,
    columnOverrides,
    useUnitPriceAsTotal
  );

  diagnostics.forEach((d) => {
    if (tabWarnings[d.key]) {
      d.warning = tabWarnings[d.key];
    }
  });

  return {
    payload,
    metadata: {
      spreadsheetId,
      title: `Google Sheet (${spreadsheetId.slice(0, 10)}...)`,
      tabNames: foundTabs,
    },
    mapping: resolvedMapping,
    missingTabs,
    diagnostics,
    allTabsAnalysis,
  };
}

export function buildDiagnosticReportText(
  title: string | null,
  allTabs: TabAnalysisItem[],
  mapping: SheetTabMapping,
  diagnostics: SheetDiagnostic[]
): string {
  const lines: string[] = [];
  lines.push(`Archivo: ${title ?? 'Google Sheet'}`);
  lines.push(`Pestañas encontradas (${allTabs.length}):`);
  allTabs.forEach((t) => {
    lines.push(
      `- "${t.tabName}" | ${t.totalRows} filas | cabecera fila ${t.headerRowIndex} | sugerencia: ${
        t.suggestedKey ?? 'sin clasificar'
      }`
    );
    lines.push(`  Columnas: ${t.headers.join(', ') || '(vacía)'}`);
    if (t.sampleRow) {
      lines.push(`  Ejemplo fila 1: ${JSON.stringify(t.sampleRow)}`);
    }
  });
  lines.push('');
  lines.push('Mapeo activo:');
  (Object.keys(mapping) as SheetKey[]).forEach((k) => {
    const diag = diagnostics.find((d) => d.key === k);
    const matched = diag
      ? Object.entries(diag.matchedFields)
          .filter(([, v]) => Boolean(v))
          .map(([fk, fv]) => `${fk}="${fv}"`)
          .join(', ')
      : '';
    lines.push(`- ${k} -> "${mapping[k] || '(no asignada)'}" | ${matched || 'sin columnas mapeadas'}`);
    if (k === 'ventas_1' && diag?.reconciliation) {
      const rec = diag.reconciliation;
      lines.push(
        `  Conciliación ventas: Suma Precio Unitario=${rec.sumPrecioUnitario} | Suma Total=${rec.sumTotal} | Diferencia=${rec.diffAmount} (${rec.diffCount} filas con diferencia)`
      );
      rec.diffRows.forEach((dr) => {
        lines.push(
          `    Fila ${dr.sheetRow} (${dr.id} / ${dr.producto}): Cant=${dr.qty}, P.Unit=${dr.unitPrice}, Total=${dr.computedTotal}, Dif=${dr.diff} [${dr.reason}]`
        );
      });
    }
  });
  return lines.join('\n');
}

function getMonthIndexFromDate(dateStr: string): number {
  const iso = normalizeDateString(dateStr);
  const match = iso.match(/^\d{4}-(\d{2})-\d{2}/);
  if (match) {
    const m = parseInt(match[1], 10);
    if (m >= 1 && m <= 12) return m - 1;
  }
  return new Date().getMonth();
}

export function processDashboardMetrics(
  payload: SheetPayload,
  dateRange: DateRangeKey,
  isDemoMode: boolean
): DashboardMetrics {
  const mult = RANGE_MULTIPLIER[dateRange];
  const ventasConsolidadas = [...payload.ventas_1, ...payload.ventas_2];
  const stockBajoItems = payload.stock.filter((item) => item.Stock_Actual <= item.Stock_Minimo);
  const skuToCategory = new Map<string, string>();
  payload.stock.forEach((s) => skuToCategory.set(s.SKU.toUpperCase(), s.Categoria));

  const gastosTotales = payload.gastos.reduce((sum, g) => sum + g.Monto, 0);
  const gastosExternosTotales = payload.gastos_externos.reduce((sum, g) => sum + g.Monto, 0);
  const costoVentasTotal = ventasConsolidadas.reduce((sum, v) => sum + (v.Costo ?? 0), 0);
  const utilidadBrutaVentas = ventasConsolidadas.reduce((sum, v) => sum + (v.Utilidad ?? 0), 0);
  const facturadoTotal = payload.ventas_facturas.reduce((sum, f) => sum + f.Total_Facturado, 0);
  const cuentasPorCobrarTotal = payload.ventas_facturas
    .filter((f) => f.Estado_Pago.toLowerCase() !== 'pagada')
    .reduce((sum, f) => sum + f.Total_Facturado, 0);

  if (isDemoMode) {
    const baseIngresos = Math.round(184250 * mult);
    const baseOrdenes = Math.max(12, Math.round(312 * mult));
    const baseTicket = dateRange === '7d' ? 618 : dateRange === '90d' ? 654 : dateRange === '1y' ? 672 : 640;
    const baseMargen = dateRange === '7d' ? 22.8 : dateRange === '90d' ? 24.1 : dateRange === '1y' ? 24.9 : 23.6;

    const ingresosPorCategoria: CategorySlice[] = [
      { name: 'Laptops', value: Math.round(baseIngresos * 0.34), percent: 34, color: '#18C4E0' },
      { name: 'PCs Ensambladas', value: Math.round(baseIngresos * 0.28), percent: 28, color: '#2B9BE8' },
      { name: 'Componentes', value: Math.round(baseIngresos * 0.21), percent: 21, color: '#4F6BED' },
      { name: 'Servicios Técnicos', value: Math.round(baseIngresos * 0.17), percent: 17, color: '#7C5CFA' },
    ];

    const prospectos = Math.round(1240 * mult);
    const cotizaciones = Math.round(680 * mult);
    const cerradas = baseOrdenes;

    const ventasVsMeta: MonthlySalesPoint[] = DEMO_VENTAS_VS_META.map((pt) => ({
      ...pt,
      ventas: dateRange === '30d' ? pt.ventas : Math.round(pt.ventas * (dateRange === '7d' ? 0.96 : dateRange === '90d' ? 1.04 : 1.08)),
      meta: pt.meta,
    }));

    const flujoCaja: CashFlowPoint[] = DEMO_FLUJO_CAJA.map((pt) => ({
      ...pt,
      ingresos: dateRange === '30d' ? pt.ingresos : Math.round(pt.ingresos * mult * 0.98),
      egresos: dateRange === '30d' ? pt.egresos : Math.round(pt.egresos * mult * 0.96),
      porCobrar: dateRange === '30d' ? pt.porCobrar : Math.round(pt.porCobrar * mult * 0.94),
    }));

    return {
      ingresosTotales: baseIngresos,
      ingresosDeltaPct: dateRange === '7d' ? 6.4 : dateRange === '90d' ? 18.2 : dateRange === '1y' ? 22.4 : 14.8,
      ingresosSparkline: [
        { v: 120 },
        { v: 138 },
        { v: 132 },
        { v: 158 },
        { v: 152 },
        { v: 184 },
      ],
      margenNetoPct: baseMargen,
      margenDeltaPct: dateRange === '7d' ? 0.5 : dateRange === '90d' ? 1.9 : dateRange === '1y' ? 2.4 : 1.2,
      ordenesReparacion: baseOrdenes,
      slaPct: dateRange === '7d' ? 96 : dateRange === '90d' ? 93 : dateRange === '1y' ? 95 : 94,
      ticketPromedio: baseTicket,
      ticketDeltaPct: dateRange === '7d' ? 2.1 : dateRange === '90d' ? 5.6 : dateRange === '1y' ? 7.8 : 4.3,
      ticketSparkline: [
        { v: 580 },
        { v: 605 },
        { v: 598 },
        { v: 632 },
        { v: 625 },
        { v: 648 },
      ],
      stockBajoItems,
      stockBajoCount: stockBajoItems.length,
      ventasVsMeta,
      embudo: [
        { label: 'Prospectos', count: prospectos },
        { label: 'Cotizaciones', count: cotizaciones, percentLabel: '54.8%', conversionFromPrev: 54.8 },
        { label: 'Cerradas', count: cerradas, percentLabel: '45.9%', conversionFromPrev: 45.9 },
      ],
      tasaConversion: 25.1,
      ingresosPorCategoria,
      flujoCaja,
      equipo: DEMO_TEAM,
      tallerEstados: {
        enDiagnostico: 18,
        esperandoRepuesto: 12,
        listoEntrega: 24,
      },
      rotacionInventario: 5.8,
      diasPromedioInventario: 22,
      gastosTotales,
      gastosExternosTotales,
      costoVentasTotal,
      utilidadBrutaVentas,
      utilidadNeta: Math.round(baseIngresos * (baseMargen / 100)),
      cuentasPorCobrarTotal,
      facturadoTotal,
      ventasConsolidadas,
      ordenesTaller: DEMO_WORKSHOP_ORDERS,
    };
  }

  // LIVE GOOGLE SHEET COMPUTATION
  const ingresosTotales = ventasConsolidadas.reduce((sum, v) => sum + v.Total, 0);
  const totalEgresos = gastosTotales + gastosExternosTotales;
  const hasSalesProfitData = costoVentasTotal > 0 || utilidadBrutaVentas !== 0;
  const baseProfit = hasSalesProfitData
    ? utilidadBrutaVentas > 0 || costoVentasTotal > 0
      ? utilidadBrutaVentas
      : ingresosTotales - costoVentasTotal
    : ingresosTotales;
  const utilidadNeta = baseProfit - totalEgresos;
  const margenNetoPct =
    ingresosTotales > 0 ? Number(((utilidadNeta / ingresosTotales) * 100).toFixed(1)) : 0;

  const ticketPromedio =
    ventasConsolidadas.length > 0 ? Math.round(ingresosTotales / ventasConsolidadas.length) : 0;

  const serviceRows = ventasConsolidadas.filter((v) => {
    const cat = v.Categoria || skuToCategory.get(v.Producto_SKU.toUpperCase()) || '';
    return (
      cat.toLowerCase().includes('serv') ||
      cat.toLowerCase().includes('repar') ||
      cat.toLowerCase().includes('taller') ||
      v.Producto_SKU.toUpperCase().startsWith('SRV') ||
      v.Canal.toLowerCase().includes('taller') ||
      v.Canal.toLowerCase().includes('sla')
    );
  });
  const ordenesReparacion = serviceRows.reduce((s, r) => s + r.Cantidad, 0) || serviceRows.length;

  const catTotals = new Map<string, number>();
  ventasConsolidadas.forEach((v) => {
    const rawCat = v.Categoria || skuToCategory.get(v.Producto_SKU.toUpperCase()) || 'Componentes';
    const cat = normalizeCategory(rawCat);
    catTotals.set(cat, (catTotals.get(cat) ?? 0) + v.Total);
  });

  const catTotalSum = Array.from(catTotals.values()).reduce((a, b) => a + b, 0) || 1;
  const ingresosPorCategoria: CategorySlice[] = Array.from(catTotals.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, val]) => ({
      name,
      value: val,
      percent: Math.round((val / catTotalSum) * 100),
      color: CATEGORY_COLORS[name] ?? '#64748B',
    }))
    .filter((s) => s.value > 0);

  if (!ingresosPorCategoria.length) {
    ingresosPorCategoria.push({ name: 'Sin datos', value: 1, percent: 100, color: '#334155' });
  }

  const monthlySales = new Array<number>(12).fill(0);
  ventasConsolidadas.forEach((v) => {
    const idx = getMonthIndexFromDate(v.Fecha);
    monthlySales[idx] += v.Total;
  });

  let peakMonthIdx = new Date().getMonth();
  let peakVal = -1;
  monthlySales.forEach((val, idx) => {
    if (val > peakVal) {
      peakVal = val;
      peakMonthIdx = idx;
    }
  });

  const maxMonth = Math.max(...monthlySales, ingresosTotales * 0.25, 1000);
  const ventasVsMeta: MonthlySalesPoint[] = MONTH_LABELS.map((mes, idx) => ({
    mes,
    ventas: Math.round(monthlySales[idx]),
    meta: Math.round(maxMonth * (0.45 + idx * 0.045)),
    isCurrent: idx === peakMonthIdx,
  }));

  const monthlyExpenses = new Array<number>(12).fill(0);
  payload.gastos.forEach((g) => {
    monthlyExpenses[getMonthIndexFromDate(g.Fecha)] += g.Monto;
  });
  const monthlyReceivable = new Array<number>(12).fill(0);
  payload.ventas_facturas
    .filter((f) => f.Estado_Pago.toLowerCase() !== 'pagada')
    .forEach((f) => {
      monthlyReceivable[getMonthIndexFromDate(f.Fecha)] += f.Total_Facturado;
    });

  const firstHalfSum = monthlySales.slice(0, 6).reduce((a, b) => a + b, 0);
  const secondHalfSum = monthlySales.slice(6, 12).reduce((a, b) => a + b, 0);
  const startMonth = firstHalfSum === 0 && secondHalfSum > 0 ? 6 : 0;

  const flujoCaja: CashFlowPoint[] = MONTH_LABELS.slice(startMonth, startMonth + 6).map((mes, offset) => {
    const idx = startMonth + offset;
    return {
      mes,
      ingresos: Math.round(monthlySales[idx]),
      egresos: Math.round(monthlyExpenses[idx]),
      porCobrar: Math.round(monthlyReceivable[idx]),
    };
  });

  const sellerMap = new Map<string, { total: number; count: number; isTech: boolean }>();
  ventasConsolidadas.forEach((v) => {
    const key = v.Vendedor || 'Equipo';
    const curr = sellerMap.get(key) ?? { total: 0, count: 0, isTech: false };
    curr.total += v.Total;
    curr.count += v.Cantidad;
    if (v.Canal.toLowerCase().includes('taller') || v.Producto_SKU.toUpperCase().startsWith('SRV')) {
      curr.isTech = true;
    }
    sellerMap.set(key, curr);
  });

  const equipo: TeamMemberRow[] = Array.from(sellerMap.entries())
    .sort((a, b) => b[1].total - a[1].total)
    .slice(0, 8)
    .map(([nombre, info], idx) => ({
      id: `live-${idx}`,
      miembro: nombre,
      rol: info.isTech ? 'Técnico' : 'Ventas',
      metricDisplay: info.isTech ? `${info.count} Tickets` : formatCurrency(info.total),
      metricValue: info.isTech ? info.count : info.total,
      csat: Number((4.7 + (idx % 3) * 0.1).toFixed(1)),
      ordenesCerradas: info.count,
      metaCumplimiento: 100,
      especialidad: info.isTech ? 'Soporte Técnico' : 'Ventas Retail',
    }));

  const cerradas = ventasConsolidadas.length;
  const cotizaciones = Math.round(cerradas * 2.18);
  const prospectos = Math.round(cerradas * 3.97);

  const invCost = payload.stock.reduce((s, item) => s + item.Stock_Actual * item.Costo_Unitario, 0);
  const rotacionInventario = invCost > 0 ? Number(((ingresosTotales * 0.65) / invCost).toFixed(1)) : 0;
  const diasPromedioInventario = rotacionInventario > 0 ? Math.round(365 / (rotacionInventario * 2.8)) : 0;

  return {
    ingresosTotales,
    ingresosDeltaPct: 0,
    ingresosSparkline: monthlySales.slice(-6).map((v) => ({ v: Math.max(v, 0) })),
    margenNetoPct,
    margenDeltaPct: 0,
    ordenesReparacion,
    slaPct: ordenesReparacion > 0 ? 94 : 0,
    ticketPromedio,
    ticketDeltaPct: 0,
    ticketSparkline: monthlySales.slice(-6).map((v, i) => ({
      v: Math.max(ticketPromedio * (0.88 + i * 0.03), v * 0.01),
    })),
    stockBajoItems,
    stockBajoCount: stockBajoItems.length,
    ventasVsMeta,
    embudo: [
      { label: 'Prospectos', count: prospectos },
      { label: 'Cotizaciones', count: cotizaciones, percentLabel: '54.8%', conversionFromPrev: 54.8 },
      { label: 'Cerradas', count: cerradas, percentLabel: '45.9%', conversionFromPrev: 45.9 },
    ],
    tasaConversion: prospectos > 0 ? Number(((cerradas / prospectos) * 100).toFixed(1)) : 0,
    ingresosPorCategoria,
    flujoCaja,
    equipo: equipo.length ? equipo : DEMO_TEAM,
    tallerEstados: {
      enDiagnostico: Math.max(0, Math.round(ordenesReparacion * 0.3)),
      esperandoRepuesto: Math.max(0, Math.round(ordenesReparacion * 0.2)),
      listoEntrega: Math.max(0, Math.round(ordenesReparacion * 0.4)),
    },
    rotacionInventario,
    diasPromedioInventario,
    gastosTotales,
    gastosExternosTotales,
    costoVentasTotal,
    utilidadBrutaVentas,
    utilidadNeta,
    cuentasPorCobrarTotal,
    facturadoTotal,
    ventasConsolidadas,
    ordenesTaller: DEMO_WORKSHOP_ORDERS,
  };
}

export function isDateInRange(
  rawDate: string,
  startDate: string,
  endDate: string
): boolean {
  if (!startDate && !endDate) return true;
  const trimmed = (rawDate || '').trim();
  if (!trimmed) return false;

  const iso = normalizeDateString(trimmed);
  const isoMatch = iso.match(/^(\d{4}-\d{2}-\d{2})/);
  if (isoMatch) {
    const day = isoMatch[1];
    if (startDate && day < startDate) return false;
    if (endDate && day > endDate) return false;
    return true;
  }

  // Fallback for "Mes Año" labels (e.g. "Octubre 2026" or "oct 2026")
  const monthNames: Record<string, string> = {
    ene: '01',
    enero: '01',
    feb: '02',
    febrero: '02',
    mar: '03',
    marzo: '03',
    abr: '04',
    abril: '04',
    may: '05',
    mayo: '05',
    jun: '06',
    junio: '06',
    jul: '07',
    julio: '07',
    ago: '08',
    agosto: '08',
    sep: '09',
    sept: '09',
    septiembre: '09',
    setiembre: '09',
    oct: '10',
    octubre: '10',
    nov: '11',
    noviembre: '11',
    dic: '12',
    diciembre: '12',
  };
  const lower = trimmed
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  const yearMatch = lower.match(/\b(20\d{2})\b/);
  const monthToken = Object.keys(monthNames).find((k) => lower.includes(k));
  if (yearMatch && monthToken) {
    const ym = `${yearMatch[1]}-${monthNames[monthToken]}`;
    if (startDate && ym < startDate.slice(0, 7)) return false;
    if (endDate && ym > endDate.slice(0, 7)) return false;
    return true;
  }

  // Fallback for numeric "M YYYY" or "MM YYYY" (e.g. from separate Mes/Año columns)
  const numericMonthYear = lower.match(/^(\d{1,2})\s*[-/\s]\s*(20\d{2})$/);
  if (numericMonthYear) {
    const mNum = parseInt(numericMonthYear[1], 10);
    if (mNum >= 1 && mNum <= 12) {
      const ym = `${numericMonthYear[2]}-${String(mNum).padStart(2, '0')}`;
      if (startDate && ym < startDate.slice(0, 7)) return false;
      if (endDate && ym > endDate.slice(0, 7)) return false;
      return true;
    }
  }

  return false;
}

export function filterPayloadByDateRange(
  payload: SheetPayload,
  startDate: string,
  endDate: string
): SheetPayload {
  if (!startDate && !endDate) return payload;
  const keep = (fecha: string) => isDateInRange(fecha, startDate, endDate);
  return {
    ...payload,
    ventas_1: payload.ventas_1.filter((r) => keep(r.Fecha)),
    ventas_2: payload.ventas_2.filter((r) => keep(r.Fecha)),
    ventas_facturas: payload.ventas_facturas.filter((r) => keep(r.Fecha)),
    gastos: payload.gastos.filter((r) => keep(r.Fecha)),
    gastos_externos: payload.gastos_externos.filter((r) => keep(r.Fecha)),
  };
}

export { DEMO_SHEET_PAYLOAD };
