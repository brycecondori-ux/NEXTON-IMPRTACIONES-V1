import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Database,
  FileSpreadsheet,
  LogOut,
  RefreshCw,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { SheetPayload } from '../types/sheets';
import { formatCurrency, formatRelativeMinutes } from '../utils/format';
import {
  buildDiagnosticReportText,
  ColumnOverrides,
  EMPTY_TAB_MAPPING,
  extractSpreadsheetId,
  SheetDiagnostic,
  SheetKey,
  SheetTabMapping,
  TabAnalysisItem,
} from '../utils/sheetProcessor';
import { GoogleSignInButton } from './GoogleSignInButton';

interface SettingsViewProps {
  spreadsheetUrl: string;
  onSaveUrl: (url: string) => void;
  onClearUrl: () => void;
  tabMapping: SheetTabMapping;
  onUpdateTabMapping: (next: SheetTabMapping) => void;
  columnOverrides: ColumnOverrides;
  onUpdateColumnOverrides: (next: ColumnOverrides) => void;
  diagnostics: SheetDiagnostic[];
  allTabsAnalysis: TabAnalysisItem[];
  detectedTabs: string[];
  spreadsheetTitle: string | null;
  googleUserEmail: string | null;
  googleUserName: string | null;
  isSigningIn: boolean;
  onGoogleSignIn: () => void;
  onGoogleSignOut: () => void;
  usePublicCsv: boolean;
  onTogglePublicCsv: (val: boolean) => void;
  useUnitPriceAsTotal: boolean;
  onToggleUnitPriceAsTotal: (val: boolean) => void;
  isDemoMode: boolean;
  onToggleDemoMode: (val: boolean) => void;
  isSyncing: boolean;
  syncError: string | null;
  lastSyncedAt: number | null;
  onSync: (opts?: {
    urlOverride?: string;
    mappingOverride?: SheetTabMapping;
    overridesOverride?: ColumnOverrides;
    forcePublic?: boolean;
    unitPriceAsTotalOverride?: boolean;
    strictManual?: boolean;
  }) => void;
  payload: SheetPayload;
}

const SHEET_LABELS: { key: SheetKey; label: string; desc: string }[] = [
  { key: 'stock', label: 'stock', desc: 'Inventario y alertas de mínimo' },
  { key: 'ventas_1', label: 'ventas', desc: 'Hoja única con todas las ventas' },
  { key: 'ventas_facturas', label: 'ventas_facturas', desc: 'Facturación y conciliación fiscal' },
  { key: 'gastos', label: 'gastos', desc: 'Gastos operativos internos' },
  { key: 'gastos_externos', label: 'gastos_externos', desc: 'Proveedores y tercerizados' },
];

const IMPORTANT_FIELDS: Record<SheetKey, { field: string; label: string }[]> = {
  stock: [
    { field: 'SKU', label: 'SKU / Código' },
    { field: 'Producto', label: 'Producto' },
    { field: 'Categoria', label: 'Categoría' },
    { field: 'Stock_Actual', label: 'Stock Actual' },
    { field: 'Stock_Minimo', label: 'Stock Mínimo' },
    { field: 'Costo_Unitario', label: 'Costo Unitario' },
    { field: 'Precio_Venta', label: 'Precio Venta' },
  ],
  ventas_1: [
    { field: 'Fecha', label: 'Fecha' },
    { field: 'ID_Venta', label: 'ID Venta' },
    { field: 'Producto_SKU', label: 'Producto / SKU' },
    { field: 'Cantidad', label: 'Cantidad' },
    { field: 'Precio_Unitario', label: 'Precio Unitario (venta)' },
    { field: 'Costo', label: 'Costo de compra' },
    { field: 'Utilidad', label: 'Utilidad (venta − costo)' },
    { field: 'Total', label: 'Total (Ingresos)' },
    { field: 'Vendedor', label: 'Vendedor' },
    { field: 'Canal', label: 'Canal' },
    { field: 'Categoria', label: 'Categoría' },
  ],
  ventas_facturas: [
    { field: 'Fecha', label: 'Fecha' },
    { field: 'Nro_Factura', label: 'Nro. Factura' },
    { field: 'Cliente', label: 'Cliente' },
    { field: 'Total_Facturado', label: 'Total Facturado' },
    { field: 'Estado_Pago', label: 'Estado de Pago' },
  ],
  gastos: [
    { field: 'Fecha', label: 'Fecha' },
    { field: 'Tipo_Gasto', label: 'Tipo de Gasto (Op. / Impuestos)' },
    { field: 'Categoria_Gasto', label: 'Categoría' },
    { field: 'Descripcion', label: 'Descripción' },
    { field: 'Monto', label: 'Monto' },
  ],
  gastos_externos: [
    { field: 'Fecha', label: 'Fecha' },
    { field: 'Tipo_Gasto', label: 'Tipo de Gasto (Op. / Impuestos)' },
    { field: 'Proveedor', label: 'Beneficiario / Proveedor' },
    { field: 'Categoria', label: 'Categoría' },
    { field: 'Descripcion', label: 'Descripción' },
    { field: 'Monto', label: 'Monto (Bs.)' },
    { field: 'Forma_Pago', label: 'Forma de Pago' },
    { field: 'Comprobante', label: 'Comprobante' },
    { field: 'Sucursal', label: 'Sucursal' },
    { field: 'Mes', label: 'Mes' },
    { field: 'Anio', label: 'Año' },
  ],
};

