import { User } from 'firebase/auth';
import { Calendar, Search, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { BillingView } from './components/BillingView';
import { ClientsView } from './components/ClientsView';
import { Header } from './components/Header';
import { HelpView } from './components/HelpView';
import { IncomeStatementView } from './components/IncomeStatementView';
import { InventoryView } from './components/InventoryView';
import { OverviewView } from './components/OverviewView';
import { SalesView } from './components/SalesView';
import { SettingsView } from './components/SettingsView';
import { Sidebar } from './components/Sidebar';
import { SupportView } from './components/SupportView';
import { TeamView } from './components/TeamView';
import {
  clearCachedToken,
  getAccessToken,
  googleSignIn,
  initAuth,
  logoutGoogle,
} from './services/googleAuth';
import { DateRangeKey, NavSection, SheetPayload } from './types/sheets';
import { formatDateShortEs } from './utils/format';
import {
  ColumnOverrides,
  DEMO_SHEET_PAYLOAD,
  EMPTY_TAB_MAPPING,
  fetchPublicSpreadsheetData,
  fetchSpreadsheetData,
  filterPayloadByDateRange,
  isDateInRange,
  processDashboardMetrics,
  SheetDiagnostic,
  SheetTabMapping,
  TabAnalysisItem,
  UnauthorizedSheetError,
} from './utils/sheetProcessor';

const STORAGE_KEYS = {
  spreadsheetUrl: 'ti_dashboard_spreadsheet_url',
  tabMapping: 'ti_dashboard_tab_mapping',
  columnOverrides: 'ti_dashboard_column_overrides',
  demoMode: 'ti_dashboard_demo_mode',
  publicCsv: 'ti_dashboard_use_public_csv',
  unitPriceAsTotal: 'ti_dashboard_unit_price_as_total',
  strictManual: 'ti_dashboard_strict_manual',
  lastSync: 'ti_dashboard_last_sync',
};

function readString(key: string): string {
  try {
    return window.localStorage.getItem(key) ?? '';
  } catch {
    return '';
  }
}

function readBoolean(key: string, fallback: boolean): boolean {
  try {
    const val = window.localStorage.getItem(key);
    if (val === 'true') return true;
    if (val === 'false') return false;
  } catch {
    // ignore
  }
  return fallback;
}

function readTabMapping(): SheetTabMapping {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.tabMapping);
    if (raw) {
      return { ...EMPTY_TAB_MAPPING, ...(JSON.parse(raw) as Partial<SheetTabMapping>) };
    }
  } catch {
    // ignore
  }
  return { ...EMPTY_TAB_MAPPING };
}

function readColumnOverrides(): ColumnOverrides {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.columnOverrides);
    if (raw) {
      return JSON.parse(raw) as ColumnOverrides;
    }
  } catch {
    // ignore
  }
  return {};
}

function readInitialLastSync(): number | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.lastSync);
    if (raw) {
      const num = Number(raw);
      if (Number.isFinite(num) && num > 0) return num;
    }
  } catch {
    // ignore
  }
  return Date.now();
}

