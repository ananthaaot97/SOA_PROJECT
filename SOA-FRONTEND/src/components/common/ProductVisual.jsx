import { useEffect, useState } from 'react';
import { Box } from 'lucide-react';
import { getInitials, getProductPalette } from '../../utils/formatters';

/**
 * Displays a product picture (`imageUrl`) when provided, or falls back cleanly
 * to a deterministic architectural placeholder when missing or broken.
 */
export function ProductVisual({
  name = 'Product',
  productId,
  imageUrl,
  size = 'md',
  className = '',
}) {
  const palette = getProductPalette(name, productId);
  const initials = getInitials(name);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [imageUrl]);

  const sizeStyles = {
    sm: 'h-14 w-14 rounded-xl text-sm',
    md: 'h-44 w-full rounded-xl text-2xl',
    lg: 'h-80 sm:h-96 w-full rounded-2xl text-4xl',
  };

  const hasValidImage = Boolean(imageUrl && imageUrl.trim()) && !imgError;

  if (hasValidImage) {
    return (
      <div
        className={`relative overflow-hidden bg-slate-100 border border-slate-200/80 flex items-center justify-center select-none ${
          sizeStyles[size] || sizeStyles.md
        } ${className}`}
      >
        <img
          src={imageUrl}
          alt={name}
          onError={() => setImgError(true)}
          className="h-full w-full object-cover"
          loading="lazy"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br ${palette.bg} border border-slate-200/70 flex items-center justify-center select-none ${
        sizeStyles[size] || sizeStyles.md
      } ${className}`}
      aria-hidden="true"
    >
      <svg
        className="absolute inset-0 h-full w-full opacity-35"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern
            id={`grid-${productId || initials}`}
            width="24"
            height="24"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 24 0 L 0 0 0 24"
              fill="none"
              stroke={palette.accent}
              strokeOpacity="0.18"
              strokeWidth="1"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#grid-${productId || initials})`} />
      </svg>

      {size === 'sm' ? (
        <span className="relative z-10 font-bold tracking-tight" style={{ color: palette.ink }}>
          {initials}
        </span>
      ) : (
        <div className="relative z-10 flex flex-col items-center gap-2.5">
          <div
            className="flex items-center justify-center rounded-2xl shadow-sm border border-white/80 backdrop-blur-sm"
            style={{
              backgroundColor: palette.soft,
              width: size === 'lg' ? 96 : 64,
              height: size === 'lg' ? 96 : 64,
            }}
          >
            <span className="font-extrabold tracking-tight" style={{ color: palette.ink }}>
              {initials}
            </span>
          </div>
          {productId != null && (
            <span className="inline-flex items-center gap-1 rounded-full bg-white/85 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 border border-slate-200/80 shadow-sm">
              <Box className="h-3 w-3" style={{ color: palette.accent }} />
              Catalog #{productId}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
