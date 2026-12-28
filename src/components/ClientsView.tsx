import { Building2, Receipt, Wallet } from 'lucide-react';
import { useMemo } from 'react';
import { FacturaRow } from '../types/sheets';
import { formatCurrency } from '../utils/format';

interface ClientsViewProps {
  facturas: FacturaRow[];
  searchQuery: string;
}

export function ClientsView({ facturas, searchQuery }: ClientsViewProps) {
  const clients = useMemo(() => {
    const map = new Map<
      string,
      {
        cliente: string;
        identificacion: string;
        totalFacturado: number;
        pendiente: number;
        facturasCount: number;
        ultimaFecha: string;
      }
    >();

    facturas.forEach((f) => {
      const key = f.Cliente.trim() || 'Sin nombre';
      const existing = map.get(key) ?? {
        cliente: key,
        identificacion: f.Identificacion,
        totalFacturado: 0,
        pendiente: 0,
        facturasCount: 0,
        ultimaFecha: f.Fecha,
      };
      existing.totalFacturado += f.Total_Facturado;
      if (f.Estado_Pago.toLowerCase() !== 'pagada') {
        existing.pendiente += f.Total_Facturado;
      }
      existing.facturasCount += 1;
      if (f.Fecha > existing.ultimaFecha) existing.ultimaFecha = f.Fecha;
      map.set(key, existing);
    });

    const q = searchQuery.trim().toLowerCase();
    return Array.from(map.values())
      .filter(
        (c) =>
          !q ||
          c.cliente.toLowerCase().includes(q) ||
          c.identificacion.toLowerCase().includes(q)
      )
      .sort((a, b) => b.totalFacturado - a.totalFacturado);
  }, [facturas, searchQuery]);

  const totalFacturado = clients.reduce((s, c) => s + c.totalFacturado, 0);
  const totalPendiente = clients.reduce((s, c) => s + c.pendiente, 0);

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-[20px] font-bold text-slate-50">Cartera de Clientes</h2>
        <p className="text-[12.5px] text-slate-400">
          Consolidado automáticamente desde la hoja ventas_facturas
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="dash-card rounded-xl p-4">
          <div className="flex items-center justify-between text-slate-400 text-[12px]">
            <span>Clientes Activos</span>
            <Building2 className="h-4 w-4 text-cyan-400" />
          </div>
          <p className="mt-2 text-[26px] font-bold text-slate-50 tabular-nums">{clients.length}</p>
        </div>
        <div className="dash-card rounded-xl p-4">
          <div className="flex items-center justify-between text-slate-400 text-[12px]">
            <span>Volumen Facturado</span>
            <Receipt className="h-4 w-4 text-blue-400" />
          </div>
          <p className="mt-2 text-[26px] font-bold text-slate-50 tabular-nums">
            {formatCurrency(totalFacturado)}
          </p>
        </div>
        <div className="dash-card rounded-xl p-4">
          <div className="flex items-center justify-between text-slate-400 text-[12px]">
            <span>Saldo por Cobrar</span>
            <Wallet className="h-4 w-4 text-amber-400" />
          </div>
          <p className="mt-2 text-[26px] font-bold text-amber-400 tabular-nums">
            {formatCurrency(totalPendiente)}
          </p>
        </div>
      </div>

      <div className="dash-card rounded-xl p-5 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[12.5px]">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 font-medium">
                <th className="py-2.5 pr-3">Cliente</th>
                <th className="py-2.5 px-3">NIT / RUT / ID</th>
                <th className="py-2.5 px-3 text-right">Facturas</th>
                <th className="py-2.5 px-3">Última Compra</th>
                <th className="py-2.5 px-3 text-right">Total Facturado</th>
                <th className="py-2.5 pl-3 text-right">Saldo Pendiente</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/65">
              {clients.map((c) => (
                <tr key={c.cliente} className="hover:bg-slate-800/35 transition-colors">
                  <td className="py-3 pr-3 font-medium text-slate-100 whitespace-nowrap">
                    {c.cliente}
                  </td>
                  <td className="py-3 px-3 font-mono text-[12px] text-slate-400 whitespace-nowrap">
                    {c.identificacion || '—'}
                  </td>
                  <td className="py-3 px-3 text-right text-slate-300 tabular-nums">
                    {c.facturasCount}
                  </td>
                  <td className="py-3 px-3 text-slate-400 tabular-nums whitespace-nowrap">
                    {c.ultimaFecha}
                  </td>
                  <td className="py-3 px-3 text-right font-semibold text-slate-100 tabular-nums">
                    {formatCurrency(c.totalFacturado)}
                  </td>
                  <td
                    className={`py-3 pl-3 text-right font-semibold tabular-nums ${
                      c.pendiente > 0 ? 'text-amber-400' : 'text-emerald-400'
                    }`}
                  >
                    {c.pendiente > 0 ? formatCurrency(c.pendiente) : 'Al día'}
                  </td>
                </tr>
              ))}
              {!clients.length && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    No se encontraron clientes con esa búsqueda.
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