function labelForKey(key: SheetKey): string {
  return key === 'ventas_1' ? 'ventas' : key;
}

export function SettingsView({
  spreadsheetUrl,
  onSaveUrl,
  onClearUrl,
  tabMapping,
  onUpdateTabMapping,
  columnOverrides,
  onUpdateColumnOverrides,
  diagnostics,
  allTabsAnalysis,
  detectedTabs,
  spreadsheetTitle,
  googleUserEmail,
  googleUserName,
  isSigningIn,
  onGoogleSignIn,
  onGoogleSignOut,
  usePublicCsv,
  onTogglePublicCsv,
  useUnitPriceAsTotal,
  onToggleUnitPriceAsTotal,
  isDemoMode,
  onToggleDemoMode,
  isSyncing,
  syncError,
  lastSyncedAt,
  onSync,
  payload,
}: SettingsViewProps) {
  const [urlInput, setUrlInput] = useState(spreadsheetUrl);
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [copiedDiag, setCopiedDiag] = useState(false);
  const [expandedDiag, setExpandedDiag] = useState<SheetKey | null>('ventas_1');
  const [manualInputKeys, setManualInputKeys] = useState<Partial<Record<SheetKey, boolean>>>({});
  const [nowMs, setNowMs] = useState(Date.now());

  useEffect(() => {
    setUrlInput(spreadsheetUrl);
  }, [spreadsheetUrl]);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const parsedId = extractSpreadsheetId(urlInput);

  const handleSaveAndSync = () => {
    const trimmed = urlInput.trim();
    onSaveUrl(trimmed);
    setSavedFeedback(true);
    window.setTimeout(() => setSavedFeedback(false), 2200);
    if (trimmed) {
      onToggleDemoMode(false);
      onSync({ urlOverride: trimmed });
    }
  };

  const handleTabChange = (key: SheetKey, newTabName: string) => {
    onUpdateTabMapping({
      ...tabMapping,
      [key]: newTabName,
    });
  };

  const handleColumnOverride = (key: SheetKey, field: string, actualHeader: string) => {
    onUpdateColumnOverrides({
      ...columnOverrides,
      [key]: {
        ...(columnOverrides[key] ?? {}),
        [field]: actualHeader || undefined,
      },
    });
  };

  const handleCopyDiagnostic = async () => {
    const text = buildDiagnosticReportText(
      spreadsheetTitle,
      allTabsAnalysis,
      tabMapping,
      diagnostics
    );
    try {
      await navigator.clipboard.writeText(text);
      setCopiedDiag(true);
      window.setTimeout(() => setCopiedDiag(false), 2500);
    } catch {
      setCopiedDiag(false);
    }
  };

  const rowCounts: Record<SheetKey, number> = {
    stock: payload.stock.length,
    ventas_1: payload.ventas_1.length + payload.ventas_2.length,
    ventas_facturas: payload.ventas_facturas.length,
    gastos: payload.gastos.length,
    gastos_externos: payload.gastos_externos.length,
  };

  return (
    <div className="space-y-4 max-w-5xl">
      <div>
        <h2 className="text-[20px] font-bold text-slate-50">
          Conexión con Google Sheets (Hoja de Cálculo)
        </h2>
        <p className="text-[12.5px] text-slate-400">
          Analiza automáticamente todas las pestañas de tu Google Spreadsheet (con una sola hoja de ventas) y mapea sus columnas reales.
        </p>
      </div>

      {/* Step 1: Google Account Auth */}
      <div className="dash-card rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-500/35 bg-emerald-500/12 text-emerald-400">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-[15.5px] font-semibold text-slate-100">
                1. Cuenta de Google para leer hojas privadas o compartidas
              </h3>
              <p className="text-[12.5px] text-slate-400 mt-0.5">
                {googleUserEmail
                  ? `Conectado como ${googleUserName ?? googleUserEmail} (${googleUserEmail}). Solo se solicita permiso de lectura.`
                  : 'Inicia sesión con Google para analizar automáticamente todas las pestañas y encabezados de tu Spreadsheet.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {googleUserEmail ? (
              <button
                type="button"
                onClick={onGoogleSignOut}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-700/80 bg-[#151E30] px-3.5 py-2 text-[12.5px] font-medium text-slate-200 hover:border-rose-500/45 hover:text-rose-300 transition-colors"
              >
                <LogOut className="h-3.5 w-3.5" />
                Cerrar sesión
              </button>
            ) : (
              <GoogleSignInButton
                onClick={onGoogleSignIn}
                disabled={isSigningIn}
                label={isSigningIn ? 'Conectando...' : 'Sign in with Google'}
              />
            )}
          </div>
        </div>
      </div>

      {/* Step 2: Spreadsheet URL / ID */}
      <div className="dash-card rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h3 className="text-[15.5px] font-semibold text-slate-100">
              2. Enlace o ID de tu Google Spreadsheet
            </h3>
            <p className="text-[12.5px] text-slate-400 mt-0.5">
              Pega el enlace completo (<code className="font-mono text-cyan-300 text-[11.5px]">https://docs.google.com/spreadsheets/d/.../edit</code>) o solo el ID.
            </p>
          </div>

          <div className="text-right">
            <p className="text-[12px] font-medium text-slate-300 tabular-nums">
              Última actualización: {formatRelativeMinutes(lastSyncedAt, nowMs)}
            </p>
            <p className="text-[11.5px] text-slate-400 mt-0.5">
              Origen actual:{' '}
              <span
                className={
                  isDemoMode ? 'text-amber-400 font-medium' : 'text-emerald-400 font-medium'
                }
              >
                {isDemoMode
                  ? 'Modo Demostración'
                  : spreadsheetTitle ?? 'Google Spreadsheet en vivo'}
              </span>
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <label htmlFor="spreadsheet-url-input" className="block text-[12.5px] font-medium text-slate-200">
            Enlace o ID del Spreadsheet
          </label>
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <input
              id="spreadsheet-url-input"
              type="text"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMd.../edit"
              className="flex-1 rounded-lg border border-slate-700/80 bg-[#0B111E] px-3.5 py-2.5 font-mono text-[12.5px] text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
            />
            <button
              type="button"
              onClick={handleSaveAndSync}
              disabled={isSyncing}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-cyan-500 px-4 py-2.5 text-[13px] font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-60 transition-colors whitespace-nowrap"
            >
              {isSyncing ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" />
                  Analizando...
                </>
              ) : savedFeedback ? (
                <>
                  <Check className="h-4 w-4" />
                  Guardado
                </>
              ) : (
                <>
                  <RefreshCw className="h-4 w-4" />
                  Sincronizar ahora
                </>
              )}
            </button>
            {spreadsheetUrl && (
              <button
                type="button"
                onClick={() => {
                  setUrlInput('');
                  onClearUrl();
                }}
                title="Eliminar hoja guardada"
                className="inline-flex items-center justify-center rounded-lg border border-slate-700/80 bg-[#151E30] px-3 py-2.5 text-slate-300 hover:border-rose-500/45 hover:text-rose-300 transition-colors"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
          {urlInput.trim() && (
            <p className="text-[11.5px] text-slate-400">
              {parsedId ? (
                <>
                  ID detectado: <code className="font-mono text-emerald-400">{parsedId}</code>
                </>
              ) : (
                <span className="text-amber-400">
                  No se reconoce un ID de hoja válido en ese texto.
                </span>
              )}
            </p>
          )}
        </div>

        {syncError && (
          <div className="flex items-start gap-2.5 rounded-lg border border-rose-500/35 bg-rose-500/10 p-3.5 text-[12.5px] text-rose-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <div>
              <p className="font-semibold text-rose-300">No se pudo leer la hoja de cálculo</p>
              <p className="mt-0.5 text-rose-200/90">{syncError}</p>
            </div>
          </div>
        )}

        {!syncError && !isDemoMode && spreadsheetUrl && (
          <div className="flex items-center gap-2.5 rounded-lg border border-emerald-500/35 bg-emerald-500/10 p-3 text-[12.5px] text-emerald-300">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            <span>
              Sincronizado directamente con{' '}
              <strong>{spreadsheetTitle ?? payload.meta?.sheetName ?? 'tu Google Spreadsheet'}</strong>.
            </span>
          </div>
        )}

        {/* Mode Toggles */}
        <div className="space-y-3 border-t border-slate-800 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-[13.5px] font-medium text-slate-100">Modo Demostración</p>
              <p className="text-[12px] text-slate-400">
                Muestra datos de ejemplo mientras conectas tu hoja de cálculo real.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={isDemoMode}
              onClick={() => onToggleDemoMode(!isDemoMode)}
              className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
                isDemoMode ? 'border-cyan-400/60 bg-cyan-500/30' : 'border-slate-700 bg-slate-800'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full transition-transform ${
                  isDemoMode ? 'translate-x-6 bg-cyan-400' : 'translate-x-1 bg-slate-400'
                }`}
              />
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <div>
              <p className="text-[13px] font-medium text-slate-200">
                Leer como hoja pública (sin iniciar sesión)
              </p>
              <p className="text-[11.5px] text-slate-400">
                Úsalo solo si tu Spreadsheet está compartido como &quot;Cualquier persona con el enlace puede ver&quot;.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={usePublicCsv}
              onClick={() => onTogglePublicCsv(!usePublicCsv)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
                usePublicCsv ? 'border-emerald-400/60 bg-emerald-500/30' : 'border-slate-700 bg-slate-800'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full transition-transform ${
                  usePublicCsv ? 'translate-x-6 bg-emerald-400' : 'translate-x-1 bg-slate-400'
                }`}
              />
            </button>
          </div>
        </div>
      </div>

      {/* Automatic Analysis of All Tabs in the Spreadsheet */}
      {allTabsAnalysis.length > 0 && (
        <div className="dash-card rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-[15px] font-semibold text-slate-100">
                Pestañas detectadas en tu archivo ({allTabsAnalysis.length})
              </h3>
              <p className="text-[12px] text-slate-400">
                Análisis automático basado en los encabezados reales dentro de cada pestaña.
              </p>
            </div>

            <button
              type="button"
              onClick={handleCopyDiagnostic}
              className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/12 px-3 py-1.5 text-[12px] font-medium text-cyan-300 hover:bg-cyan-500/20 transition-colors"
            >
              {copiedDiag ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedDiag ? 'Diagnóstico copiado' : 'Copiar diagnóstico'}
            </button>
          </div>

          <div className="overflow-x-auto rounded-lg border border-slate-800 bg-[#0B111E]">
            <table className="w-full text-left border-collapse text-[12px]">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="px-3 py-2">Pestaña real</th>
                  <th className="px-3 py-2 text-right">Filas</th>
                  <th className="px-3 py-2">Cabecera</th>
                  <th className="px-3 py-2">Clasificación sugerida</th>
                  <th className="px-3 py-2">Columnas encontradas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {allTabsAnalysis.map((t) => (
                  <tr key={t.tabName}>
                    <td className="px-3 py-2.5 font-mono text-slate-100 whitespace-nowrap">
                      {t.tabName}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-slate-200">
                      {t.totalRows}
                    </td>
                    <td className="px-3 py-2.5 text-slate-400 whitespace-nowrap">
                      Fila {t.headerRowIndex}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      {t.suggestedKey ? (
                        <span className="font-mono text-emerald-400">
                          {labelForKey(t.suggestedKey)}
                        </span>
                      ) : (
                        <span className="text-slate-500">Sin asignar</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-slate-300 font-mono text-[11px] max-w-[360px] truncate">
                      {t.headers.join(', ') || '(vacía)'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Step 3: 5-Sheet Mapping */}
      <div className="dash-card rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Database className="h-4.5 w-4.5 text-cyan-400" />
            <div>
              <h3 className="text-[15px] font-semibold text-slate-100">
                3. Mapeo de tus 5 hojas (sin ventas_2)
              </h3>
              <p className="text-[12px] text-slate-400">
                {detectedTabs.length > 0
                  ? 'Verifica que cada módulo apunte a la pestaña correcta de tu archivo.'
                  : 'Conecta tu Spreadsheet arriba para seleccionar tus pestañas automáticamente.'}
              </p>
            </div>
          </div>

          {!isDemoMode && spreadsheetUrl && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  onSync({
                    mappingOverride: EMPTY_TAB_MAPPING,
                    overridesOverride: columnOverrides,
                    strictManual: false,
                  })
                }
                disabled={isSyncing}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-[#151E30] px-3 py-1.5 text-[12px] font-medium text-slate-200 hover:border-emerald-500/45 hover:text-emerald-300 disabled:opacity-50 transition-colors"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                Re-detectar pestañas
              </button>
              <button
                type="button"
                onClick={() =>
                  onSync({
                    mappingOverride: tabMapping,
                    overridesOverride: columnOverrides,
                    strictManual: true,
                  })
                }
                disabled={isSyncing}
                className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/12 px-3 py-1.5 text-[12px] font-medium text-cyan-300 hover:bg-cyan-500/20 disabled:opacity-50 transition-colors"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                Aplicar mapeo y recargar
              </button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {SHEET_LABELS.map((item) => {
            const currentVal = tabMapping[item.key] ?? EMPTY_TAB_MAPPING[item.key];
            const uniqueDetectedTabs = Array.from(new Set(detectedTabs));
            const useManualInput =
              uniqueDetectedTabs.length === 0 || Boolean(manualInputKeys[item.key]);
            const duplicatesStock =
              item.key === 'gastos_externos' &&
              Boolean(currentVal) &&
              currentVal === tabMapping.stock;

            const geDiag = diagnostics.find((d) => d.key === item.key);
            const geLooksLikeStock =
              item.key === 'gastos_externos' &&
              Boolean(geDiag) &&
              geDiag!.headers.some((h) => /sku|stock|existencia/i.test(h)) &&
              !geDiag!.headers.some((h) => /beneficiario|comprobante|forma.?pago|monto.?bs/i.test(h));
            const cardWarning = geDiag?.warning;
            const showStockWarning = duplicatesStock || geLooksLikeStock;
            const missingGastosExt =
              item.key === 'gastos_externos' &&
              !isDemoMode &&
              Boolean(spreadsheetUrl) &&
              rowCounts.gastos_externos === 0;
            const hasCardAlert = showStockWarning || Boolean(cardWarning) || missingGastosExt;

            return (
              <div
                key={item.key}
                className={`rounded-lg border p-3.5 space-y-2 ${
                  hasCardAlert
                    ? 'border-amber-500/50 bg-amber-500/5'
                    : 'border-slate-800 bg-[#0E1523]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[12.5px] font-semibold text-cyan-300">
                    {item.label}
                  </span>
                  <span
                    className={`text-[11.5px] font-semibold tabular-nums ${
                      hasCardAlert ? 'text-amber-300' : 'text-slate-200'
                    }`}
                  >
                    {rowCounts[item.key]} filas
                  </span>
                </div>
                <p className="text-[11px] text-slate-400">{item.desc}</p>

                {!useManualInput ? (
                  <select
                    value={currentVal}
                    onChange={(e) => handleTabChange(item.key, e.target.value)}
                    className="w-full rounded-md border border-slate-700/80 bg-[#0B111E] px-2.5 py-1.5 text-[12px] text-slate-100 focus:border-cyan-500 focus:outline-none"
                  >
                    <option value="">(Sin asignar)</option>
                    {currentVal && !uniqueDetectedTabs.includes(currentVal) && (
                      <option value={currentVal}>{currentVal}</option>
                    )}
                    {uniqueDetectedTabs.map((tab) => (
                      <option key={tab} value={tab}>
                        {tab}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={currentVal}
                    onChange={(e) => handleTabChange(item.key, e.target.value)}
                    placeholder={`Nombre exacto de ${item.label}`}
                    className="w-full rounded-md border border-slate-700/80 bg-[#0B111E] px-2.5 py-1.5 font-mono text-[12px] text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                )}

                {uniqueDetectedTabs.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setManualInputKeys((prev) => ({
                        ...prev,
                        [item.key]: !prev[item.key],
                      }))
                    }
                    className="text-[11px] text-cyan-400/90 hover:text-cyan-300 transition-colors"
                  >
                    {useManualInput
                      ? '← Elegir de la lista detectada'
                      : '¿No aparece? Escribir nombre exacto'}
                  </button>
                )}

                {showStockWarning && (
                  <p className="text-[11px] text-amber-300 leading-snug">
                    Esta pestaña contiene columnas de <strong>stock/inventario</strong>, no de gastos externos. Escribe el nombre exacto de tu pestaña de gastos externos o pulsa <strong>Re-detectar pestañas</strong>.
                  </p>
                )}

                {!showStockWarning && cardWarning && (
                  <p className="text-[11px] text-amber-300 leading-snug">{cardWarning}</p>
                )}

                {!showStockWarning && !cardWarning && missingGastosExt && (
                  <p className="text-[11px] text-amber-300 leading-snug">
                    {usePublicCsv
                      ? 'En modo público Google no lista los nombres de pestañas. Inicia sesión con Google arriba (recomendado) o escribe el nombre exacto tal como aparece abajo en tu hoja y pulsa "Aplicar mapeo y recargar".'
                      : 'No se cargaron filas. Verifica que la pestaña seleccionada sea la de gastos externos y pulsa "Aplicar mapeo y recargar".'}
                  </p>
                )}

                {(() => {
                  if (!geDiag || geDiag.headers.length === 0) return null;
                  return (
                    <p
                      className="text-[10.5px] text-slate-400 font-mono truncate"
                      title={geDiag.headers.join(', ')}
                    >
                      Cols: {geDiag.headers.slice(0, 5).join(', ')}
                      {geDiag.headers.length > 5 ? '…' : ''}
                    </p>
                  );
                })()}
              </div>
            );
          })}
        </div>
      </div>

      {/* Step 4: Column Diagnostic Inspector */}
      {diagnostics.length > 0 && (
        <div className="dash-card rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <SlidersHorizontal className="h-4.5 w-4.5 text-emerald-400" />
              <div>
                <h3 className="text-[15px] font-semibold text-slate-100">
                  4. Diagnóstico y ajuste de columnas
                </h3>
                <p className="text-[12px] text-slate-400">
                  Si una métrica aparece en 0, selecciona aquí el encabezado exacto de tu hoja y pulsa recalcular.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                onSync({ mappingOverride: tabMapping, overridesOverride: columnOverrides })
              }
              disabled={isSyncing}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/20 border border-emerald-500/40 px-3 py-1.5 text-[12px] font-medium text-emerald-300 hover:bg-emerald-500/30 disabled:opacity-50 transition-colors"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              Guardar columnas y recalcular
            </button>
          </div>

          <div className="space-y-2.5">
            {diagnostics.map((diag) => {
              const isOpen = expandedDiag === diag.key;
              const fields = IMPORTANT_FIELDS[diag.key];
              const missingSalesRevenue =
                diag.key === 'ventas_1' &&
                diag.totalRows > 0 &&
                !diag.matchedFields.Total &&
                !diag.matchedFields.Precio_Unitario;
              const missingSalesProfit =
                diag.key === 'ventas_1' &&
                diag.totalRows > 0 &&
                (!diag.matchedFields.Costo || !diag.matchedFields.Utilidad);
              const missingCritical =
                missingSalesRevenue ||
                missingSalesProfit ||
                fields.some(
                  (f) =>
                    (f.field === 'Total_Facturado' ||
                      f.field === 'Monto' ||
                      f.field === 'Stock_Actual') &&
                    !diag.matchedFields[f.field] &&
                    diag.totalRows > 0
                );

              return (
                <div
                  key={diag.key}
                  className={`rounded-lg border overflow-hidden ${
                    missingCritical
                      ? 'border-amber-500/45 bg-amber-500/5'
                      : 'border-slate-800 bg-[#0E1523]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setExpandedDiag(isOpen ? null : diag.key)}
                    className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-800/40 transition-colors"
                  >
                    <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                      <span className="font-mono text-[12.5px] font-semibold text-cyan-300">
                        {labelForKey(diag.key)}
                      </span>
                      <span className="text-[11.5px] text-slate-400">
                        → pestaña &quot;{diag.tabName}&quot; · {diag.totalRows} filas · cabecera fila{' '}
                        {diag.headerRowIndex}
                      </span>
                      {missingCritical && (
                        <span className="text-[11px] font-semibold text-amber-400">
                          {missingSalesRevenue
                            ? '(Falta asignar Precio Unitario o Total)'
                            : missingSalesProfit
                              ? '(Verifica columnas Costo y Utilidad)'
                              : '(Falta asignar columna numérica)'}
                        </span>
                      )}
                    </div>
                    {isOpen ? (
                      <ChevronUp className="h-4 w-4 text-slate-400 shrink-0" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-slate-400 shrink-0" />
                    )}
                  </button>

                  {isOpen && (
                    <div className="border-t border-slate-800/80 p-4 space-y-4">
                      {diag.headers.length === 0 ? (
                        <p className="text-[12px] text-slate-400">
                          No se encontraron encabezados ni filas en esta pestaña.
                        </p>
                      ) : (
                        <>
                          <div>
                            <p className="mb-2 text-[11.5px] font-medium text-slate-300">
                              Mapeo de columnas:
                            </p>
                            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                              {fields.map((f) => {
                                const overrideMap = (columnOverrides[diag.key] ?? {}) as Record<
                                  string,
                                  string | undefined
                                >;
                                const selectedVal =
                                  overrideMap[f.field] ?? diag.matchedFields[f.field] ?? '';
                                return (
                                  <div key={f.field} className="space-y-1">
                                    <label className="block text-[11px] text-slate-400">
                                      {f.label}
                                      {!selectedVal && (
                                        <span className="ml-1 text-amber-400">(sin asignar)</span>
                                      )}
                                    </label>
                                    <select
                                      value={selectedVal}
                                      onChange={(e) =>
                                        handleColumnOverride(diag.key, f.field, e.target.value)
                                      }
                                      className={`w-full rounded-md border px-2 py-1.5 text-[11.5px] text-slate-100 focus:border-cyan-500 focus:outline-none ${
                                        selectedVal
                                          ? 'border-slate-700 bg-[#0B111E]'
                                          : 'border-amber-500/50 bg-amber-950/20'
                                      }`}
                                    >
                                      <option value="">-- Ninguna --</option>
                                      {diag.headers.map((h) => (
                                        <option key={h} value={h}>
                                          {h}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                );
                              })}
                            </div>
                          </div>

                          {diag.key === 'ventas_1' && diag.reconciliation && (
                            <div
                              className={`rounded-lg border p-3.5 space-y-3 ${
                                Math.abs(diag.reconciliation.diffAmount) > 0.01
                                  ? 'border-amber-500/40 bg-amber-500/8'
                                  : 'border-emerald-500/35 bg-emerald-500/8'
                              }`}
                            >
                              <div className="flex flex-wrap items-start justify-between gap-3">
                                <div>
                                  <p className="text-[12px] font-semibold text-slate-100">
                                    Conciliación de Ingresos (Precio Unitario vs. Total mostrado)
                                  </p>
                                  <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                                    Suma Precio Unitario:{' '}
                                    <strong className="text-slate-100">
                                      {formatCurrency(diag.reconciliation.sumPrecioUnitario)}
                                    </strong>{' '}
                                    · Total mostrado:{' '}
                                    <strong className="text-cyan-300">
                                      {formatCurrency(diag.reconciliation.sumTotal)}
                                    </strong>{' '}
                                    · Diferencia:{' '}
                                    <strong
                                      className={
                                        Math.abs(diag.reconciliation.diffAmount) > 0.01
                                          ? 'text-amber-300'
                                          : 'text-emerald-400'
                                      }
                                    >
                                      {formatCurrency(diag.reconciliation.diffAmount)}
                                    </strong>
                                  </p>
                                </div>

                                <label className="inline-flex items-center gap-2 text-[11.5px] font-medium text-slate-200 cursor-pointer select-none">
                                  <input
                                    type="checkbox"
                                    checked={useUnitPriceAsTotal}
                                    onChange={(e) => {
                                      const nextVal = e.target.checked;
                                      onToggleUnitPriceAsTotal(nextVal);
                                      if (!isDemoMode && spreadsheetUrl) {
                                        onSync({
                                          mappingOverride: tabMapping,
                                          overridesOverride: columnOverrides,
                                          unitPriceAsTotalOverride: nextVal,
                                        });
                                      }
                                    }}
                                    className="h-4 w-4 rounded border-slate-600 bg-[#0B111E] accent-cyan-500"
                                  />
                                  No multiplicar Precio Unitario por Cantidad
                                </label>
                              </div>

                              {diag.reconciliation.diffRows.length > 0 && (
                                <div className="space-y-1">
                                  <p className="text-[11px] font-medium text-amber-200">
                                    Filas que explican la diferencia ({diag.reconciliation.diffCount}{' '}
                                    {diag.reconciliation.diffCount === 1 ? 'fila' : 'filas'}):
                                  </p>
                                  <div className="max-h-[150px] overflow-y-auto rounded border border-slate-800 bg-[#090E18] divide-y divide-slate-800/70 text-[11px] tabular-nums">
                                    {diag.reconciliation.diffRows.map((dr) => (
                                      <div
                                        key={`${dr.sheetRow}-${dr.id}`}
                                        className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5"
                                      >
                                        <span className="text-slate-300">
                                          <strong className="text-cyan-300 font-mono">
                                            Fila {dr.sheetRow}
                                          </strong>{' '}
                                          · {dr.producto} — Cant. {dr.qty} ×{' '}
                                          {formatCurrency(dr.unitPrice)} ={' '}
                                          {formatCurrency(dr.computedTotal)}
                                        </span>
                                        <span className="text-amber-300 font-semibold">
                                          {dr.diff > 0 ? '+' : ''}
                                          {formatCurrency(dr.diff)} ({dr.reason})
                                        </span>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          )}

                          {diag.sampleRows.length > 0 && (
                            <div>
                              <p className="mb-1.5 text-[11.5px] font-medium text-slate-300">
                                Vista previa de tus datos reales (primeras {diag.sampleRows.length} filas):
                              </p>
                              <div className="overflow-x-auto rounded-lg border border-slate-800 bg-[#090E18]">
                                <table className="w-full text-left border-collapse text-[11px]">
                                  <thead>
                                    <tr className="border-b border-slate-800 text-slate-400">
                                      {diag.headers.map((h) => (
                                        <th key={h} className="px-2.5 py-1.5 font-mono whitespace-nowrap">
                                          {h}
                                        </th>
                                      ))}
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-800/60">
                                    {diag.sampleRows.map((row, idx) => (
                                      <tr key={idx}>
                                        {diag.headers.map((h) => (
                                          <td
                                            key={h}
                                            className="px-2.5 py-1.5 text-slate-300 whitespace-nowrap max-w-[200px] truncate"
                                          >
                                            {String(row[h] ?? '')}
                                          </td>
                                        ))}
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