export default function App() {
  const [activeSection, setActiveSection] = useState<NavSection>('resumen');
  const [searchQuery, setSearchQuery] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [dateRange, setDateRange] = useState<DateRangeKey>('30d');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [inventoryLowStockOnly, setInventoryLowStockOnly] = useState(false);

  const [spreadsheetUrl, setSpreadsheetUrl] = useState<string>(() =>
    readString(STORAGE_KEYS.spreadsheetUrl)
  );
  const [tabMapping, setTabMapping] = useState<SheetTabMapping>(() => readTabMapping());
  const [columnOverrides, setColumnOverrides] = useState<ColumnOverrides>(() =>
    readColumnOverrides()
  );
  const [diagnostics, setDiagnostics] = useState<SheetDiagnostic[]>([]);
  const [allTabsAnalysis, setAllTabsAnalysis] = useState<TabAnalysisItem[]>([]);
  const [detectedTabs, setDetectedTabs] = useState<string[]>([]);
  const [spreadsheetTitle, setSpreadsheetTitle] = useState<string | null>(null);
  const [usePublicCsv, setUsePublicCsv] = useState<boolean>(() =>
    readBoolean(STORAGE_KEYS.publicCsv, false)
  );
  const [useUnitPriceAsTotal, setUseUnitPriceAsTotal] = useState<boolean>(() =>
    readBoolean(STORAGE_KEYS.unitPriceAsTotal, false)
  );
  const [isStrictManual, setIsStrictManual] = useState<boolean>(() =>
    readBoolean(STORAGE_KEYS.strictManual, false)
  );
  const [isDemoMode, setIsDemoMode] = useState<boolean>(() => {
    const hasUrl = Boolean(readString(STORAGE_KEYS.spreadsheetUrl));
    return readBoolean(STORAGE_KEYS.demoMode, !hasUrl);
  });

  // Google Auth state (access token is kept strictly in memory)
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);

  const [payload, setPayload] = useState<SheetPayload>(DEMO_SHEET_PAYLOAD);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(() => readInitialLastSync());
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToastMsg(message);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === message ? null : prev));
    }, 3500);
  }, []);

  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser) => {
        setGoogleUser(signedInUser);
      },
      () => {
        setGoogleUser(null);
      }
    );
    return unsubscribe;
  }, []);

  const handleSaveUrl = useCallback((url: string) => {
    setSpreadsheetUrl(url);
    try {
      if (url) {
        window.localStorage.setItem(STORAGE_KEYS.spreadsheetUrl, url);
      } else {
        window.localStorage.removeItem(STORAGE_KEYS.spreadsheetUrl);
      }
    } catch {
      // ignore
    }
  }, []);

  const handleUpdateTabMapping = useCallback((next: SheetTabMapping) => {
    setTabMapping(next);
    try {
      window.localStorage.setItem(STORAGE_KEYS.tabMapping, JSON.stringify(next));
    } catch {
      // ignore
    }
  }, []);

  const handleUpdateColumnOverrides = useCallback((next: ColumnOverrides) => {
    setColumnOverrides(next);
    try {
      window.localStorage.setItem(STORAGE_KEYS.columnOverrides, JSON.stringify(next));
    } catch {
      // ignore
    }
  }, []);

  const handleTogglePublicCsv = useCallback((val: boolean) => {
    setUsePublicCsv(val);
    try {
      window.localStorage.setItem(STORAGE_KEYS.publicCsv, String(val));
    } catch {
      // ignore
    }
  }, []);

  const handleToggleUnitPriceAsTotal = useCallback((val: boolean) => {
    setUseUnitPriceAsTotal(val);
    try {
      window.localStorage.setItem(STORAGE_KEYS.unitPriceAsTotal, String(val));
    } catch {
      // ignore
    }
  }, []);

  const handleClearUrl = useCallback(() => {
    handleSaveUrl('');
    setSpreadsheetTitle(null);
    setDetectedTabs([]);
    setDiagnostics([]);
    setAllTabsAnalysis([]);
    setIsStrictManual(false);
    setIsDemoMode(true);
    setPayload(DEMO_SHEET_PAYLOAD);
    setSyncError(null);
    try {
      window.localStorage.removeItem(STORAGE_KEYS.strictManual);
      window.localStorage.setItem(STORAGE_KEYS.demoMode, 'true');
    } catch {
      // ignore
    }
    showToast('Hoja desvinculada. Modo Demostración activado.');
  }, [handleSaveUrl, showToast]);

  const handleToggleDemoMode = useCallback(
    (enabled: boolean) => {
      setIsDemoMode(enabled);
      try {
        window.localStorage.setItem(STORAGE_KEYS.demoMode, String(enabled));
      } catch {
        // ignore
      }
      if (enabled) {
        setPayload(DEMO_SHEET_PAYLOAD);
        setSyncError(null);
        setLastSyncedAt(Date.now());
        showToast('Modo Demostración activado.');
      }
    },
    [showToast]
  );

  const handleSync = useCallback(
    async (opts?: {
      urlOverride?: string;
      mappingOverride?: SheetTabMapping;
      overridesOverride?: ColumnOverrides;
      forcePublic?: boolean;
      tokenOverride?: string;
      unitPriceAsTotalOverride?: boolean;
      strictManual?: boolean;
    }) => {
      const targetUrl = (opts?.urlOverride ?? spreadsheetUrl).trim();
      const targetMapping = opts?.mappingOverride ?? tabMapping;
      const targetOverrides = opts?.overridesOverride ?? columnOverrides;
      const shouldUsePublic = opts?.forcePublic ?? usePublicCsv;
      const treatUnitPriceAsTotal = opts?.unitPriceAsTotalOverride ?? useUnitPriceAsTotal;
      const useStrictManual =
        opts?.strictManual !== undefined ? opts.strictManual : isStrictManual;

      if (opts?.strictManual !== undefined) {
        setIsStrictManual(opts.strictManual);
        try {
          window.localStorage.setItem(STORAGE_KEYS.strictManual, String(opts.strictManual));
        } catch {
          // ignore
        }
      }

      if (!targetUrl) {
        setIsDemoMode(true);
        setPayload(DEMO_SHEET_PAYLOAD);
        setLastSyncedAt(Date.now());
        setSyncError(null);
        showToast('Pega el enlace de tu Google Spreadsheet en Configuración para sincronizar datos reales.');
        return;
      }

      setIsSyncing(true);
      setSyncError(null);

      try {
        const accessToken = opts?.tokenOverride ?? (await getAccessToken());

        const result =
          accessToken && !shouldUsePublic
            ? await fetchSpreadsheetData(
                targetUrl,
                accessToken,
                targetMapping,
                targetOverrides,
                treatUnitPriceAsTotal,
                useStrictManual
              )
            : shouldUsePublic
            ? await fetchPublicSpreadsheetData(
                targetUrl,
                targetMapping,
                targetOverrides,
                treatUnitPriceAsTotal,
                useStrictManual
              )
            : null;

        if (!result) {
          throw new Error(
            'Inicia sesión con Google arriba para leer esta hoja de cálculo, o activa "Leer como hoja pública" si la compartiste por enlace.'
          );
        }

        setPayload(result.payload);
        setDiagnostics(result.diagnostics);
        setAllTabsAnalysis(result.allTabsAnalysis);
        setSpreadsheetTitle(result.metadata.title);
        setDetectedTabs(result.metadata.tabNames);
        handleUpdateTabMapping(result.mapping);
        setIsDemoMode(false);
        const now = Date.now();
        setLastSyncedAt(now);
        try {
          window.localStorage.setItem(STORAGE_KEYS.demoMode, 'false');
          window.localStorage.setItem(STORAGE_KEYS.lastSync, String(now));
        } catch {
          // ignore
        }

        const totalLoadedRows =
          result.payload.stock.length +
          result.payload.ventas_1.length +
          result.payload.ventas_2.length +
          result.payload.ventas_facturas.length +
          result.payload.gastos.length +
          result.payload.gastos_externos.length;

        if (totalLoadedRows === 0) {
          showToast(`Se conectó con "${result.metadata.title}", pero no se encontraron filas con datos.`);
        } else if (result.missingTabs.length > 0 && result.missingTabs.length < 5) {
          const prettyMissing = result.missingTabs.map((k) => (k === 'ventas_1' ? 'ventas' : k));
          showToast(
            `Sincronizado (${totalLoadedRows} filas). Sin asignar: ${prettyMissing.join(', ')}.`
          );
        } else {
          showToast(`Sincronizado con "${result.metadata.title}" (${totalLoadedRows} filas leídas).`);
        }
      } catch (err) {
        if (err instanceof UnauthorizedSheetError) {
          clearCachedToken();
          setGoogleUser(null);
        }
        const msg =
          err instanceof Error
            ? err.message
            : 'No se pudo leer la hoja de cálculo de Google.';
        setSyncError(msg);
        showToast('Error al leer Google Sheet. Revisa Configuración.');
      } finally {
        setIsSyncing(false);
      }
    },
    [
      spreadsheetUrl,
      tabMapping,
      columnOverrides,
      usePublicCsv,
      useUnitPriceAsTotal,
      isStrictManual,
      handleUpdateTabMapping,
      showToast,
    ]
  );

  const handleGoogleSignIn = useCallback(async () => {
    setIsSigningIn(true);
    setSyncError(null);
    try {
      const { user, accessToken } = await googleSignIn();
      setGoogleUser(user);
      showToast(`Conectado como ${user.email ?? user.displayName ?? 'Google'}.`);
      if (spreadsheetUrl.trim()) {
        await handleSync({ tokenOverride: accessToken, forcePublic: false });
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'No se pudo iniciar sesión con Google. Permite las ventanas emergentes e intenta de nuevo.';
      setSyncError(msg);
      showToast('Inicio de sesión cancelado o bloqueado.');
    } finally {
      setIsSigningIn(false);
    }
  }, [spreadsheetUrl, handleSync, showToast]);

  const handleGoogleSignOut = useCallback(async () => {
    await logoutGoogle();
    setGoogleUser(null);
    showToast('Sesión de Google cerrada.');
  }, [showToast]);

  // If user saved a public CSV spreadsheet URL and disabled Demo Mode, sync automatically on load
  useEffect(() => {
    if (!isDemoMode && spreadsheetUrl.trim() && usePublicCsv) {
      void handleSync({ forcePublic: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const hasCustomDateRange = Boolean(startDate || endDate);

  const filteredPayload = useMemo(
    () => filterPayloadByDateRange(payload, startDate, endDate),
    [payload, startDate, endDate]
  );

  const metrics = useMemo(() => {
    const rawMetrics = processDashboardMetrics(
      filteredPayload,
      dateRange,
      isDemoMode && !hasCustomDateRange
    );
    if (!hasCustomDateRange) return rawMetrics;
    return {
      ...rawMetrics,
      ordenesTaller: rawMetrics.ordenesTaller.filter((o) =>
        isDateInRange(o.fecha, startDate, endDate)
      ),
    };
  }, [filteredPayload, dateRange, isDemoMode, hasCustomDateRange, startDate, endDate]);

  const pendingInvoicesCount = useMemo(
    () =>
      filteredPayload.ventas_facturas.filter((f) => f.Estado_Pago.toLowerCase() !== 'pagada')
        .length,
    [filteredPayload.ventas_facturas]
  );

  const handleClearCustomDates = useCallback(() => {
    setStartDate('');
    setEndDate('');
  }, []);

  const handleNavigate = useCallback(
    (section: NavSection, options?: { lowStockOnly?: boolean }) => {
      setActiveSection(section);
      if (section === 'inventario') {
        setInventoryLowStockOnly(Boolean(options?.lowStockOnly));
      } else {
        setInventoryLowStockOnly(false);
      }
    },
    []
  );

  return (
    <div className="flex min-h-screen flex-col bg-[#0B0F19] text-slate-100">
      <Header
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        startDate={startDate}
        endDate={endDate}
        onStartDateChange={setStartDate}
        onEndDateChange={setEndDate}
        onClearCustomDates={handleClearCustomDates}
        dateRange={dateRange}
        onDateRangeChange={setDateRange}
        lowStockItems={metrics.stockBajoItems}
        pendingInvoicesCount={pendingInvoicesCount}
        isDemoMode={isDemoMode}
        isSyncing={isSyncing}
        lastSyncedAt={lastSyncedAt}
        googleUserEmail={googleUser?.email ?? null}
        onSync={() => void handleSync()}
        onNavigate={(section) => handleNavigate(section)}
        onOpenMobileMenu={() => setMobileMenuOpen(true)}
      />

      <div className="flex flex-1 min-h-0">
        <Sidebar
          activeSection={activeSection}
          onSelect={(section) => handleNavigate(section)}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
          lowStockCount={metrics.stockBajoCount}
        />

        <main className="flex-1 min-w-0 px-4 py-4 sm:px-5 lg:px-6 lg:py-5 overflow-x-hidden">
          {/* Mobile Date Range + Search */}
          <div className="mb-4 space-y-2.5 md:hidden">
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-lg border border-slate-700/70 bg-[#141C2C] px-2.5 py-1.5">
                <label className="block text-[10px] font-medium text-slate-400">Fecha inicio</label>
                <input
                  type="date"
                  value={startDate}
                  max={endDate || undefined}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full bg-transparent text-[12px] text-slate-100 focus:outline-none [color-scheme:dark] tabular-nums"
                />
              </div>
              <div className="rounded-lg border border-slate-700/70 bg-[#141C2C] px-2.5 py-1.5">
                <label className="block text-[10px] font-medium text-slate-400">Fecha fin</label>
                <input
                  type="date"
                  value={endDate}
                  min={startDate || undefined}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full bg-transparent text-[12px] text-slate-100 focus:outline-none [color-scheme:dark] tabular-nums"
                />
              </div>
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar SKU, cliente, vendedor..."
                className="h-10 w-full rounded-lg border border-slate-700/70 bg-[#141C2C] pl-9 pr-8 text-[13px] text-slate-100 placeholder:text-slate-400 focus:border-cyan-500 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Limpiar búsqueda"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          {hasCustomDateRange && activeSection !== 'configuracion' && activeSection !== 'ayuda' && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-cyan-500/35 bg-cyan-500/10 px-3.5 py-2 text-[12px] text-cyan-100">
              <div className="flex items-center gap-2 tabular-nums">
                <Calendar className="h-4 w-4 text-cyan-400 shrink-0" />
                <span>
                  Mostrando datos{' '}
                  {startDate && endDate ? (
                    <>
                      del <strong>{formatDateShortEs(startDate)}</strong> al{' '}
                      <strong>{formatDateShortEs(endDate)}</strong>
                    </>
                  ) : startDate ? (
                    <>
                      desde el <strong>{formatDateShortEs(startDate)}</strong>
                    </>
                  ) : (
                    <>
                      hasta el <strong>{formatDateShortEs(endDate)}</strong>
                    </>
                  )}
                  {' '}· {filteredPayload.ventas_1.length + filteredPayload.ventas_2.length} ventas,{' '}
                  {filteredPayload.gastos.length} gastos y {filteredPayload.gastos_externos.length} gastos ext.
                </span>
              </div>
              <button
                type="button"
                onClick={handleClearCustomDates}
                className="inline-flex items-center gap-1 rounded-md border border-cyan-400/40 bg-cyan-500/15 px-2.5 py-1 text-[11.5px] font-semibold text-cyan-200 hover:bg-cyan-500/25 transition-colors"
              >
                <X className="h-3 w-3" />
                Quitar filtro
              </button>
            </div>
          )}

          {activeSection === 'resumen' && (
            <OverviewView
              metrics={metrics}
              searchQuery={searchQuery}
              isDemoMode={isDemoMode && !hasCustomDateRange}
              onNavigate={handleNavigate}
            />
          )}
          {activeSection === 'ventas' && (
            <SalesView payload={filteredPayload} searchQuery={searchQuery} />
          )}
          {activeSection === 'soporte' && (
            <SupportView metrics={metrics} searchQuery={searchQuery} />
          )}
          {activeSection === 'inventario' && (
            <InventoryView
              stock={filteredPayload.stock}
              searchQuery={searchQuery}
              initialLowStockOnly={inventoryLowStockOnly}
            />
          )}
          {activeSection === 'clientes' && (
            <ClientsView facturas={filteredPayload.ventas_facturas} searchQuery={searchQuery} />
          )}
          {activeSection === 'equipo' && (
            <TeamView metrics={metrics} searchQuery={searchQuery} />
          )}
          {activeSection === 'facturacion' && (
            <BillingView payload={filteredPayload} searchQuery={searchQuery} />
          )}
          {activeSection === 'estado_resultados' && (
            <IncomeStatementView payload={filteredPayload} searchQuery={searchQuery} />
          )}
          {activeSection === 'configuracion' && (
            <SettingsView
              spreadsheetUrl={spreadsheetUrl}
              onSaveUrl={handleSaveUrl}
              onClearUrl={handleClearUrl}
              tabMapping={tabMapping}
              onUpdateTabMapping={handleUpdateTabMapping}
              columnOverrides={columnOverrides}
              onUpdateColumnOverrides={handleUpdateColumnOverrides}
              diagnostics={diagnostics}
              allTabsAnalysis={allTabsAnalysis}
              detectedTabs={detectedTabs}
              spreadsheetTitle={spreadsheetTitle}
              googleUserEmail={googleUser?.email ?? null}
              googleUserName={googleUser?.displayName ?? null}
              isSigningIn={isSigningIn}
              onGoogleSignIn={() => void handleGoogleSignIn()}
              onGoogleSignOut={() => void handleGoogleSignOut()}
              usePublicCsv={usePublicCsv}
              onTogglePublicCsv={handleTogglePublicCsv}
              useUnitPriceAsTotal={useUnitPriceAsTotal}
              onToggleUnitPriceAsTotal={handleToggleUnitPriceAsTotal}
              isDemoMode={isDemoMode}
              onToggleDemoMode={handleToggleDemoMode}
              isSyncing={isSyncing}
              syncError={syncError}
              lastSyncedAt={lastSyncedAt}
              onSync={(opts) => void handleSync(opts)}
              payload={payload}
            />
          )}
          {activeSection === 'ayuda' && (
            <HelpView onNavigate={(section) => handleNavigate(section)} />
          )}
        </main>
      </div>

      {/* Transient Sync Toast */}
      {toastMsg && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 rounded-lg border border-cyan-500/40 bg-[#101828]/95 px-4 py-2.5 text-[12.5px] font-medium text-slate-100 shadow-2xl backdrop-blur-md"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}
