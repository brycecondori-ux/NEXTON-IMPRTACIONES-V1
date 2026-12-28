import {
  AlertTriangle,
  Bell,
  Calendar,
  ChevronDown,
  Menu,
  RefreshCw,
  Search,
  Settings,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { DateRangeKey, NavSection, StockRow } from '../types/sheets';
import { formatRelativeMinutes } from '../utils/format';

interface HeaderProps {
  searchQuery: string;
  onSearchChange: (val: string) => void;
  startDate: string;
  endDate: string;
  onStartDateChange: (val: string) => void;
  onEndDateChange: (val: string) => void;
  onClearCustomDates: () => void;
  dateRange: DateRangeKey;
  onDateRangeChange: (val: DateRangeKey) => void;
  lowStockItems: StockRow[];
  pendingInvoicesCount: number;
  isDemoMode: boolean;
  isSyncing: boolean;
  lastSyncedAt: number | null;
  googleUserEmail?: string | null;
  onSync: () => void;
  onNavigate: (section: NavSection) => void;
  onOpenMobileMenu: () => void;
}

const DATE_RANGE_OPTIONS: { key: DateRangeKey; label: string }[] = [
  { key: '7d', label: 'Últimos 7 días' },
  { key: '30d', label: 'Últimos 30 días' },
  { key: '90d', label: 'Últimos 90 días' },
  { key: '1y', label: 'Últimos 12 meses' },
];

const AVATAR_URL = '/src/assets/images/admin_tech_avatar_1798476937184.jpg';

export function Header({
  searchQuery,
  onSearchChange,
  startDate,
  endDate,
  onStartDateChange,
  onEndDateChange,
  onClearCustomDates,
  dateRange,
  onDateRangeChange,
  lowStockItems,
  pendingInvoicesCount,
  isDemoMode,
  isSyncing,
  lastSyncedAt,
  googleUserEmail,
  onSync,
  onNavigate,
  onOpenMobileMenu,
}: HeaderProps) {
  const [dateMenuOpen, setDateMenuOpen] = useState(false);
  const [customDateOpen, setCustomDateOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const dateRef = useRef<HTMLDivElement>(null);
  const customDateRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (dateRef.current && !dateRef.current.contains(target)) setDateMenuOpen(false);
      if (customDateRef.current && !customDateRef.current.contains(target)) setCustomDateOpen(false);
      if (notifRef.current && !notifRef.current.contains(target)) setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(target)) setProfileOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const hasCustomDates = Boolean(startDate || endDate);
  const currentRangeLabel = hasCustomDates
    ? 'Personalizado'
    : DATE_RANGE_OPTIONS.find((opt) => opt.key === dateRange)?.label ?? 'Últimos 30 días';

  const alertCount = lowStockItems.length + (pendingInvoicesCount > 0 ? 1 : 0);

  return (
    <header className="sticky top-0 z-30 flex h-[68px] items-center justify-between gap-4 border-b border-slate-800/80 bg-[#0D1321]/95 px-4 backdrop-blur-md lg:px-6">
      {/* Brand Lockup */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Abrir menú de navegación"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-700/70 bg-slate-800/60 text-slate-300 hover:text-white lg:hidden"
        >
          <Menu className="h-4.5 w-4.5" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('resumen')}
          className="flex items-center gap-3 text-left min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/70 rounded-lg"
        >
          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-xl border border-orange-500/40 bg-[#1B120C] shadow-[0_0_18px_-6px_rgba(234,88,12,0.55)]">
            <img
              src="/assets/aistudio/images_d64dc337.jpg"
              alt="Logo NextOn Importaciones"
              className="h-full w-full object-cover object-center"
            />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-[16px] font-bold tracking-tight text-slate-50 leading-tight lg:text-[18px]">
              NEXTON IMPORTACIONES
            </h1>
            <p className="truncate text-[11.5px] font-medium text-slate-400 leading-tight mt-0.5">
              Activa tu futuro · Hardware &amp; Servicio Técnico
            </p>
          </div>
        </button>
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
        {/* Custom Date Range Filter (Left of Buscar) — Inline on xl+ */}
        <div
          className={`hidden xl:flex h-9 items-center gap-1.5 rounded-lg border bg-[#151E30] px-2.5 transition-colors ${
            hasCustomDates ? 'border-cyan-500/65 ring-1 ring-cyan-500/20' : 'border-slate-700/65'
          }`}
          aria-label="Filtrar por rango de fechas"
        >
          <Calendar className={`h-3.5 w-3.5 shrink-0 ${hasCustomDates ? 'text-cyan-400' : 'text-slate-400'}`} />
          <input
            type="date"
            value={startDate}
            max={endDate || undefined}
            onChange={(e) => onStartDateChange(e.target.value)}
            aria-label="Fecha de inicio"
            title="Fecha de inicio"
            className="w-[116px] bg-transparent text-[11.5px] font-medium text-slate-100 focus:outline-none [color-scheme:dark] tabular-nums"
          />
          <span className="text-[11px] text-slate-500 select-none">a</span>
          <input
            type="date"
            value={endDate}
            min={startDate || undefined}
            onChange={(e) => onEndDateChange(e.target.value)}
            aria-label="Fecha de fin"
            title="Fecha de fin"
            className="w-[116px] bg-transparent text-[11.5px] font-medium text-slate-100 focus:outline-none [color-scheme:dark] tabular-nums"
          />
          {hasCustomDates && (
            <button
              type="button"
              onClick={onClearCustomDates}
              title="Limpiar rango de fechas"
              aria-label="Limpiar rango de fechas"
              className="ml-0.5 rounded p-0.5 text-slate-400 hover:bg-slate-700/60 hover:text-white transition-colors"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Custom Date Range Popover (Left of Buscar) — Compact on md/lg */}
        <div className="relative hidden md:block xl:hidden" ref={customDateRef}>
          <button
            type="button"
            onClick={() => setCustomDateOpen((o) => !o)}
            title="Filtrar por fecha de inicio y fin"
            className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-[12px] font-medium transition-colors whitespace-nowrap ${
              hasCustomDates
                ? 'border-cyan-500/65 bg-cyan-500/12 text-cyan-300'
                : 'border-slate-700/65 bg-[#151E30] text-slate-200 hover:border-slate-600'
            }`}
          >
            <Calendar className="h-3.5 w-3.5 shrink-0" />
            <span>{hasCustomDates ? 'Fechas activas' : 'Fechas'}</span>
          </button>

          {customDateOpen && (
            <div className="absolute right-0 mt-2 w-64 rounded-xl border border-slate-700/80 bg-[#131C2E] p-3.5 shadow-2xl space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[12.5px] font-semibold text-slate-100">Rango de fechas</span>
                {hasCustomDates && (
                  <button
                    type="button"
                    onClick={onClearCustomDates}
                    className="text-[11px] font-medium text-cyan-400 hover:text-cyan-300"
                  >
                    Limpiar
                  </button>
                )}
              </div>
              <div className="space-y-2">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Fecha de inicio</label>
                  <input
                    type="date"
                    value={startDate}
                    max={endDate || undefined}
                    onChange={(e) => onStartDateChange(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#0B111E] px-2.5 py-1.5 text-[12px] text-slate-100 focus:border-cyan-500 focus:outline-none [color-scheme:dark] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Fecha de fin</label>
                  <input
                    type="date"
                    value={endDate}
                    min={startDate || undefined}
                    onChange={(e) => onEndDateChange(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#0B111E] px-2.5 py-1.5 text-[12px] text-slate-100 focus:border-cyan-500 focus:outline-none [color-scheme:dark] tabular-nums"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Global Search */}
        <div className="relative hidden md:block w-[165px] lg:w-[190px] xl:w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Buscar..."
            aria-label="Buscar en el panel"
            className="h-9 w-full rounded-lg border border-slate-700/65 bg-[#151E30] pl-9 pr-7 text-[13px] text-slate-100 placeholder:text-slate-400 focus:border-cyan-500/65 focus:outline-none focus:ring-2 focus:ring-cyan-500/20 transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Limpiar búsqueda"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Date Range Selector */}
        <div className="relative" ref={dateRef}>
          <button
            type="button"
            onClick={() => setDateMenuOpen((o) => !o)}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-700/65 bg-[#151E30] px-3 text-[12.5px] font-medium text-slate-200 hover:border-slate-600 hover:bg-[#192338] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/70"
          >
            <Calendar className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            <span className="hidden sm:inline">{currentRangeLabel}</span>
            <span className="sm:hidden">{hasCustomDates ? 'Rango' : dateRange.toUpperCase()}</span>
            <ChevronDown className="h-3.5 w-3.5 text-slate-400 shrink-0" />
          </button>

          {dateMenuOpen && (
            <div className="absolute right-0 mt-2 w-48 rounded-xl border border-slate-700/80 bg-[#131C2E] p-1.5 shadow-2xl">
              {DATE_RANGE_OPTIONS.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => {
                    onClearCustomDates();
                    onDateRangeChange(opt.key);
                    setDateMenuOpen(false);
                  }}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-[12.5px] font-medium transition-colors ${
                    !hasCustomDates && opt.key === dateRange
                      ? 'bg-cyan-500/15 text-cyan-300'
                      : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                  }`}
                >
                  <span>{opt.label}</span>
                  {!hasCustomDates && opt.key === dateRange && (
                    <span className="text-[10px] font-semibold text-cyan-400">Activo</span>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Notifications Bell */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => setNotifOpen((o) => !o)}
            aria-label="Notificaciones y alertas"
            className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-transparent text-slate-300 hover:border-slate-700/60 hover:bg-slate-800/60 hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/70"
          >
            <Bell className="h-[18px] w-[18px]" />
            {alertCount > 0 && (
              <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-amber-400" />
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 rounded-xl border border-slate-700/80 bg-[#131C2E] shadow-2xl overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
                <span className="text-[13px] font-semibold text-slate-100">Alertas Operativas</span>
                <span className="text-[11px] font-medium text-slate-400 tabular-nums">
                  {alertCount} activas
                </span>
              </div>
              <div className="max-h-72 overflow-y-auto divide-y divide-slate-800/70">
                {lowStockItems.slice(0, 4).map((item) => (
                  <button
                    key={item.SKU}
                    type="button"
                    onClick={() => {
                      onNavigate('inventario');
                      setNotifOpen(false);
                    }}
                    className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-slate-800/50 transition-colors"
                  >
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                    <div className="min-w-0">
                      <p className="truncate text-[12.5px] font-medium text-slate-200">
                        Stock bajo: {item.Producto}
                      </p>
                      <p className="text-[11px] text-slate-400 tabular-nums">
                        {item.SKU} · Actual: {item.Stock_Actual} / Mín: {item.Stock_Minimo}
                      </p>
                    </div>
                  </button>
                ))}
                {pendingInvoicesCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate('facturacion');
                      setNotifOpen(false);
                    }}
                    className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-slate-800/50 transition-colors"
                  >
                    <Bell className="mt-0.5 h-4 w-4 shrink-0 text-cyan-400" />
                    <div className="min-w-0">
                      <p className="text-[12.5px] font-medium text-slate-200">
                        {pendingInvoicesCount} facturas pendientes de cobro
                      </p>
                      <p className="text-[11px] text-slate-400">
                        Revisar conciliación en Facturación
                      </p>
                    </div>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Profile / Quick Sync Menu */}
        <div className="relative" ref={profileRef}>
          <button
            type="button"
            onClick={() => setProfileOpen((o) => !o)}
            className="flex items-center gap-2.5 rounded-lg py-1 pl-1 pr-2 hover:bg-slate-800/55 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/70"
          >
            {avatarFailed ? (
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-cyan-500/20 text-[12px] font-bold text-cyan-300 border border-cyan-500/35">
                AT
              </div>
            ) : (
              <img
                src={AVATAR_URL}
                alt="Admin - Tech"
                referrerPolicy="no-referrer"
                onError={() => setAvatarFailed(true)}
                className="h-8 w-8 shrink-0 rounded-full object-cover border border-slate-600/80"
              />
            )}
            <span className="hidden sm:inline text-[13px] font-medium text-slate-100">
              Admin - Tech
            </span>
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-2 w-60 rounded-xl border border-slate-700/80 bg-[#131C2E] p-2 shadow-2xl">
              <div className="border-b border-slate-800 px-2.5 pb-2.5 pt-1 mb-1.5">
                <p className="text-[13px] font-semibold text-slate-100">Admin - Tech</p>
                <p className="text-[11.5px] text-slate-400 truncate">
                  {googleUserEmail
                    ? googleUserEmail
                    : isDemoMode
                    ? 'Modo Demostración activo'
                    : 'Google Sheet conectado'}
                </p>
                <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
                  Actualizado: {formatRelativeMinutes(lastSyncedAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onSync();
                  setProfileOpen(false);
                }}
                disabled={isSyncing}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[12.5px] font-medium text-cyan-300 hover:bg-cyan-500/10 disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                <span>{isSyncing ? 'Sincronizando...' : 'Sincronizar Google Sheet'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onNavigate('configuracion');
                  setProfileOpen(false);
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[12.5px] font-medium text-slate-200 hover:bg-slate-800/80"
              >
                <Settings className="h-3.5 w-3.5 text-slate-400" />
                <span>Conectar Hoja de Cálculo</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
