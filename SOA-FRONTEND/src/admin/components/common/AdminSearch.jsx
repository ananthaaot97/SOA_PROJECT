import { Search } from 'lucide-react';

export function AdminSearch({ value, onChange, placeholder = 'Search...', children }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="relative flex-1 max-w-md">
        <Search
          className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        />
        <input
          type="search"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          aria-label={placeholder}
          className="w-full h-10 rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3.5 text-sm text-navy-900 placeholder:text-slate-400 focus:bg-white focus:border-electric-600 focus:outline-none focus:ring-2 focus:ring-electric-600/15"
        />
      </div>
      {children && <div className="flex flex-wrap items-center gap-2.5">{children}</div>}
    </div>
  );
}
