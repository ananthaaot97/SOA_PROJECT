import { Link } from 'react-router-dom';

export function Logo({ to = '/', size = 'md', dark = false }) {
  const iconSize = size === 'sm' ? 'h-8 w-8' : 'h-9 w-9';
  const textSize = size === 'sm' ? 'text-lg' : 'text-xl';

  return (
    <Link to={to} className="inline-flex items-center gap-2.5 group focus:outline-none">
      <div
        className={`${iconSize} rounded-xl bg-navy-800 flex items-center justify-center shadow-sm group-hover:bg-electric-600 transition-colors duration-150`}
      >
        <svg
          className="h-5 w-5 text-white"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <rect x="3" y="3" width="8" height="8" rx="2" fill="currentColor" />
          <rect x="13" y="3" width="8" height="8" rx="2" fill="#60A5FA" />
          <rect x="3" y="13" width="8" height="8" rx="2" fill="#60A5FA" />
          <rect x="13" y="13" width="8" height="8" rx="2" fill="currentColor" />
        </svg>
      </div>
      <span
        className={`${textSize} font-extrabold tracking-tight ${
          dark ? 'text-white' : 'text-navy-800'
        }`}
      >
        Market<span className="text-electric-600">Grid</span>
      </span>
    </Link>
  );
}
