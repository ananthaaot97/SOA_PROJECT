import { useState } from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import { LogOut, Menu, ArrowLeft, X } from 'lucide-react';
import { Logo } from './Logo';
import { useAuth } from '../../context/AuthContext';
import { Badge } from '../common/Badge';
import { ThemeToggle } from '../common/ThemeToggle';

export function DashboardLayout({ title, subtitle, navItems = [], actions, children }) {
  const { user, role, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const renderNavLinks = () => (
    <nav className="space-y-1" aria-label="Dashboard navigation">
      {navItems.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors ${
                isActive
                  ? 'bg-electric-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-navy-800'
              }`
            }
          >
            {Icon && <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />}
            <span>{item.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200 bg-white">
        <div className="flex h-16 items-center px-6 border-b border-slate-100">
          <Logo size="sm" />
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-6 space-y-6">
          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5">
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Signed In
              </span>
              <Badge variant="primary">{role}</Badge>
            </div>
            <p className="text-sm font-bold text-navy-800 truncate">
              {user?.name || 'MarketGrid Member'}
            </p>
            <p className="text-xs text-slate-500 truncate">{user?.email}</p>
          </div>

          {renderNavLinks()}
        </div>

        <div className="border-t border-slate-100 p-4 space-y-1.5">
          <Link
            to="/products"
            className="flex items-center gap-2.5 rounded-xl px-3.5 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 hover:text-navy-800 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Storefront
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-2.5 rounded-xl px-3.5 py-2 text-sm font-semibold text-rose-600 hover:bg-rose-50 transition-colors"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-navy-900/50"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex w-72 max-w-full flex-col bg-white border-r border-slate-200 shadow-xl">
            <div className="flex h-16 items-center justify-between px-5 border-b border-slate-100">
              <Logo size="sm" />
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                aria-label="Close sidebar"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-4 py-5 space-y-5">
              <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5">
                <Badge variant="primary" className="mb-1">
                  {role}
                </Badge>
                <p className="text-sm font-bold text-navy-800 truncate">
                  {user?.name || 'MarketGrid Member'}
                </p>
                <p className="text-xs text-slate-500 truncate">{user?.email}</p>
              </div>
              {renderNavLinks()}
            </div>
            <div className="border-t border-slate-100 p-4 space-y-1.5">
              <Link
                to="/products"
                className="flex items-center gap-2.5 rounded-xl px-3.5 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to Marketplace
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center gap-2.5 rounded-xl px-3.5 py-2 text-sm font-semibold text-rose-600 hover:bg-rose-50"
              >
                <LogOut className="h-4 w-4" />
                Sign Out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-label="Open navigation menu"
                className="lg:hidden rounded-lg p-2 text-navy-700 hover:bg-slate-100"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <h1 className="text-lg sm:text-xl font-bold text-navy-800 truncate">{title}</h1>
                {subtitle && <p className="text-xs text-slate-500 truncate hidden sm:block">{subtitle}</p>}
              </div>
            </div>
            <div className="flex items-center gap-2.5 shrink-0">
              {actions}
              <ThemeToggle size="sm" />
            </div>
          </div>
        </header>

        <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
