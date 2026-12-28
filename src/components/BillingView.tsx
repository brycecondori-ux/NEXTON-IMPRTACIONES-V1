import { Download, FileText, TrendingDown, Wallet } from 'lucide-react';
import { useMemo, useState } from 'react';
import { SheetPayload } from '../types/sheets';
import { exportRowsToCsv, formatCurrency } from '../utils/format';

interface BillingViewProps {
  payload: SheetPayload;
  searchQuery: string;
}

type BillingTab = 'facturas' | 'gastos' | 'externos';

export function BillingView({ payload, searchQuery }: BillingViewProps) {
  const [activeTab, setActiveTab] = useState<BillingTab>('facturas');
  const [paymentFilter, setPaymentFilter] = useState<'Todas' | 'Pagada' | 'Pendiente' | 'Vencida'>('Todas');

  const q = searchQuery.trim().toLowerCase();

  const filteredFacturas = useMemo(() => {
    return payload.ventas_facturas.filter((f) => {
      if (paymentFilter !== 'Todas' && f.Estado_Pago.toLowerCase() !== paymentFilter.toLowerCase()) {
        return false;
      }
      if (!q) return true;
      return (
        f.Nro_Factura.toLowerCase().includes(q) ||
        f.Cliente.toLowerCase().includes(q) ||
        f.Identificacion.toLowerCase().includes(q) ||
        f.ID_Venta.toLowerCase().includes(q)
      );
    });
  }, [payload.ventas_facturas, paymentFilter, q]);

  const filteredGastos = useMemo(
    () =>
      payload.gastos.filter(
        (g) =>
          !q ||
          (g.Tipo_Gasto ?? '').toLowerCase().includes(q) ||
          g.Categoria_Gasto.toLowerCase().includes(q) ||
          g.Descripcion.toLowerCase().includes(q) ||
          g.Responsable.toLowerCase().includes(q)
      ),
    [payload.gastos, q]
  );

  const filteredExternos = useMemo(
    () =>
      payload.gastos_externos.filter(
        (e) =>
          !q ||
          (e.Tipo_Gasto ?? '').toLowerCase().includes(q) ||
          e.Proveedor.toLowerCase().includes(q) ||
          (e.Categoria ?? '').toLowerCase().includes(q) ||
          e.Descripcion.toLowerCase().includes(q) ||
          (e.Forma_Pago ?? '').toLowerCase().includes(q) ||
          (e.Comprobante ?? '').toLowerCase().includes(q) ||
          (e.Sucursal ?? '').toLowerCase().includes(q) ||
          e.Estado.toLowerCase().includes(q)
      ),
    [payload.gastos_externos, q]
  );

  const filteredExternosTotal = useMemo(
    () => filteredExternos.reduce((s, e) => s + e.Monto, 0),
    [filteredExternos]
  );

  const totals = useMemo(() => {
    const facturado = payload.ventas_facturas.reduce((s, f) => s + f.Total_Facturado, 0);
    const porCobrar = payload.ventas_facturas
      .filter((f) => f.Estado_Pago.toLowerCase() !== 'pagada')
      .reduce((s, f) => s + f.Total_Facturado, 0);
    const gastosInt = payload.gastos.reduce((s, g) => s + g.Monto, 0);
    const gastosExt = payload.gastos_externos.reduce((s, e) => s + e.Monto, 0);
    return { facturado, porCobrar, gastosInt, gastosExt };
  }, [payload.ventas_facturas, payload.gastos, payload.gastos_externos]);

  const handleExport = () => {
    if (activeTab === 'facturas') exportRowsToCsv('ventas_facturas.csv', filteredFacturas);
    if (activeTab === 'gastos') exportRowsToCsv('gastos_operativos.csv', filteredGastos);
    if (activeTab === 'externos') exportRowsToCsv('gastos_externos.csv', filteredExternos);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[20px] font-bold text-slate-50">Facturación y Egresos</h2>
          <p className="text-[12.5px] text-slate-400">
            Conciliación de las hojas ventas_facturas, gastos y gastos_externos
          </p>
        </div>

        <button
          type="button"
          onClick={handleExport}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-700/80 bg-[#141C2C] px-3.5 py-2 text-[12.5px] font-medium text-slate-200 hover:border-cyan-500/40 hover:text-white transition-colors whitespace-nowrap"
        >
          <Download className="h-3.5 w-3.5 text-cyan-400" />
          Exportar CSV
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="dash-card rounded-xl p-4">
          <div className="flex items-center justify-between text-[12px] text-slate-400">
            <span>Total Facturado</span>
            <FileText className="h-4 w-4 text-cyan-400" />
          </div>
          <p className="mt-2 text-[24px] font-bold text-slate-50 tabular-nums">
            {formatCurrency(totals.facturado)}
          </p>
        </div>
        <div className="dash-card rounded-xl p-4">
          <div className="flex items-center justify-between text-[12px] text-slate-400">
            <span>Cuentas por Cobrar</span>
            <Wallet className="h-4 w-4 text-blue-400" />
          </div>
          <p className="mt-2 text-[24px] font-bold text-amber-400 tabular-nums">
            {formatCurrency(totals.porCobrar)}
          </p>
        </div>
        <div className="dash-card rounded-xl p-4">
          <div className="flex items-center justify-between text-[12px] text-slate-400">
            <span>Gastos Operativos</span>
            <TrendingDown className="h-4 w-4 text-rose-400" />
          </div>
          <p className="mt-2 text-[24px] font-bold text-rose-400 tabular-nums">
            {formatCurrency(totals.gastosInt)}
          </p>
        </div>
        <div className="dash-card rounded-xl p-4">
          <div className="flex items-center justify-between text-[12px] text-slate-400">
            <span>Gastos Externos</span>
            <TrendingDown className="h-4 w-4 text-rose-400" />
          </div>
          <p className="mt-2 text-[24px] font-bold text-rose-300 tabular-nums">
            {formatCurrency(totals.gastosExt)}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center rounded-lg border border-slate-800 bg-[#101725] p-1">
          {[
            { id: 'facturas', label: `ventas_facturas (${payload.ventas_facturas.length})` },
            { id: 'gastos', label: `gastos (${payload.gastos.length})` },
            { id: 'externos', label: `gastos_externos (${payload.gastos_externos.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id as BillingTab)}
              className={`rounded-md px-3 py-1.5 text-[12px] font-medium transition-colors whitespace-nowrap ${
                activeTab === t.id
                  ? 'bg-cyan-500/20 text-cyan-300'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {activeTab === 'facturas' && (
          <div className="flex items-center gap-1.5">
            {(['Todas', 'Pagada', 'Pendiente', 'Vencida'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setPaymentFilter(st)}
                className={`rounded-md px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                  paymentFilter === st
                    ? 'bg-slate-700/80 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Table Content */}
      <div className="dash-card rounded-xl p-5 overflow-hidden">
        <div className="overflow-x-auto">
          {activeTab === 'facturas' && (
            <table className="w-full text-left border-collapse text-[12.5px]">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 font-medium">
                  <th className="py-2.5 pr-3">Fecha</th>
                  <th className="py-2.5 px-3">Nro. Factura</th>
                  <th className="py-2.5 px-3">ID Venta</th>
                  <th className="py-2.5 px-3">Cliente</th>
                  <th className="py-2.5 px-3">NIT / RUT</th>
                  <th className="py-2.5 px-3 text-right">Subtotal</th>
                  <th className="py-2.5 px-3 text-right">Impuestos</th>
                  <th className="py-2.5 px-3 text-right">Total</th>
                  <th className="py-2.5 pl-3">Estado Pago</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/65">
                {filteredFacturas.map((f) => {
                  const statusClass =
                    f.Estado_Pago.toLowerCase() === 'pagada'
                      ? 'text-emerald-400'
                      : f.Estado_Pago.toLowerCase() === 'vencida'
                      ? 'text-rose-400'
                      : 'text-amber-400';
                  return (
                    <tr key={f.Nro_Factura} className="hover:bg-slate-800/35 transition-colors">
                      <td className="py-2.5 pr-3 text-slate-400 tabular-nums whitespace-nowrap">{f.Fecha}</td>
                      <td className="py-2.5 px-3 font-mono text-[12px] text-cyan-300 whitespace-nowrap">{f.Nro_Factura}</td>
                      <td className="py-2.5 px-3 font-mono text-[12px] text-slate-400 whitespace-nowrap">{f.ID_Venta}</td>
                      <td className="py-2.5 px-3 font-medium text-slate-100 whitespace-nowrap">{f.Cliente}</td>
                      <td className="py-2.5 px-3 font-mono text-[12px] text-slate-400 whitespace-nowrap">{f.Identificacion}</td>
                      <td className="py-2.5 px-3 text-right text-slate-300 tabular-nums">{formatCurrency(f.Subtotal)}</td>
                      <td className="py-2.5 px-3 text-right text-slate-400 tabular-nums">{formatCurrency(f.Impuestos)}</td>
                      <td className="py-2.5 px-3 text-right font-semibold text-slate-50 tabular-nums">{formatCurrency(f.Total_Facturado)}</td>
                      <td className={`py-2.5 pl-3 font-medium whitespace-nowrap ${statusClass}`}>{f.Estado_Pago}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}

          {activeTab === 'gastos' && (
            <table className="w-full text-left border-collapse text-[12.5px]">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 font-medium">
                  <th className="py-2.5 pr-3">Fecha</th>
                  <th className="py-2.5 px-3">Categoría</th>
                  <th className="py-2.5 px-3">Descripción</th>
                  <th className="py-2.5 px-3">Responsable</th>
                  <th className="py-2.5 pl-3 text-right">Monto</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/65">
                {filteredGastos.map((g, i) => (
                  <tr key={`${g.Fecha}-${i}`} className="hover:bg-slate-800/35 transition-colors">
                    <td className="py-2.5 pr-3 text-slate-400 tabular-nums whitespace-nowrap">{g.Fecha}</td>
                    <td className="py-2.5 px-3 font-medium text-cyan-300 whitespace-nowrap">{g.Categoria_Gasto}</td>
                    <td className="py-2.5 px-3 text-slate-200">{g.Descripcion}</td>
                    <td className="py-2.5 px-3 text-slate-400 whitespace-nowrap">{g.Responsable}</td>
                    <td className="py-2.5 pl-3 text-right font-semibold text-rose-400 tabular-nums">{formatCurrency(g.Monto)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {activeTab === 'externos' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-slate-400">
                <span>
                  Mostrando <strong className="text-slate-200 tabular-nums">{filteredExternos.length}</strong> registros de gastos externos
                </span>
                <span className="tabular-nums">
                  Total listado: <strong className="text-rose-400">{formatCurrency(filteredExternosTotal)}</strong>
                </span>
              </div>
              <table className="w-full text-left border-collapse text-[12px]">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 font-medium">
                    <th className="py-2.5 pr-3 whitespace-nowrap">Fecha</th>
                    <th className="py-2.5 px-2.5 whitespace-nowrap">Beneficiario / Proveedor</th>
                    <th className="py-2.5 px-2.5 whitespace-nowrap">Categoría</th>
                    <th className="py-2.5 px-2.5">Descripción</th>
                    <th className="py-2.5 px-2.5 whitespace-nowrap">Forma de Pago</th>
                    <th className="py-2.5 px-2.5 whitespace-nowrap">Comprobante</th>
                    <th className="py-2.5 px-2.5 whitespace-nowrap">Sucursal</th>
                    <th className="py-2.5 pl-2.5 text-right whitespace-nowrap">Monto</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/65">
                  {filteredExternos.map((e, i) => (
                    <tr key={`${e.Proveedor}-${e.Comprobante ?? ''}-${i}`} className="hover:bg-slate-800/35 transition-colors">
                      <td className="py-2.5 pr-3 text-slate-400 tabular-nums whitespace-nowrap">
                        {e.Fecha || [e.Mes, e.Anio].filter(Boolean).join(' ') || '—'}
                      </td>
                      <td className="py-2.5 px-2.5 font-medium text-slate-100 whitespace-nowrap">{e.Proveedor}</td>
                      <td className="py-2.5 px-2.5 text-cyan-300 whitespace-nowrap">{e.Categoria || '—'}</td>
                      <td className="py-2.5 px-2.5 text-slate-300 min-w-[180px]">{e.Descripcion || '—'}</td>
                      <td className="py-2.5 px-2.5 text-slate-300 whitespace-nowrap">{e.Forma_Pago || e.Estado || '—'}</td>
                      <td className="py-2.5 px-2.5 font-mono text-[11.5px] text-slate-400 whitespace-nowrap">{e.Comprobante || '—'}</td>
                      <td className="py-2.5 px-2.5 text-slate-400 whitespace-nowrap">{e.Sucursal || '—'}</td>
                      <td className="py-2.5 pl-2.5 text-right font-semibold text-rose-400 tabular-nums whitespace-nowrap">
                        {formatCurrency(e.Monto)}
                      </td>
                    </tr>
                  ))}
                  {!filteredExternos.length && (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-slate-400">
                        No hay gastos externos que coincidan con la búsqueda actual.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
