import { NavLink, useNavigate } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  CheckSquare,
  Cpu,
  FileSpreadsheet,
  Flame,
  LayoutDashboard,
  Link2,
  LogOut,
  Network,
  PanelLeftClose,
  PanelLeftOpen,
  ScrollText,
  Settings,
  Shield,
  Store,
  Users,
  X,
} from 'lucide-react';
import { useAdminAuth } from '../../context/AdminAuthContext';

export const CORE_OPERATIONS_LINKS = [
  { to: '/admin/dashboard', label: 'Command Matrix', icon: LayoutDashboard, end: true },
  { to: '/admin/users', label: 'Identity & IAM', icon: Users },
  { to: '/admin/vendors', label: 'Merchants & Brands', icon: Store },
  { to: '/admin/vendor-approvals', label: 'Vendor Approvals', icon: CheckSquare },
  { to: '/admin/analytics', label: 'Catalog & Inventory', icon: BarChart3 },
  { to: '/admin/reports', label: 'Order Pipeline', icon: FileSpreadsheet },
  { to: '/admin/monitoring', label: 'Service Telemetry', icon: Activity },
  { to: '/admin/audit-logs', label: 'Audit Logs', icon: ScrollText },
  { to: '/admin/system', label: 'System Control', icon: Settings },
];

export const MARKETGRID_3_LINKS = [
  {
    to: '/admin/digital-twin',
    label: 'Digital Twin',
    icon: Network,
    badge: 'LIVE',
    badgeClass: 'bg-sky-500/10 text-[var(--acp-cyan)] border-sky-500/30',
  },
  {
    to: '/admin/chaos-lab',
    label: 'Chaos Lab',
    icon: Flame,
    badge: 'SIM',
    badgeClass: 'bg-amber-500/10 text-[var(--acp-amber)] border-amber-500/30',
  },
  {
    to: '/admin/resilience-autopilot',
    label: 'Resilience Autopilot',
    icon: Cpu,
    badge: 'AI',
    badgeClass: 'bg-emerald-500/10 text-[var(--acp-green)] border-emerald-500/30',
  },
  {
    to: '/admin/trust-ledger',
    label: 'Trust Ledger',
    icon: Link2,
    badge: 'SHA-256',
    badgeClass: 'bg-blue-500/10 text-[var(--acp-blue)] border-blue-500/30',
  },
];

