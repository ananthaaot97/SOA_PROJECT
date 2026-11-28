const currencyFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatCurrency(value) {
  const numeric = Number(value);
  if (Number.isNaN(numeric)) return '₹0.00';
  return currencyFormatter.format(numeric);
}

export function getStockStatus(quantity) {
  const qty = Number(quantity ?? 0);
  if (qty <= 0) {
    return {
      label: 'Out of Stock',
      variant: 'danger',
      isAvailable: false,
      isLow: false,
    };
  }
  if (qty <= 5) {
    return {
      label: `Low Stock (${qty} left)`,
      variant: 'warning',
      isAvailable: true,
      isLow: true,
    };
  }
  return {
    label: 'In Stock',
    variant: 'success',
    isAvailable: true,
    isLow: false,
  };
}

export function extractErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (!error) return fallback;
  if (typeof error === 'string') return error;

  const backendError = error.response?.data?.error || error.response?.data?.message;
  if (backendError) return backendError;

  if (error.response?.status === 401) {
    return 'Your session has expired or is unauthorized. Please log in again.';
  }
  if (error.response?.status === 403) {
    return 'You do not have permission to perform this action.';
  }
  if (error.response?.status === 404) {
    return 'The requested resource was not found.';
  }
  if (error.code === 'ECONNABORTED' || error.message === 'Network Error') {
    return 'Unable to reach MarketGrid API Gateway at http://localhost:8080. Please ensure backend services are running.';
  }

  return error.message || fallback;
}

const VISUAL_PALETTES = [
  { bg: 'from-slate-100 to-blue-50', accent: '#2563EB', soft: '#DBEAFE', ink: '#1E3A8A' },
  { bg: 'from-slate-100 to-indigo-50', accent: '#4F46E5', soft: '#E0E7FF', ink: '#312E81' },
  { bg: 'from-zinc-100 to-sky-50', accent: '#0284C7', soft: '#E0F2FE', ink: '#0C4A6E' },
  { bg: 'from-slate-100 to-teal-50', accent: '#0D9488', soft: '#CCFBF1', ink: '#134E4A' },
  { bg: 'from-stone-100 to-amber-50', accent: '#D97706', soft: '#FEF3C7', ink: '#78350F' },
  { bg: 'from-slate-100 to-violet-50', accent: '#7C3AED', soft: '#EDE9FE', ink: '#4C1D95' },
];

export function getProductPalette(name = '', id = 0) {
  const seed = `${name}-${id}`.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  return VISUAL_PALETTES[seed % VISUAL_PALETTES.length];
}

export function getInitials(text = '') {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'MG';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}
