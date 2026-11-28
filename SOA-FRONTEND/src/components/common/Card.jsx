export function Card({ children, className = '', hover = false, padding = 'p-6', ...props }) {
  return (
    <div
      className={`bg-white rounded-2xl border border-slate-200/90 shadow-card ${
        hover ? 'transition-all duration-200 hover:shadow-card-hover hover:border-slate-300' : ''
      } ${padding} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