function SidebarItem({ item, isCollapsed, onCloseMobile }) {
  const Icon = item.icon;
  return (
    <NavLink
      to={item.to}
      end={item.end}
      onClick={onCloseMobile}
      aria-label={item.label}
      title={isCollapsed ? `${item.label}${item.badge ? ` (${item.badge})` : ''}` : undefined}
      className={({ isActive }) =>
        `group relative flex items-center ${
          isCollapsed ? 'justify-center px-2' : 'justify-between px-3'
        } gap-2.5 rounded-xl py-2 text-xs font-semibold transition-all ${
          isActive
            ? 'bg-blue-600/10 text-[var(--acp-blue)] border border-blue-500/35 shadow-sm'
            : 'text-[var(--acp-text-secondary)] border border-transparent hover:bg-[var(--acp-bg-elevated)] hover:text-[var(--acp-text-primary)]'
        }`
      }
    >
      <div className={`flex items-center ${isCollapsed ? 'justify-center' : 'gap-2.5 min-w-0'}`}>
        <Icon className="h-4 w-4 shrink-0 text-current" aria-hidden="true" />
        {!isCollapsed && <span className="truncate">{item.label}</span>}
      </div>

      {!isCollapsed && item.badge && (
        <span
          className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[9px] font-extrabold tracking-wider uppercase ${item.badgeClass}`}
        >
          {item.badge}
        </span>
      )}

      {isCollapsed && (
        <span
          role="tooltip"
          className="pointer-events-none absolute left-full ml-3 z-50 whitespace-nowrap rounded-lg border border-[var(--acp-border)] bg-[var(--acp-bg-card)] px-2.5 py-1.5 text-xs font-semibold text-[var(--acp-text-primary)] opacity-0 shadow-lg transition-opacity duration-150 group-hover:opacity-100"
        >
          {item.label}
          {item.badge ? ` · ${item.badge}` : ''}
        </span>
      )}
    </NavLink>
  );
}

export function AdminSidebar({ mobileOpen, onCloseMobile, collapsed = false, onToggleCollapse }) {
  const { admin, logout } = useAdminAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    onCloseMobile?.();
    await logout({
      onBeforeClear: () => navigate('/', { replace: true }),
    });
  };

  const renderContent = (isCollapsed) => (
    <div className="flex h-full flex-col bg-[var(--acp-bg-sidebar)] text-[var(--acp-text-primary)] border-r border-[var(--acp-border)]">
      {/* Brand Header & Collapse Toggle */}
      <div
        className={`flex h-16 items-center border-b border-[var(--acp-border)] ${
          isCollapsed ? 'justify-center px-2' : 'justify-between px-4'
        }`}
      >
        {!isCollapsed && (
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
              <Shield className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="leading-tight min-w-0">
              <span className="block text-sm font-extrabold tracking-wide text-[var(--acp-text-primary)] truncate">
                MARKETGRID
              </span>
              <span className="block text-[10px] font-bold uppercase tracking-widest text-[var(--acp-cyan)]">
                Control Plane 3.0
              </span>
            </div>
          </div>
        )}

        {onToggleCollapse && !mobileOpen && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={isCollapsed ? 'Expand admin sidebar' : 'Collapse admin sidebar'}
            title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden lg:inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--acp-border)] bg-[var(--acp-bg-elevated)] text-[var(--acp-text-secondary)] hover:border-[var(--acp-cyan)] hover:text-[var(--acp-cyan)] transition-colors"
          >
            {isCollapsed ? (
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        )}

        {onCloseMobile && mobileOpen && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close admin sidebar"
            className="lg:hidden rounded-lg p-1.5 text-[var(--acp-text-secondary)] hover:bg-[var(--acp-bg-elevated)] hover:text-[var(--acp-text-primary)]"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Navigation Sections */}
      <div className="flex-1 overflow-y-auto overflow-x-visible px-2.5 py-4 space-y-5">
        <div>
          {!isCollapsed ? (
            <p className="px-2.5 pb-2 text-[10px] font-bold uppercase tracking-widest text-[var(--acp-text-secondary)]">
              Core Operations
            </p>
          ) : (
            <div className="h-px bg-[var(--acp-border)] mx-2 mb-2" />
          )}
          <nav className="space-y-1" aria-label="Core operations navigation">
            {CORE_OPERATIONS_LINKS.map((item) => (
              <SidebarItem
                key={item.to}
                item={item}
                isCollapsed={isCollapsed}
                onCloseMobile={onCloseMobile}
              />
            ))}
          </nav>
        </div>

        <div>
          {!isCollapsed ? (
            <p className="px-2.5 pb-2 text-[10px] font-bold uppercase tracking-widest text-[var(--acp-cyan)]">
              MarketGrid 3.0 Suite
            </p>
          ) : (
            <div className="h-px bg-sky-500/30 mx-2 mb-2" />
          )}
          <nav className="space-y-1" aria-label="MarketGrid 3.0 suite navigation">
            {MARKETGRID_3_LINKS.map((item) => (
              <SidebarItem
                key={item.to}
                item={item}
                isCollapsed={isCollapsed}
                onCloseMobile={onCloseMobile}
              />
            ))}
          </nav>
        </div>
      </div>

      {/* Bottom Profile & Logout */}
      <div className="border-t border-[var(--acp-border)] p-3 space-y-2 bg-[var(--acp-bg-sidebar)]">
        {!isCollapsed ? (
          <div className="rounded-xl bg-[var(--acp-bg-elevated)] border border-[var(--acp-border)] px-3 py-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--acp-cyan)]">
                Operator
              </span>
              <span
                className="inline-flex h-2 w-2 rounded-full bg-[var(--acp-green)]"
                title="Active session"
              />
            </div>
            <p className="mt-1 text-xs font-bold text-[var(--acp-text-primary)] truncate">
              {admin?.name || 'Administrator'}
            </p>
            <p className="text-[11px] text-[var(--acp-text-secondary)] truncate">{admin?.email}</p>
          </div>
        ) : (
          <div
            className="flex justify-center py-1"
            title={`${admin?.name || 'Administrator'} (${admin?.email || ''})`}
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--acp-border)] bg-[var(--acp-bg-elevated)] text-[var(--acp-cyan)] text-xs font-extrabold">
              {(admin?.name || 'AD').slice(0, 2).toUpperCase()}
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={handleLogout}
          aria-label="Logout"
          title={isCollapsed ? 'Logout' : undefined}
          className={`w-full flex items-center ${
            isCollapsed ? 'justify-center px-2' : 'gap-2.5 px-3'
          } rounded-xl py-2 text-xs font-semibold text-rose-500 hover:bg-rose-500/10 transition-colors`}
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!isCollapsed && <span>Logout</span>}
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside
        className={`hidden lg:fixed lg:inset-y-0 lg:flex lg:flex-col z-30 transition-all duration-200 ${
          collapsed ? 'lg:w-20' : 'lg:w-64'
        }`}
      >
        {renderContent(collapsed)}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full shadow-2xl">
            {renderContent(false)}
          </aside>
        </div>
      )}
    </>
  );
}
