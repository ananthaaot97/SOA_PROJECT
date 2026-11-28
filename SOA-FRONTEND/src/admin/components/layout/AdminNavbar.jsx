import { ChevronRight, LogOut, Menu, ShieldCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { AdminStatusBadge } from '../common/AdminStatusBadge';
import { ThemeToggle } from '../../../components/common/ThemeToggle';

export function AdminNavbar({ title, subtitle, breadcrumbSection = 'Control Plane', actions, onOpenMobile }) {
  const { admin, logout } = useAdminAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout({
      onBeforeClear: () => navigate('/', { replace: true }),
    });
  };

  return (
    <header className="sticky top-0 z-20 border-b border-[var(--acp-border)] bg-[var(--acp-bg-sidebar)]/95 backdrop-blur-md">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-3 flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0 max-w-full">
          <button
            type="button"
            onClick={onOpenMobile}
            aria-label="Open admin menu"
            className="lg:hidden rounded-lg border border-[var(--acp-border)] bg-[var(--acp-bg-elevated)] p-2 text-[var(--acp-text-secondary)] hover:text-[var(--acp-text-primary)]"
          >
            <Menu className="h-5 w-5" />
          </button>

          <div className="min-w-0">
            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-1.5 text-[11px] font-mono text-[var(--acp-text-secondary)] mb-0.5"
            >
              <span className="text-[var(--acp-cyan)] font-semibold">MARKETGRID</span>
              <ChevronRight className="h-3 w-3 opacity-60 shrink-0" aria-hidden="true" />
              <span className="truncate">{breadcrumbSection}</span>
              <ChevronRight className="h-3 w-3 opacity-60 shrink-0" aria-hidden="true" />
              <span className="text-[var(--acp-text-primary)] truncate">{title}</span>
            </nav>
            <h1 className="text-lg sm:text-xl font-extrabold tracking-tight text-[var(--acp-text-primary)] truncate">
              {title}
            </h1>
            {subtitle && (
              <p className="text-xs text-[var(--acp-text-secondary)] truncate hidden sm:block">
                {subtitle}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap min-w-0 max-w-full">
          {actions}
          <ThemeToggle size="sm" showLabel />

          <div className="hidden md:flex items-center gap-2 rounded-xl border border-[var(--acp-border)] bg-[var(--acp-bg-elevated)] px-3 py-1.5">
            <ShieldCheck className="h-4 w-4 text-[var(--acp-cyan)]" aria-hidden="true" />
            <span className="text-xs font-bold text-[var(--acp-text-primary)] max-w-[130px] truncate">
              {admin?.name || admin?.email}
            </span>
            <AdminStatusBadge status="ADMIN" />
          </div>

          <button
            type="button"
            onClick={handleLogout}
            aria-label="Logout of admin portal"
            title="Logout"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--acp-border)] bg-[var(--acp-bg-elevated)] px-2.5 py-2 text-xs font-semibold text-rose-500 hover:bg-rose-500/10 hover:border-rose-500/40 transition-colors"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
      </div>
    </header>
  );
}
