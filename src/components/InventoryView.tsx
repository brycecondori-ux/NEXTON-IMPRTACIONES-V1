import { AlertTriangle, Download, Package } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { StockRow } from '../types/sheets';
import { exportRowsToCsv, formatCurrency, formatNumber } from '../utils/format';

interface InventoryViewProps {
  stock: StockRow[];
  searchQuery: string;
  initialLowStockOnly?: boolean;
}

export function InventoryView({
  stock,
  searchQuery,
  initialLowStockOnly = false,
}: InventoryViewProps) {
  const [lowStockOnly, setLowStockOnly] = useState(initialLowStockOnly);
  const [categoryFilter, setCategoryFilter] = useState<string>('Todas');

  useEffect(() => {
    setLowStockOnly(initialLowStockOnly);
  }, [initialLowStockOnly]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    stock.forEach((s) => set.add(s.Categoria));
    return ['Todas', ...Array.from(set)];
  }, [stock]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return stock.filter((item) => {
      if (lowStockOnly && item.Stock_Actual > item.Stock_Minimo) return false;
      if (categoryFilter !== 'Todas' && item.Categoria !== categoryFilter) return false;
      if (!q) return true;
      return (
        item.SKU.toLowerCase().includes(q) ||
        item.Producto.toLowerCase().includes(q) ||
        item.Categoria.toLowerCase().includes(q)
      );
    });
  }, [stock, lowStockOnly, categoryFilter, searchQuery]);

  const stats = useMemo(() => {
    const lowCount = stock.filter((i) => i.Stock_Actual <= i.Stock_Minimo).length;
    const totalUnits = stock.reduce((s, i) => s + i.Stock_Actual, 0);
    const totalCostValue = stock.reduce((s, i) => s + i.Stock_Actual * i.Costo_Unitario, 0);
    const totalRetailValue = stock.reduce((s, i) => s + i.Stock_Actual * i.Precio_Venta, 0);
    return { lowCount, totalUnits, totalCostValue, totalRetailValue };
  }, [stock]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[20px] font-bold text-slate-50">Inventario (hoja stock)</h2>
          <p className="text-[12.5px] text-slate-400">
            Monitoreo dinámico de existencias, márgenes y alertas donde Stock_Actual ≤ Stock_Minimo
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setLowStockOnly((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-[12.5px] font-medium transition-colors whitespace-nowrap ${
              lowStockOnly
                ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                : 'border-slate-700/80 bg-[#141C2C] text-slate-300 hover:text-white'
            }`}
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            Solo Stock Bajo ({stats.lowCount})
          </button>

          <button
            type="button"
            onClick={() => exportRowsToCsv('inventario_stock.csv', filtered)}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700/80 bg-[#141C2C] px-3.5 py-2 text-[12.5px] font-medium text-slate-200 hover:border-cyan-500/40 hover:text-white transition-colors whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5 text-cyan-400" />
            Exportar CSV
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="dash-card rounded-xl p-4">
          <p className="text-[12px] text-slate-400">SKUs Registrados</p>
          <p className="mt-1.5 text-[24px] font-bold text-slate-50 tabular-nums">{stock.length}</p>
          <p className="mt-1 text-[11.5px] text-slate-400 flex items-center gap-1 tabular-nums">
            <Package className="h-3.5 w-3.5 text-cyan-400" /> {formatNumber(stats.totalUnits)} unidades
          </p>
        </div>
        <div className="dash-card rounded-xl p-4">
          <p className="text-[12px] text-slate-400">Alertas de Stock Bajo</p>
          <p className="mt-1.5 text-[24px] font-bold text-amber-400 tabular-nums">
            {stats.lowCount} SKUs
          </p>
          <p className="mt-1 text-[11.5px] text-amber-400/90">Atención requerida</p>
        </div>
        <div className="dash-card rounded-xl p-4">
          <p className="text-[12px] text-slate-400">Valor al Costo</p>
          <p className="mt-1.5 text-[24px] font-bold text-slate-50 tabular-nums">
            {formatCurrency(stats.totalCostValue)}
          </p>
          <p className="mt-1 text-[11.5px] text-slate-400">Capital invertido</p>
        </div>
        <div className="dash-card rounded-xl p-4">
          <p className="text-[12px] text-slate-400">Valor Potencial de Venta</p>
          <p className="mt-1.5 text-[24px] font-bold text-emerald-400 tabular-nums">
            {formatCurrency(stats.totalRetailValue)}
          </p>
          <p className="mt-1 text-[11.5px] text-slate-400">Proyección retail</p>
        </div>
      </div>

      {/* Category Filter */}
      <div className="flex flex-wrap items-center gap-1.5">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategoryFilter(cat)}
            className={`rounded-lg px-3 py-1.5 text-[12px] font-medium transition-colors whitespace-nowrap ${
              categoryFilter === cat
                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/35'
                : 'border border-slate-800 bg-[#111827] text-slate-400 hover:text-slate-100'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Stock Table */}
      <div className="dash-card rounded-xl p-5 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[12.5px]">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 font-medium">
                <th className="py-2.5 pr-3">SKU</th>
                <th className="py-2.5 px-3">Producto</th>
                <th className="py-2.5 px-3">Categoría</th>
                <th className="py-2.5 px-3 text-right">Stock Actual</th>
                <th className="py-2.5 px-3 text-right">Mínimo</th>
                <th className="py-2.5 px-3 text-right">Costo Unit.</th>
                <th className="py-2.5 px-3 text-right">Precio Venta</th>
                <th className="py-2.5 px-3 text-right">Margen</th>
                <th className="py-2.5 pl-3">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/65">
              {filtered.map((item) => {
                const isLow = item.Stock_Actual <= item.Stock_Minimo;
                const marginPct =
                  item.Precio_Venta > 0
                    ? ((item.Precio_Venta - item.Costo_Unitario) / item.Precio_Venta) * 100
                    : 0;
                return (
                  <tr key={item.SKU} className="hover:bg-slate-800/35 transition-colors">
                    <td className="py-2.5 pr-3 font-mono text-[12px] text-cyan-300 whitespace-nowrap">
                      {item.SKU}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-slate-100 min-w-[230px]">
                      {item.Producto}
                    </td>
                    <td className="py-2.5 px-3 text-slate-300 whitespace-nowrap">
                      {item.Categoria}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right font-semibold tabular-nums ${
                        isLow ? 'text-amber-400' : 'text-slate-100'
                      }`}
                    >
                      {item.Stock_Actual}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-400 tabular-nums">
                      {item.Stock_Minimo}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-400 tabular-nums">
                      {formatCurrency(item.Costo_Unitario)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-medium text-slate-100 tabular-nums">
                      {formatCurrency(item.Precio_Venta)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-emerald-400 tabular-nums">
                      {marginPct.toFixed(1)}%
                    </td>
                    <td className="py-2.5 pl-3 whitespace-nowrap">
                      {isLow ? (
                        <span className="inline-flex items-center gap-1 text-amber-400 font-medium">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          Stock Bajo
                        </span>
                      ) : (
                        <span className="text-emerald-400 font-medium">Óptimo</span>
                      )}
                    </td>
                  </tr>
                );
              })}
              {!filtered.length && (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-400">
                    No se encontraron productos con los filtros activos.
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
