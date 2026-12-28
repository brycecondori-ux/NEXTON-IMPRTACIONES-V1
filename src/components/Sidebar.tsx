import {
  FileText,
  Headset,
  HelpCircle,
  LayoutGrid,
  Package,
  Scale,
  Settings,
  TrendingUp,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { NavSection } from '../types/sheets';

interface SidebarProps {
  activeSection: NavSection;
  onSelect: (section: NavSection) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  lowStockCount: number;
}

const PRIMARY_NAV: { id: NavSection; label: string; icon: typeof LayoutGrid }[] = [
  { id: 'resumen', label: 'Resumen', icon: LayoutGrid },
  { id: 'ventas', label: 'Ventas', icon: TrendingUp },
  { id: 'soporte', label: 'Soporte Técnico', icon: Headset },
  { id: 'inventario', label: 'Inventario', icon: Package },
  { id: 'clientes', label: 'Clientes', icon: Users },
  { id: 'equipo', label: 'Equipo', icon: UserCheck },
  { id: 'facturacion', label: 'Facturación', icon: FileText },
  { id: 'estado_resultados', label: 'Estado de Resultados', icon: Scale },
];

const FOOTER_NAV: { id: NavSection; label: string; icon: typeof Settings }[] = [
  { id: 'configuracion', label: 'Configuración', icon: Settings },
  { id: 'ayuda', label: 'Ayuda', icon: HelpCircle },
];

export function Sidebar({
  activeSection,
  onSelect,
  mobileOpen,
  onCloseMobile,
  lowStockCount,
}: SidebarProps) {
  const handlePick = (id: NavSection) => {
    onSelect(id);
    onCloseMobile();
  };

  const navContent = (
    <div className="flex h-full flex-col justify-between bg-[#0D1321] px-3 py-5 border-r border-slate-800/80">
      <div>
        <div className="mb-4 flex items-center justify-between px-2 lg:hidden">
          <span className="text-sm font-semibold text-slate-200">Navegación</span>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Cerrar menú"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800/70 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="space-y-1.5" aria-label="Navegación principal">
          {PRIMARY_NAV.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handlePick(item.id)}
                className={`group flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-[13.5px] font-medium transition-all duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/70 ${
                  isActive
                    ? 'nav-active text-slate-50'
                    : 'border border-transparent text-slate-400 hover:bg-slate-800/45 hover:text-slate-100'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`h-[18px] w-[18px] shrink-0 transition-colors ${
                      isActive ? 'text-cyan-400' : 'text-slate-400 group-hover:text-slate-200'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'inventario' && lowStockCount > 0 && !isActive && (
                  <span className="ml-2 text-[11px] font-semibold text-amber-400 tabular-nums">
                    {lowStockCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="mt-6 border-t border-slate-800/70 pt-4 space-y-1">
        {FOOTER_NAV.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handlePick(item.id)}
              className={`group flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[13.5px] font-medium transition-all duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/70 ${
                isActive
                  ? 'nav-active text-slate-50'
                  : 'border border-transparent text-slate-400 hover:bg-slate-800/45 hover:text-slate-100'
              }`}
            >
              <Icon
                className={`h-[18px] w-[18px] shrink-0 ${
                  isActive ? 'text-cyan-400' : 'text-slate-400 group-hover:text-slate-200'
                }`}
              />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop fixed sidebar */}
      <aside className="hidden lg:block lg:w-[216px] lg:shrink-0">{navContent}</aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-black/65 backdrop-blur-[2px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full w-[256px] max-w-[82vw]">{navContent}</div>
        </div>
      )}
    </>
  );
}
