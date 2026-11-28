import { useEffect, useState } from 'react';
import { AdminSidebar } from './AdminSidebar';
import { AdminNavbar } from './AdminNavbar';

const SIDEBAR_COLLAPSED_KEY = 'marketgrid_admin_sidebar_collapsed';

export function AdminLayout({ title, subtitle, breadcrumbSection, actions, children }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(collapsed));
    } catch {
      // Ignore storage write failure
    }
  }, [collapsed]);

  return (
    <div className="admin-control-plane min-h-screen w-full max-w-full overflow-x-hidden flex bg-[var(--acp-bg-main)] text-[var(--acp-text-primary)]">
      <AdminSidebar
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((prev) => !prev)}
      />
      <div
        className={`flex-1 flex flex-col min-w-0 max-w-full overflow-x-hidden transition-all duration-200 ${
          collapsed ? 'lg:pl-20' : 'lg:pl-64'
        }`}
      >
        <AdminNavbar
          title={title}
          subtitle={subtitle}
          breadcrumbSection={breadcrumbSection}
          actions={actions}
          onOpenMobile={() => setMobileOpen(true)}
        />
        <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-6">
          <div className="rounded-2xl border border-[var(--acp-border)] bg-[var(--acp-bg-frame)] p-4 sm:p-6 shadow-sm">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
