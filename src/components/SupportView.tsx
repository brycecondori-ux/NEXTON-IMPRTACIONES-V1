import { CheckCircle2, Clock, Wrench } from 'lucide-react';
import { useMemo, useState } from 'react';
import { DashboardMetrics, WorkshopOrder } from '../types/sheets';
import { formatCurrency } from '../utils/format';

interface SupportViewProps {
  metrics: DashboardMetrics;
  searchQuery: string;
}

type StatusFilter = 'Todas' | WorkshopOrder['estado'];

export function SupportView({ metrics, searchQuery }: SupportViewProps) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('Todas');

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return metrics.ordenesTaller.filter((order) => {
      if (statusFilter !== 'Todas' && order.estado !== statusFilter) return false;
      if (!q) return true;
      return (
        order.id.toLowerCase().includes(q) ||
        order.cliente.toLowerCase().includes(q) ||
        order.equipo.toLowerCase().includes(q) ||
        order.tecnico.toLowerCase().includes(q) ||
        order.problema.toLowerCase().includes(q)
      );
    });
  }, [metrics.ordenesTaller, statusFilter, searchQuery]);

  const statusColor = (estado: WorkshopOrder['estado']) => {
    switch (estado) {
      case 'En Diagnóstico':
        return 'text-cyan-300';
      case 'Esperando Repuesto':
        return 'text-amber-400';
      case 'Listo para Entrega':
        return 'text-emerald-400';
      default:
        return 'text-slate-400';
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[20px] font-bold text-slate-50">Soporte Técnico y Taller</h2>
          <p className="text-[12.5px] text-slate-400">
            Seguimiento de órdenes de reparación, diagnóstico y cumplimiento de SLA
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-800 bg-[#101725] p-1">
          {(['Todas', 'En Diagnóstico', 'Esperando Repuesto', 'Listo para Entrega', 'Entregado'] as StatusFilter[]).map(
            (st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-md px-2.5 py-1.5 text-[12px] font-medium transition-colors whitespace-nowrap ${
                  statusFilter === st
                    ? 'bg-cyan-500/20 text-cyan-300'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {st}
              </button>
            )
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="dash-card rounded-xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-[12px] text-slate-400">Órdenes del Mes</span>
            <Wrench className="h-4 w-4 text-blue-400" />
          </div>
          <p className="mt-2 text-[26px] font-bold text-slate-50 tabular-nums">
            {metrics.ordenesReparacion}
          </p>
          <p className="mt-1 text-[11.5px] text-emerald-400 tabular-nums">
            {metrics.slaPct}% SLA cumplido
          </p>
        </div>
        <div className="dash-card rounded-xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-[12px] text-slate-400">En Diagnóstico</span>
            <Clock className="h-4 w-4 text-cyan-400" />
          </div>
          <p className="mt-2 text-[26px] font-bold text-cyan-300 tabular-nums">
            {metrics.tallerEstados.enDiagnostico}
          </p>
          <div className="mt-2 h-1.5 w-full rounded-full bg-slate-800">
            <div className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-blue-500" style={{ width: '72%' }} />
          </div>
        </div>
        <div className="dash-card rounded-xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-[12px] text-slate-400">Esperando Repuesto</span>
            <Clock className="h-4 w-4 text-amber-400" />
          </div>
          <p className="mt-2 text-[26px] font-bold text-amber-300 tabular-nums">
            {metrics.tallerEstados.esperandoRepuesto}
          </p>
          <div className="mt-2 h-1.5 w-full rounded-full bg-slate-800">
            <div className="h-full rounded-full bg-amber-400" style={{ width: '48%' }} />
          </div>
        </div>
        <div className="dash-card rounded-xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-[12px] text-slate-400">Listo para Entrega</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="mt-2 text-[26px] font-bold text-emerald-400 tabular-nums">
            {metrics.tallerEstados.listoEntrega}
          </p>
          <div className="mt-2 h-1.5 w-full rounded-full bg-slate-800">
            <div className="h-full rounded-full bg-emerald-400" style={{ width: '92%' }} />
          </div>
        </div>
      </div>

      {/* Workshop Orders Table */}
      <div className="dash-card rounded-xl p-5 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[12.5px]">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 font-medium">
                <th className="py-2.5 pr-3">Orden</th>
                <th className="py-2.5 px-3">Fecha</th>
                <th className="py-2.5 px-3">Cliente</th>
                <th className="py-2.5 px-3">Equipo / Falla</th>
                <th className="py-2.5 px-3">Técnico</th>
                <th className="py-2.5 px-3">Estado</th>
                <th className="py-2.5 px-3">SLA</th>
                <th className="py-2.5 pl-3 text-right">Presupuesto</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/65">
              {filteredOrders.map((order) => (
                <tr key={order.id} className="hover:bg-slate-800/35 transition-colors">
                  <td className="py-3 pr-3 font-mono text-[12px] text-cyan-300 whitespace-nowrap">
                    {order.id}
                  </td>
                  <td className="py-3 px-3 text-slate-400 tabular-nums whitespace-nowrap">
                    {order.fecha}
                  </td>
                  <td className="py-3 px-3 font-medium text-slate-100 whitespace-nowrap">
                    {order.cliente}
                  </td>
                  <td className="py-3 px-3 min-w-[230px]">
                    <p className="font-medium text-slate-200">{order.equipo}</p>
                    <p className="text-[11.5px] text-slate-400 truncate max-w-[280px]">
                      {order.problema}
                    </p>
                  </td>
                  <td className="py-3 px-3 text-slate-300 whitespace-nowrap">{order.tecnico}</td>
                  <td className={`py-3 px-3 font-medium whitespace-nowrap ${statusColor(order.estado)}`}>
                    {order.estado}
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <span className={order.slaCumplido ? 'text-emerald-400' : 'text-rose-400'}>
                      {order.slaCumplido ? 'En tiempo' : 'En riesgo'}
                    </span>
                  </td>
                  <td className="py-3 pl-3 text-right font-semibold text-slate-100 tabular-nums whitespace-nowrap">
                    {formatCurrency(order.presupuesto)}
                  </td>
                </tr>
              ))}
              {!filteredOrders.length && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">
                    No hay órdenes de taller para los filtros seleccionados.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
