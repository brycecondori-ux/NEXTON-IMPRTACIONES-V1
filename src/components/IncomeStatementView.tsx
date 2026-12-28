import {
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  Download,
  FileText,
  Scale,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { SheetPayload } from '../types/sheets';
import { exportRowsToCsv, formatCompactCurrency, formatCurrency } from '../utils/format';

interface IncomeStatementViewProps {
  payload: SheetPayload;
  searchQuery: string;
}

type ExpenseOrigin = 'Interno' | 'Externo' | 'Ambos';

interface BreakdownItem {
  label: string;
  count: number;
  amount: number;
  origin?: ExpenseOrigin;
  isTax?: boolean;
}

interface UnifiedExpenseRow {
  fecha: string;
  categoria: string;
  descripcion: string;
  monto: number;
  origin: 'Interno' | 'Externo';
  isTax: boolean;
}

interface MonthlyPnlPoint {
  key: string;
  label: string;
  ingresos: number;
  costosYGastos: number;
  utilidadNeta: number;
}

const MONTH_SHORT_LABELS = [
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Sep',
  'Oct',
  'Nov',
  'Dic',
];

const SPANISH_MONTH_TO_NUM: Record<string, string> = {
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

const TAX_CATEGORY_REGEX =
  /\b(impuestos?|tributos?|tributarios?|tributacion|iva|iue|rc-?iva|it|itf|sin|fiscales?)\b/;
const TAX_FALLBACK_DESC_REGEX =
  /\b(impuestos?|tributos?|iue|rc-?iva|impuestos nacionales)\b/;

function normalizeText(value: string): string {
  return (value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function isTaxExpenseValue(rawType: string): boolean {
  const norm = normalizeText(rawType);
  return Boolean(norm && TAX_CATEGORY_REGEX.test(norm));
}

function isTaxExpenseRow(
  tipoGasto: string,
  category: string,
  description: string,
  provider = ''
): boolean {
  // Strictly honor the explicit "Tipo de Gasto" column when populated
  const normTipo = normalizeText(tipoGasto);
  if (normTipo) {
    return isTaxExpenseValue(normTipo);
  }

  const normCat = normalizeText(category);
  if (normCat && TAX_CATEGORY_REGEX.test(normCat)) return true;

  const isGenericCat =
    !normCat ||
    normCat === 'otros' ||
    normCat === 'otro' ||
    normCat === 'general' ||
    normCat === 'varios' ||
    normCat === 'sin categoria';

  if (isGenericCat) {
    const combined = normalizeText(`${description} ${provider}`);
    if (combined && TAX_FALLBACK_DESC_REGEX.test(combined)) return true;
  }

  return false;
}

function getYearMonthKey(rawDate: string): string | null {
  const trimmed = (rawDate || '').trim();
  if (!trimmed) return null;

  const isoMatch = trimmed.match(/^(\d{4})-(\d{2})/);
  if (isoMatch) return `${isoMatch[1]}-${isoMatch[2]}`;

  const dmyMatch = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
  if (dmyMatch) {
    const m = dmyMatch[2].padStart(2, '0');
    return `${dmyMatch[3]}-${m}`;
  }

  const normalized = normalizeText(trimmed);
  const yearMatch = normalized.match(/\b(20\d{2})\b/);
  const monthToken = Object.keys(SPANISH_MONTH_TO_NUM).find((k) => normalized.includes(k));
  if (yearMatch && monthToken) {
    return `${yearMatch[1]}-${SPANISH_MONTH_TO_NUM[monthToken]}`;
  }

  const numericMonthYear = normalized.match(/^(\d{1,2})\s*[-/\s]\s*(20\d{2})$/);
  if (numericMonthYear) {
    const mNum = parseInt(numericMonthYear[1], 10);
    if (mNum >= 1 && mNum <= 12) {
      return `${numericMonthYear[2]}-${String(mNum).padStart(2, '0')}`;
    }
  }

  return null;
}

function formatYearMonthLabel(ym: string, showYear: boolean): string {
  const [y, mStr] = ym.split('-');
  const idx = parseInt(mStr, 10) - 1;
  const mon = MONTH_SHORT_LABELS[idx] ?? ym;
  return showYear ? `${mon} ${y.slice(2)}` : mon;
}

function pctOf(value: number, base: number): number {
  if (base <= 0) return 0;
  return (value / base) * 100;
}

function formatPct(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return `${safe.toFixed(1)}%`;
}

function groupExpensesByType(rows: UnifiedExpenseRow[], isTax: boolean): BreakdownItem[] {
  const map = new Map<
    string,
    { label: string; count: number; amount: number; hasInt: boolean; hasExt: boolean }
  >();

  rows.forEach((row) => {
    const displayLabel = row.categoria.trim() || 'Sin categoría';
    const key = normalizeText(displayLabel) || 'sin categoria';
    const curr = map.get(key) ?? {
      label: displayLabel,
      count: 0,
      amount: 0,
      hasInt: false,
      hasExt: false,
    };
    curr.count += 1;
    curr.amount += row.monto;
    if (row.origin === 'Interno') curr.hasInt = true;
    if (row.origin === 'Externo') curr.hasExt = true;
    map.set(key, curr);
  });

  return Array.from(map.values())
    .map((entry) => ({
      label: entry.label,
      count: entry.count,
      amount: entry.amount,
      origin: (entry.hasInt && entry.hasExt
        ? 'Ambos'
        : entry.hasInt
        ? 'Interno'
        : 'Externo') as ExpenseOrigin,
      isTax,
    }))
    .sort((a, b) => b.amount - a.amount);
}

export function IncomeStatementView({ payload, searchQuery }: IncomeStatementViewProps) {
  const [includeInvoiceTaxes, setIncludeInvoiceTaxes] = useState(false);
  const [expanded, setExpanded] = useState<{
    ingresos: boolean;
    gastosOp: boolean;
    impuestos: boolean;
  }>({
    ingresos: false,
    gastosOp: true,
    impuestos: true,
  });

  const q = searchQuery.trim().toLowerCase();

  const pnl = useMemo(() => {
    const ventas = [...payload.ventas_1, ...payload.ventas_2];
    const skuToCategory = new Map<string, string>();
    payload.stock.forEach((s) => skuToCategory.set(s.SKU.toUpperCase(), s.Categoria || 'Otros'));

    const ingresosVentas = ventas.reduce((s, v) => s + v.Total, 0);
    const costoVentas = ventas.reduce((s, v) => s + (v.Costo ?? 0), 0);
    const sumUtilidadSheet = ventas.reduce((s, v) => s + (v.Utilidad ?? 0), 0);

    const hasSalesProfitData = costoVentas > 0 || sumUtilidadSheet !== 0;
    const utilidadBruta = hasSalesProfitData
      ? sumUtilidadSheet > 0 || costoVentas > 0
        ? sumUtilidadSheet
        : ingresosVentas - costoVentas
      : ingresosVentas;

    const ajusteUtilidad =
      hasSalesProfitData && costoVentas > 0 ? utilidadBruta - (ingresosVentas - costoVentas) : 0;

    // Unify BOTH expense sheets (gastos + gastos_externos) using the "Tipo de Gasto" column first
    const allExpenses: UnifiedExpenseRow[] = [
      ...payload.gastos.map((g) => {
        const tipo = (g.Tipo_Gasto || '').trim();
        const cat = (g.Categoria_Gasto || '').trim();
        const label = tipo || cat || 'Sin tipo de gasto';
        return {
          fecha: g.Fecha,
          categoria: label,
          descripcion: g.Descripcion || '',
          monto: g.Monto,
          origin: 'Interno' as const,
          isTax: isTaxExpenseRow(tipo, cat, g.Descripcion || ''),
        };
      }),
      ...payload.gastos_externos.map((e) => {
        const tipo = (e.Tipo_Gasto || '').trim();
        const rawCat = (e.Categoria || '').trim();
        const label = tipo || rawCat || (e.Proveedor || '').trim() || 'Sin tipo de gasto';
        return {
          fecha: e.Fecha || [e.Mes, e.Anio].filter(Boolean).join(' '),
          categoria: label,
          descripcion: e.Descripcion || '',
          monto: e.Monto,
          origin: 'Externo' as const,
          isTax: isTaxExpenseRow(tipo, rawCat, e.Descripcion || '', e.Proveedor || ''),
        };
      }),
    ];

    const operationalExpenseRows = allExpenses.filter((r) => !r.isTax);
    const taxExpenseRows = allExpenses.filter((r) => r.isTax);

    const gastosOperativosTotal = operationalExpenseRows.reduce((s, r) => s + r.monto, 0);
    const gastosOpInternos = operationalExpenseRows
      .filter((r) => r.origin === 'Interno')
      .reduce((s, r) => s + r.monto, 0);
    const gastosOpExternos = operationalExpenseRows
      .filter((r) => r.origin === 'Externo')
      .reduce((s, r) => s + r.monto, 0);

    const impuestosGastosTotal = taxExpenseRows.reduce((s, r) => s + r.monto, 0);
    const totalEgresosAmbasHojas = gastosOperativosTotal + impuestosGastosTotal;

    const utilidadOperativa = utilidadBruta - gastosOperativosTotal;

    // Billing / Invoice taxes reference from ventas_facturas
    const facturadoTotal = payload.ventas_facturas.reduce((s, f) => s + f.Total_Facturado, 0);
    const subtotalFacturado = payload.ventas_facturas.reduce((s, f) => s + f.Subtotal, 0);
    const impuestosFacturados = payload.ventas_facturas.reduce((s, f) => s + f.Impuestos, 0);
    const cobradoFacturado = payload.ventas_facturas
      .filter((f) => f.Estado_Pago.toLowerCase() === 'pagada')
      .reduce((s, f) => s + f.Total_Facturado, 0);
    const porCobrarFacturado = facturadoTotal - cobradoFacturado;

    const extraInvoiceTax = includeInvoiceTaxes ? impuestosFacturados : 0;
    const totalImpuestosDescontados = impuestosGastosTotal + extraInvoiceTax;
    const utilidadNeta = utilidadOperativa - totalImpuestosDescontados;

    // Group Ingresos by Category
    const ingresosCatMap = new Map<string, { count: number; amount: number }>();
    ventas.forEach((v) => {
      const cat =
        (v.Categoria || skuToCategory.get(v.Producto_SKU.toUpperCase()) || 'General').trim() ||
        'General';
      const curr = ingresosCatMap.get(cat) ?? { count: 0, amount: 0 };
      curr.count += 1;
      curr.amount += v.Total;
      ingresosCatMap.set(cat, curr);
    });
    const ingresosBreakdown: BreakdownItem[] = Array.from(ingresosCatMap.entries())
      .map(([label, info]) => ({ label, count: info.count, amount: info.amount }))
      .sort((a, b) => b.amount - a.amount);

    const gastosOpBreakdown = groupExpensesByType(operationalExpenseRows, false);
    const impuestosBreakdown = groupExpensesByType(taxExpenseRows, true);

    // Combined Top Expense Drivers (both sheets, labeled Operativo vs Impuesto)
    const topExpenseDrivers: BreakdownItem[] = [...gastosOpBreakdown, ...impuestosBreakdown]
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 8);

    // Monthly Evolution (Ingresos, Costos + Gastos Op. + Impuestos, Utilidad Neta)
    const monthBuckets = new Map<
      string,
      {
        ingresos: number;
        costo: number;
        utilidadVentas: number;
        hasProfitRow: boolean;
        gastosOp: number;
        impuestos: number;
      }
    >();
    const ensureBucket = (ym: string) => {
      let b = monthBuckets.get(ym);
      if (!b) {
        b = {
          ingresos: 0,
          costo: 0,
          utilidadVentas: 0,
          hasProfitRow: false,
          gastosOp: 0,
          impuestos: 0,
        };
        monthBuckets.set(ym, b);
      }
      return b;
    };

    ventas.forEach((v) => {
      const ym = getYearMonthKey(v.Fecha);
      if (!ym) return;
      const b = ensureBucket(ym);
      b.ingresos += v.Total;
      b.costo += v.Costo ?? 0;
      b.utilidadVentas += v.Utilidad ?? 0;
      if ((v.Costo ?? 0) > 0 || (v.Utilidad ?? 0) !== 0) {
        b.hasProfitRow = true;
      }
    });
    allExpenses.forEach((exp) => {
      const ym = getYearMonthKey(exp.fecha);
      if (!ym) return;
      const b = ensureBucket(ym);
      if (exp.isTax) {
        b.impuestos += exp.monto;
      } else {
        b.gastosOp += exp.monto;
      }
    });

    const sortedMonths = Array.from(monthBuckets.keys()).sort();
    const uniqueYears = new Set(sortedMonths.map((k) => k.slice(0, 4)));
    const showYear = uniqueYears.size > 1;

    const monthlySeries: MonthlyPnlPoint[] = sortedMonths.slice(-12).map((ym) => {
      const b = monthBuckets.get(ym)!;
      const monthGross = b.hasProfitRow
        ? b.utilidadVentas > 0 || b.costo > 0
          ? b.utilidadVentas
          : b.ingresos - b.costo
        : b.ingresos;
      const monthEgresos = b.costo + b.gastosOp + b.impuestos;
      const monthNet = monthGross - b.gastosOp - b.impuestos;
      return {
        key: ym,
        label: formatYearMonthLabel(ym, showYear),
        ingresos: Math.round(b.ingresos),
        costosYGastos: Math.round(monthEgresos),
        utilidadNeta: Math.round(monthNet),
      };
    });

    // Bridge / Summary Chart Data
    const summaryBars = [
      { name: 'Ingresos', value: Math.round(ingresosVentas), color: '#06B6D4' },
      { name: 'Costo Vta.', value: -Math.round(costoVentas), color: '#F59E0B' },
      { name: 'Util. Bruta', value: Math.round(utilidadBruta), color: '#3B82F6' },
      { name: 'Gastos Op.', value: -Math.round(gastosOperativosTotal), color: '#F43F5E' },
      { name: 'Util. Op.', value: Math.round(utilidadOperativa), color: '#6366F1' },
      { name: 'Impuestos', value: -Math.round(totalImpuestosDescontados), color: '#A855F7' },
      {
        name: 'Util. Neta',
        value: Math.round(utilidadNeta),
        color: utilidadNeta >= 0 ? '#10B981' : '#EF4444',
      },
    ];

    return {
      ventasCount: ventas.length,
      ingresosVentas,
      costoVentas,
      ajusteUtilidad,
      hasSalesProfitData,
      utilidadBruta,
      margenBrutoPct: pctOf(utilidadBruta, ingresosVentas),
      gastosOpCount: operationalExpenseRows.length,
      gastosOperativosTotal,
      gastosOpInternos,
      gastosOpExternos,
      impuestosGastosCount: taxExpenseRows.length,
      impuestosGastosTotal,
      totalEgresosAmbasHojas,
      utilidadOperativa,
      margenOperativoPct: pctOf(utilidadOperativa, ingresosVentas),
      impuestosFacturados,
      extraInvoiceTax,
      totalImpuestosDescontados,
      utilidadNeta,
      margenNetoPct: pctOf(utilidadNeta, ingresosVentas),
      facturadoTotal,
      subtotalFacturado,
      cobradoFacturado,
      porCobrarFacturado,
      facturasCount: payload.ventas_facturas.length,
      ingresosBreakdown,
      gastosOpBreakdown,
      impuestosBreakdown,
      topExpenseDrivers,
      monthlySeries,
      summaryBars,
    };
  }, [payload, includeInvoiceTaxes]);

  const filterBreakdown = (items: BreakdownItem[]) =>
    q
      ? items.filter(
          (item) =>
            item.label.toLowerCase().includes(q) ||
            (item.origin ?? '').toLowerCase().includes(q)
        )
      : items;

  const filteredIngresos = filterBreakdown(pnl.ingresosBreakdown);
  const filteredGastosOp = filterBreakdown(pnl.gastosOpBreakdown);
  const filteredImpuestos = filterBreakdown(pnl.impuestosBreakdown);
  const filteredDrivers = filterBreakdown(pnl.topExpenseDrivers);

  const allExpanded = expanded.ingresos && expanded.gastosOp && expanded.impuestos;
  const toggleExpandAll = () => {
    const next = !allExpanded;
    setExpanded({ ingresos: next, gastosOp: next, impuestos: next });
  };

  const handleExportCsv = () => {
    const rows: {
      Seccion: string;
      Concepto: string;
      Origen: string;
      Registros: number | string;
      Monto_Bs: number;
      Pct_Ventas: string;
    }[] = [
      {
        Seccion: 'Ingresos',
        Concepto: '(+) Ingresos Operativos (Ventas)',
        Origen: 'ventas',
        Registros: pnl.ventasCount,
        Monto_Bs: Number(pnl.ingresosVentas.toFixed(2)),
        Pct_Ventas: '100.0%',
      },
      ...pnl.ingresosBreakdown.map((item) => ({
        Seccion: 'Detalle Ingresos',
        Concepto: `   • ${item.label}`,
        Origen: 'ventas',
        Registros: item.count,
        Monto_Bs: Number(item.amount.toFixed(2)),
        Pct_Ventas: formatPct(pctOf(item.amount, pnl.ingresosVentas)),
      })),
      {
        Seccion: 'Costo de Ventas',
        Concepto: '(-) Costo de Ventas (CMV)',
        Origen: 'ventas',
        Registros: pnl.ventasCount,
        Monto_Bs: Number((-pnl.costoVentas).toFixed(2)),
        Pct_Ventas: formatPct(pctOf(pnl.costoVentas, pnl.ingresosVentas)),
      },
      ...(Math.abs(pnl.ajusteUtilidad) > 0.5
        ? [
            {
              Seccion: 'Ajuste',
              Concepto: '(±) Ajuste columna Utilidad',
              Origen: 'ventas',
              Registros: '—',
              Monto_Bs: Number(pnl.ajusteUtilidad.toFixed(2)),
              Pct_Ventas: formatPct(pctOf(pnl.ajusteUtilidad, pnl.ingresosVentas)),
            },
          ]
        : []),
      {
        Seccion: 'Subtotal',
        Concepto: '= UTILIDAD BRUTA',
        Origen: '—',
        Registros: '—',
        Monto_Bs: Number(pnl.utilidadBruta.toFixed(2)),
        Pct_Ventas: formatPct(pnl.margenBrutoPct),
      },
      {
        Seccion: 'Gastos Operativos',
        Concepto: '(-) Gastos Operativos (sin impuestos)',
        Origen: 'gastos + gastos_externos',
        Registros: pnl.gastosOpCount,
        Monto_Bs: Number((-pnl.gastosOperativosTotal).toFixed(2)),
        Pct_Ventas: formatPct(pctOf(pnl.gastosOperativosTotal, pnl.ingresosVentas)),
      },
      ...pnl.gastosOpBreakdown.map((item) => ({
        Seccion: 'Detalle Gastos Op.',
        Concepto: `   • ${item.label}`,
        Origen: item.origin ?? '—',
        Registros: item.count,
        Monto_Bs: Number((-item.amount).toFixed(2)),
        Pct_Ventas: formatPct(pctOf(item.amount, pnl.ingresosVentas)),
      })),
      {
        Seccion: 'Subtotal',
        Concepto: '= UTILIDAD OPERATIVA (Antes de Impuestos)',
        Origen: '—',
        Registros: '—',
        Monto_Bs: Number(pnl.utilidadOperativa.toFixed(2)),
        Pct_Ventas: formatPct(pnl.margenOperativoPct),
      },
      {
        Seccion: 'Impuestos',
        Concepto: '(-) Impuestos (de hojas de gastos)',
        Origen: 'gastos + gastos_externos',
        Registros: pnl.impuestosGastosCount,
        Monto_Bs: Number((-pnl.impuestosGastosTotal).toFixed(2)),
        Pct_Ventas: formatPct(pctOf(pnl.impuestosGastosTotal, pnl.ingresosVentas)),
      },
      ...pnl.impuestosBreakdown.map((item) => ({
        Seccion: 'Detalle Impuestos',
        Concepto: `   • ${item.label}`,
        Origen: item.origin ?? '—',
        Registros: item.count,
        Monto_Bs: Number((-item.amount).toFixed(2)),
        Pct_Ventas: formatPct(pctOf(item.amount, pnl.ingresosVentas)),
      })),
      ...(includeInvoiceTaxes && pnl.impuestosFacturados > 0
        ? [
            {
              Seccion: 'Impuestos Facturas',
              Concepto: '(-) Impuestos Facturados (IVA / IT)',
              Origen: 'ventas_facturas',
              Registros: pnl.facturasCount,
              Monto_Bs: Number((-pnl.impuestosFacturados).toFixed(2)),
              Pct_Ventas: formatPct(pctOf(pnl.impuestosFacturados, pnl.ingresosVentas)),
            },
          ]
        : []),
      {
        Seccion: 'Resultado Final',
        Concepto: '= UTILIDAD NETA DEL PERIODO',
        Origen: '—',
        Registros: '—',
        Monto_Bs: Number(pnl.utilidadNeta.toFixed(2)),
        Pct_Ventas: formatPct(pnl.margenNetoPct),
      },
    ];
    exportRowsToCsv('estado_de_resultados.csv', rows);
  };

  const collectionPct =
    pnl.facturadoTotal > 0
      ? Math.min(100, Math.round((pnl.cobradoFacturado / pnl.facturadoTotal) * 100))
      : 0;
  const salesVsBilledDiff = pnl.ingresosVentas - pnl.facturadoTotal;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[20px] font-bold text-slate-50">Estado de Resultados</h2>
          <p className="text-[12.5px] text-slate-400">
            Gastos operativos unificados de ambas hojas por tipo de gasto; los impuestos se descuentan después
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {pnl.impuestosFacturados > 0 && (
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-700/80 bg-[#141C2C] px-3 py-2 text-[12px] text-slate-300 hover:border-slate-600 transition-colors">
              <input
                type="checkbox"
                checked={includeInvoiceTaxes}
                onChange={(e) => setIncludeInvoiceTaxes(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-600 bg-slate-800 accent-cyan-500"
              />
              <span>Sumar imp. de facturas</span>
            </label>
          )}
          <button
            type="button"
            onClick={toggleExpandAll}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-[#141C2C] px-3 py-2 text-[12px] font-medium text-slate-300 hover:border-slate-600 hover:text-white transition-colors whitespace-nowrap"
          >
            {allExpanded ? 'Contraer detalle' : 'Expandir detalle'}
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700/80 bg-[#141C2C] px-3.5 py-2 text-[12.5px] font-medium text-slate-200 hover:border-cyan-500/40 hover:text-white transition-colors whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5 text-cyan-400" />
            Exportar CSV
          </button>
        </div>
      </div>

      {/* Warning if cost data missing */}
      {pnl.ventasCount > 0 && !pnl.hasSalesProfitData && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-2.5 text-[12px] text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <span>
            No se detectaron valores en las columnas <strong>Costo</strong> ni <strong>Utilidad</strong> de la hoja de ventas. La utilidad bruta se muestra igual a los ingresos totales.
          </span>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="dash-card rounded-xl p-4">
          <div className="flex items-center justify-between text-[12px] text-slate-400">
            <span>Ingresos por Ventas</span>
            <TrendingUp className="h-4 w-4 text-cyan-400" />
          </div>
          <p className="mt-2 text-[23px] font-bold text-slate-50 tabular-nums">
            {formatCurrency(pnl.ingresosVentas)}
          </p>
          <p className="mt-1 text-[11.5px] text-slate-400 tabular-nums">
            {pnl.ventasCount} operaciones registradas
          </p>
        </div>

        <div className="dash-card rounded-xl p-4">
          <div className="flex items-center justify-between text-[12px] text-slate-400">
            <span>Utilidad Bruta</span>
            <Scale className="h-4 w-4 text-blue-400" />
          </div>
          <p className="mt-2 text-[23px] font-bold text-blue-300 tabular-nums">
            {formatCurrency(pnl.utilidadBruta)}
          </p>
          <p className="mt-1 text-[11.5px] text-slate-400 tabular-nums">
            Margen bruto: <strong className="text-blue-300">{formatPct(pnl.margenBrutoPct)}</strong>
          </p>
        </div>

        <div className="dash-card rounded-xl p-4">
          <div className="flex items-center justify-between text-[12px] text-slate-400">
            <span>Gastos Operativos</span>
            <TrendingDown className="h-4 w-4 text-rose-400" />
          </div>
          <p className="mt-2 text-[23px] font-bold text-rose-400 tabular-nums">
            {formatCurrency(pnl.gastosOperativosTotal)}
          </p>
          <p className="mt-1 text-[11.5px] text-slate-400 tabular-nums">
            Ambas hojas sin impuestos
            {pnl.totalImpuestosDescontados > 0 && (
              <> · Imp.: <strong className="text-purple-300">{formatCurrency(pnl.totalImpuestosDescontados)}</strong></>
            )}
          </p>
        </div>

        <div
          className={`dash-card rounded-xl p-4 border ${
            pnl.utilidadNeta >= 0 ? 'border-emerald-500/30' : 'border-rose-500/35'
          }`}
        >
          <div className="flex items-center justify-between text-[12px] text-slate-400">
            <span>Utilidad Neta</span>
            <Wallet
              className={`h-4 w-4 ${pnl.utilidadNeta >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}
            />
          </div>
          <p
            className={`mt-2 text-[23px] font-bold tabular-nums ${
              pnl.utilidadNeta >= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {formatCurrency(pnl.utilidadNeta)}
          </p>
          <p className="mt-1 text-[11.5px] text-slate-400 tabular-nums">
            Margen neto:{' '}
            <strong className={pnl.utilidadNeta >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
              {formatPct(pnl.margenNetoPct)}
            </strong>
          </p>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Resumen / Puente de Resultados */}
        <div className="dash-card rounded-xl p-5 xl:col-span-5">
          <div className="mb-4">
            <h3 className="text-[14.5px] font-semibold text-slate-100">
              Puente del Resultado (Bs.)
            </h3>
            <p className="text-[11.5px] text-slate-400">
              Ingresos → Costo → Util. Bruta → Gastos Op. → Util. Op. → Impuestos → Util. Neta
            </p>
          </div>
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={pnl.summaryBars}
                margin={{ top: 8, right: 8, left: 0, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: '#94A3B8', fontSize: 10.5 }}
                  axisLine={{ stroke: '#1E293B' }}
                  tickLine={false}
                  interval={0}
                />
                <YAxis
                  width={60}
                  tickFormatter={(v) => formatCompactCurrency(Number(v))}
                  tick={{ fill: '#94A3B8', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <ReferenceLine y={0} stroke="#334155" />
                <Tooltip
                  cursor={{ fill: 'rgba(148,163,184,0.08)' }}
                  contentStyle={{
                    backgroundColor: '#0F172A',
                    borderColor: '#334155',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: '#F1F5F9',
                  }}
                  formatter={(value: unknown) => [formatCurrency(Number(value)), 'Monto']}
                />
                <Bar dataKey="value" radius={[5, 5, 0, 0]} maxBarSize={38}>
                  {pnl.summaryBars.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Monthly Trend */}
        <div className="dash-card rounded-xl p-5 xl:col-span-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-[14.5px] font-semibold text-slate-100">
                Evolución Mensual de Resultados
              </h3>
              <p className="text-[11.5px] text-slate-400">
                Ingresos frente a costos, gastos operativos e impuestos (ambas hojas) y utilidad neta
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-cyan-500" />
                Ingresos
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-rose-500" />
                Costos + Gastos + Imp.
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-0.5 w-3.5 bg-emerald-400" />
                Util. Neta
              </span>
            </div>
          </div>

          <div className="h-[250px] w-full">
            {pnl.monthlySeries.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={pnl.monthlySeries}
                  margin={{ top: 8, right: 12, left: 0, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: '#94A3B8', fontSize: 11 }}
                    axisLine={{ stroke: '#1E293B' }}
                    tickLine={false}
                  />
                  <YAxis
                    width={60}
                    tickFormatter={(v) => formatCompactCurrency(Number(v))}
                    tick={{ fill: '#94A3B8', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <ReferenceLine y={0} stroke="#334155" />
                  <Tooltip
                    cursor={{ fill: 'rgba(148,163,184,0.08)' }}
                    contentStyle={{
                      backgroundColor: '#0F172A',
                      borderColor: '#334155',
                      borderRadius: '10px',
                      fontSize: '12px',
                      color: '#F1F5F9',
                    }}
                    formatter={(value: unknown, name: unknown) => {
                      const label =
                        name === 'ingresos'
                          ? 'Ingresos'
                          : name === 'costosYGastos'
                          ? 'Costos + Gastos + Imp.'
                          : 'Utilidad Neta';
                      return [formatCurrency(Number(value)), label];
                    }}
                  />
                  <Bar dataKey="ingresos" fill="#06B6D4" radius={[4, 4, 0, 0]} maxBarSize={26} />
                  <Bar dataKey="costosYGastos" fill="#F43F5E" radius={[4, 4, 0, 0]} maxBarSize={26} />
                  <Line
                    type="monotone"
                    dataKey="utilidadNeta"
                    stroke="#10B981"
                    strokeWidth={2.5}
                    dot={{ r: 3.5, fill: '#10B981', strokeWidth: 0 }}
                    activeDot={{ r: 5 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-[12.5px] text-slate-400">
                No hay registros con fecha válida para graficar evolución mensual.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Formal Income Statement Table */}
      <div className="dash-card rounded-xl p-5 overflow-hidden">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-[15px] font-semibold text-slate-100">
              Estado de Resultados Detallado (Análisis Vertical)
            </h3>
            <p className="text-[11.5px] text-slate-400">
              Gastos Operativos agrupa las hojas <strong>gastos</strong> y <strong>gastos_externos</strong> según la columna <strong>Tipo de Gasto</strong>; la categoría <strong>Impuestos</strong> se descuenta después de la Utilidad Operativa
            </p>
          </div>
          {q && (
            <span className="rounded-md border border-cyan-500/35 bg-cyan-500/10 px-2.5 py-1 text-[11px] text-cyan-200">
              Filtrando detalle por: “{searchQuery.trim()}”
            </span>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-slate-800 text-[12px] text-slate-400 font-medium">
                <th className="py-2.5 pr-4">Concepto</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Registros</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Monto (Bs.)</th>
                <th className="py-2.5 pl-4 w-[190px] whitespace-nowrap">% s/ Ventas</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/65">
              {/* Ingresos Operativos */}
              <tr
                onClick={() => setExpanded((p) => ({ ...p, ingresos: !p.ingresos }))}
                className="cursor-pointer bg-cyan-500/[0.04] hover:bg-cyan-500/[0.08] transition-colors"
              >
                <td className="py-3 pr-4 font-semibold text-slate-50">
                  <span className="inline-flex items-center gap-2">
                    {expanded.ingresos ? (
                      <ChevronDown className="h-4 w-4 text-cyan-400" />
                    ) : (
                      <ChevronRight className="h-4 w-4 text-cyan-400" />
                    )}
                    <span className="text-cyan-400 font-bold">(+)</span>
                    Ingresos Operativos (Ventas)
                  </span>
                </td>
                <td className="py-3 px-3 text-right text-slate-400 tabular-nums">{pnl.ventasCount}</td>
                <td className="py-3 px-3 text-right font-bold text-cyan-300 tabular-nums whitespace-nowrap">
                  {formatCurrency(pnl.ingresosVentas)}
                </td>
                <td className="py-3 pl-4">
                  <PercentBar value={pnl.ingresosVentas > 0 ? 100 : 0} colorClass="bg-cyan-500" />
                </td>
              </tr>
              {expanded.ingresos &&
                filteredIngresos.map((item) => (
                  <tr key={`ing-${item.label}`} className="bg-[#0E1525]/60 hover:bg-slate-800/35">
                    <td className="py-2 pr-4 pl-11 text-[12.5px] text-slate-300">{item.label}</td>
                    <td className="py-2 px-3 text-right text-[12px] text-slate-500 tabular-nums">{item.count}</td>
                    <td className="py-2 px-3 text-right text-[12.5px] text-slate-200 tabular-nums whitespace-nowrap">
                      {formatCurrency(item.amount)}
                    </td>
                    <td className="py-2 pl-4">
                      <PercentBar value={pctOf(item.amount, pnl.ingresosVentas)} colorClass="bg-cyan-500/70" />
                    </td>
                  </tr>
                ))}

              {/* Costo de Ventas */}
              <tr className="hover:bg-slate-800/30 transition-colors">
                <td className="py-3 pr-4 pl-6 font-medium text-slate-200">
                  <span className="inline-flex items-center gap-2">
                    <span className="text-amber-400 font-bold">(-)</span>
                    Costo de Ventas (CMV)
                  </span>
                </td>
                <td className="py-3 px-3 text-right text-slate-400 tabular-nums">{pnl.ventasCount}</td>
                <td className="py-3 px-3 text-right font-semibold text-amber-400 tabular-nums whitespace-nowrap">
                  {pnl.costoVentas > 0 ? `-${formatCurrency(pnl.costoVentas)}` : formatCurrency(0)}
                </td>
                <td className="py-3 pl-4">
                  <PercentBar value={pctOf(pnl.costoVentas, pnl.ingresosVentas)} colorClass="bg-amber-500" />
                </td>
              </tr>

              {/* Optional reconciliation adjustment */}
              {Math.abs(pnl.ajusteUtilidad) > 0.5 && (
                <tr className="hover:bg-slate-800/30 transition-colors">
                  <td className="py-2.5 pr-4 pl-6 text-[12.5px] text-slate-300">
                    <span className="inline-flex items-center gap-2">
                      <span className="text-slate-400 font-bold">(±)</span>
                      Ajuste / Dif. columna Utilidad en hoja ventas
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-right text-slate-500">—</td>
                  <td
                    className={`py-2.5 px-3 text-right text-[12.5px] font-medium tabular-nums whitespace-nowrap ${
                      pnl.ajusteUtilidad >= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {formatCurrency(pnl.ajusteUtilidad)}
                  </td>
                  <td className="py-2.5 pl-4">
                    <PercentBar
                      value={pctOf(Math.abs(pnl.ajusteUtilidad), pnl.ingresosVentas)}
                      colorClass="bg-slate-500"
                    />
                  </td>
                </tr>
              )}

              {/* UTILIDAD BRUTA */}
              <tr className="bg-blue-500/10 border-t border-b border-blue-500/25">
                <td className="py-3 pr-4 pl-2 font-bold text-blue-200 tracking-wide">
                  = UTILIDAD BRUTA
                </td>
                <td className="py-3 px-3 text-right text-slate-500">—</td>
                <td className="py-3 px-3 text-right font-bold text-blue-200 text-[14px] tabular-nums whitespace-nowrap">
                  {formatCurrency(pnl.utilidadBruta)}
                </td>
                <td className="py-3 pl-4">
                  <PercentBar value={pnl.margenBrutoPct} colorClass="bg-blue-500" bold />
                </td>
              </tr>

              {/* Gastos Operativos (Ambas hojas sin impuestos) */}
              <tr
                onClick={() => setExpanded((p) => ({ ...p, gastosOp: !p.gastosOp }))}
                className="cursor-pointer hover:bg-rose-500/[0.06] transition-colors"
              >
                <td className="py-3 pr-4 font-semibold text-slate-100">
                  <div className="flex flex-col">
                    <span className="inline-flex items-center gap-2">
                      {expanded.gastosOp ? (
                        <ChevronDown className="h-4 w-4 text-rose-400" />
                      ) : (
                        <ChevronRight className="h-4 w-4 text-rose-400" />
                      )}
                      <span className="text-rose-400 font-bold">(-)</span>
                      Gastos Operativos (por tipo de gasto, sin impuestos)
                    </span>
                    <span className="pl-11 text-[11px] font-normal text-slate-400 tabular-nums">
                      Hoja gastos: {formatCurrency(pnl.gastosOpInternos)} · Hoja gastos_externos:{' '}
                      {formatCurrency(pnl.gastosOpExternos)}
                    </span>
                  </div>
                </td>
                <td className="py-3 px-3 text-right text-slate-400 tabular-nums">{pnl.gastosOpCount}</td>
                <td className="py-3 px-3 text-right font-semibold text-rose-400 tabular-nums whitespace-nowrap">
                  {pnl.gastosOperativosTotal > 0
                    ? `-${formatCurrency(pnl.gastosOperativosTotal)}`
                    : formatCurrency(0)}
                </td>
                <td className="py-3 pl-4">
                  <PercentBar
                    value={pctOf(pnl.gastosOperativosTotal, pnl.ingresosVentas)}
                    colorClass="bg-rose-500"
                  />
                </td>
              </tr>
              {expanded.gastosOp &&
                filteredGastosOp.map((item) => (
                  <tr key={`gop-${item.label}`} className="bg-[#0E1525]/60 hover:bg-slate-800/35">
                    <td className="py-2 pr-4 pl-11 text-[12.5px] text-slate-300">
                      <span className="inline-flex items-center gap-2">
                        <span>{item.label}</span>
                        <OriginLabel origin={item.origin} />
                      </span>
                    </td>
                    <td className="py-2 px-3 text-right text-[12px] text-slate-500 tabular-nums">
                      {item.count}
                    </td>
                    <td className="py-2 px-3 text-right text-[12.5px] text-rose-300/90 tabular-nums whitespace-nowrap">
                      -{formatCurrency(item.amount)}
                    </td>
                    <td className="py-2 pl-4">
                      <PercentBar
                        value={pctOf(item.amount, pnl.ingresosVentas)}
                        colorClass="bg-rose-500/70"
                      />
                    </td>
                  </tr>
                ))}

              {/* UTILIDAD OPERATIVA (EBIT / ANTES DE IMPUESTOS) */}
              <tr className="bg-indigo-500/10 border-t border-b border-indigo-500/25">
                <td className="py-3 pr-4 pl-2 font-bold text-indigo-200 tracking-wide">
                  = UTILIDAD OPERATIVA (Antes de Impuestos)
                </td>
                <td className="py-3 px-3 text-right text-slate-500">—</td>
                <td
                  className={`py-3 px-3 text-right text-[14px] font-bold tabular-nums whitespace-nowrap ${
                    pnl.utilidadOperativa >= 0 ? 'text-indigo-200' : 'text-rose-400'
                  }`}
                >
                  {formatCurrency(pnl.utilidadOperativa)}
                </td>
                <td className="py-3 pl-4">
                  <PercentBar
                    value={pnl.margenOperativoPct}
                    colorClass={pnl.utilidadOperativa >= 0 ? 'bg-indigo-400' : 'bg-rose-500'}
                    bold
                  />
                </td>
              </tr>

              {/* IMPUESTOS (descontados después desde ambas hojas de gastos) */}
              <tr
                onClick={() => setExpanded((p) => ({ ...p, impuestos: !p.impuestos }))}
                className="cursor-pointer hover:bg-purple-500/[0.08] transition-colors"
              >
                <td className="py-3 pr-4 font-semibold text-purple-200">
                  <span className="inline-flex items-center gap-2">
                    {expanded.impuestos ? (
                      <ChevronDown className="h-4 w-4 text-purple-400" />
                    ) : (
                      <ChevronRight className="h-4 w-4 text-purple-400" />
                    )}
                    <span className="text-purple-400 font-bold">(-)</span>
                    Impuestos (clasificados desde ambas hojas de gastos)
                  </span>
                </td>
                <td className="py-3 px-3 text-right text-slate-400 tabular-nums">
                  {pnl.impuestosGastosCount}
                </td>
                <td className="py-3 px-3 text-right font-semibold text-purple-300 tabular-nums whitespace-nowrap">
                  {pnl.impuestosGastosTotal > 0
                    ? `-${formatCurrency(pnl.impuestosGastosTotal)}`
                    : formatCurrency(0)}
                </td>
                <td className="py-3 pl-4">
                  <PercentBar
                    value={pctOf(pnl.impuestosGastosTotal, pnl.ingresosVentas)}
                    colorClass="bg-purple-500"
                  />
                </td>
              </tr>
              {expanded.impuestos &&
                filteredImpuestos.map((item) => (
                  <tr key={`tax-${item.label}`} className="bg-[#0E1525]/60 hover:bg-slate-800/35">
                    <td className="py-2 pr-4 pl-11 text-[12.5px] text-purple-200/90">
                      <span className="inline-flex items-center gap-2">
                        <span>{item.label}</span>
                        <OriginLabel origin={item.origin} />
                      </span>
                    </td>
                    <td className="py-2 px-3 text-right text-[12px] text-slate-500 tabular-nums">
                      {item.count}
                    </td>
                    <td className="py-2 px-3 text-right text-[12.5px] text-purple-300 tabular-nums whitespace-nowrap">
                      -{formatCurrency(item.amount)}
                    </td>
                    <td className="py-2 pl-4">
                      <PercentBar
                        value={pctOf(item.amount, pnl.ingresosVentas)}
                        colorClass="bg-purple-400/80"
                      />
                    </td>
                  </tr>
                ))}
              {expanded.impuestos && filteredImpuestos.length === 0 && (
                <tr className="bg-[#0E1525]/50">
                  <td colSpan={4} className="py-2.5 pl-11 pr-4 text-[12px] text-slate-400">
                    {q
                      ? 'Ningún impuesto coincide con la búsqueda.'
                      : 'No se encontraron filas con tipo de gasto "Impuestos" en este rango de fechas.'}
                  </td>
                </tr>
              )}

              {/* Optional Invoice Taxes Row */}
              {includeInvoiceTaxes && pnl.impuestosFacturados > 0 && (
                <tr className="hover:bg-slate-800/30 transition-colors">
                  <td className="py-3 pr-4 pl-6 font-medium text-purple-200">
                    <span className="inline-flex items-center gap-2">
                      <span className="text-purple-400 font-bold">(-)</span>
                      Impuestos Facturados adicionales (hoja ventas_facturas)
                    </span>
                  </td>
                  <td className="py-3 px-3 text-right text-slate-400 tabular-nums">
                    {pnl.facturasCount}
                  </td>
                  <td className="py-3 px-3 text-right font-semibold text-purple-300 tabular-nums whitespace-nowrap">
                    -{formatCurrency(pnl.impuestosFacturados)}
                  </td>
                  <td className="py-3 pl-4">
                    <PercentBar
                      value={pctOf(pnl.impuestosFacturados, pnl.ingresosVentas)}
                      colorClass="bg-purple-500/80"
                    />
                  </td>
                </tr>
              )}

              {/* UTILIDAD NETA FINAL */}
              <tr
                className={`border-t-2 ${
                  pnl.utilidadNeta >= 0
                    ? 'border-emerald-500/50 bg-emerald-500/10'
                    : 'border-rose-500/50 bg-rose-500/10'
                }`}
              >
                <td className="py-3.5 pr-4 pl-2 text-[14px] font-bold text-slate-50 tracking-wide">
                  = UTILIDAD NETA DEL PERIODO
                </td>
                <td className="py-3.5 px-3 text-right text-slate-400">—</td>
                <td
                  className={`py-3.5 px-3 text-right text-[16px] font-bold tabular-nums whitespace-nowrap ${
                    pnl.utilidadNeta >= 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {formatCurrency(pnl.utilidadNeta)}
                </td>
                <td className="py-3.5 pl-4">
                  <PercentBar
                    value={pnl.margenNetoPct}
                    colorClass={pnl.utilidadNeta >= 0 ? 'bg-emerald-500' : 'bg-rose-500'}
                    bold
                  />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Bottom Analysis Grid */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Top Expense Drivers */}
        <div className="dash-card rounded-xl p-5 xl:col-span-6">
          <div className="mb-4">
            <h3 className="text-[14.5px] font-semibold text-slate-100">
              Principales Tipos de Gasto (Ambas Hojas)
            </h3>
            <p className="text-[11.5px] text-slate-400">
              Participación sobre el total de egresos ({formatCurrency(pnl.totalEgresosAmbasHojas)})
            </p>
          </div>
          {filteredDrivers.length > 0 ? (
            <div className="space-y-3">
              {filteredDrivers.map((driver) => {
                const share = pctOf(driver.amount, pnl.totalEgresosAmbasHojas);
                return (
                  <div key={`${driver.isTax ? 'tax' : 'op'}-${driver.label}`} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-[12.5px]">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="truncate font-medium text-slate-100">{driver.label}</span>
                        <span
                          className={`shrink-0 text-[10.5px] font-medium ${
                            driver.isTax ? 'text-purple-400' : 'text-rose-400'
                          }`}
                        >
                          {driver.isTax ? 'Impuesto' : 'Operativo'}
                        </span>
                        <OriginLabel origin={driver.origin} />
                      </div>
                      <span className="shrink-0 tabular-nums text-slate-200 font-semibold">
                        {formatCurrency(driver.amount)}{' '}
                        <span className="text-[11px] font-normal text-slate-400">
                          ({formatPct(share)})
                        </span>
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-800/90 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          driver.isTax ? 'bg-purple-500' : 'bg-rose-500'
                        }`}
                        style={{ width: `${Math.min(100, Math.max(2, share))}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="py-8 text-center text-[12.5px] text-slate-400">
              No hay gastos registrados en el periodo seleccionado.
            </p>
          )}
        </div>

        {/* Conciliación de Facturación y Caja */}
        <div className="dash-card rounded-xl p-5 xl:col-span-6 flex flex-col justify-between gap-4">
          <div>
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-[14.5px] font-semibold text-slate-100">
                  Conciliación de Facturación y Cobranza
                </h3>
                <p className="text-[11.5px] text-slate-400">
                  Referencia fiscal de la hoja ventas_facturas ({pnl.facturasCount} facturas)
                </p>
              </div>
              <FileText className="h-5 w-5 text-cyan-400/80 shrink-0" />
            </div>

            <div className="grid grid-cols-2 gap-3 text-[12.5px]">
              <div className="rounded-lg border border-slate-800 bg-[#0E1525]/75 p-3">
                <span className="text-[11px] text-slate-400">Subtotal Facturado</span>
                <p className="mt-1 text-[16px] font-bold text-slate-100 tabular-nums">
                  {formatCurrency(pnl.subtotalFacturado)}
                </p>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#0E1525]/75 p-3">
                <span className="text-[11px] text-slate-400">Impuestos (Facturas)</span>
                <p className="mt-1 text-[16px] font-bold text-purple-300 tabular-nums">
                  {formatCurrency(pnl.impuestosFacturados)}
                </p>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#0E1525]/75 p-3">
                <span className="text-[11px] text-slate-400">Total Facturado</span>
                <p className="mt-1 text-[16px] font-bold text-cyan-300 tabular-nums">
                  {formatCurrency(pnl.facturadoTotal)}
                </p>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#0E1525]/75 p-3">
                <span className="text-[11px] text-slate-400">Ventas no facturadas / Dif.</span>
                <p
                  className={`mt-1 text-[16px] font-bold tabular-nums ${
                    Math.abs(salesVsBilledDiff) < 1 ? 'text-emerald-400' : 'text-amber-300'
                  }`}
                >
                  {formatCurrency(salesVsBilledDiff)}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-slate-800 bg-[#0E1525]/75 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between text-[12px]">
              <span className="font-medium text-slate-300">Efectividad de Cobranza</span>
              <span className="font-bold text-emerald-400 tabular-nums">{collectionPct}% cobrado</span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-slate-800 overflow-hidden flex">
              <div
                className="h-full bg-emerald-500 transition-all"
                style={{ width: `${collectionPct}%` }}
              />
              <div
                className="h-full bg-amber-500/80 transition-all"
                style={{ width: `${Math.max(0, 100 - collectionPct)}%` }}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] tabular-nums">
              <span className="text-emerald-400">
                Cobrado: <strong>{formatCurrency(pnl.cobradoFacturado)}</strong>
              </span>
              <span className="text-amber-400">
                Por cobrar: <strong>{formatCurrency(pnl.porCobrarFacturado)}</strong>
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function OriginLabel({ origin }: { origin?: ExpenseOrigin }) {
  if (!origin) return null;
  const color =
    origin === 'Ambos'
      ? 'text-cyan-400'
      : origin === 'Externo'
      ? 'text-amber-400/90'
      : 'text-slate-500';
  return <span className={`text-[10.5px] font-normal ${color}`}>({origin})</span>;
}

function PercentBar({
  value,
  colorClass,
  bold = false,
}: {
  value: number;
  colorClass: string;
  bold?: boolean;
}) {
  const safe = Number.isFinite(value) ? value : 0;
  const widthPct = Math.min(100, Math.max(0, Math.abs(safe)));
  return (
    <div className="flex items-center gap-2.5">
      <div className="h-1.5 flex-1 rounded-full bg-slate-800 overflow-hidden min-w-[64px]">
        <div className={`h-full rounded-full ${colorClass}`} style={{ width: `${widthPct}%` }} />
      </div>
      <span
        className={`w-12 text-right text-[12px] tabular-nums ${
          bold ? 'font-bold text-slate-50' : 'text-slate-300'
        }`}
      >
        {formatPct(safe)}
      </span>
    </div>
  );
}
