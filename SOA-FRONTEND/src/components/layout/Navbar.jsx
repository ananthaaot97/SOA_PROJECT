import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Search,
  ShoppingCart,
  Store,
  User as UserIcon,
  X,
} from 'lucide-react';
import { Logo } from './Logo';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { getRoleDashboardPath } from '../../utils/jwt';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import { ThemeToggle } from '../common/ThemeToggle';

export function Navbar() {
  const { isAuthenticated, user, role, logout } = useAuth();
  const { itemCount } = useCart();
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const q = searchTerm.trim();
    setMobileOpen(false);
    navigate(q ? `/products?q=${encodeURIComponent(q)}` : '/products');
  };

  const handleLogout = () => {
    setMobileOpen(false);
    logout();
    navigate('/');
  };

  const dashboardPath = getRoleDashboardPath(role);
  const canUseCart = !isAuthenticated || role === 'USER';

  const navLinkClass = ({ isActive }) =>
    `text-sm font-semibold transition-colors px-2.5 py-1.5 rounded-lg ${
      isActive
        ? 'text-electric-600 bg-electric-50'
        : 'text-navy-600 hover:text-navy-900 hover:bg-slate-100'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/90 bg-white/95 backdrop-blur-md">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <Logo />

            <nav className="hidden md:flex items-center gap-1" aria-label="Main navigation">
              <NavLink to="/products" className={navLinkClass}>
                Marketplace
              </NavLink>
              {isAuthenticated && role === 'USER' && (
                <NavLink to="/user/orders" className={navLinkClass}>
                  My Orders
                </NavLink>
              )}
              {isAuthenticated && (
                <NavLink to={dashboardPath} className={navLinkClass}>
                  {role === 'ADMIN'
                    ? 'Admin Console'
                    : role === 'VENDOR'
                    ? 'Vendor Hub'
                    : 'Dashboard'}
                </NavLink>
              )}
            </nav>
          </div>

          <form
            onSubmit={handleSearchSubmit}
            className="hidden lg:flex flex-1 max-w-md relative"
            role="search"
          >
            <Search
              className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search products on MarketGrid..."
              aria-label="Search products"
              className="w-full h-10 rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-20 text-sm text-navy-800 placeholder:text-slate-400 focus:bg-white focus:border-electric-600 focus:outline-none focus:ring-2 focus:ring-electric-600/15 transition-all"
            />
            <button
              type="submit"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-lg bg-navy-800 px-3 py-1 text-xs font-semibold text-white hover:bg-electric-600 transition-colors"
            >
              Search
            </button>
          </form>

          <div className="hidden md:flex items-center gap-3">
            <ThemeToggle size="sm" />
            {canUseCart && (
              <Link
                to="/cart"
                aria-label={`Shopping cart with ${itemCount} items`}
                className="relative inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-navy-700 hover:bg-slate-50 hover:border-slate-300 transition-colors"
              >
                <ShoppingCart className="h-4 w-4 text-navy-700" aria-hidden="true" />
                <span>Cart</span>
                {itemCount > 0 && (
                  <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-electric-600 px-1.5 text-[11px] font-bold text-white tabular-nums">
                    {itemCount}
                  </span>
                )}
              </Link>
            )}

            {isAuthenticated ? (
              <div className="flex items-center gap-2.5 pl-2 border-l border-slate-200">
                <Link
                  to={dashboardPath}
                  className="flex items-center gap-2 rounded-xl bg-slate-100 hover:bg-slate-200/80 px-3 py-1.5 transition-colors"
                >
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-navy-800 text-white">
                    {role === 'VENDOR' ? (
                      <Store className="h-3.5 w-3.5" />
                    ) : role === 'ADMIN' ? (
                      <LayoutDashboard className="h-3.5 w-3.5" />
                    ) : (
                      <UserIcon className="h-3.5 w-3.5" />
                    )}
                  </div>
                  <div className="text-left leading-tight">
                    <p className="text-xs font-bold text-navy-800 max-w-[120px] truncate">
                      {user?.name || user?.email}
                    </p>
                    <Badge variant="primary" className="!px-1.5 !py-0 !text-[10px]">
                      {role}
                    </Badge>
                  </div>
                </Link>
                {(role === 'USER' || role === 'VENDOR') && (
                  <Link
                    to={role === 'VENDOR' ? '/vendor/profile' : '/user/profile'}
                    aria-label="Profile settings"
                    title="Profile"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-navy-700 hover:bg-slate-50 hover:border-slate-300 transition-colors"
                  >
                    <UserIcon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Profile</span>
                  </Link>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleLogout}
                  aria-label="Sign out"
                  title="Sign out"
                >
                  <LogOut className="h-4 w-4" />
                </Button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link to="/login">
                  <Button variant="ghost" size="sm">
                    Log In
                  </Button>
                </Link>
                <Link to="/signup">
                  <Button variant="primary" size="sm">
                    Sign Up
                  </Button>
                </Link>
              </div>
            )}
          </div>

          <div className="flex md:hidden items-center gap-2">
            <ThemeToggle size="sm" />
            {canUseCart && (
              <Link
                to="/cart"
                aria-label={`Cart (${itemCount} items)`}
                className="relative rounded-lg p-2 text-navy-700 hover:bg-slate-100"
              >
                <ShoppingCart className="h-5 w-5" />
                {itemCount > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-electric-600 px-1 text-[10px] font-bold text-white">
                    {itemCount}
                  </span>
                )}
              </Link>
            )}
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
              className="rounded-lg p-2 text-navy-700 hover:bg-slate-100"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="md:hidden border-t border-slate-100 py-4 space-y-4">
            <form onSubmit={handleSearchSubmit} className="relative" role="search">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search products..."
                aria-label="Search products"
                className="w-full h-10 rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-4 text-sm focus:bg-white focus:border-electric-600 focus:outline-none"
              />
            </form>

            <div className="flex flex-col gap-1">
              <Link
                to="/products"
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-navy-700 hover:bg-slate-100"
              >
                <Package className="h-4 w-4" />
                Marketplace
              </Link>
              {isAuthenticated && role === 'USER' && (
                <Link
                  to="/user/orders"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-navy-700 hover:bg-slate-100"
                >
                  My Orders
                </Link>
              )}
              {isAuthenticated && (
                <Link
                  to={dashboardPath}
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-navy-700 hover:bg-slate-100"
                >
                  <LayoutDashboard className="h-4 w-4" />
                  Dashboard ({role})
                </Link>
              )}
              {isAuthenticated && (role === 'USER' || role === 'VENDOR') && (
                <Link
                  to={role === 'VENDOR' ? '/vendor/profile' : '/user/profile'}
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-navy-700 hover:bg-slate-100"
                >
                  <UserIcon className="h-4 w-4" />
                  Profile
                </Link>
              )}
            </div>

            <div className="pt-2 border-t border-slate-100 flex items-center gap-2">
              {isAuthenticated ? (
                <Button variant="outline" size="sm" onClick={handleLogout} className="w-full">
                  <LogOut className="h-4 w-4" />
                  Sign Out ({user?.email})
                </Button>
              ) : (
                <>
                  <Link to="/login" onClick={() => setMobileOpen(false)} className="flex-1">
                    <Button variant="outline" size="sm" className="w-full">
                      Log In
                    </Button>
                  </Link>
                  <Link to="/signup" onClick={() => setMobileOpen(false)} className="flex-1">
                    <Button variant="primary" size="sm" className="w-full">
                      Sign Up
                    </Button>
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
