import {
  AlertTriangle,
  ArrowUpDown,
  PieChart as PieIcon,
  Ticket,
  TrendingDown,
  TrendingUp,
  Wrench,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DashboardMetrics, NavSection } from '../types/sheets';
import { formatCompactCurrency, formatCurrency, formatNumber } from '../utils/format';

interface OverviewViewProps {
  metrics: DashboardMetrics;
  searchQuery: string;
  isDemoMode?: boolean;
  onNavigate: (section: NavSection, options?: { lowStockOnly?: boolean }) => void;
}

type TeamSortKey = 'vendedor' | 'totalVentas' | 'diffPromedio';

function Sparkline({
  values,
  strokeStart,
  strokeEnd,
  fillId,
}: {
  values: { v: number }[];
  strokeStart: string;
  strokeEnd: string;
  fillId: string;
}) {
  const width = 92;
  const height = 38;
  const nums = values.map((p) => p.v);
  const min = Math.min(...nums);
  const max = Math.max(...nums);
  const range = max - min || 1;

  const coords = nums.map((val, i) => {
    const x = (i / Math.max(nums.length - 1, 1)) * (width - 8) + 4;
    const y = height - 6 - ((val - min) / range) * (height - 14);
    return { x, y };
  });

  // Smooth cubic path
  const linePath = coords.reduce((acc, pt, idx) => {
    if (idx === 0) return `M ${pt.x} ${pt.y}`;
    const prev = coords[idx - 1];
    const cx = (prev.x + pt.x) / 2;
    return `${acc} C ${cx} ${prev.y}, ${cx} ${pt.y}, ${pt.x} ${pt.y}`;
  }, '');

  const areaPath = `${linePath} L ${coords[coords.length - 1].x} ${height} L ${coords[0].x} ${height} Z`;

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="overflow-visible shrink-0">
      <defs>
        <linearGradient id={`line-${fillId}`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={strokeStart} />
          <stop offset="100%" stopColor={strokeEnd} />
        </linearGradient>
        <linearGradient id={`area-${fillId}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={strokeEnd} stopOpacity="0.28" />
          <stop offset="100%" stopColor={strokeEnd} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#area-${fillId})`} />
      <path
        d={linePath}
        fill="none"
        stroke={`url(#line-${fillId})`}
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function MarginGauge({ percent }: { percent: number }) {
  const clamped = Math.max(0, Math.min(100, percent));
  // Gauge maps 0..40% net margin onto 180deg arc so 23.6% sits cleanly near the upper middle-right
  const ratio = Math.min(1, clamped / 40);
  const angleDeg = 180 - ratio * 180;
  const angleRad = (angleDeg * Math.PI) / 180;
  const cx = 46;
  const cy = 44;
  const r = 30;
  const needleLen = 21;
  const nx = cx + Math.cos(angleRad) * needleLen;
  const ny = cy - Math.sin(angleRad) * needleLen;

  return (
    <svg width="92" height="50" viewBox="0 0 92 50" className="shrink-0">
      <defs>
        <linearGradient id="marginGaugeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#3B82F6" />
          <stop offset="50%" stopColor="#06B6D4" />
          <stop offset="100%" stopColor="#10B981" />
        </linearGradient>
      </defs>
      {/* Background arc */}
      <path
        d="M 16 44 A 30 30 0 0 1 76 44"
        fill="none"
        stroke="#243248"
        strokeWidth="8"
        strokeLinecap="round"
      />
      {/* Active gradient arc */}
      <path
        d="M 16 44 A 30 30 0 0 1 76 44"
        fill="none"
        stroke="url(#marginGaugeGrad)"
        strokeWidth="8"
        strokeLinecap="round"
        strokeDasharray={`${Math.PI * 30 * ratio} 120`}
      />
      {/* Needle */}
      <line
        x1={cx}
        y1={cy}
        x2={nx}
        y2={ny}
        stroke="#E2E8F0"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <circle cx={cx} cy={cy} r="3.5" fill="#E2E8F0" />
    </svg>
  );
}

interface CustomTooltipPayloadItem {
  dataKey?: string;
  name?: string;
  value?: number;
  color?: string;
  payload?: { mes?: string; meta?: number; ventas?: number };
}

function SalesVsMetaTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: CustomTooltipPayloadItem[];
}) {
  if (!active || !payload || !payload.length) return null;
  const row = payload[0]?.payload;
  if (!row) return null;
  return (
    <div className="rounded-lg border border-slate-600/80 bg-[#0F172A]/95 px-3 py-2 shadow-xl backdrop-blur-sm">
      <p className="text-[12.5px] font-bold text-slate-50 tabular-nums">
        {formatCompactCurrency(row.ventas ?? 0)} Ventas
      </p>
      <p className="text-[11px] font-medium text-slate-400 tabular-nums">
        Meta {formatCompactCurrency(row.meta ?? 0)}
      </p>
    </div>
  );
}

function CashFlowTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: CustomTooltipPayloadItem[];
  label?: string;
}) {
  if (!active || !payload || !payload.length) return null;
  return (
    <div className="rounded-lg border border-slate-700 bg-[#0F172A]/95 px-3 py-2.5 shadow-xl text-[11.5px]">
      <p className="mb-1.5 font-semibold text-slate-100">{label}</p>
      <div className="space-y-1">
        {payload.map((entry, idx) => (
          <div key={idx} className="flex items-center justify-between gap-4 tabular-nums">
            <span className="flex items-center gap-1.5 text-slate-300">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: entry.color }}
              />
              {entry.name}
            </span>
            <span className="font-semibold text-slate-50">
              {formatCompactCurrency(Number(entry.value ?? 0))}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function DonutLabel({
  cx,
  cy,
  midAngle,
  innerRadius,
  outerRadius,
  percent,
}: {
  cx?: number;
  cy?: number;
  midAngle?: number;
  innerRadius?: number;
  outerRadius?: number;
  percent?: number;
}) {
  if (
    cx === undefined ||
    cy === undefined ||
    midAngle === undefined ||
    innerRadius === undefined ||
    outerRadius === undefined ||
    percent === undefined
  ) {
    return null;
  }
  const rad = Math.PI / 180;
  const radius = innerRadius + (outerRadius - innerRadius) * 0.52;
  const x = cx + radius * Math.cos(-midAngle * rad);
  const y = cy + radius * Math.sin(-midAngle * rad);

  if (percent < 0.08) return null;
  return (
    <text
      x={x}
      y={y}
      fill="#F8FAFC"
      textAnchor="middle"
      dominantBaseline="central"
      fontSize="12"
      fontWeight="700"
      className="tabular-nums"
    >
      {`${Math.round(percent * 100)}%`}
    </text>
  );
}

export function OverviewView({
  metrics,
  searchQuery,
  isDemoMode = false,
  onNavigate,
}: OverviewViewProps) {
  const [sortKey, setSortKey] = useState<TeamSortKey>('totalVentas');
  const [sortAsc, setSortAsc] = useState(false);
  const [hoveredFunnel, setHoveredFunnel] = useState<number | null>(null);
  const [hoveredMonth, setHoveredMonth] = useState<string>('Oct');

  const activeSalesPoint = useMemo(() => {
    return (
      metrics.ventasVsMeta.find((p) => p.mes === hoveredMonth) ??
      metrics.ventasVsMeta.find((p) => p.isCurrent) ??
      metrics.ventasVsMeta[metrics.ventasVsMeta.length - 1]
    );
  }, [metrics.ventasVsMeta, hoveredMonth]);

  const sellerOverview = useMemo(() => {
    const map = new Map<string, { vendedor: string; totalVentas: number; operaciones: number }>();
    metrics.ventasConsolidadas.forEach((v) => {
      const name = (v.Vendedor || 'Sin vendedor').trim() || 'Sin vendedor';
      const key = name.toLowerCase();
      const curr = map.get(key) ?? { vendedor: name, totalVentas: 0, operaciones: 0 };
      curr.totalVentas += v.Total;
      curr.operaciones += 1;
      map.set(key, curr);
    });

    const allSellers = Array.from(map.values());
    const totalTeamSales = allSellers.reduce((s, r) => s + r.totalVentas, 0);
    const avgSales = allSellers.length > 0 ? totalTeamSales / allSellers.length : 0;
    const maxSales = allSellers.reduce((m, r) => Math.max(m, r.totalVentas), 0) || 1;

    const enriched = allSellers.map((s) => {
      const diffPromedio = s.totalVentas - avgSales;
      const pctVsPromedio = avgSales > 0 ? ((s.totalVentas - avgSales) / avgSales) * 100 : 0;
      return {
        ...s,
        diffPromedio,
        pctVsPromedio,
        superoPromedio: s.totalVentas >= avgSales,
        widthPct: Math.max(6, Math.round((s.totalVentas / maxSales) * 100)),
      };
    });

    const q = searchQuery.trim().toLowerCase();
    const filtered = q ? enriched.filter((s) => s.vendedor.toLowerCase().includes(q)) : enriched;

    const sorted = [...filtered].sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      if (typeof av === 'number' && typeof bv === 'number') {
        return sortAsc ? av - bv : bv - av;
      }
      return sortAsc
        ? String(av).localeCompare(String(bv))
        : String(bv).localeCompare(String(av));
    });

    const aboveCount = enriched.filter((s) => s.superoPromedio).length;

    return {
      rows: sorted,
      totalCount: enriched.length,
      aboveCount,
      avgSales,
    };
  }, [metrics.ventasConsolidadas, searchQuery, sortKey, sortAsc]);

  const handleSort = (key: TeamSortKey) => {
    if (sortKey === key) {
      setSortAsc((v) => !v);
    } else {
      setSortKey(key);
      setSortAsc(false);
    }
  };

  const maxWorkshopCount = Math.max(
    metrics.tallerEstados.enDiagnostico,
    metrics.tallerEstados.esperandoRepuesto,
    metrics.tallerEstados.listoEntrega,
    1
  );

  // Position of the pinned callout over October when not hovering another month
  const octCalloutIndex = metrics.ventasVsMeta.findIndex((p) => p.mes === 'Oct');
  const defaultCalloutVisible = hoveredMonth === 'Oct' && octCalloutIndex >= 0;

  return (
    <div className="space-y-4">
      {!isDemoMode && metrics.ingresosTotales === 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-[12.5px] text-amber-200">
          <div className="flex items-center gap-2.5 min-w-0">
            <AlertTriangle className="h-4.5 w-4.5 shrink-0 text-amber-400" />
            <span>
              No se detectaron montos en tu hoja de <strong>ventas</strong> (Ingresos Totales en <strong>Bs. 0</strong>). Revisa el diagnóstico de pestañas y columnas en Configuración para asignar los nombres reales.
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('configuracion')}
            className="rounded-lg border border-amber-400/50 bg-amber-500/20 px-3 py-1.5 text-[12px] font-semibold text-amber-100 hover:bg-amber-500/30 transition-colors whitespace-nowrap"
          >
            Analizar hoja en Configuración
          </button>
        </div>
      )}

      {/* ROW 1: 5 KPI CARDS */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5" aria-label="Indicadores clave">
        {/* Card 1: Ingresos Totales */}
        <article
          onClick={() => onNavigate('ventas')}
          className="dash-card dash-card-interactive cursor-pointer rounded-xl p-4 flex flex-col justify-between min-h-[128px]"
        >
          <div className="flex items-start justify-between gap-2">
            <h2 className="text-[12.5px] font-medium text-slate-300">Ingresos Totales</h2>
            <TrendingUp className="h-4 w-4 text-emerald-400 shrink-0" />
          </div>
          <div className="mt-2 flex items-end justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[26px] font-bold tracking-tight text-slate-50 leading-none tabular-nums">
                {formatCurrency(metrics.ingresosTotales)}
              </p>
              <p className="mt-2.5 text-[11.5px] font-medium whitespace-nowrap">
                <span className="text-emerald-400 tabular-nums">
                  +{metrics.ingresosDeltaPct.toFixed(1)}%
                </span>{' '}
                <span className="text-slate-400">vs mes ant.</span>
              </p>
            </div>
            <Sparkline
              values={metrics.ingresosSparkline}
              strokeStart="#06B6D4"
              strokeEnd="#10B981"
              fillId="ingresos"
            />
          </div>
        </article>

        {/* Card 2: Margen Neto */}
        <article
          onClick={() => onNavigate('facturacion')}
          className="dash-card dash-card-interactive cursor-pointer rounded-xl p-4 flex flex-col justify-between min-h-[128px]"
        >
          <div className="flex items-start justify-between gap-2">
            <h2 className="text-[12.5px] font-medium text-slate-300">Margen Neto</h2>
            <PieIcon className="h-4 w-4 text-cyan-400 shrink-0" />
          </div>
          <div className="mt-2 flex items-end justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[26px] font-bold tracking-tight text-slate-50 leading-none tabular-nums">
                {metrics.margenNetoPct.toFixed(1)}%
              </p>
              <p className="mt-2.5 text-[11.5px] font-medium text-slate-400 whitespace-nowrap truncate">
                {isDemoMode ? (
                  <>
                    Estable •{' '}
                    <span className="text-emerald-400 tabular-nums">
                      +{metrics.margenDeltaPct.toFixed(1)}%
                    </span>
                  </>
                ) : (
                  <>
                    Utilidad:{' '}
                    <span
                      className={`tabular-nums font-semibold ${
                        metrics.utilidadNeta >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {Math.abs(metrics.utilidadNeta) >= 100000
                        ? formatCompactCurrency(metrics.utilidadNeta)
                        : formatCurrency(metrics.utilidadNeta)}
                    </span>
                  </>
                )}
              </p>
            </div>
            <MarginGauge percent={metrics.margenNetoPct} />
          </div>
        </article>

        {/* Card 3: Órdenes de Reparación */}
        <article
          onClick={() => onNavigate('soporte')}
          className="dash-card dash-card-interactive cursor-pointer rounded-xl p-4 flex flex-col justify-between min-h-[128px]"
        >
          <div className="flex items-start justify-between gap-2">
            <h2 className="text-[12.5px] font-medium text-slate-300">Órdenes de Reparación</h2>
            <Wrench className="h-4 w-4 text-blue-400 shrink-0" />
          </div>
          <div className="mt-2">
            <p className="text-[26px] font-bold tracking-tight text-slate-50 leading-none tabular-nums">
              {formatNumber(metrics.ordenesReparacion)}
            </p>
            <div className="mt-2.5 flex items-center justify-between gap-2">
              <span className="text-[11.5px] font-medium text-slate-400 whitespace-nowrap tabular-nums">
                {metrics.slaPct}% SLA cumplido
              </span>
              <span className="inline-flex items-center rounded-md border border-emerald-500/35 bg-emerald-500/12 px-2 py-0.5 text-[11px] font-semibold text-emerald-400 whitespace-nowrap">
                Óptimo
              </span>
            </div>
          </div>
        </article>

        {/* Card 4: Ticket Promedio */}
        <article
          onClick={() => onNavigate('ventas')}
          className="dash-card dash-card-interactive cursor-pointer rounded-xl p-4 flex flex-col justify-between min-h-[128px]"
        >
          <div className="flex items-start justify-between gap-2">
            <h2 className="text-[12.5px] font-medium text-slate-300">Ticket Promedio</h2>
            <Ticket className="h-4 w-4 text-blue-400 shrink-0" />
          </div>
          <div className="mt-2 flex items-end justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[26px] font-bold tracking-tight text-slate-50 leading-none tabular-nums">
                {formatCurrency(metrics.ticketPromedio)}
              </p>
              <p className="mt-2.5 text-[11.5px] font-medium text-emerald-400 tabular-nums">
                +{metrics.ticketDeltaPct.toFixed(1)}%
              </p>
            </div>
            <Sparkline
              values={metrics.ticketSparkline}
              strokeStart="#3B82F6"
              strokeEnd="#60A5FA"
              fillId="ticket"
            />
          </div>
        </article>

        {/* Card 5: Stock Bajo */}
        <article
          onClick={() => onNavigate('inventario', { lowStockOnly: true })}
          className="dash-card dash-card-interactive cursor-pointer rounded-xl p-4 flex flex-col justify-between min-h-[128px]"
        >
          <div className="flex items-start justify-between gap-2">
            <h2 className="text-[12.5px] font-medium text-slate-300">Stock Bajo</h2>
            <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0" />
          </div>
          <div className="mt-2">
            <p className="text-[26px] font-bold tracking-tight text-slate-50 leading-none tabular-nums">
              {metrics.stockBajoCount} SKUs
            </p>
            <div className="mt-2.5">
              <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-400 whitespace-nowrap">
                <AlertTriangle className="h-3 w-3 shrink-0" />
                Atención requerida
              </span>
            </div>
          </div>
        </article>
      </section>

      {/* ROW 2: KEY CHARTS */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Panel Izquierdo Grande: Ventas vs. Meta Mensual */}
        <div className="dash-card rounded-xl p-5 lg:col-span-6 flex flex-col">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[15.5px] font-semibold text-slate-100">Ventas vs. Meta Mensual</h2>
            <div className="flex items-center gap-4 text-[12px] font-medium text-slate-300">
              <span className="flex items-center gap-1.5 whitespace-nowrap">
                <span className="h-2.5 w-2.5 rounded-full bg-[#18C4E0]" />
                Ventas Reales
              </span>
              <span className="flex items-center gap-1.5 whitespace-nowrap">
                <span className="inline-block w-3.5 border-t-2 border-dashed border-[#3B82F6]" />
                Meta Mensual
              </span>
            </div>
          </div>

          <div className="relative h-[245px] w-full">
            {/* Subtle pinned callout badge on default Oct highlight matching the reference */}
            {defaultCalloutVisible && activeSalesPoint && (
              <div className="pointer-events-none hidden sm:block absolute left-[58%] top-[14%] z-10 rounded-lg border border-slate-600/80 bg-[#101828]/95 px-2.5 py-1.5 shadow-xl backdrop-blur-sm">
                <p className="text-[12px] font-bold text-slate-50 tabular-nums leading-tight">
                  {formatCompactCurrency(activeSalesPoint.ventas)} Ventas
                </p>
                <p className="text-[10.5px] font-medium text-slate-400 tabular-nums leading-tight mt-0.5">
                  Meta {formatCompactCurrency(activeSalesPoint.meta)}
                </p>
              </div>
            )}

            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={metrics.ventasVsMeta}
                margin={{ top: 18, right: 12, left: 0, bottom: 2 }}
                onMouseMove={(state) => {
                  if (state && state.activeLabel) {
                    setHoveredMonth(String(state.activeLabel));
                  }
                }}
                onMouseLeave={() => setHoveredMonth('Oct')}
              >
                <defs>
                  <linearGradient id="ventasAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#18C4E0" stopOpacity="0.30" />
                    <stop offset="90%" stopColor="#0E7490" stopOpacity="0.03" />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="rgba(148,163,184,0.09)" vertical={false} />
                <XAxis
                  dataKey="mes"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#94A3B8', fontSize: 11.5 }}
                  dy={8}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#64748B', fontSize: 11 }}
                  tickFormatter={(v: number) => (v === 0 ? 'Bs. 0' : `Bs. ${Math.round(v / 1000)}k`)}
                  width={56}
                  domain={[0, 'dataMax + 20000']}
                />
                <Tooltip content={<SalesVsMetaTooltip />} cursor={{ stroke: 'rgba(148,163,184,0.3)', strokeDasharray: '4 4' }} />
                {defaultCalloutVisible && (
                  <ReferenceLine
                    x="Oct"
                    stroke="rgba(148,163,184,0.35)"
                    strokeDasharray="3 4"
                  />
                )}
                <Area
                  type="monotone"
                  dataKey="ventas"
                  name="Ventas Reales"
                  stroke="#22D3EE"
                  strokeWidth={2.5}
                  fill="url(#ventasAreaGrad)"
                  dot={(dotProps) => {
                    const { cx, cy, payload } = dotProps;
                    if (payload?.mes === 'Oct' && cx !== undefined && cy !== undefined) {
                      return (
                        <g key="oct-dot">
                          <circle cx={cx} cy={cy} r={8} fill="#22D3EE" fillOpacity={0.22} />
                          <circle cx={cx} cy={cy} r={4.5} fill="#22D3EE" stroke="#FFFFFF" strokeWidth={2} />
                        </g>
                      );
                    }
                    return <g key={`empty-${payload?.mes}`} />;
                  }}
                  activeDot={{ r: 5, fill: '#22D3EE', stroke: '#FFFFFF', strokeWidth: 2 }}
                />
                <Line
                  type="monotone"
                  dataKey="meta"
                  name="Meta Mensual"
                  stroke="#3B82F6"
                  strokeWidth={2}
                  strokeDasharray="5 5"
                  dot={{ r: 3.2, fill: '#3B82F6', stroke: '#0F172A', strokeWidth: 1.2 }}
                  activeDot={{ r: 4.5, fill: '#60A5FA', stroke: '#FFFFFF', strokeWidth: 1.5 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Panel Central: Embudo de Ventas */}
        <div className="dash-card rounded-xl p-5 lg:col-span-3 flex flex-col justify-between">
          <h2 className="text-[15.5px] font-semibold text-slate-100">Embudo de Ventas</h2>

          <div className="relative my-3 flex flex-col items-center justify-center">
            <svg viewBox="0 0 280 210" className="w-full max-w-[270px] funnel-shadow" aria-label="Embudo de ventas">
              <defs>
                <linearGradient id="funnelStage1" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#3B6AD9" />
                  <stop offset="100%" stopColor="#264EA8" />
                </linearGradient>
                <linearGradient id="funnelStage2" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#2D88C4" />
                  <stop offset="100%" stopColor="#1D6296" />
                </linearGradient>
                <linearGradient id="funnelStage3" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#239698" />
                  <stop offset="100%" stopColor="#17696B" />
                </linearGradient>
              </defs>

              {/* Stage 1: Prospectos */}
              <g
                className="cursor-pointer transition-opacity duration-150"
                opacity={hoveredFunnel === null || hoveredFunnel === 0 ? 1 : 0.72}
                onMouseEnter={() => setHoveredFunnel(0)}
                onMouseLeave={() => setHoveredFunnel(null)}
              >
                <polygon
                  points="8,8 272,8 242,60 38,60"
                  fill="url(#funnelStage1)"
                  stroke="rgba(147,197,253,0.22)"
                  strokeWidth="1"
                />
                <text x="140" y="30" textAnchor="middle" fill="#F8FAFC" fontSize="13.5" fontWeight="600">
                  {metrics.embudo[0]?.label}
                </text>
                <text x="140" y="48" textAnchor="middle" fill="#DBEAFE" fontSize="11.5" className="tabular-nums">
                  ({formatNumber(metrics.embudo[0]?.count ?? 0)})
                </text>
              </g>

              {/* Arrow 1 -> 2 */}
              <path d="M135 64 L145 64 L140 72 Z" fill="#1E293B" stroke="#475569" strokeWidth="0.6" />

              {/* Stage 2: Cotizaciones */}
              <g
                className="cursor-pointer transition-opacity duration-150"
                opacity={hoveredFunnel === null || hoveredFunnel === 1 ? 1 : 0.72}
                onMouseEnter={() => setHoveredFunnel(1)}
                onMouseLeave={() => setHoveredFunnel(null)}
              >
                <polygon
                  points="44,75 236,75 206,127 74,127"
                  fill="url(#funnelStage2)"
                  stroke="rgba(125,211,252,0.25)"
                  strokeWidth="1"
                />
                <text x="140" y="97" textAnchor="middle" fill="#F8FAFC" fontSize="13.5" fontWeight="600">
                  {metrics.embudo[1]?.label}
                </text>
                <text x="140" y="115" textAnchor="middle" fill="#E0F2FE" fontSize="11.5" className="tabular-nums">
                  ({formatNumber(metrics.embudo[1]?.count ?? 0)}, {metrics.embudo[1]?.percentLabel})
                </text>
              </g>

              {/* Arrow 2 -> 3 */}
              <path d="M135 131 L145 131 L140 139 Z" fill="#1E293B" stroke="#475569" strokeWidth="0.6" />

              {/* Stage 3: Cerradas */}
              <g
                className="cursor-pointer transition-opacity duration-150"
                opacity={hoveredFunnel === null || hoveredFunnel === 2 ? 1 : 0.72}
                onMouseEnter={() => setHoveredFunnel(2)}
                onMouseLeave={() => setHoveredFunnel(null)}
              >
                <polygon
                  points="80,142 200,142 172,194 108,194"
                  fill="url(#funnelStage3)"
                  stroke="rgba(94,234,212,0.25)"
                  strokeWidth="1"
                />
                <text x="140" y="164" textAnchor="middle" fill="#F8FAFC" fontSize="13.5" fontWeight="600">
                  {metrics.embudo[2]?.label}
                </text>
                <text x="140" y="182" textAnchor="middle" fill="#CCFBF1" fontSize="11.5" className="tabular-nums">
                  ({formatNumber(metrics.embudo[2]?.count ?? 0)}, {metrics.embudo[2]?.percentLabel})
                </text>
              </g>
            </svg>
          </div>

          <p className="text-center text-[12.5px] font-medium text-slate-400">
            {hoveredFunnel === 1 ? (
              <>
                Conversión etapa:{' '}
                <span className="font-semibold text-cyan-400 tabular-nums">54.8%</span>
              </>
            ) : hoveredFunnel === 2 ? (
              <>
                Cierre sobre cotiz.:{' '}
                <span className="font-semibold text-emerald-400 tabular-nums">45.9%</span>
              </>
            ) : (
              <>
                Tasa de Conversión:{' '}
                <span className="font-semibold text-emerald-400 tabular-nums">
                  {metrics.tasaConversion.toFixed(1)}%
                </span>
              </>
            )}
          </p>
        </div>

        {/* Panel Derecho: Ingresos por Categoría */}
        <div className="dash-card rounded-xl p-5 lg:col-span-3 flex flex-col justify-between">
          <h2 className="text-[15.5px] font-semibold text-slate-100">Ingresos por Categoría</h2>

          <div className="h-[188px] w-full my-1">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={metrics.ingresosPorCategoria}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={44}
                  outerRadius={78}
                  startAngle={90}
                  endAngle={-270}
                  paddingAngle={1.5}
                  stroke="#0F172A"
                  strokeWidth={2}
                  label={DonutLabel}
                  labelLine={false}
                >
                  {metrics.ingresosPorCategoria.map((slice, idx) => (
                    <Cell key={idx} fill={slice.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value: unknown, name: unknown) => [
                    formatCurrency(Number(value ?? 0)),
                    String(name ?? ''),
                  ]}
                  contentStyle={{
                    backgroundColor: '#0F172A',
                    border: '1px solid rgba(148,163,184,0.3)',
                    borderRadius: '8px',
                    fontSize: '12px',
                    color: '#F1F5F9',
                  }}
                  itemStyle={{ color: '#F8FAFC' }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-2 gap-x-3 gap-y-2 pt-1 text-[11.5px] font-medium text-slate-300">
            {metrics.ingresosPorCategoria.slice(0, 4).map((slice) => (
              <div key={slice.name} className="flex items-center gap-2 min-w-0">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: slice.color }}
                />
                <span className="truncate">{slice.name}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ROW 3: BOTTOM ROW */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Panel Izquierdo: Flujo de Caja (Ene - Jun) */}
        <div className="dash-card rounded-xl p-5 lg:col-span-5 flex flex-col">
          <h2 className="mb-3 text-[15.5px] font-semibold text-slate-100">Flujo de Caja (Ene - Jun)</h2>
          <div className="h-[205px] w-full flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={metrics.flujoCaja}
                margin={{ top: 8, right: 6, left: 0, bottom: 2 }}
                barGap={3}
                barCategoryGap="22%"
              >
                <CartesianGrid stroke="rgba(148,163,184,0.09)" vertical={false} />
                <XAxis
                  dataKey="mes"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#94A3B8', fontSize: 11.5 }}
                  dy={6}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#64748B', fontSize: 11 }}
                  tickFormatter={(v: number) => (v === 0 ? 'Bs. 0' : `Bs. ${Math.round(v / 1000)}k`)}
                  width={56}
                />
                <Tooltip content={<CashFlowTooltip />} cursor={{ fill: 'rgba(148,163,184,0.05)' }} />
                <Bar dataKey="ingresos" name="Ingresos" fill="#18C4E0" radius={[3, 3, 0, 0]} maxBarSize={12} />
                <Bar dataKey="egresos" name="Egresos" fill="#F4606E" radius={[3, 3, 0, 0]} maxBarSize={12} />
                <Bar
                  dataKey="porCobrar"
                  name="Cuentas por Cobrar"
                  fill="#4F6BED"
                  radius={[3, 3, 0, 0]}
                  maxBarSize={12}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-x-5 gap-y-1.5 text-[11.5px] font-medium text-slate-300">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#18C4E0]" />
              Ingresos
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#F4606E]" />
              Egresos
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#4F6BED]" />
              Cuentas por Cobrar
            </span>
          </div>
        </div>

        {/* Panel Central: Ventas por Vendedor vs Promedio */}
        <div className="dash-card rounded-xl p-5 lg:col-span-4 flex flex-col">
          <div className="mb-3 flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-[15.5px] font-semibold text-slate-100 leading-tight">
                Ventas por Vendedor
              </h2>
              <p className="mt-0.5 text-[11.5px] text-slate-400 tabular-nums">
                Promedio: <strong className="text-cyan-300">{formatCurrency(sellerOverview.avgSales)}</strong>
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('equipo')}
              className="shrink-0 text-[11.5px] font-medium text-cyan-400 hover:text-cyan-300 transition-colors"
            >
              Ver detalle
            </button>
          </div>

          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-[11px] font-medium text-slate-400">
                  <th className="py-2 pr-2">
                    <button
                      type="button"
                      onClick={() => handleSort('vendedor')}
                      className="inline-flex items-center gap-1 hover:text-slate-200 transition-colors"
                    >
                      Vendedor
                      {sortKey === 'vendedor' && <ArrowUpDown className="h-3 w-3" />}
                    </button>
                  </th>
                  <th className="py-2 px-2">
                    <button
                      type="button"
                      onClick={() => handleSort('totalVentas')}
                      className="inline-flex items-center gap-1 hover:text-slate-200 transition-colors"
                    >
                      Ventas
                      {sortKey === 'totalVentas' && <ArrowUpDown className="h-3 w-3" />}
                    </button>
                  </th>
                  <th className="py-2 px-2 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleSort('diffPromedio')}
                      className="inline-flex items-center justify-end gap-1 hover:text-slate-200 transition-colors"
                    >
                      vs. Prom.
                      {sortKey === 'diffPromedio' && <ArrowUpDown className="h-3 w-3" />}
                    </button>
                  </th>
                  <th className="py-2 pl-2 text-right whitespace-nowrap">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/65 text-[12px]">
                {sellerOverview.rows.slice(0, 6).map((seller) => {
                  const above = seller.superoPromedio;
                  const compactDiff =
                    Math.abs(seller.diffPromedio) >= 10000
                      ? formatCompactCurrency(seller.diffPromedio)
                      : formatCurrency(seller.diffPromedio);
                  return (
                    <tr
                      key={seller.vendedor}
                      onClick={() => onNavigate('equipo')}
                      className="cursor-pointer hover:bg-slate-800/35 transition-colors"
                    >
                      <td className="py-2.5 pr-2 whitespace-nowrap">
                        <p className="font-medium text-slate-100 leading-tight">{seller.vendedor}</p>
                        <p className="text-[10.5px] text-slate-500 tabular-nums">
                          {seller.operaciones} {seller.operaciones === 1 ? 'venta' : 'ventas'}
                        </p>
                      </td>
                      <td className="py-2.5 px-2 min-w-[96px]">
                        <p className="font-semibold text-slate-100 tabular-nums leading-tight">
                          {seller.totalVentas >= 100000
                            ? formatCompactCurrency(seller.totalVentas)
                            : formatCurrency(seller.totalVentas)}
                        </p>
                        <div className="mt-1 h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${above ? 'bg-emerald-500' : 'bg-cyan-500/70'}`}
                            style={{ width: `${seller.widthPct}%` }}
                          />
                        </div>
                      </td>
                      <td
                        className={`py-2.5 px-2 text-right tabular-nums whitespace-nowrap ${
                          above ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        <p className="font-semibold leading-tight">
                          {seller.diffPromedio >= 0 ? '+' : ''}
                          {compactDiff}
                        </p>
                        <p className="text-[10.5px] opacity-85">
                          {seller.pctVsPromedio >= 0 ? '+' : ''}
                          {seller.pctVsPromedio.toFixed(0)}%
                        </p>
                      </td>
                      <td className="py-2.5 pl-2 text-right whitespace-nowrap">
                        <span
                          className={`inline-flex items-center justify-end gap-1 text-[11px] font-semibold ${
                            above ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {above ? (
                            <>
                              <TrendingUp className="h-3.5 w-3.5 shrink-0" />
                              Superó
                            </>
                          ) : (
                            <>
                              <TrendingDown className="h-3.5 w-3.5 shrink-0" />
                              No superó
                            </>
                          )}
                        </span>
                      </td>
                    </tr>
                  );
                })}
                {!sellerOverview.rows.length && (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-[12.5px] text-slate-400">
                      {searchQuery
                        ? `No se encontraron vendedores con "${searchQuery}".`
                        : 'Sin ventas registradas en este periodo.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {sellerOverview.totalCount > 1 && (
            <div className="mt-2.5 flex items-center justify-between border-t border-slate-800/80 pt-2 text-[11px] text-slate-400 tabular-nums">
              <span>
                <strong className="text-emerald-400">{sellerOverview.aboveCount}</strong> de{' '}
                {sellerOverview.totalCount} superaron el promedio
              </span>
              {sellerOverview.rows.length > 6 && (
                <span>+{sellerOverview.rows.length - 6} más en Equipo</span>
              )}
            </div>
          )}
        </div>

        {/* Panel Derecho: Taller Técnico + Rotación de Inventario */}
        <div className="lg:col-span-3 flex flex-col gap-4">
          {/* Superior: Estado de Taller Técnico */}
          <div
            onClick={() => onNavigate('soporte')}
            className="dash-card dash-card-interactive cursor-pointer rounded-xl p-5 flex-1 flex flex-col justify-between"
          >
            <h2 className="mb-3 text-[15px] font-semibold text-slate-100">Estado de Taller Técnico</h2>

            <div className="space-y-3.5">
              {[
                {
                  label: 'En Diagnóstico',
                  value: metrics.tallerEstados.enDiagnostico,
                  gradient: 'linear-gradient(90deg, #06B6D4 0%, #3B82F6 100%)',
                },
                {
                  label: 'Esperando Repuesto',
                  value: metrics.tallerEstados.esperandoRepuesto,
                  gradient: 'linear-gradient(90deg, #0EA5E9 0%, #2563EB 100%)',
                },
                {
                  label: 'Listo para Entrega',
                  value: metrics.tallerEstados.listoEntrega,
                  gradient: 'linear-gradient(90deg, #10B981 0%, #34D399 100%)',
                },
              ].map((bar) => {
                const widthPct = Math.max(12, Math.round((bar.value / maxWorkshopCount) * 100));
                return (
                  <div key={bar.label} className="grid grid-cols-12 items-center gap-2.5">
                    <div className="col-span-6 text-[12px] text-slate-300 whitespace-nowrap truncate">
                      {bar.label}:{' '}
                      <span className="font-semibold text-slate-100 tabular-nums">{bar.value}</span>
                    </div>
                    <div className="col-span-6 h-2.5 rounded-full bg-slate-800/90 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${widthPct}%`, background: bar.gradient }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Inferior: Rotación de Inventario */}
          <div
            onClick={() => onNavigate('inventario')}
            className="dash-card dash-card-interactive cursor-pointer rounded-xl p-5 flex flex-col justify-between"
          >
            <h2 className="text-[15px] font-semibold text-slate-100">Rotación de Inventario</h2>

            <div className="my-2.5 flex items-center justify-between gap-2">
              <span className="text-[28px] font-bold tracking-tight text-slate-50 leading-none tabular-nums">
                {metrics.rotacionInventario.toFixed(1)}x
              </span>
              <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/12 px-2 py-1 text-[11px] font-medium text-emerald-400 whitespace-nowrap tabular-nums">
                <TrendingUp className="h-3 w-3 shrink-0" />
                Promedio: {metrics.diasPromedioInventario} días
              </span>
            </div>

            <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-800 gap-0.5">
              <div className="h-full bg-[#18C4E0]" style={{ width: '34%' }} title="Laptops 34%" />
              <div className="h-full bg-[#2B9BE8]" style={{ width: '28%' }} title="PCs Ensambladas 28%" />
              <div className="h-full bg-[#4F6BED]" style={{ width: '21%' }} title="Componentes 21%" />
              <div className="h-full bg-[#7C5CFA]" style={{ width: '17%' }} title="Servicios 17%" />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
