import { Link } from 'react-router-dom';
import { ShieldCheck, Truck, Zap } from 'lucide-react';
import { Logo } from './Logo';

export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-navy-900 text-slate-300 mt-auto">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="md:col-span-2 space-y-4">
            <Logo dark />
            <p className="max-w-md text-sm leading-relaxed text-slate-400">
              MarketGrid is a microservices-powered multi-vendor e-commerce marketplace built for
              fast catalog discovery, verified vendor storefronts, and reliable order processing.
            </p>
            <div className="flex flex-wrap gap-4 pt-1 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-electric-400" />
                JWT Role-Based Security
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Zap className="h-4 w-4 text-electric-400" />
                API Gateway Routed
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Truck className="h-4 w-4 text-electric-400" />
                Real-Time Inventory Sync
              </span>
            </div>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-white mb-3">
              Marketplace
            </h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link to="/products" className="hover:text-white transition-colors">
                  Browse Catalog
                </Link>
              </li>
              <li>
                <Link to="/products?availability=in_stock" className="hover:text-white transition-colors">
                  In-Stock Products
                </Link>
              </li>
              <li>
                <Link to="/cart" className="hover:text-white transition-colors">
                  Shopping Cart
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-white mb-3">
              Accounts & Sellers
            </h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link to="/login" className="hover:text-white transition-colors">
                  Sign In
                </Link>
              </li>
              <li>
                <Link to="/signup" className="hover:text-white transition-colors">
                  Buyer Registration
                </Link>
              </li>
              <li>
                <Link to="/signup?role=VENDOR" className="hover:text-white transition-colors">
                  Become a Vendor
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <p>&copy; {new Date().getFullYear()} MarketGrid Marketplace. All rights reserved.</p>
          <p>Connected via Spring Cloud API Gateway</p>
        </div>
      </div>
    </footer>
  );
}
