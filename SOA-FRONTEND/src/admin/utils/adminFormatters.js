const currencyFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatAdminCurrency(value) {
  const num = Number(value);
  if (Number.isNaN(num)) return '₹0.00';
  return currencyFormatter.format(num);
}

export function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDateOnly(value) {
  if (!value) return 'Legacy (no date)';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function extractAdminError(error, fallback = 'Request failed. Please try again.') {
  if (!error) return fallback;
  if (typeof error === 'string') return error;

  const data = error.response?.data;
  if (data?.error) {
    if (typeof data.error === 'string') {
      try {
        const parsed = JSON.parse(data.error);
        if (parsed?.error) return parsed.error;
      } catch {
        return data.error;
      }
      return data.error;
    }
  }
  if (data?.message) return data.message;

  if (error.response?.status === 401) {
    return 'Admin authentication required or session expired.';
  }
  if (error.response?.status === 403) {
    return 'You lack administrator permissions for this operation.';
  }
  if (error.code === 'ECONNABORTED' || error.message === 'Network Error') {
    return 'Cannot reach MarketGrid Gateway (http://localhost:8080). Verify backend services are running.';
  }
  return error.message || fallback;
}

export function evaluatePasswordStrength(password = '') {
  const checks = {
    length: password.length >= 8,
    upper: /[A-Z]/.test(password),
    lower: /[a-z]/.test(password),
    digit: /[0-9]/.test(password),
  };
  const score = Object.values(checks).filter(Boolean).length;
  return { checks, score, valid: score === 4 };
}

export function exportToCsv(filename, columns, rows) {
  const escapeCell = (val) => {
    const str = val == null ? '' : String(val);
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const headerLine = columns.map((c) => escapeCell(c.header)).join(',');
  const dataLines = rows.map((row) =>
    columns.map((c) => escapeCell(typeof c.accessor === 'function' ? c.accessor(row) : row[c.accessor])).join(',')
  );

  const csvContent = [headerLine, ...dataLines].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
