export function ProductCardSkeleton() {
  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-card animate-pulse">
      <div className="h-44 w-full rounded-xl bg-slate-200/80 mb-4" />
      <div className="h-4 w-3/4 rounded bg-slate-200 mb-2" />
      <div className="h-3 w-1/2 rounded bg-slate-100 mb-4" />
      <div className="flex items-center justify-between pt-2 border-t border-slate-100">
        <div className="h-5 w-20 rounded bg-slate-200" />
        <div className="h-9 w-24 rounded-lg bg-slate-200" />
      </div>
    </div>
  );
}

export function StatCardSkeleton() {
  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-card animate-pulse">
      <div className="h-3 w-24 rounded bg-slate-200 mb-3" />
      <div className="h-7 w-20 rounded bg-slate-200 mb-2" />
      <div className="h-3 w-32 rounded bg-slate-100" />
    </div>
  );
}

export function TableRowSkeleton({ cols = 5 }) {
  return (
    <tr className="animate-pulse">
      {Array.from({ length: cols }).map((_, idx) => (
        <td key={idx} className="px-4 py-3.5">
          <div className="h-4 w-full max-w-[140px] rounded bg-slate-200/80" />
        </td>
      ))}
    </tr>
  );
}

export function DetailSkeleton() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 animate-pulse">
      <div className="h-96 rounded-2xl bg-slate-200/80" />
      <div className="space-y-4 py-2">
        <div className="h-5 w-28 rounded-full bg-slate-200" />
        <div className="h-9 w-3/4 rounded bg-slate-200" />
        <div className="h-8 w-36 rounded bg-slate-200" />
        <div className="h-24 w-full rounded-xl bg-slate-100" />
        <div className="h-12 w-full rounded-xl bg-slate-200" />
      </div>
    </div>
  );
}
