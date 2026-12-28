import { Download, Layers, TrendingUp } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { SheetPayload } from '../types/sheets';
import { exportRowsToCsv, formatCurrency, formatNumber } from '../utils/format';

interface SalesViewProps {
  payload: SheetPayload;
  searchQuery: string;
}

export function SalesView({ payload, searchQuery }: SalesViewProps) {
  const [channelFilter, setChannelFilter] = useState<string>('todos');

  const allSales = useMemo(
    () => [...payload.ventas_1, ...payload.ventas_2],
    [payload.ventas_1, payload.ventas_2]
  );

  const channels = useMemo(() => {
    const map = new Map<string, number>();
    allSales.forEach((r) => {
      const ch = (r.Canal || 'General').trim();
      map.set(ch, (map.get(ch) ?? 0) + r.Total);
    });
    return Array.from(map.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([name, total]) => ({ name, total }));
  }, [allSales]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allSales
      .filter((r) => {
        if (channelFilter !== 'todos' && (r.Canal || 'General').trim() !== channelFilter) {
          return false;
        }
        if (!q) return true;
        return (
          r.ID_Venta.toLowerCase().includes(q) ||
          r.Producto_SKU.toLowerCase().includes(q) ||
          r.Vendedor.toLowerCase().includes(q) ||
          r.Canal.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.Fecha.localeCompare(a.Fecha));
  }, [allSales, channelFilter, searchQuery]);

  const totals = useMemo(() => {
    const grandTotal = allSales.reduce((s, r) => s + r.Total, 0);
    const grandCosto = allSales.reduce((s, r) => s + (r.Costo ?? 0), 0);
    const grandUtilidad = allSales.reduce((s, r) => s + (r.Utilidad ?? 0), 0);
    const margenBrutoPct = grandTotal > 0 ? (grandUtilidad / grandTotal) * 100 : 0;

    const filteredSum = filteredRows.reduce((s, r) => s + r.Total, 0);
    const filteredCosto = filteredRows.reduce((s, r) => s + (r.Costo ?? 0), 0);
    const filteredUtilidad = filteredRows.reduce((s, r) => s + (r.Utilidad ?? 0), 0);
    const units = filteredRows.reduce((s, r) => s + r.Cantidad, 0);
    const avgTicket = allSales.length > 0 ? grandTotal / allSales.length : 0;
    return {
      grandTotal,
      grandCosto,
      grandUtilidad,
      margenBrutoPct,
      filteredSum,
      filteredCosto,
      filteredUtilidad,
      units,
      avgTicket,
      count: filteredRows.length,
      totalCount: allSales.length,
      hasProfitData: grandCosto > 0 || grandUtilidad !== 0,
    };
  }, [allSales, filteredRows]);

  const sellerChart = useMemo(() => {
    const map = new Map<string, number>();
    filteredRows.forEach((r) => {
      map.set(r.Vendedor, (map.get(r.Vendedor) ?? 0) + r.Total);
    });
    return Array.from(map.entries())
      .map(([vendedor, total]) => ({ vendedor, total }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 8);
  }, [filteredRows]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[20px] font-bold text-slate-50">Registro de Ventas</h2>
          <p className="text-[12.5px] text-slate-400">
            Todos los datos de tu hoja de ventas agrupados dinámicamente por canal
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center rounded-lg border border-slate-800 bg-[#101725] p-1 gap-1">
            <button
              type="button"
              onClick={() => setChannelFilter('todos')}
              className={`rounded-md px-3 py-1.5 text-[12px] font-medium transition-colors whitespace-nowrap ${
                channelFilter === 'todos'
                  ? 'bg-cyan-500/20 text-cyan-300'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              Todos
            </button>
            {channels.slice(0, 4).map((ch) => (
              <button
                key={ch.name}
                type="button"
                onClick={() => setChannelFilter(ch.name)}
                className={`rounded-md px-3 py-1.5 text-[12px] font-medium transition-colors whitespace-nowrap ${
                  channelFilter === ch.name
                    ? 'bg-cyan-500/20 text-cyan-300'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {ch.name}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => exportRowsToCsv('ventas.csv', filteredRows)}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700/80 bg-[#141C2C] px-3.5 py-2 text-[12.5px] font-medium text-slate-200 hover:border-cyan-500/40 hover:text-white transition-colors whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5 text-cyan-400" />
            Exportar CSV
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="dash-card rounded-xl p-4">
          <p className="text-[12px] text-slate-400">Ingresos Totales</p>
          <p className="mt-1.5 text-[24px] font-bold text-slate-50 tabular-nums">
            {formatCurrency(totals.grandTotal)}
          </p>
          <p className="mt-1 text-[11.5px] text-cyan-400 flex items-center gap-1 tabular-nums">
            <TrendingUp className="h-3.5 w-3.5" /> {totals.totalCount} transacciones · {formatNumber(totals.units)} u.
          </p>
        </div>
        <div className="dash-card rounded-xl p-4">
          <p className="text-[12px] text-slate-400">Costo de Ventas</p>
          <p className="mt-1.5 text-[24px] font-bold text-rose-400 tabular-nums">
            {formatCurrency(totals.grandCosto)}
          </p>
          <p className="mt-1 text-[11.5px] text-slate-400 tabular-nums">
            {totals.hasProfitData
              ? 'Costo de compra acumulado'
              : 'Asigna columna Costo en Configuración'}
          </p>
        </div>
        <div className="dash-card rounded-xl p-4">
          <p className="text-[12px] text-slate-400">Utilidad Total (Ganancia)</p>
          <p
            className={`mt-1.5 text-[24px] font-bold tabular-nums ${
              totals.grandUtilidad >= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {formatCurrency(totals.grandUtilidad)}
          </p>
          <p className="mt-1 text-[11.5px] text-slate-400 tabular-nums">
            {totals.hasProfitData
              ? `Margen bruto: ${totals.margenBrutoPct.toFixed(1)}%`
              : 'Venta − Costo de cada operación'}
          </p>
        </div>
        <div className="dash-card rounded-xl p-4">
          <p className="text-[12px] text-slate-400">Ticket Promedio</p>
          <p className="mt-1.5 text-[24px] font-bold text-cyan-300 tabular-nums">
            {formatCurrency(totals.avgTicket)}
          </p>
          <p className="mt-1 text-[11.5px] text-slate-400 flex items-center gap-1 tabular-nums truncate">
            <Layers className="h-3.5 w-3.5 text-slate-500 shrink-0" />
            {channels.length} canales · {totals.count} mostradas
          </p>
        </div>
      </div>

      {/* Seller Chart + Table */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="dash-card rounded-xl p-5 lg:col-span-4">
          <h3 className="mb-3 text-[14.5px] font-semibold text-slate-100">
            Ingresos por Vendedor / Técnico
          </h3>
          <div className="h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={sellerChart} layout="vertical" margin={{ left: 8, right: 16 }}>
                <CartesianGrid stroke="rgba(148,163,184,0.08)" horizontal={false} />
                <XAxis
                  type="number"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#64748B', fontSize: 11 }}
                  tickFormatter={(v: number) => `Bs. ${Math.round(v / 1000)}k`}
                />
                <YAxis
                  type="category"
                  dataKey="vendedor"
                  axisLine={false}
                  tickLine={false}
                  width={80}
                  tick={{ fill: '#CBD5E1', fontSize: 12 }}
                />
                <Tooltip
                  formatter={(v: unknown) => formatCurrency(Number(v ?? 0))}
                  contentStyle={{
                    backgroundColor: '#0F172A',
                    border: '1px solid rgba(148,163,184,0.25)',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="total" fill="#18C4E0" radius={[0, 4, 4, 0]} barSize={20} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="dash-card rounded-xl p-5 lg:col-span-8 overflow-hidden">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-[14.5px] font-semibold text-slate-100">Detalle de Transacciones</h3>
            <div className="flex flex-wrap items-center gap-3 text-[11.5px] text-slate-400 tabular-nums">
              <span>Venta: <strong className="text-slate-100">{formatCurrency(totals.filteredSum)}</strong></span>
              <span>Costo: <strong className="text-rose-300">{formatCurrency(totals.filteredCosto)}</strong></span>
              <span>
                Utilidad:{' '}
                <strong className={totals.filteredUtilidad >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                  {formatCurrency(totals.filteredUtilidad)}
                </strong>
              </span>
            </div>
          </div>
          <div className="overflow-x-auto max-h-[380px]">
            <table className="w-full text-left border-collapse text-[12px]">
              <thead className="sticky top-0 bg-[#121A2A] z-10">
                <tr className="border-b border-slate-800 text-slate-400 font-medium">
                  <th className="py-2.5 pr-3 whitespace-nowrap">Fecha</th>
                  <th className="py-2.5 px-2.5 whitespace-nowrap">ID Venta</th>
                  <th className="py-2.5 px-2.5 whitespace-nowrap">Producto / SKU</th>
                  <th className="py-2.5 px-2 text-right whitespace-nowrap">Cant.</th>
                  <th className="py-2.5 px-2.5 text-right whitespace-nowrap">P. Unitario</th>
                  <th className="py-2.5 px-2.5 text-right whitespace-nowrap">Costo</th>
                  <th className="py-2.5 px-2.5 text-right whitespace-nowrap">Utilidad</th>
                  <th className="py-2.5 px-2.5 whitespace-nowrap">Vendedor</th>
                  <th className="py-2.5 px-2.5 whitespace-nowrap">Canal</th>
                  <th className="py-2.5 pl-2.5 text-right whitespace-nowrap">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {filteredRows.map((row, idx) => {
                  const unitPrice =
                    row.Precio_Unitario !== undefined && row.Precio_Unitario > 0
                      ? row.Precio_Unitario
                      : row.Cantidad > 0
                        ? row.Total / row.Cantidad
                        : 0;
                  const costoVal = row.Costo ?? 0;
                  const utilVal = row.Utilidad ?? 0;
                  return (
                    <tr key={`${row.ID_Venta}-${idx}`} className="hover:bg-slate-800/35 transition-colors">
                      <td className="py-2.5 pr-3 text-slate-400 tabular-nums whitespace-nowrap">
                        {row.Fecha || '—'}
                      </td>
                      <td className="py-2.5 px-2.5 font-mono text-[11.5px] text-cyan-300 whitespace-nowrap">
                        {row.ID_Venta}
                      </td>
                      <td className="py-2.5 px-2.5 font-medium text-slate-100 whitespace-nowrap">
                        {row.Producto_SKU}
                      </td>
                      <td className="py-2.5 px-2 text-right text-slate-300 tabular-nums">
                        {row.Cantidad}
                      </td>
                      <td className="py-2.5 px-2.5 text-right text-slate-200 tabular-nums whitespace-nowrap">
                        {formatCurrency(unitPrice)}
                      </td>
                      <td className="py-2.5 px-2.5 text-right text-rose-300/90 tabular-nums whitespace-nowrap">
                        {formatCurrency(costoVal)}
                      </td>
                      <td
                        className={`py-2.5 px-2.5 text-right font-semibold tabular-nums whitespace-nowrap ${
                          utilVal > 0
                            ? 'text-emerald-400'
                            : utilVal < 0
                              ? 'text-rose-400'
                              : 'text-slate-400'
                        }`}
                      >
                        {formatCurrency(utilVal)}
                      </td>
                      <td className="py-2.5 px-2.5 text-slate-300 whitespace-nowrap">{row.Vendedor}</td>
                      <td className="py-2.5 px-2.5 text-slate-400 whitespace-nowrap">{row.Canal}</td>
                      <td className="py-2.5 pl-2.5 text-right font-semibold text-slate-50 tabular-nums whitespace-nowrap">
                        {formatCurrency(row.Total)}
                      </td>
                    </tr>
                  );
                })}
                {!filteredRows.length && (
                  <tr>
                    <td colSpan={10} className="py-8 text-center text-slate-400">
                      No hay ventas que coincidan con la búsqueda actual.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
