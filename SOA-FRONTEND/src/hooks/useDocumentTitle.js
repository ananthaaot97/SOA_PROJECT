import { useEffect } from 'react';

export function useDocumentTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} | MarketGrid` : 'MarketGrid — Modern Multi-Vendor Marketplace';
  }, [title]);
}
