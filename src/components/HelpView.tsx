import { BookOpen, FileSpreadsheet, Settings } from 'lucide-react';
import { NavSection } from '../types/sheets';

interface HelpViewProps {
  onNavigate: (section: NavSection) => void;
}

const SHEET_SCHEMAS = [
  {
    name: 'stock',
    columns: 'SKU, Producto, Categoría, Stock_Actual, Stock_Minimo, Costo_Unitario, Precio_Venta, Estado',
    usage: 'Alimenta la tarjeta Stock Bajo (Stock_Actual ≤ Stock_Minimo), Inventario y cruce de categorías.',
  },
  {
    name: 'ventas',
    columns: 'Fecha, ID_Venta, Producto/SKU, Cantidad, Total, Vendedor, Canal',
    usage: 'Una sola hoja con todas tus ventas. Alimenta Ingresos Totales, Ticket Promedio, Ventas vs. Meta y Rendimiento del Equipo.',
  },
  {
    name: 'ventas_facturas',
    columns: 'Fecha, Nro_Factura, ID_Venta, Cliente, NIT/RUT/Identificacion, Subtotal, Impuestos, Total_Facturado, Estado_Pago',
    usage: 'Calcula Cuentas por Cobrar (facturas pendientes/vencidas) y la cartera de Clientes.',
  },
  {
    name: 'gastos',
    columns: 'Fecha, Categoria_Gasto (Nómina, Alquiler, Servicios, Insumos), Descripcion, Monto, Responsable',
    usage: 'Alimenta la serie Egresos en Flujo de Caja y el cálculo del Margen Neto.',
  },
  {
    name: 'gastos_externos',
    columns: 'Fecha, Proveedor, Descripcion (Fletes, Importaciones, Reparación Tercerizada, Garantías), Monto, Estado',
    usage: 'Se deduce junto con gastos operativos para calcular el Margen Neto real.',
  },
];

export function HelpView({ onNavigate }: HelpViewProps) {
  return (
    <div className="space-y-4 max-w-4xl">
      <div>
        <h2 className="text-[20px] font-bold text-slate-50">Guía de Conexión con Google Sheets</h2>
        <p className="text-[12.5px] text-slate-400">
          Cómo vincular directamente tu hoja de cálculo de Google (con una sola pestaña de ventas) sin Google Apps Script.
        </p>
      </div>

      <div className="dash-card rounded-xl p-6 space-y-3">
        <h3 className="text-[15.5px] font-semibold text-slate-100">Análisis automático de tus pestañas</h3>
        <ol className="list-decimal list-inside space-y-2 text-[13px] text-slate-300">
          <li>
            Ve a <strong className="text-slate-100">Configuración</strong> e inicia sesión con tu cuenta de Google.
          </li>
          <li>
            Pega el enlace de tu hoja de cálculo y pulsa <strong className="text-slate-100">Sincronizar ahora</strong>.
          </li>
          <li>
            La app inspecciona <strong>todas las pestañas</strong> de tu archivo, detecta qué tipo de datos contiene cada una según sus encabezados reales y te muestra una vista previa junto con el botón <strong>Copiar diagnóstico</strong> si necesitas compartir la estructura exacta.
          </li>
        </ol>
      </div>

      <div className="dash-card rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <FileSpreadsheet className="h-5 w-5 text-cyan-400" />
          <h3 className="text-[15.5px] font-semibold text-slate-100">
            Las 5 hojas esperadas
          </h3>
        </div>
        <div className="divide-y divide-slate-800/70">
          {SHEET_SCHEMAS.map((s) => (
            <div key={s.name} className="py-3.5 first:pt-1 last:pb-1">
              <p className="font-mono text-[13px] font-semibold text-cyan-300">{s.name}</p>
              <p className="mt-1 font-mono text-[11.5px] text-slate-300">{s.columns}</p>
              <p className="mt-1 text-[12px] text-slate-400">{s.usage}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="dash-card rounded-xl p-6 space-y-3">
        <div className="flex items-center gap-2.5">
          <BookOpen className="h-5 w-5 text-emerald-400" />
          <h3 className="text-[15.5px] font-semibold text-slate-100">Fórmulas de KPIs</h3>
        </div>
        <ul className="space-y-2 text-[12.5px] text-slate-300">
          <li>
            <strong className="text-slate-100">Ingresos Totales:</strong> Suma de la columna{' '}
            <code className="font-mono text-cyan-300">Total</code> en tu hoja de <code className="font-mono">ventas</code>.
          </li>
          <li>
            <strong className="text-slate-100">Margen Neto:</strong> (Ingresos − Gastos − Gastos Externos) ÷ Ingresos.
          </li>
          <li>
            <strong className="text-slate-100">Ticket Promedio:</strong> Ingresos Totales ÷ número total de transacciones.
          </li>
          <li>
            <strong className="text-slate-100">Stock Bajo:</strong> Conteo dinámico de productos donde{' '}
            <code className="font-mono text-amber-300">Stock_Actual ≤ Stock_Minimo</code>.
          </li>
        </ul>
      </div>

      <div className="dash-card rounded-xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[14px] font-semibold text-slate-100">¿Listo para analizar tu Google Spreadsheet?</p>
          <p className="text-[12px] text-slate-400">
            Conéctalo en Configuración y verifica automáticamente las 5 hojas.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('configuracion')}
          className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-[12.5px] font-semibold text-slate-950 hover:bg-cyan-400 transition-colors"
        >
          <Settings className="h-4 w-4" />
          Ir a Configuración
        </button>
      </div>
    </div>
  );
}
