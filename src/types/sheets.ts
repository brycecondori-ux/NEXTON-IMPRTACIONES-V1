export type NavSection =
  | 'resumen'
  | 'ventas'
  | 'soporte'
  | 'inventario'
  | 'clientes'
  | 'equipo'
  | 'facturacion'
  | 'estado_resultados'
  | 'configuracion'
  | 'ayuda';

export type DateRangeKey = '7d' | '30d' | '90d' | '1y';

export type ProductCategory =
  | 'Laptops'
  | 'PCs Ensambladas'
  | 'Componentes'
  | 'Accesorios'
  | 'Servicios';

export interface StockRow {
  SKU: string;
  Producto: string;
  Categoria: ProductCategory | string;
  Stock_Actual: number;
  Stock_Minimo: number;
  Costo_Unitario: number;
  Precio_Venta: number;
  Estado: string;
}

export interface VentaRow {
  Fecha: string;
  ID_Venta: string;
  Producto_SKU: string;
  Cantidad: number;
  Precio_Unitario?: number;
  Costo?: number;
  Utilidad?: number;
  Total: number;
  Vendedor: string;
  Canal: string;
  Categoria?: string;
}

export interface FacturaRow {
  Fecha: string;
  Nro_Factura: string;
  ID_Venta: string;
  Cliente: string;
  Identificacion: string;
  Subtotal: number;
  Impuestos: number;
  Total_Facturado: number;
  Estado_Pago: 'Pagada' | 'Pendiente' | 'Vencida' | string;
}

export interface GastoRow {
  Fecha: string;
  Tipo_Gasto?: string;
  Categoria_Gasto: 'Nómina' | 'Alquiler' | 'Servicios' | 'Insumos' | string;
  Descripcion: string;
  Monto: number;
  Responsable: string;
}

export interface GastoExternoRow {
  Fecha: string;
  Tipo_Gasto?: string;
  Proveedor: string;
  Categoria?: string;
  Descripcion: string;
  Monto: number;
  Forma_Pago?: string;
  Comprobante?: string;
  Sucursal?: string;
  Mes?: string;
  Anio?: string;
  Estado: 'Pagado' | 'Pendiente' | 'En Proceso' | 'Registrado' | string;
}

export interface SheetPayload {
  stock: StockRow[];
  ventas_1: VentaRow[];
  ventas_2: VentaRow[];
  ventas_facturas: FacturaRow[];
  gastos: GastoRow[];
  gastos_externos: GastoExternoRow[];
  meta?: {
    generatedAt?: string;
    sheetName?: string;
  };
}

export interface MonthlySalesPoint {
  mes: string;
  ventas: number;
  meta: number;
  isCurrent?: boolean;
}

export interface FunnelStage {
  label: string;
  count: number;
  percentLabel?: string;
  conversionFromPrev?: number;
}

export interface CategorySlice {
  name: string;
  value: number;
  percent: number;
  color: string;
}

export interface CashFlowPoint {
  mes: string;
  ingresos: number;
  egresos: number;
  porCobrar: number;
}

export interface TeamMemberRow {
  id: string;
  miembro: string;
  rol: 'Ventas' | 'Técnico';
  metricDisplay: string;
  metricValue: number;
  csat: number;
  ordenesCerradas: number;
  metaCumplimiento: number;
  especialidad: string;
}

export interface WorkshopOrder {
  id: string;
  fecha: string;
  cliente: string;
  equipo: string;
  problema: string;
  tecnico: string;
  estado: 'En Diagnóstico' | 'Esperando Repuesto' | 'Listo para Entrega' | 'Entregado';
  slaCumplido: boolean;
  prioridad: 'Alta' | 'Media' | 'Baja';
  presupuesto: number;
}

export interface DashboardMetrics {
  ingresosTotales: number;
  ingresosDeltaPct: number;
  ingresosSparkline: { v: number }[];
  margenNetoPct: number;
  margenDeltaPct: number;
  ordenesReparacion: number;
  slaPct: number;
  ticketPromedio: number;
  ticketDeltaPct: number;
  ticketSparkline: { v: number }[];
  stockBajoItems: StockRow[];
  stockBajoCount: number;
  ventasVsMeta: MonthlySalesPoint[];
  embudo: FunnelStage[];
  tasaConversion: number;
  ingresosPorCategoria: CategorySlice[];
  flujoCaja: CashFlowPoint[];
  equipo: TeamMemberRow[];
  tallerEstados: {
    enDiagnostico: number;
    esperandoRepuesto: number;
    listoEntrega: number;
  };
  rotacionInventario: number;
  diasPromedioInventario: number;
  gastosTotales: number;
  gastosExternosTotales: number;
  costoVentasTotal: number;
  utilidadBrutaVentas: number;
  utilidadNeta: number;
  cuentasPorCobrarTotal: number;
  facturadoTotal: number;
  ventasConsolidadas: VentaRow[];
  ordenesTaller: WorkshopOrder[];
}
